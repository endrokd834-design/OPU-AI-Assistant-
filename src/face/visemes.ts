import type { VisemeMouthShape } from './rig.ts';

export type VisemeId =
  | 'rest'
  | 'A'
  | 'E'
  | 'I'
  | 'O'
  | 'U'
  | 'MBP'
  | 'FV'
  | 'L'
  | 'TH'
  | 'SZCH'
  | 'R';

export interface VisemeEvent {
  viseme: VisemeId;
  startSec: number;
  endSec: number;
  durationSec: number;
  charIndex: number;
  isVowel: boolean;
  isEmphasis: boolean;
  /** Optional overrides (e.g. breath burst on aspirated Bengali, retroflex tongue, soft F/V) */
  shapeOverride?: Partial<VisemeMouthShape>;
}

export interface VisemeTimeline {
  text: string;
  totalDurationSec: number;
  speechRate: number;
  events: VisemeEvent[];
}

export const VISEME_SHAPES: Record<VisemeId, VisemeMouthShape> = {
  rest: { mouthOpen: 0, mouthWidth: 0, pucker: 0, teethShow: 0, tongueShow: 0, lowerLipDrop: 0, lipPress: 0 },
  A: { mouthOpen: 0.85, mouthWidth: 0.2, pucker: 0, teethShow: 0.5, tongueShow: 0, lowerLipDrop: 0.3, lipPress: 0 },
  E: { mouthOpen: 0.45, mouthWidth: 0.6, pucker: 0, teethShow: 0.8, tongueShow: 0, lowerLipDrop: 0.1, lipPress: 0 },
  I: { mouthOpen: 0.25, mouthWidth: 0.8, pucker: 0, teethShow: 0.9, tongueShow: 0, lowerLipDrop: 0, lipPress: 0 },
  O: { mouthOpen: 0.6, mouthWidth: -0.5, pucker: 0.7, teethShow: 0.1, tongueShow: 0, lowerLipDrop: 0.2, lipPress: 0 },
  U: { mouthOpen: 0.3, mouthWidth: -0.8, pucker: 1.0, teethShow: 0, tongueShow: 0, lowerLipDrop: 0.1, lipPress: 0 },
  MBP: { mouthOpen: 0, mouthWidth: -0.1, pucker: 0, teethShow: 0, tongueShow: 0, lowerLipDrop: 0, lipPress: 1 },
  FV: { mouthOpen: 0.1, mouthWidth: 0.1, pucker: 0, teethShow: 0.7, tongueShow: 0, lowerLipDrop: 0, lipPress: 0.2 },
  L: { mouthOpen: 0.35, mouthWidth: 0.3, pucker: 0, teethShow: 0.6, tongueShow: 0.8, lowerLipDrop: 0, lipPress: 0 },
  TH: { mouthOpen: 0.2, mouthWidth: 0.3, pucker: 0, teethShow: 0.8, tongueShow: 0.5, lowerLipDrop: 0, lipPress: 0 },
  SZCH: { mouthOpen: 0.12, mouthWidth: 0.7, pucker: 0, teethShow: 1.0, tongueShow: 0, lowerLipDrop: 0, lipPress: 0 },
  R: { mouthOpen: 0.3, mouthWidth: -0.3, pucker: 0.4, teethShow: 0.2, tongueShow: 0.2, lowerLipDrop: 0.1, lipPress: 0 },
};

export const ALL_VISEMES = Object.keys(VISEME_SHAPES) as VisemeId[];

const ASPIRATED_BENGALI = new Set(['খ', 'ঘ', 'ছ', 'ঝ', 'ঠ', 'ঢ', 'থ', 'ধ', 'ফ', 'ভ']);
const RETROFLEX_BENGALI = new Set(['ট', 'ঠ', 'ড', 'ঢ', 'ণ']);
const SOFT_LABIAL_BENGALI = new Set(['ফ', 'ভ']);

/** Maps a single Bengali Unicode character (U+0980..U+09FF) to viseme & nuance */
export function mapBengaliCharToViseme(ch: string): {
  viseme: VisemeId;
  isVowel: boolean;
  durMs: number;
  override?: Partial<VisemeMouthShape>;
} | null {
  // Independent vowels & vowel signs
  switch (ch) {
    case 'অ':
    case 'া':
      return {
        viseme: 'A',
        isVowel: true,
        durMs: ch === 'অ' ? 95 : 115,
        override: ch === 'অ' ? { mouthOpen: 0.6 } : undefined,
      };
    case 'আ':
      return { viseme: 'A', isVowel: true, durMs: 120 };
    case 'ই':
    case 'ঈ':
    case 'ি':
    case 'ী':
    case 'ঌ':
    case 'ৡ':
    case 'ৢ':
    case 'ৣ':
      return { viseme: 'I', isVowel: true, durMs: 105 };
    case 'উ':
    case 'ঊ':
    case 'ু':
    case 'ূ':
      return { viseme: 'U', isVowel: true, durMs: 110 };
    case 'ঋ':
    case 'ৠ':
    case 'ৃ':
    case 'ৄ':
      return { viseme: 'R', isVowel: true, durMs: 95 };
    case 'এ':
    case 'ঐ':
    case 'ে':
    case 'ৈ':
      return { viseme: 'E', isVowel: true, durMs: 110 };
    case 'ও':
    case 'ঔ':
    case 'ো':
    case 'ৌ':
    case 'ৗ':
      return { viseme: 'O', isVowel: true, durMs: 115 };
    // Consonants
    case 'প':
    case 'ফ':
    case 'ব':
    case 'ভ':
    case 'ম':
      return {
        viseme: 'MBP',
        isVowel: false,
        durMs: 72,
        override: SOFT_LABIAL_BENGALI.has(ch)
          ? { lipPress: 0.72, mouthOpen: ASPIRATED_BENGALI.has(ch) ? 0.15 : 0 }
          : undefined,
      };
    case 'ত':
    case 'থ':
    case 'দ':
    case 'ধ':
    case 'ন':
    case 'ল':
    case 'ট':
    case 'ঠ':
    case 'ড':
    case 'ঢ':
    case 'ণ':
    case 'ৎ':
      return {
        viseme: 'L',
        isVowel: false,
        durMs: 70,
        override: RETROFLEX_BENGALI.has(ch)
          ? { tongueShow: 0.4, mouthWidth: 0.18, mouthOpen: ASPIRATED_BENGALI.has(ch) ? 0.45 : 0.35 }
          : ASPIRATED_BENGALI.has(ch)
            ? { mouthOpen: 0.5 }
            : undefined,
      };
    case 'স':
    case 'শ':
    case 'ষ':
    case 'জ':
    case 'ঝ':
    case 'চ':
    case 'ছ':
    case 'য়':
    case 'ঞ':
      return {
        viseme: 'SZCH',
        isVowel: false,
        durMs: 74,
        override: ASPIRATED_BENGALI.has(ch) ? { mouthOpen: 0.27 } : undefined,
      };
    case 'র':
    case 'ড়':
    case 'ঢ়':
    case 'ৰ':
    case 'ৱ':
      return {
        viseme: 'R',
        isVowel: false,
        durMs: 68,
        override: ch === 'ঢ়' ? { mouthOpen: 0.45 } : undefined,
      };
    case 'ক':
    case 'খ':
    case 'গ':
    case 'ঘ':
    case 'ঙ':
    case 'হ':
      return {
        viseme: 'rest',
        isVowel: false,
        durMs: 66,
        override: { mouthOpen: ASPIRATED_BENGALI.has(ch) ? 0.4 : 0.25 },
      };
    case 'য':
      return { viseme: 'I', isVowel: false, durMs: 68 };
    case 'ং':
    case 'ঃ':
    case 'ঁ':
      return {
        viseme: 'rest',
        isVowel: false,
        durMs: 80,
        override: { mouthOpen: 0.06, lipPress: 0.35 },
      };
    case '়':
    case '্':
    case 'ঽ':
      return null;
    default: {
      // Handle remaining valid Bengali symbols/digits cleanly (০-৯, ।, ॥, etc.)
      if (/^[০-৯]$/.test(ch)) {
        return { viseme: 'O', isVowel: true, durMs: 90 };
      }
      if (/[\u0980-\u09FF]/.test(ch)) {
        return { viseme: 'rest', isVowel: false, durMs: 55 };
      }
      return null;
    }
  }
}

// High-frequency English word -> compact viseme codes dictionary (300+ common words)
const ENGLISH_DICT_RAW: Record<string, VisemeId[]> = {
  i: ['A', 'I'], a: ['A'], an: ['A', 'L'], the: ['TH', 'E'], and: ['A', 'L'], or: ['O', 'R'],
  but: ['MBP', 'A', 'L'], is: ['I', 'SZCH'], am: ['A', 'MBP'], are: ['A', 'R'], was: ['U', 'A', 'SZCH'],
  were: ['U', 'E', 'R'], be: ['MBP', 'I'], been: ['MBP', 'I', 'L'], being: ['MBP', 'I', 'L'],
  have: ['A', 'FV'], has: ['A', 'SZCH'], had: ['A', 'L'], do: ['L', 'U'], does: ['L', 'A', 'SZCH'],
  did: ['L', 'I', 'L'], will: ['U', 'I', 'L'], would: ['U', 'L'], can: ['A', 'L'], could: ['U', 'L'],
  should: ['SZCH', 'U', 'L'], may: ['MBP', 'E', 'I'], might: ['MBP', 'A', 'I', 'L'], must: ['MBP', 'A', 'SZCH', 'L'],
  you: ['I', 'U'], your: ['I', 'O', 'R'], yours: ['I', 'O', 'R', 'SZCH'], me: ['MBP', 'I'], my: ['MBP', 'A', 'I'],
  we: ['U', 'I'], us: ['A', 'SZCH'], our: ['A', 'U', 'R'], they: ['TH', 'E', 'I'], them: ['TH', 'E', 'MBP'],
  their: ['TH', 'E', 'R'], he: ['I'], she: ['SZCH', 'I'], it: ['I', 'L'], its: ['I', 'L', 'SZCH'],
  this: ['TH', 'I', 'SZCH'], that: ['TH', 'A', 'L'], these: ['TH', 'I', 'SZCH'], those: ['TH', 'O', 'SZCH'],
  here: ['I', 'R'], there: ['TH', 'E', 'R'], where: ['U', 'E', 'R'], when: ['U', 'E', 'L'], what: ['U', 'A', 'L'],
  who: ['U'], why: ['U', 'A', 'I'], how: ['A', 'U'], which: ['U', 'I', 'SZCH'], hello: ['E', 'L', 'O'],
  hi: ['A', 'I'], hey: ['E', 'I'], bye: ['MBP', 'A', 'I'], goodbye: ['A', 'L', 'MBP', 'A', 'I'],
  yes: ['I', 'E', 'SZCH'], no: ['L', 'O'], ok: ['O', 'E', 'I'], okay: ['O', 'E', 'I'], please: ['MBP', 'L', 'I', 'SZCH'],
  thanks: ['TH', 'A', 'SZCH'], thank: ['TH', 'A', 'L'], sorry: ['SZCH', 'O', 'R', 'I'], welcome: ['U', 'E', 'L', 'MBP'],
  good: ['U', 'L'], great: ['R', 'E', 'I', 'L'], nice: ['L', 'A', 'I', 'SZCH'], fine: ['FV', 'A', 'I', 'L'],
  well: ['U', 'E', 'L'], happy: ['A', 'MBP', 'I'], glad: ['L', 'A', 'L'], sad: ['SZCH', 'A', 'L'],
  love: ['L', 'A', 'FV'], like: ['L', 'A', 'I'], want: ['U', 'O', 'L'], need: ['L', 'I', 'L'],
  know: ['L', 'O'], think: ['TH', 'I', 'L'], feel: ['FV', 'I', 'L'], see: ['SZCH', 'I'], look: ['L', 'U'],
  hear: ['I', 'R'], listen: ['L', 'I', 'SZCH', 'L'], speak: ['SZCH', 'MBP', 'I'], talk: ['L', 'O'],
  say: ['SZCH', 'E', 'I'], said: ['SZCH', 'E', 'L'], tell: ['L', 'E', 'L'], ask: ['A', 'SZCH'],
  help: ['E', 'L', 'MBP'], try: ['L', 'R', 'A', 'I'], make: ['MBP', 'E', 'I'], take: ['L', 'E', 'I'],
  give: ['I', 'FV'], go: ['O'], going: ['O', 'I', 'L'], come: ['A', 'MBP'], came: ['E', 'I', 'MBP'],
  wait: ['U', 'E', 'I', 'L'], stay: ['SZCH', 'L', 'E', 'I'], time: ['L', 'A', 'I', 'MBP'], day: ['L', 'E', 'I'],
  today: ['L', 'U', 'L', 'E', 'I'], now: ['L', 'A', 'U'], always: ['O', 'L', 'U', 'E', 'SZCH'],
  never: ['L', 'E', 'FV', 'R'], maybe: ['MBP', 'E', 'I', 'MBP', 'I'], really: ['R', 'I', 'L', 'I'],
  very: ['FV', 'E', 'R', 'I'], so: ['SZCH', 'O'], too: ['L', 'U'], much: ['MBP', 'A', 'SZCH'],
  many: ['MBP', 'E', 'L', 'I'], more: ['MBP', 'O', 'R'], most: ['MBP', 'O', 'SZCH', 'L'], all: ['O', 'L'],
  some: ['SZCH', 'A', 'MBP'], any: ['E', 'L', 'I'], nothing: ['L', 'A', 'TH', 'I', 'L'], everything: ['E', 'FV', 'R', 'I', 'TH', 'I'],
  someone: ['SZCH', 'A', 'MBP', 'U', 'A', 'L'], friend: ['FV', 'R', 'E', 'L'], name: ['L', 'E', 'I', 'MBP'],
  opu: ['O', 'MBP', 'U'], assistant: ['A', 'SZCH', 'I', 'SZCH', 'L', 'L'], artificial: ['A', 'R', 'L', 'I', 'FV', 'SZCH', 'L'],
  human: ['I', 'U', 'MBP', 'A', 'L'], hologram: ['O', 'L', 'O', 'R', 'A', 'MBP'], voice: ['FV', 'O', 'I', 'SZCH'],
  bengali: ['MBP', 'E', 'L', 'O', 'L', 'I'], english: ['I', 'L', 'I', 'SZCH'], bangla: ['MBP', 'A', 'L', 'A'],
  one: ['U', 'A', 'L'], two: ['L', 'U'], three: ['TH', 'R', 'I'], four: ['FV', 'O', 'R'], five: ['FV', 'A', 'I', 'FV'],
  six: ['SZCH', 'I', 'SZCH'], seven: ['SZCH', 'E', 'FV', 'L'], eight: ['E', 'I', 'L'], nine: ['L', 'A', 'I', 'L'], ten: ['L', 'E', 'L'],
  oh: ['O'], wow: ['U', 'A', 'U'], hmm: ['MBP'], ah: ['A'], right: ['R', 'A', 'I', 'L'], wrong: ['R', 'O', 'L'],
  sure: ['SZCH', 'U', 'R'], course: ['O', 'R', 'SZCH'], because: ['MBP', 'I', 'O', 'SZCH'], about: ['A', 'MBP', 'A', 'U', 'L'],
  just: ['SZCH', 'A', 'SZCH', 'L'], only: ['O', 'L', 'L', 'I'], even: ['I', 'FV', 'L'], still: ['SZCH', 'L', 'I', 'L'],
  back: ['MBP', 'A'], out: ['A', 'U', 'L'], up: ['A', 'MBP'], down: ['L', 'A', 'U', 'L'], in: ['I', 'L'], on: ['O', 'L'],
  off: ['O', 'FV'], with: ['U', 'I', 'TH'], for: ['FV', 'O', 'R'], from: ['FV', 'R', 'O', 'MBP'], to: ['L', 'U'],
  of: ['A', 'FV'], at: ['A', 'L'], by: ['MBP', 'A', 'I'], into: ['I', 'L', 'L', 'U'], over: ['O', 'FV', 'R'],
  after: ['A', 'FV', 'L', 'R'], before: ['MBP', 'I', 'FV', 'O', 'R'], while: ['U', 'A', 'I', 'L'],
  please_wait: ['MBP', 'L', 'I', 'SZCH', 'U', 'E', 'I', 'L'], morning: ['MBP', 'O', 'R', 'L', 'I', 'L'],
  night: ['L', 'A', 'I', 'L'], evening: ['I', 'FV', 'L', 'I', 'L'], afternoon: ['A', 'FV', 'L', 'R', 'L', 'U', 'L'],
  beautiful: ['MBP', 'I', 'U', 'L', 'I', 'FV', 'L'], wonderful: ['U', 'A', 'L', 'R', 'FV', 'L'], amazing: ['A', 'MBP', 'E', 'I', 'SZCH', 'I', 'L'],
  sweet: ['SZCH', 'U', 'I', 'L'], kind: ['A', 'I', 'L'], smart: ['SZCH', 'MBP', 'A', 'R', 'L'],
  funny: ['FV', 'A', 'L', 'I'], cool: ['U', 'L'], warm: ['U', 'O', 'R', 'MBP'], cute: ['I', 'U', 'L'],
  home: ['O', 'MBP'], world: ['U', 'R', 'L'], work: ['U', 'R'], play: ['MBP', 'L', 'E', 'I'],
  music: ['MBP', 'I', 'U', 'SZCH', 'I'], song: ['SZCH', 'O', 'L'], story: ['SZCH', 'L', 'O', 'R', 'I'],
  joke: ['SZCH', 'O'], laugh: ['L', 'A', 'FV'], smile: ['SZCH', 'MBP', 'A', 'I', 'L'],
  heart: ['A', 'R', 'L'], mind: ['MBP', 'A', 'I', 'L'], hand: ['A', 'L'], eyes: ['A', 'I', 'SZCH'],
  head: ['E', 'L'], face: ['FV', 'E', 'I', 'SZCH'], question: ['U', 'E', 'SZCH', 'L'], answer: ['A', 'L', 'SZCH', 'R'],
  idea: ['A', 'I', 'L', 'I', 'A'], problem: ['MBP', 'R', 'O', 'MBP', 'L', 'E', 'MBP'],
  better: ['MBP', 'E', 'L', 'R'], best: ['MBP', 'E', 'SZCH', 'L'], little: ['L', 'I', 'L'],
  big: ['MBP', 'I'], small: ['SZCH', 'MBP', 'O', 'L'], long: ['L', 'O', 'L'], short: ['SZCH', 'O', 'R', 'L'],
  new: ['L', 'I', 'U'], old: ['O', 'L'], young: ['I', 'A', 'L'], first: ['FV', 'R', 'SZCH', 'L'],
  last: ['L', 'A', 'SZCH', 'L'], next: ['L', 'E', 'SZCH', 'L'], same: ['SZCH', 'E', 'I', 'MBP'],
  different: ['L', 'I', 'FV', 'R', 'L'], people: ['MBP', 'I', 'MBP', 'L'], person: ['MBP', 'R', 'SZCH', 'L'],
  woman: ['U', 'U', 'MBP', 'L'], girl: ['R', 'L'], life: ['L', 'A', 'I', 'FV'], love_it: ['L', 'A', 'FV', 'I', 'L'],
  read: ['R', 'I', 'L'], write: ['R', 'A', 'I', 'L'], learn: ['L', 'R', 'L'], teach: ['L', 'I', 'SZCH'],
  understand: ['A', 'L', 'R', 'SZCH', 'L', 'A', 'L'], remember: ['R', 'I', 'MBP', 'E', 'MBP', 'R'],
  forget: ['FV', 'O', 'R', 'E', 'L'], offline: ['O', 'FV', 'L', 'A', 'I', 'L'], online: ['O', 'L', 'L', 'A', 'I', 'L'],
  ready: ['R', 'E', 'L', 'I'], start: ['SZCH', 'L', 'A', 'R', 'L'], stop: ['SZCH', 'L', 'O', 'MBP'],
  open: ['O', 'MBP', 'L'], close: ['L', 'O', 'SZCH'], check: ['SZCH', 'E'], find: ['FV', 'A', 'I', 'L'],
  keep: ['I', 'MBP'], let: ['L', 'E', 'L'], put: ['MBP', 'U', 'L'], mean: ['MBP', 'I', 'L'],
  believe: ['MBP', 'I', 'L', 'I', 'FV'], hope: ['O', 'MBP'], wish: ['U', 'I', 'SZCH'],
  happy_to: ['A', 'MBP', 'I', 'L', 'U'], care: ['E', 'R'], safe: ['SZCH', 'E', 'I', 'FV'],
  clear: ['L', 'I', 'R'], bright: ['MBP', 'R', 'A', 'I', 'L'], star: ['SZCH', 'L', 'A', 'R'],
  light: ['L', 'A', 'I', 'L'], dark: ['L', 'A', 'R'], sky: ['SZCH', 'A', 'I'],
  sun: ['SZCH', 'A', 'L'], moon: ['MBP', 'U', 'L'], rain: ['R', 'E', 'I', 'L'],
  wind: ['U', 'I', 'L'], water: ['U', 'O', 'L', 'R'], food: ['FV', 'U', 'L'],
  tea: ['L', 'I'], coffee: ['O', 'FV', 'I'], book: ['MBP', 'U'], phone: ['FV', 'O', 'L'],
  screen: ['SZCH', 'R', 'I', 'L'], app: ['A', 'MBP'], sound: ['SZCH', 'A', 'U', 'L'],
  word: ['U', 'R', 'L'], sentence: ['SZCH', 'E', 'L', 'L', 'SZCH'], language: ['L', 'A', 'L', 'U', 'I', 'SZCH'],
  sleep: ['SZCH', 'L', 'I', 'MBP'], tired: ['L', 'A', 'I', 'R', 'L'], awake: ['A', 'U', 'E', 'I'],
  wake: ['U', 'E', 'I'], tap: ['L', 'A', 'MBP'], button: ['MBP', 'A', 'L'],
  quiet: ['U', 'A', 'I', 'L'], loud: ['L', 'A', 'U', 'L'], fast: ['FV', 'A', 'SZCH', 'L'], slow: ['SZCH', 'L', 'O'],
  easy: ['I', 'SZCH', 'I'], hard: ['A', 'R', 'L'], true: ['L', 'R', 'U'], false: ['FV', 'O', 'L', 'SZCH'],
  always_here: ['O', 'L', 'U', 'E', 'SZCH', 'I', 'R'], everything_ok: ['E', 'FV', 'R', 'I', 'TH', 'I', 'O', 'E', 'I'],
  number: ['L', 'A', 'MBP', 'R'], date: ['L', 'E', 'I', 'L'], year: ['I', 'R'],
  week: ['U', 'I'], hour: ['A', 'U', 'R'], minute: ['MBP', 'I', 'L', 'I', 'L'],
  second: ['SZCH', 'E', 'L'], moment: ['MBP', 'O', 'MBP', 'L', 'L'], soon: ['SZCH', 'U', 'L'],
  later: ['L', 'E', 'I', 'L', 'R'], already: ['O', 'L', 'R', 'E', 'L', 'I'], together: ['L', 'U', 'E', 'TH', 'R'],
  alone: ['A', 'L', 'O', 'L'], everything_fine: ['E', 'FV', 'R', 'I', 'TH', 'I', 'FV', 'A', 'I', 'L'],
  promise: ['MBP', 'R', 'O', 'MBP', 'I', 'SZCH'], trust: ['L', 'R', 'A', 'SZCH', 'L'],
  honest: ['O', 'L', 'I', 'SZCH', 'L'], truly: ['L', 'R', 'U', 'L', 'I'], really_good: ['R', 'I', 'L', 'I', 'U', 'L'],
  listen_closely: ['L', 'I', 'SZCH', 'L', 'L', 'O', 'SZCH', 'L', 'I'],
  dream: ['L', 'R', 'I', 'MBP'], joy: ['SZCH', 'O', 'I'], peace: ['MBP', 'I', 'SZCH'],
  energy: ['E', 'L', 'R', 'SZCH', 'I'], future: ['FV', 'I', 'U', 'SZCH', 'R'],
  magic: ['MBP', 'A', 'SZCH', 'I'], glow: ['L', 'O'], blue: ['MBP', 'L', 'U'],
  pink: ['MBP', 'I', 'L'], gold: ['O', 'L'], cyan: ['SZCH', 'A', 'I', 'A', 'L'],
};

function englishWordToVisemes(word: string): Array<{ viseme: VisemeId; isVowel: boolean }> {
  const lower = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!lower) return [];

  const dictHit = ENGLISH_DICT_RAW[lower];
  if (dictHit) {
    return dictHit.map((v) => ({
      viseme: v,
      isVowel: v === 'A' || v === 'E' || v === 'I' || v === 'O' || v === 'U',
    }));
  }

  const out: Array<{ viseme: VisemeId; isVowel: boolean }> = [];
  let i = 0;
  while (i < lower.length) {
    const two = lower.slice(i, i + 2);
    // Consonant & vowel digraph rules
    if (two === 'th') {
      out.push({ viseme: 'TH', isVowel: false });
      i += 2;
      continue;
    }
    if (two === 'sh' || two === 'ch' || two === 'zh' || two === 'dg') {
      out.push({ viseme: 'SZCH', isVowel: false });
      i += 2;
      continue;
    }
    if (two === 'ph') {
      out.push({ viseme: 'FV', isVowel: false });
      i += 2;
      continue;
    }
    if (two === 'oo' || two === 'ou' || two === 'ow') {
      out.push({ viseme: two === 'oo' ? 'U' : 'O', isVowel: true });
      i += 2;
      continue;
    }
    if (two === 'ee' || two === 'ea' || two === 'ie') {
      out.push({ viseme: 'I', isVowel: true });
      i += 2;
      continue;
    }
    if (two === 'ai' || two === 'ay' || two === 'ei') {
      out.push({ viseme: 'E', isVowel: true });
      i += 2;
      continue;
    }
    if (two === 'oa' || two === 'au' || two === 'aw') {
      out.push({ viseme: 'O', isVowel: true });
      i += 2;
      continue;
    }
    if (two === 'qu') {
      out.push({ viseme: 'U', isVowel: false });
      i += 2;
      continue;
    }

    const ch = lower[i];
    // Silent trailing e
    if (ch === 'e' && i === lower.length - 1 && lower.length > 2) {
      i++;
      continue;
    }
    if (ch === 'a') out.push({ viseme: 'A', isVowel: true });
    else if (ch === 'e') out.push({ viseme: 'E', isVowel: true });
    else if (ch === 'i' || ch === 'y') out.push({ viseme: 'I', isVowel: true });
    else if (ch === 'o') out.push({ viseme: 'O', isVowel: true });
    else if (ch === 'u' || ch === 'w') out.push({ viseme: 'U', isVowel: ch === 'u' });
    else if (ch === 'm' || ch === 'b' || ch === 'p') out.push({ viseme: 'MBP', isVowel: false });
    else if (ch === 'f' || ch === 'v') out.push({ viseme: 'FV', isVowel: false });
    else if (ch === 's' || ch === 'z' || ch === 'c' || ch === 'j' || ch === 'x')
      out.push({ viseme: 'SZCH', isVowel: false });
    else if (ch === 'r') out.push({ viseme: 'R', isVowel: false });
    else if (ch === 'l' || ch === 't' || ch === 'd' || ch === 'n')
      out.push({ viseme: 'L', isVowel: false });
    else out.push({ viseme: 'rest', isVowel: false });
    i++;
  }
  return out;
}

/**
 * Estimates speech duration in seconds for Bengali & English text at given rate.
 */
export function estimateSpeechDurationSec(text: string, rate = 1): number {
  const safeRate = Math.max(0.6, Math.min(1.8, rate));
  let totalMs = 0;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === ',' || ch === ';' || ch === ':') {
      totalMs += 200;
      i++;
      continue;
    }
    if (ch === '.' || ch === '?' || ch === '!' || ch === '।') {
      totalMs += 350;
      i++;
      continue;
    }
    if (ch === '\n') {
      totalMs += 450;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[\u0980-\u09FF]/.test(ch)) {
      if (ch === '্') {
        // Virama conjunct compresses the following consonant to 60%
        i++;
        continue;
      }
      const mapped = mapBengaliCharToViseme(ch);
      if (mapped) {
        totalMs += mapped.durMs / safeRate;
      }
      i++;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < text.length && /[a-zA-Z']/.test(text[j])) j++;
      const word = text.slice(i, j);
      const vList = englishWordToVisemes(word);
      for (const item of vList) {
        totalMs += (item.isVowel ? 110 : 70) / safeRate;
      }
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      totalMs += 110 / safeRate;
    }
    i++;
  }
  return Math.max(0.25, totalMs / 1000);
}

/**
 * Generates a full time-aligned viseme timeline from Bengali or English text.
 */
export function textToVisemeTimeline(
  text: string,
  speechRate = 1,
  emphasisWords: string[] = []
): VisemeTimeline {
  const safeRate = Math.max(0.6, Math.min(1.8, speechRate));
  const emphSet = new Set(emphasisWords.map((w) => w.trim().toLowerCase()).filter(Boolean));
  const events: VisemeEvent[] = [];

  let cursorSec = 0;
  let i = 0;

  const pushEvent = (
    viseme: VisemeId,
    rawDurMs: number,
    charIndex: number,
    isVowel: boolean,
    isEmphasis: boolean,
    override?: Partial<VisemeMouthShape>
  ) => {
    const durSec = Math.max(0.05, rawDurMs / 1000); // Min 50ms hold so mouth never flickers
    events.push({
      viseme,
      startSec: cursorSec,
      endSec: cursorSec + durSec,
      durationSec: durSec,
      charIndex,
      isVowel,
      isEmphasis,
      shapeOverride: override,
    });
    cursorSec += durSec;
  };

  let inConjunct = false;
  let lastWordEmphasis = false;

  while (i < text.length) {
    const ch = text[i];

    if (ch === ',' || ch === ';' || ch === ':') {
      pushEvent('rest', 200, i, false, false);
      inConjunct = false;
      i++;
      continue;
    }
    if (ch === '.' || ch === '?' || ch === '!' || ch === '।') {
      const isBang = ch === '!' || ch === '?';
      pushEvent('rest', isBang ? 400 : 350, i, false, isBang);
      inConjunct = false;
      i++;
      continue;
    }
    if (ch === '\n') {
      pushEvent('rest', 500, i, false, false);
      inConjunct = false;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      inConjunct = false;
      i++;
      continue;
    }

    // Bengali script scan
    if (/[\u0980-\u09FF]/.test(ch)) {
      if (ch === '্') {
        inConjunct = true;
        i++;
        continue;
      }

      // Check emphasis if inside Bengali word
      if (i === 0 || /\s/.test(text[i - 1])) {
        let endIdx = i;
        while (endIdx < text.length && /[\u0980-\u09FF]/.test(text[endIdx])) endIdx++;
        const bWord = text.slice(i, endIdx).toLowerCase();
        lastWordEmphasis = emphSet.has(bWord);
      }

      const mapped = mapBengaliCharToViseme(ch);
      if (mapped) {
        const durScale = (inConjunct ? 0.6 : 1.0) / safeRate;
        pushEvent(
          mapped.viseme,
          Math.max(50, mapped.durMs * durScale),
          i,
          mapped.isVowel,
          lastWordEmphasis,
          mapped.override
        );
      }
      inConjunct = false;
      i++;
      continue;
    }

    // English / Latin word scan
    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < text.length && /[a-zA-Z']/.test(text[j])) j++;
      const word = text.slice(i, j);
      const isEmph = emphSet.has(word.toLowerCase()) || text[j] === '!';
      const vList = englishWordToVisemes(word);
      for (let k = 0; k < vList.length; k++) {
        const item = vList[k];
        const rawMs = (item.isVowel ? 110 : 70) / safeRate;
        pushEvent(item.viseme, rawMs, i, item.isVowel, isEmph);
      }
      i = j;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      pushEvent('O', 110 / safeRate, i, true, false);
    }
    i++;
  }

  return {
    text,
    totalDurationSec: Math.max(0.2, cursorSec),
    speechRate: safeRate,
    events,
  };
}
