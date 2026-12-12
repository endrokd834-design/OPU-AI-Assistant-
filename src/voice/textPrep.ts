import type { EmotionName } from '../face/params.ts';
import type { OpuLang } from './langDetect.ts';

export interface SpokenChunk {
  text: string;
  pauseAfterMs: number;
}

export interface EmotionProsody {
  rate: number;
  pitch: number;
}

const BASE_PROSODY: Partial<Record<EmotionName, EmotionProsody>> = {
  neutral: { rate: 1.0, pitch: 1.0 },
  happy: { rate: 1.08, pitch: 1.08 },
  big_smile: { rate: 1.1, pitch: 1.1 },
  laughing: { rate: 1.14, pitch: 1.14 },
  giggle: { rate: 1.12, pitch: 1.12 },
  excited: { rate: 1.15, pitch: 1.12 },
  sad: { rate: 0.88, pitch: 0.92 },
  crying_soft: { rate: 0.84, pitch: 0.9 },
  tired: { rate: 0.85, pitch: 0.9 },
  sleepy: { rate: 0.82, pitch: 0.89 },
  angry: { rate: 1.05, pitch: 0.95 },
  annoyed: { rate: 1.02, pitch: 0.96 },
  shy: { rate: 0.92, pitch: 1.02 },
  embarrassed: { rate: 0.94, pitch: 1.04 },
  empathy: { rate: 0.92, pitch: 0.97 },
  thinking: { rate: 0.95, pitch: 1.0 },
  curious: { rate: 1.04, pitch: 1.05 },
  surprised: { rate: 1.12, pitch: 1.1 },
  shocked: { rate: 1.14, pitch: 1.12 },
  love: { rate: 0.96, pitch: 1.05 },
  proud: { rate: 1.03, pitch: 1.02 },
  smug: { rate: 0.98, pitch: 0.98 },
  wink: { rate: 1.06, pitch: 1.06 },
  tease: { rate: 1.07, pitch: 1.08 },
};

const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function englishIntToWords(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return EN_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r === 0 ? EN_TENS[t] : `${EN_TENS[t]} ${EN_ONES[r]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r === 0 ? `${EN_ONES[h]} hundred` : `${EN_ONES[h]} hundred ${englishIntToWords(r)}`;
  }
  // Natural year/4-digit reading (e.g. 2026 -> twenty twenty six)
  if (n >= 2000 && n <= 2099) {
    const hi = Math.floor(n / 100);
    const lo = n % 100;
    return lo === 0 ? 'two thousand' : `${englishIntToWords(hi)} ${englishIntToWords(lo)}`;
  }
  const th = Math.floor(n / 1000);
  const rem = n % 1000;
  return rem === 0 ? `${EN_ONES[th]} thousand` : `${EN_ONES[th]} thousand ${englishIntToWords(rem)}`;
}

const BN_NUM_WORDS: Record<number, string> = {
  0: 'শূন্য', 1: 'এক', 2: 'দুই', 3: 'তিন', 4: 'চার', 5: 'পাঁচ', 6: 'ছয়', 7: 'সাত', 8: 'আট', 9: 'নয়', 10: 'দশ',
  11: 'এগারো', 12: 'বারো', 15: 'পনেরো', 20: 'বিশ', 25: 'পঁচিশ', 30: 'ত্রিশ', 40: 'চল্লিশ', 50: 'পঞ্চাশ', 60: 'ষাট', 100: 'একশো',
};

/**
 * Cleans markdown, URLs, emojis, and expands numbers naturally for TTS engines.
 */
export function prepareSpokenText(raw: string, lang: OpuLang): string {
  let out = raw
    // Strip URLs
    .replace(/https?:\/\/\S+/gi, '')
    // Strip markdown formatting chars
    .replace(/[`*_~>#]/g, ' ')
    // Strip emojis & variation selectors
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (lang === 'en') {
    out = out.replace(/(\d+)%/g, '$1 percent');
    out = out.replace(/\b(\d{1,4})\b/g, (m) => {
      const val = Number(m);
      return Number.isInteger(val) && val <= 2099 ? englishIntToWords(val) : m;
    });
  } else {
    out = out.replace(/[০-৯]+/g, (m) => {
      const ascii = m
        .split('')
        .map((c) => BN_DIGITS[c] ?? c)
        .join('');
      const num = Number(ascii);
      return BN_NUM_WORDS[num] ?? ascii;
    });
    out = out.replace(/\b(\d{1,3})\b/g, (m) => BN_NUM_WORDS[Number(m)] ?? m);
    out = out.replace(/%/g, ' শতাংশ');
  }

  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Splits text into < 180 char chunks with natural punctuation pauses so Chrome Android TTS never stalls.
 */
export function splitSpeechChunks(text: string, maxLen = 176): SpokenChunk[] {
  const clean = text.trim();
  if (!clean) return [];

  const chunks: SpokenChunk[] = [];
  const rawTokens = clean.split(/([,.;!?।\n]+)/);
  let buf = '';

  const flush = (pauseMs: number) => {
    const trimmed = buf.trim();
    if (trimmed) {
      chunks.push({ text: trimmed, pauseAfterMs: pauseMs });
    }
    buf = '';
  };

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    if (!tok) continue;

    if (/^[,.;!?।\n]+$/.test(tok)) {
      buf += tok;
      let pauseMs = 200;
      if (tok.includes('\n')) pauseMs = 600;
      else if (tok.includes('?') || tok.includes('!')) pauseMs = 400;
      else if (tok.includes('.') || tok.includes('।')) pauseMs = 350;
      else if (tok.includes(',')) pauseMs = 200;

      if (buf.length > 48 || pauseMs >= 350) {
        flush(pauseMs);
      }
      continue;
    }

    if (buf.length + tok.length > maxLen) {
      flush(180);
    }

    if (tok.length > maxLen) {
      // Split overly long clause cleanly at word boundaries
      const words = tok.trim().split(/\s+/);
      for (const w of words) {
        if (buf.length + w.length + 1 > maxLen) {
          flush(140);
        }
        buf += (buf ? ' ' : '') + w;
      }
    } else {
      buf += tok;
    }
  }

  flush(300);
  return chunks;
}

/**
 * Computes prosody rate and pitch scaled by emotion intensity + +-3% organic jitter + AI speed clamped [0.8, 1.25].
 */
export function computeEmotionProsody(
  emotion: EmotionName,
  intensity = 0.7,
  aiSpeed = 1.0,
  jitterFactor = 0
): EmotionProsody {
  const base = BASE_PROSODY[emotion] ?? { rate: 1.0, pitch: 1.0 };
  const clampedInt = Math.max(0, Math.min(1, intensity));
  const clampedAi = Math.max(0.8, Math.min(1.25, aiSpeed));
  const clampedJitter = Math.max(-0.03, Math.min(0.03, jitterFactor));

  const emoRate = 1 + (base.rate - 1) * clampedInt;
  const emoPitch = 1 + (base.pitch - 1) * clampedInt;

  const rate = Math.max(0.72, Math.min(1.38, emoRate * clampedAi * (1 + clampedJitter)));
  const pitch = Math.max(0.8, Math.min(1.25, emoPitch * (1 + clampedJitter)));

  return {
    rate: Number(rate.toFixed(3)),
    pitch: Number(pitch.toFixed(3)),
  };
}
