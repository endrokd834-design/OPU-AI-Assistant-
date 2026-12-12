import type { OpuLang } from './langDetect.ts';

export interface SelectedVoices {
  bn: SpeechSynthesisVoice | null;
  en: SpeechSynthesisVoice | null;
  bnName: string | null;
  enName: string | null;
  hasBengaliVoice: boolean;
  allVoices: SpeechSynthesisVoice[];
}

const STORAGE_KEY_BN = 'opu_best_voice_bn';
const STORAGE_KEY_EN = 'opu_best_voice_en';

const FEMALE_KEYWORDS = [
  'female',
  'woman',
  'zira',
  'aria',
  'jenny',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'sonia',
  'libby',
  'natasha',
  'clara',
  'ava',
  'emma',
  'olivia',
  'neerja',
  'heera',
  'kalpana',
  'tanisha',
  'nabanita',
  'swara',
  'bashkar' /* negative handled below */,
  'natural',
  'neural',
  'google',
];

const MALE_OR_ROBOTIC_PENALTY = [
  'male',
  'david',
  'mark',
  'george',
  'daniel',
  'alex',
  'ravi',
  'hemant',
  'prabhat',
  'bashkar',
  'espeak',
  'robot',
  'compact',
  'fred',
  'junior',
];

function safeReadStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // Ignore storage quota / private-browsing failures
  }
}

export function scoreVoiceForLang(voice: SpeechSynthesisVoice, targetLang: OpuLang): number {
  const lang = (voice.lang || '').toLowerCase();
  const name = (voice.name || '').toLowerCase();

  let score = -1000;
  if (targetLang === 'bn') {
    if (lang === 'bn-bd') score = 120;
    else if (lang === 'bn-in') score = 105;
    else if (lang.startsWith('bn')) score = 95;
    else return -1000;
  } else {
    if (lang === 'en-us') score = 115;
    else if (lang === 'en-gb') score = 110;
    else if (lang === 'en-in') score = 102;
    else if (lang.startsWith('en')) score = 90;
    else return -1000;
  }

  for (const kw of FEMALE_KEYWORDS) {
    if (kw === 'bashkar') continue;
    if (name.includes(kw)) {
      score += kw === 'natural' || kw === 'neural' || kw === 'google' ? 28 : 40;
    }
  }

  for (const pen of MALE_OR_ROBOTIC_PENALTY) {
    if (name.includes(pen)) {
      score -= 85;
    }
  }

  if (voice.localService) {
    score += 12; // Works reliably offline
  }

  return score;
}

export function pickBestVoices(voices: SpeechSynthesisVoice[]): SelectedVoices {
  const cachedBn = safeReadStorage(STORAGE_KEY_BN);
  const cachedEn = safeReadStorage(STORAGE_KEY_EN);

  let bestBn: SpeechSynthesisVoice | null = null;
  let bestBnScore = -999;
  let bestEn: SpeechSynthesisVoice | null = null;
  let bestEnScore = -999;

  for (const v of voices) {
    const bnScore = scoreVoiceForLang(v, 'bn') + (cachedBn && v.name === cachedBn ? 5 : 0);
    if (bnScore > bestBnScore) {
      bestBnScore = bnScore;
      bestBn = v;
    }

    const enScore = scoreVoiceForLang(v, 'en') + (cachedEn && v.name === cachedEn ? 5 : 0);
    if (enScore > bestEnScore) {
      bestEnScore = enScore;
      bestEn = v;
    }
  }

  if (bestBn) safeWriteStorage(STORAGE_KEY_BN, bestBn.name);
  if (bestEn) safeWriteStorage(STORAGE_KEY_EN, bestEn.name);

  return {
    bn: bestBn,
    en: bestEn,
    bnName: bestBn?.name ?? null,
    enName: bestEn?.name ?? null,
    hasBengaliVoice: bestBn !== null,
    allVoices: voices,
  };
}

/**
 * Waits for browser speechSynthesis.getVoices() (listening to voiceschanged up to 2s).
 */
export function loadSpeechVoices(timeoutMs = 2000): Promise<SelectedVoices> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve({
      bn: null,
      en: null,
      bnName: null,
      enName: null,
      hasBengaliVoice: false,
      allVoices: [],
    });
  }

  const synth = window.speechSynthesis;
  const initial = synth.getVoices();
  if (initial.length > 0) {
    return Promise.resolve(pickBestVoices(initial));
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', onVoicesChanged);
      resolve(pickBestVoices(synth.getVoices()));
    };

    const onVoicesChanged = () => {
      const list = synth.getVoices();
      if (list.length > 0) {
        finish();
      }
    };

    synth.addEventListener('voiceschanged', onVoicesChanged);
    window.setTimeout(finish, timeoutMs);
  });
}
