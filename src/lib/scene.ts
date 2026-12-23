/* The sample clip, drawn and synthesised in code: a ride along the coast at golden hour with a spoken track. */
import type { Locale } from './project.ts';

export const SAMPLE_DURATION = 14;
export const SAMPLE_WIDTH = 1280;
export const SAMPLE_HEIGHT = 720;

export const SAMPLE_LINES: { start: number; end: number; text: Record<Locale, string> }[] = [
  { start: 0.4, end: 3.0, text: { en: 'Golden hour on the coast road', pl: 'Złota godzina nad samym morzem' } },
  { start: 4.3, end: 6.5, text: { en: 'We ride until the light goes', pl: 'Jedziemy, póki świeci słońce' } },
  { start: 8.1, end: 10.4, text: { en: 'Cut the pauses, keep the ride', pl: 'Wytnij pauzy, zostaw jazdę' } },
  { start: 11.6, end: 13.6, text: { en: 'Ready for your feed', pl: 'Gotowe do publikacji' } },
];

/** Where the rider is, 0..1 across the frame. The crop keyframes of the sample follow this. */
export function riderX(t: number): number {
  return 0.5 + 0.27 * Math.sin((t / SAMPLE_DURATION) * Math.PI * 2 - 0.7);
}

const TAU = Math.PI * 2;

function leg(ctx: CanvasRenderingContext2D, hipX: number, hipY: number, footX: number, footY: number) {
  // Two bones of equal length meeting at a knee that bends forward.
  const bone = 62;
  const dx = footX - hipX;
  const dy = footY - hipY;
  const d = Math.min(bone * 2 - 1, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx) - Math.acos(d / (2 * bone));
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(hipX + Math.cos(a) * bone, hipY + Math.sin(a) * bone);
  ctx.lineTo(footX, footY);
  ctx.stroke();
}

function rider(ctx: CanvasRenderingContext2D, x: number, t: number) {
  const ground = 652;
  const wheel = 60;
  const axle = ground - wheel;
  const spin = t * 7;
  ctx.save();
  ctx.translate(x, Math.sin(t * 9) * 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, ground + 3, 170, 10, 0, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const cx of [-100, 100]) {
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, axle, wheel, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20,13,10,0.75)';
    for (let i = 0; i < 8; i += 1) {
      const a = spin + (i * TAU) / 8;
      ctx.beginPath();
      ctx.moveTo(cx, axle);
      ctx.lineTo(cx + Math.cos(a) * wheel, axle + Math.sin(a) * wheel);
      ctx.stroke();
    }
  }

  const crank = { x: -8, y: axle + 6 };
  const pedal = (phase: number) => ({ x: crank.x + Math.cos(spin * 0.75 + phase) * 26, y: crank.y + Math.sin(spin * 0.75 + phase) * 26 });
  const far = pedal(Math.PI);
  const near = pedal(0);
  ctx.strokeStyle = '#2b1c16';
  ctx.lineWidth = 17;
  leg(ctx, -40, axle - 95, far.x, far.y);

  ctx.strokeStyle = '#ff5a36';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-100, axle);
  ctx.lineTo(crank.x, crank.y);
  ctx.lineTo(-42, axle - 80);
  ctx.lineTo(62, axle - 72);
  ctx.lineTo(crank.x, crank.y);
  ctx.moveTo(-100, axle);
  ctx.lineTo(-42, axle - 80);
  ctx.moveTo(100, axle);
  ctx.lineTo(58, axle - 100);
  ctx.lineTo(82, axle - 106);
  ctx.moveTo(-42, axle - 80);
  ctx.lineTo(-44, axle - 92);
  ctx.lineTo(-58, axle - 93);
  ctx.stroke();

  ctx.strokeStyle = '#140d0a';
  ctx.lineWidth = 19;
  leg(ctx, -40, axle - 95, near.x, near.y);
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.moveTo(-36, axle - 100);
  ctx.quadraticCurveTo(-6, axle - 158, 30, axle - 164);
  ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(24, axle - 158);
  ctx.lineTo(48, axle - 126);
  ctx.lineTo(80, axle - 108);
  ctx.stroke();
  ctx.fillStyle = '#140d0a';
  ctx.beginPath();
  ctx.arc(52, axle - 192, 24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffb224';
  ctx.beginPath();
  ctx.arc(50, axle - 196, 27, Math.PI * 0.95, Math.PI * 1.98);
  ctx.fill();
  // The low sun catches the back.
  ctx.strokeStyle = 'rgba(255,190,110,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-52, axle - 108);
  ctx.quadraticCurveTo(-22, axle - 176, 30, axle - 183);
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx: CanvasRenderingContext2D, width: number, height: number, t: number): void {
  ctx.save();
  ctx.scale(width / SAMPLE_WIDTH, height / SAMPLE_HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, 440);
  sky.addColorStop(0, '#1f3b3a');
  sky.addColorStop(0.5, '#8f5a45');
  sky.addColorStop(0.8, '#e07a45');
  sky.addColorStop(1, '#ffc266');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SAMPLE_WIDTH, 440);

  const glow = ctx.createRadialGradient(860, 370, 20, 860, 370, 330);
  glow.addColorStop(0, 'rgba(255,233,170,0.95)');
  glow.addColorStop(0.22, 'rgba(255,196,100,0.45)');
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SAMPLE_WIDTH, 440);
  ctx.fillStyle = '#ffedba';
  ctx.beginPath();
  ctx.arc(860, 370, 62, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,214,170,0.22)';
  for (const [x, y, w] of [[140, 90, 190], [520, 160, 140], [1020, 120, 220], [700, 240, 160]]) {
    ctx.beginPath();
    ctx.ellipse(((x + t * 9) % 1500) - 110, y, w, 13, 0, 0, TAU);
    ctx.ellipse(((x + t * 9) % 1500) - 60, y - 12, w * 0.5, 13, 0, 0, TAU);
    ctx.fill();
  }

  ctx.strokeStyle = '#3a211b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const x = ((300 + i * 61 + t * 34) % 1400) - 40;
    const y = 150 + i * 23 + Math.sin(t * 2 + i) * 9;
    const flap = Math.sin(t * 8 + i * 2) * 7;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - flap);
    ctx.quadraticCurveTo(x - 6, y - 6, x, y);
    ctx.quadraticCurveTo(x + 6, y - 6, x + 14, y - flap);
    ctx.stroke();
  }

  ctx.fillStyle = '#4b2a27';
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.bezierCurveTo(140, 300, 240, 380, 420, 430);
  ctx.lineTo(0, 436);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(980, 436);
  ctx.bezierCurveTo(1080, 390, 1180, 360, 1280, 372);
  ctx.lineTo(1280, 436);
  ctx.fill();
  ctx.fillStyle = '#f4e3c8';
  ctx.fillRect(1150, 300, 26, 78);
  ctx.fillStyle = '#ff5a36';
  ctx.fillRect(1150, 328, 26, 18);
  ctx.fillRect(1146, 286, 34, 14);
  const beam = ctx.createRadialGradient(1163, 292, 2, 1163, 292, 46);
  beam.addColorStop(0, `rgba(255,240,190,${0.5 + 0.5 * Math.sin(t * 3)})`);
  beam.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(1117, 246, 92, 92);

  const sea = ctx.createLinearGradient(0, 430, 0, 580);
  sea.addColorStop(0, '#c8774c');
  sea.addColorStop(0.18, '#3f5c56');
  sea.addColorStop(1, '#132a29');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 432, SAMPLE_WIDTH, 140);
  ctx.fillStyle = 'rgba(255,214,140,0.8)';
  for (let i = 0; i < 26; i += 1) {
    const depth = i / 26;
    const w = 14 + ((i * 47) % 70) * (0.4 + depth);
    const x = 860 + Math.sin(i * 12.9 + t * 1.6) * (30 + depth * 140) - w / 2;
    ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 2.4 + i));
    ctx.fillRect(x, 438 + depth * 118, w, 2.5);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#2a1f1b';
  ctx.fillRect(0, 566, SAMPLE_WIDTH, 154);
  ctx.fillStyle = '#d9a25a';
  ctx.fillRect(0, 566, SAMPLE_WIDTH, 4);
  ctx.strokeStyle = '#1a120f';
  ctx.lineWidth = 7;
  for (let x = -((t * 260) % 190); x < SAMPLE_WIDTH + 190; x += 190) {
    ctx.beginPath();
    ctx.moveTo(x, 570);
    ctx.lineTo(x, 522);
    ctx.stroke();
  }
  ctx.fillStyle = '#1a120f';
  ctx.fillRect(0, 524, SAMPLE_WIDTH, 6);
  ctx.fillStyle = '#e8cfa4';
  for (let x = -((t * 330) % 160); x < SAMPLE_WIDTH + 160; x += 160) ctx.fillRect(x, 686, 80, 7);

  rider(ctx, riderX(t) * SAMPLE_WIDTH, t);
  ctx.restore();
}

/** A voice-like track: one buzzy syllable burst per few letters, silence between the sentences. */
export function speechSamples(sampleRate: number, locale: Locale = 'en'): Float32Array {
  const out = new Float32Array(Math.round(SAMPLE_DURATION * sampleRate));
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < out.length; i += 1) out[i] = (random() - 0.5) * 0.004;
  for (const line of SAMPLE_LINES) {
    const syllables = Math.round(line.text[locale].length / 2.6);
    const length = (line.end - line.start) / syllables;
    for (let s = 0; s < syllables; s += 1) {
      const from = Math.round((line.start + s * length) * sampleRate);
      const count = Math.round(length * 0.86 * sampleRate);
      const pitch = 130 + random() * 70;
      const formant = 3 + Math.floor(random() * 4);
      const loud = 0.14 + random() * 0.14;
      for (let i = 0; i < count && from + i < out.length; i += 1) {
        const envelope = Math.sin((Math.PI * i) / count) ** 0.6;
        const phase = (TAU * pitch * i) / sampleRate;
        out[from + i] += loud * envelope * (Math.sin(phase) * 0.6 + Math.sin(phase * 2) * 0.3 + Math.sin(phase * formant) * 0.35);
      }
    }
  }
  return out;
}
