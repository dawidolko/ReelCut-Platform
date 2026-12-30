/* Picture correction: ready-made looks, mixing a look with the user's own values, and the numbers the shader needs.
   LOOKS: x and y of a wheel point at a hue: right is orange-red, up is green-yellow, left is teal, down is
   blue.
   wheelRgb: A wheel point as red, green and blue offsets that add up to zero, plus the level. */
import { NEUTRAL, type Clip, type Grade, type Wheel } from './project.ts';

type Partially = Partial<Omit<Grade, 'shadows' | 'midtones' | 'highlights'>> & { shadows?: Partial<Wheel>; midtones?: Partial<Wheel>; highlights?: Partial<Wheel> };

export const LOOKS: Record<string, Partially> = {
  none: {},
  clean: { exposure: 0.08, contrast: 0.12, saturation: 0.1 },
  film: { contrast: 0.14, fade: 0.22, saturation: -0.08, temperature: 0.1, highlights: { x: 0.12, y: 0.06 }, shadows: { x: -0.1, y: 0.03 } },
  tealcoral: { contrast: 0.18, saturation: 0.08, shadows: { x: -0.34, y: -0.05 }, highlights: { x: 0.3, y: 0.05 } },
  dusk: { exposure: -0.1, contrast: 0.12, temperature: -0.28, shadows: { x: -0.12, y: -0.25 }, vignette: 0.35 },
  sunlit: { exposure: 0.12, temperature: 0.32, saturation: 0.12, highlights: { x: 0.14, y: 0.14 } },
  bleach: { contrast: 0.42, saturation: -0.52, highlights: { level: 0.06 } },
  matte: { fade: 0.4, contrast: -0.08, saturation: -0.18, midtones: { level: 0.05 } },
  mono: { saturation: -1, contrast: 0.2 },
  silver: { saturation: -1, contrast: 0.05, fade: 0.25, exposure: 0.08, vignette: 0.2 },
  forest: { saturation: -0.05, contrast: 0.1, shadows: { x: -0.1, y: 0.22 }, midtones: { y: 0.1 }, temperature: 0.06 },
  punch: { saturation: 0.45, contrast: 0.25 },
  cinema: { contrast: 0.16, clarity: 0.18, vibrance: 0.12, vignette: 0.22, grain: 0.12, shadows: { x: -0.24, y: -0.08 }, highlights: { x: 0.16, y: 0.06 } },
  crisp: { clarity: 0.5, vibrance: 0.25, contrast: 0.08 },
  summer: { vibrance: 0.4, temperature: 0.14, exposure: 0.08 },
  golden: { temperature: 0.26, glow: 0.3, vibrance: 0.1, highlights: { x: 0.18, y: 0.12 } },
  nordic: { temperature: -0.2, saturation: -0.22, clarity: 0.22, fade: 0.1, shadows: { x: -0.1, y: -0.12 } },
  pastel: { exposure: 0.1, contrast: -0.16, saturation: -0.12, fade: 0.16, glow: 0.18 },
  dream: { glow: 0.6, contrast: -0.06, fade: 0.1, temperature: 0.06 },
  neon: { saturation: 0.2, contrast: 0.2, glow: 0.35, shadows: { x: 0.02, y: -0.34 }, highlights: { x: 0.24, y: -0.12 } },
  retro: { fade: 0.3, grain: 0.45, temperature: 0.16, tint: -0.1, saturation: -0.12, vignette: 0.25 },
  noir: { saturation: -1, contrast: 0.48, clarity: 0.2, grain: 0.4, vignette: 0.45 },
};

export const NUMBERS = ['exposure', 'contrast', 'saturation', 'temperature', 'tint', 'fade', 'vignette', 'vibrance', 'hue', 'clarity', 'glow', 'grain'] as const;
const WHEELS = ['shadows', 'midtones', 'highlights'] as const;

export function mixGrade(own: Grade, look: string, amount: number): Grade {
  const add = LOOKS[look] ?? {};
  const out = { ...own };
  for (const name of NUMBERS) out[name] = own[name] + (add[name] ?? 0) * amount;
  for (const name of WHEELS) {
    const extra = add[name];
    out[name] = { x: own[name].x + (extra?.x ?? 0) * amount, y: own[name].y + (extra?.y ?? 0) * amount, level: own[name].level + (extra?.level ?? 0) * amount };
  }
  return out;
}

export function wheelRgb(wheel: Wheel): [number, number, number] {
  const angle = Math.atan2(wheel.y, wheel.x);
  const reach = Math.min(1, Math.hypot(wheel.x, wheel.y));
  const at = (hue: number) => Math.cos(angle - (hue * Math.PI) / 180) * reach;
  return [at(20) + wheel.level, at(120) + wheel.level, at(250) + wheel.level];
}

const isFlat = (grade: Grade) => NUMBERS.every((n) => Math.abs(grade[n]) < 1e-3) && WHEELS.every((n) => Math.abs(grade[n].x) + Math.abs(grade[n].y) + Math.abs(grade[n].level) < 1e-3);

export function needsShader(clip: Pick<Clip, 'grade' | 'look' | 'lookMix' | 'chroma'>): boolean {
  return Boolean(clip.chroma) || !isFlat(mixGrade(clip.grade, clip.look, clip.lookMix));
}

export const isNeutral = (clip: Clip) => clip.grade === NEUTRAL || isFlat(clip.grade);

export function hexRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
