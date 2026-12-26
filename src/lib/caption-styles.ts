/* The caption styles: each one is a full look with its own face, finish and way of showing the spoken word.
   styleOf: Which ready style a caption wears, when its colours and size aside it is one of them.
   SAFE: Shares of the frame that each app covers with its own buttons and text: top, right, bottom, left.
   captionY: Where captions sit so that no app covers them: a vertical frame needs far more room below than a
   wide one. */
import { DEFAULT_TEXT, type TextProps } from './project.ts';

export type CaptionLook = Omit<TextProps, 'text'>;

const look = (values: Partial<CaptionLook>): CaptionLook => {
  const { text: _text, ...base } = DEFAULT_TEXT;
  return { ...base, style: 'plain', size: 0.075, motionIn: 'none', motionOut: 'none', accent: '#ffd166', ...values };
};

export const CAPTION_STYLES = {
  spotlight: look({ style: 'outline', words: 'highlight' }),
  loud: look({ style: 'outline', font: 'narrow', upper: true, size: 0.13, words: 'highlight', wide: 0.8 }),
  single: look({ style: 'outline', font: 'narrow', upper: true, size: 0.18, words: 'single' }),
  plate: look({ style: 'clean', words: 'bar', accent: '#ff5a4f' }),
  karaoke: look({ style: 'shadow', words: 'fill', size: 0.08, accent: '#5ce1c6' }),
  bounce: look({ style: 'outline', font: 'slant', words: 'pop', size: 0.09, accent: '#ff8a5c' }),
  marker: look({ style: 'marker', words: 'none', size: 0.07, accent: '#ffd166', color: '#c02a21' }),
  build: look({ style: 'title', words: 'appear', size: 0.095 }),
  whisper: look({ style: 'clean', words: 'dim', size: 0.062 }),
  documentary: look({ style: 'clean', font: 'serif', words: 'none', size: 0.052, wide: 0.72 }),
  minimal: look({ style: 'clean', words: 'none', size: 0.046, wide: 0.7 }),
  subtitle: look({ style: 'soft', words: 'none', size: 0.048, wide: 0.72 }),
  underline: look({ style: 'shadow', words: 'underline', size: 0.07, accent: '#ff5a4f' }),
  glow: look({ style: 'neon', words: 'highlight', size: 0.075, accent: '#37d6c0' }),
  typewriter: look({ style: 'soft', font: 'mono', words: 'type', size: 0.052, wide: 0.78 }),
  headline: look({ style: 'box', font: 'narrow', upper: true, words: 'none', size: 0.11, accent: '#ffffff', color: '#c02a21' }),
  editorial: look({ style: 'shadow', font: 'serif', words: 'fill', size: 0.078, accent: '#ffb199' }),
  sport: look({ style: 'marker', font: 'slant', upper: true, words: 'single', size: 0.12, accent: '#ff5a4f' }),
} satisfies Record<string, CaptionLook>;

export type CaptionStyleId = keyof typeof CAPTION_STYLES;
export const CAPTION_STYLE_IDS = Object.keys(CAPTION_STYLES) as CaptionStyleId[];

export function styleOf(props: TextProps): CaptionStyleId | null {
  return CAPTION_STYLE_IDS.find((id) => {
    const s = CAPTION_STYLES[id];
    return s.style === props.style && s.words === props.words && s.font === props.font && s.upper === props.upper;
  }) ?? null;
}

export const SAFE = { tiktok: [0.07, 0.13, 0.2, 0.03], reels: [0.12, 0.08, 0.2, 0.05], shorts: [0.1, 0.12, 0.18, 0.05] } as const;

export const captionY = (frame: { width: number; height: number }) => (frame.height > frame.width * 1.5 ? 0.7 : frame.height > frame.width ? 0.78 : 0.84);
