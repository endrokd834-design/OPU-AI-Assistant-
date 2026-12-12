import type { EmotionName, GazeMode } from '../face/params.ts';
import type { GestureName } from '../types/rig.ts';
import type { OpuLang } from '../voice/langDetect.ts';

export type BrainGestureName = GestureName | 'none';

export interface OpuReplySegment {
  text: string;
  lang: OpuLang;
  emotion: EmotionName;
  emotionIntensity: number;
  secondaryEmotion?: EmotionName;
  secondaryWeight?: number;
  gesture: BrainGestureName;
  gaze: GazeMode;
  speakSpeed?: number;
  emphasisWords?: string[];
  pauseAfterMs?: number;
}

export interface OpuBrainResponse {
  segments: OpuReplySegment[];
  isFallback?: boolean;
  source?: 'gemini' | 'offline' | 'error';
}

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
  lang?: OpuLang;
  timestamp?: number;
}

export interface ChatApiRequest {
  sessionId: string;
  messages: ChatTurnMessage[];
  memorySummary?: string;
}

export type ChatErrorCode =
  | 'RATE_LIMITED'
  | 'BAD_REQUEST'
  | 'NO_API_KEY'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR';

export interface ChatApiErrorBody {
  error: {
    code: ChatErrorCode;
    message: string;
    retryAfterSec?: number;
  };
}

export const ALL_EMOTION_NAMES: readonly EmotionName[] = [
  'neutral',
  'happy',
  'big_smile',
  'laughing',
  'giggle',
  'sad',
  'crying_soft',
  'angry',
  'annoyed',
  'surprised',
  'shocked',
  'worried',
  'scared',
  'thinking',
  'confused',
  'curious',
  'shy',
  'embarrassed',
  'sleepy',
  'tired',
  'proud',
  'smug',
  'love',
  'empathy',
  'wink',
  'tease',
  'bored',
  'excited',
] as const;

export const ALLOWED_EMOTION_SET = new Set<string>(ALL_EMOTION_NAMES);

export const EMOTION_SYNONYMS: Record<string, EmotionName> = {
  joy: 'happy',
  joyful: 'happy',
  cheerful: 'happy',
  glad: 'happy',
  delighted: 'big_smile',
  smile: 'happy',
  laugh: 'laughing',
  lol: 'laughing',
  chuckle: 'giggle',
  giggling: 'giggle',
  grief: 'sad',
  sorrow: 'sad',
  unhappy: 'sad',
  down: 'sad',
  upset: 'sad',
  cry: 'crying_soft',
  crying: 'crying_soft',
  tears: 'crying_soft',
  mad: 'angry',
  furious: 'angry',
  frustrated: 'annoyed',
  irritated: 'annoyed',
  amazed: 'surprised',
  astonished: 'shocked',
  wow: 'surprised',
  anxious: 'worried',
  nervous: 'worried',
  concern: 'worried',
  concerned: 'worried',
  afraid: 'scared',
  fear: 'scared',
  pondering: 'thinking',
  thoughtful: 'thinking',
  hmm: 'thinking',
  puzzled: 'confused',
  unsure: 'confused',
  interested: 'curious',
  inquisitive: 'curious',
  bashful: 'shy',
  blushing: 'embarrassed',
  awkward: 'embarrassed',
  drowsy: 'sleepy',
  exhausted: 'tired',
  warm: 'empathy',
  compassionate: 'empathy',
  caring: 'empathy',
  affection: 'love',
  affectionate: 'love',
  adoring: 'love',
  confident: 'proud',
  playful: 'tease',
  playful_wink: 'wink',
  thrilled: 'excited',
  enthusiastic: 'excited',
};

export const ALL_BRAIN_GESTURES: readonly BrainGestureName[] = [
  'none',
  'wave',
  'wave_big',
  'point_left',
  'point_right',
  'point_up',
  'nod_yes',
  'shake_no',
  'tilt_head_curious',
  'shrug',
  'thumbs_up',
  'ok_sign',
  'hand_on_chest',
  'clap',
  'think_chin',
  'facepalm_soft',
  'cross_arms',
  'hands_on_hips',
  'open_arms_welcome',
  'bow',
  'count_fingers',
  'stretch',
  'spin_slow',
  'sit_gesture_pose',
  'lean_in',
  'lean_back_laugh',
  'hair_tuck',
  'shy_hands',
  'excited_bounce',
  'pleading_hands',
  'listen_nod',
  'glance_away_thinking',
  'explain_open_palm',
  'give_item',
  'hello_nod',
] as const;

export const ALLOWED_GESTURE_SET = new Set<string>(ALL_BRAIN_GESTURES);

export const ALL_GAZE_MODES: readonly GazeMode[] = [
  'user',
  'away',
  'down',
  'up',
  'thinking',
] as const;

export const ALLOWED_GAZE_SET = new Set<string>(ALL_GAZE_MODES);
