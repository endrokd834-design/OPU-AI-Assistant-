import type { EmotionName, GazeMode } from '../face/params.ts';
import { detectSentenceLang } from '../voice/langDetect.ts';
import {
  ALLOWED_EMOTION_SET,
  ALLOWED_GAZE_SET,
  ALLOWED_GESTURE_SET,
  EMOTION_SYNONYMS,
  type BrainGestureName,
  type OpuBrainResponse,
  type OpuReplySegment,
} from './schema.ts';

export function normalizeEmotion(raw: unknown, fallback: EmotionName = 'neutral'): EmotionName {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (ALLOWED_EMOTION_SET.has(cleaned)) {
    return cleaned as EmotionName;
  }
  if (cleaned in EMOTION_SYNONYMS) {
    return EMOTION_SYNONYMS[cleaned];
  }
  return fallback;
}

export function normalizeGesture(raw: unknown): BrainGestureName {
  if (typeof raw !== 'string') return 'none';
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (ALLOWED_GESTURE_SET.has(cleaned)) {
    return cleaned as BrainGestureName;
  }
  // Common LLM aliases
  if (cleaned === 'nod') return 'nod_yes';
  if (cleaned === 'shake' || cleaned === 'no') return 'shake_no';
  if (cleaned === 'think' || cleaned === 'thinking') return 'think_chin';
  if (cleaned === 'explain') return 'explain_open_palm';
  if (cleaned === 'laugh') return 'lean_back_laugh';
  if (cleaned === 'bounce') return 'excited_bounce';
  if (cleaned === 'hello') return 'wave';
  return 'none';
}

export function normalizeGaze(raw: unknown): GazeMode {
  if (typeof raw !== 'string') return 'user';
  const cleaned = raw.trim().toLowerCase();
  if (ALLOWED_GAZE_SET.has(cleaned)) {
    return cleaned as GazeMode;
  }
  return 'user';
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function cleanSpokenPlainText(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`*_~>#]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSegment(raw: unknown): OpuReplySegment | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawText = typeof obj.text === 'string' ? cleanSpokenPlainText(obj.text) : '';
  if (!rawText) return null;

  const langHint = obj.lang === 'bn' || obj.lang === 'en' ? obj.lang : undefined;
  const lang = detectSentenceLang(rawText, langHint);
  const emotion = normalizeEmotion(obj.emotion, 'happy');
  const rawInt = Number(obj.emotionIntensity ?? obj.intensity ?? 0.72);
  const emotionIntensity = Number.isFinite(rawInt) ? clamp(rawInt, 0, 1) : 0.72;

  const secondaryEmotion =
    typeof obj.secondaryEmotion === 'string'
      ? normalizeEmotion(obj.secondaryEmotion, emotion)
      : undefined;
  const rawSecW = Number(obj.secondaryWeight);
  const secondaryWeight =
    secondaryEmotion && secondaryEmotion !== emotion && Number.isFinite(rawSecW)
      ? clamp(rawSecW, 0, 1)
      : undefined;

  const gesture = normalizeGesture(obj.gesture);
  const gaze = normalizeGaze(obj.gaze);

  const rawSpeed = Number(obj.speakSpeed ?? 1.0);
  const speakSpeed = Number.isFinite(rawSpeed) ? clamp(rawSpeed, 0.8, 1.25) : 1.0;

  const rawPause = Number(obj.pauseAfterMs ?? 240);
  const pauseAfterMs = Number.isFinite(rawPause) ? clamp(rawPause, 0, 1200) : 240;

  const emphasisWords = Array.isArray(obj.emphasisWords)
    ? obj.emphasisWords
        .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
        .slice(0, 6)
    : undefined;

  return {
    text: rawText,
    lang,
    emotion,
    emotionIntensity,
    secondaryEmotion,
    secondaryWeight,
    gesture,
    gaze,
    speakSpeed,
    emphasisWords,
    pauseAfterMs,
  };
}

/**
 * Strips markdown fences, repairs common LLM JSON syntax mistakes (trailing commas,
 * single-quoted strings, unquoted keys) safely outside strings.
 */
function repairJsonCandidate(input: string): string {
  let text = input.trim();
  // Remove ```json ... ``` fences
  text = text.replace(/^```(?:json|JSON)?\s*/i, '').replace(/```\s*$/i, '').trim();

  // Extract outer { ... } or [ ... ] block if surrounded by commentary prose
  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  let start = -1;
  if (firstBrace >= 0 && firstBracket >= 0) {
    start = Math.min(firstBrace, firstBracket);
  } else {
    start = Math.max(firstBrace, firstBracket);
  }
  if (start > 0) {
    text = text.slice(start);
  }
  const endBrace = text.lastIndexOf('}');
  const endBracket = text.lastIndexOf(']');
  const end = Math.max(endBrace, endBracket);
  if (end >= 0 && end < text.length - 1) {
    text = text.slice(0, end + 1);
  }

  // Convert single-quoted keys/values to double-quoted only when JSON.parse fails directly
  try {
    JSON.parse(text);
    return text;
  } catch {
    // Continue to safe repairs
  }

  // Replace smart quotes with standard quotes
  text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");

  // Repair single-quoted JSON strings safely using token scan
  let out = '';
  let i = 0;
  let inDouble = false;
  let inSingle = false;
  while (i < text.length) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    if (!inSingle && ch === '"' && prev !== '\\') {
      inDouble = !inDouble;
      out += ch;
    } else if (!inDouble && ch === "'" && prev !== '\\') {
      inSingle = !inSingle;
      out += '"';
    } else if (inSingle && ch === '"') {
      out += '\\"';
    } else if (!inDouble && !inSingle && ch === ',' ) {
      // Drop trailing comma before } or ]
      let look = i + 1;
      while (look < text.length && /\s/.test(text[look])) look++;
      if (text[look] === '}' || text[look] === ']') {
        i++;
        continue;
      }
      out += ch;
    } else {
      out += ch;
    }
    i++;
  }

  // Quote unquoted object keys outside strings (e.g. { text: "hi" })
  let finalOut = '';
  let inStr = false;
  for (let idx = 0; idx < out.length; idx++) {
    const c = out[idx];
    const p = idx > 0 ? out[idx - 1] : '';
    if (c === '"' && p !== '\\') {
      inStr = !inStr;
      finalOut += c;
      continue;
    }
    if (!inStr && (c === '{' || c === ',')) {
      finalOut += c;
      const tail = out.slice(idx + 1);
      const match = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/.exec(tail);
      if (match) {
        finalOut += `${match[1]}"${match[2]}":`;
        idx += match[0].length;
      }
      continue;
    }
    finalOut += c;
  }

  return finalOut;
}

/**
 * Tolerant AI JSON response parser. Handles broken fences, trailing commas, single quotes,
 * legacy single-object replies, invalid enums, missing fields, or raw non-JSON prose.
 */
export function parseAiReplyJson(rawText: string): OpuBrainResponse {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    return {
      segments: [
        {
          text: 'Sorry, could you say that again?',
          lang: 'en',
          emotion: 'curious',
          emotionIntensity: 0.6,
          gesture: 'tilt_head_curious',
          gaze: 'user',
          speakSpeed: 1,
        },
      ],
      isFallback: true,
      source: 'error',
    };
  }

  const candidate = repairJsonCandidate(trimmed);

  try {
    const parsed: unknown = JSON.parse(candidate);
    if (Array.isArray(parsed)) {
      const segs = parsed.map(sanitizeSegment).filter((s): s is OpuReplySegment => s !== null);
      if (segs.length > 0) return { segments: segs, source: 'gemini' };
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.segments)) {
        const segs = obj.segments
          .map(sanitizeSegment)
          .filter((s): s is OpuReplySegment => s !== null);
        if (segs.length > 0) return { segments: segs, source: 'gemini' };
      }
      // Legacy single-object shape { text, emotion, ... }
      const single = sanitizeSegment(obj);
      if (single) {
        return { segments: [single], source: 'gemini' };
      }
    }
  } catch {
    // Fall through to plain-text fallback
  }

  // Last-resort fallback: treat model text directly as neutral spoken reply
  const plain = cleanSpokenPlainText(
    trimmed.replace(/^```[\s\S]*?$/gm, '').replace(/[{}\[\]"]/g, ' ')
  );
  const safeText = plain || 'I am right here with you.';
  return {
    segments: [
      {
        text: safeText,
        lang: detectSentenceLang(safeText),
        emotion: 'neutral',
        emotionIntensity: 0.55,
        gesture: 'none',
        gaze: 'user',
        speakSpeed: 1,
      },
    ],
    isFallback: true,
    source: 'gemini',
  };
}

/**
 * Incremental streaming JSON extractor that scans raw LLM text chunks as they arrive
 * and yields each completed OpuReplySegment inside `"segments": [ {...}, {...} ]` live.
 */
export class IncrementalSegmentScanner {
  private buffer = '';
  private inArray = false;
  private depth = 0;
  private segStartIdx = -1;
  private inString = false;
  private escaped = false;
  private scanCursor = 0;
  private readonly emitted: OpuReplySegment[] = [];

  public feed(chunk: string): OpuReplySegment[] {
    if (!chunk) return [];
    this.buffer += chunk;
    const newlyCompleted: OpuReplySegment[] = [];

    for (; this.scanCursor < this.buffer.length; this.scanCursor++) {
      const ch = this.buffer[this.scanCursor];

      if (this.inString) {
        if (this.escaped) {
          this.escaped = false;
        } else if (ch === '\\') {
          this.escaped = true;
        } else if (ch === '"') {
          this.inString = false;
        }
        continue;
      }

      if (ch === '"') {
        this.inString = true;
        continue;
      }

      if (!this.inArray) {
        if (ch === '[') {
          // Verify this bracket is after "segments" or top-level
          const prefix = this.buffer.slice(Math.max(0, this.scanCursor - 24), this.scanCursor);
          if (prefix.includes('segments') || this.scanCursor < 4) {
            this.inArray = true;
          }
        }
        continue;
      }

      if (ch === '{') {
        if (this.depth === 0) {
          this.segStartIdx = this.scanCursor;
        }
        this.depth++;
      } else if (ch === '}') {
        if (this.depth > 0) {
          this.depth--;
          if (this.depth === 0 && this.segStartIdx >= 0) {
            const rawObj = this.buffer.slice(this.segStartIdx, this.scanCursor + 1);
            this.segStartIdx = -1;
            const seg = this.tryParseSegmentObject(rawObj);
            if (seg) {
              this.emitted.push(seg);
              newlyCompleted.push(seg);
            }
          }
        }
      } else if (ch === ']' && this.depth === 0) {
        this.inArray = false;
      }
    }

    return newlyCompleted;
  }

  public getEmittedSegments(): OpuReplySegment[] {
    return [...this.emitted];
  }

  public finalize(): OpuReplySegment[] {
    if (this.emitted.length > 0) {
      return [...this.emitted];
    }
    return parseAiReplyJson(this.buffer).segments;
  }

  private tryParseSegmentObject(rawObj: string): OpuReplySegment | null {
    try {
      const repaired = repairJsonCandidate(rawObj);
      const parsed: unknown = JSON.parse(repaired);
      return sanitizeSegment(parsed);
    } catch {
      return null;
    }
  }
}
