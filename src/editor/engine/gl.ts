/* Colour correction and chroma key on the graphics card. Used only for clips that need it.
   VERTEX: The key takes its own colour back out of the edges: near the backdrop to the mean of the other two,
   so hair is not left with a yellow rim.
   ring: The mean of eight places around, for sharpness and glow. Grain moves 24 times a second by the clock
   of the clip, so the preview and the file are alike.
   run: Returns a canvas with the corrected picture, valid until the next call. */
import { hexRgb, mixGrade, NUMBERS, wheelRgb } from '@/lib/grade';
import type { Clip } from '@/lib/project';

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D s;uniform float exposure,contrast,saturation,temperature,tint,fade,vignette,vibrance,hue,clarity,glow,grain,ratio,seed,keyOn,range,soft,spill;uniform vec3 shadows,midtones,highlights,key;
vec2 uv(vec3 c){return vec2(-.169*c.r-.331*c.g+.5*c.b,.5*c.r-.419*c.g-.081*c.b);}
vec3 near(float x,float y,float r){return texture2D(s,v+vec2(x/ratio,y)*r).rgb;}
vec3 ring(float r){return (near(1.,0.,r)+near(-1.,0.,r)+near(0.,1.,r)+near(0.,-1.,r)+near(.7,.7,r)+near(-.7,.7,r)+near(.7,-.7,r)+near(-.7,-.7,r))*.125;}
void main(){vec4 p=texture2D(s,v);vec3 c=p.rgb;float a=p.a;
if(keyOn>.5){float d=distance(uv(c),uv(key)),e=range*.5+soft*.35+.004,n=1.-smoothstep(e,e*2.2,d);a*=smoothstep(range*.5,e,d);
if(key.g>=key.b&&key.g>=key.r)c.g-=max(c.g-mix(max(c.r,c.b),(c.r+c.b)*.5,n),0.)*spill;else if(key.b>=key.r)c.b-=max(c.b-mix(max(c.r,c.g),(c.r+c.g)*.5,n),0.)*spill;else c.r-=max(c.r-mix(max(c.g,c.b),(c.g+c.b)*.5,n),0.)*spill;}
if(abs(clarity)>.001)c+=(c-ring(.004)*.6-ring(.012)*.4)*clarity*1.5;
if(glow>.001){vec3 g=(ring(.014)+ring(.03)+ring(.055))/3.;c+=max(g-.42,0.)*glow*1.5+(g-c)*glow*.16;}
c=max(c,0.);c*=pow(2.,exposure*1.6);c*=vec3(1.+temperature*.24,1.+tint*-.14,1.-temperature*.24);
float l=dot(c,vec3(.2126,.7152,.0722));c+=shadows*.28*(1.-smoothstep(0.,.55,l))+highlights*.28*smoothstep(.45,1.,l);c=pow(max(c,0.),1./max(vec3(.2),1.+midtones*.7));
c=(c-.5)*(1.+contrast)+.5;l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.+saturation);
if(abs(vibrance)>.001){float w=clamp(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)),0.,1.);c=mix(vec3(l),c,1.+vibrance*(1.-w)*1.3);}
if(abs(hue)>.001){float h=hue*3.14159,k=cos(h),q=sin(h);vec3 u=vec3(.57735);c=c*k+cross(u,c)*q+u*dot(u,c)*(1.-k);}
c=mix(c,c*.78+.14,fade);
vec2 q=v-.5;c*=1.-vignette*smoothstep(.12,.62,dot(q,q)*1.6);
if(grain>.001){vec2 w=floor(v*vec2(ratio,1.)*620.);c+=(fract(sin(dot(w+seed,vec2(12.9898,78.233)))*43758.5453)-.5)*grain*.26*(1.-.6*l);}
c=clamp(c,0.,1.);gl_FragColor=vec4(c*a,a);}`;

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap | HTMLImageElement;

export class Grader {
  private canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext | null;
  private places = new Map<string, WebGLUniformLocation | null>();
  private program: WebGLProgram | null = null;

  constructor() {
    this.gl = this.canvas.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    this.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => this.start());
    this.start();
  }

  get works() {
    return Boolean(this.gl && this.program && !this.gl.isContextLost());
  }

  private start() {
    const gl = this.gl;
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    this.program = program;
    this.places.clear();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    gl.disable(gl.BLEND);
  }

  private at(name: string) {
    if (!this.places.has(name)) this.places.set(name, this.gl!.getUniformLocation(this.program!, name));
    return this.places.get(name)!;
  }

  run(source: Source, width: number, height: number, clip: Pick<Clip, 'grade' | 'look' | 'lookMix' | 'chroma'>, time = 0): CanvasImageSource {
    const gl = this.gl;
    if (!gl || !this.works) return source;
    const shrink = Math.min(1, 1920 / Math.max(width, height));
    const [w, h] = [Math.round(width * shrink), Math.round(height * shrink)];
    if (this.canvas.width !== w || this.canvas.height !== h) [this.canvas.width, this.canvas.height] = [w, h];
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const grade = mixGrade(clip.grade, clip.look, clip.lookMix);
    gl.uniform1f(this.at('ratio'), w / h);
    gl.uniform1f(this.at('seed'), Math.floor(time * 24) % 97);
    for (const name of NUMBERS) gl.uniform1f(this.at(name), grade[name]);
    for (const name of ['shadows', 'midtones', 'highlights'] as const) gl.uniform3f(this.at(name), ...wheelRgb(grade[name]));
    gl.uniform1f(this.at('keyOn'), clip.chroma ? 1 : 0);
    if (clip.chroma) {
      gl.uniform3f(this.at('key'), ...hexRgb(clip.chroma.color));
      gl.uniform1f(this.at('range'), clip.chroma.range);
      gl.uniform1f(this.at('soft'), clip.chroma.soft);
      gl.uniform1f(this.at('spill'), clip.chroma.spill);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}
