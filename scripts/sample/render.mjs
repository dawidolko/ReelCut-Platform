/*
 * Renders the sample scenes to public/sample (H.264 and VP9) with a headless Chromium and ffmpeg.
 * Usage: PLAYWRIGHT=/path/to/playwright-core/index.mjs CHROME=/path/to/chrome node scripts/sample/render.mjs [scene] [stills]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCENES, shader } from './scenes.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT);
const [only, stills] = process.argv.slice(2);
const FPS = 30;
const work = process.env.WORK ?? join(tmpdir(), 'reelcut-sample');
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const reuse = process.env.REUSE;
for (const id of only && only !== 'all' ? [only] : Object.keys(SCENES)) {
  const note = reuse ? 'ok' : await page.evaluate((source) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, source]]) {
      const part = gl.createShader(type);
      gl.shaderSource(part, text);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) return gl.getShaderInfoLog(part);
      gl.attachShader(program, part);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(gl.getUniformLocation(program, 'R'), 1280, 720);
    window.frame = (t) => {
      gl.uniform1f(gl.getUniformLocation(program, 'T'), t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
    };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return `ok ${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''}`;
  }, shader(id));
  console.log(id, note.slice(0, 300));
  if (!note.startsWith('ok')) continue;
  const folder = join(work, id);
  if (!reuse) rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const times = reuse ? [] : stills ? [0.5, 4.5] : Array.from({ length: SCENES[id].seconds * FPS }, (_, i) => i / FPS);
  for (const [i, t] of times.entries()) {
    writeFileSync(join(folder, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(await page.evaluate((time) => window.frame(time), t), 'base64'));
  }
  if (stills) continue;
  const input = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(folder, '%04d.jpg'), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'hqdn3d=3:2:5:4,scale=out_color_matrix=bt709:out_range=tv'];
  execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-g', '30', '-movflags', '+faststart', `public/sample/${id}.mp4`]);
  execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '46', '-b:v', '0', '-g', '30', '-row-mt', '1', `public/sample/${id}.webm`]);
}
await browser.close();
