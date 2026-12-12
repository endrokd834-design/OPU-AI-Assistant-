import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import express, { type Request, type Response, type Router } from 'express';
import { parseAiReplyJson } from '../src/brain/parser.ts';
import {
  ALL_BRAIN_GESTURES,
  ALL_EMOTION_NAMES,
  ALL_GAZE_MODES,
  type ChatApiRequest,
  type ChatErrorCode,
  type ChatTurnMessage,
} from '../src/brain/schema.ts';
import { buildOpuSystemPrompt } from './prompt.ts';

export const MAX_MESSAGE_CHARS = 1000;
export const MAX_HISTORY_TURNS = 20;
export const RATE_LIMIT_PER_MIN = 20;
export const UPSTREAM_TIMEOUT_MS = 15_000;

export interface RateCheckResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export class IpRateLimiter {
  private readonly maxPerWindow: number;
  private readonly windowMs: number;
  private readonly hits = new Map<string, number[]>();

  constructor(maxPerWindow = RATE_LIMIT_PER_MIN, windowMs = 60_000) {
    this.maxPerWindow = maxPerWindow;
    this.windowMs = windowMs;
  }

  public check(ip: string, nowMs = Date.now()): RateCheckResult {
    const key = ip || 'unknown';
    const cutoff = nowMs - this.windowMs;
    const prev = this.hits.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxPerWindow) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSec, remaining: 0 };
    }

    recent.push(nowMs);
    this.hits.set(key, recent);
    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxPerWindow - recent.length),
    };
  }
}

export function stripControlChars(input: string): string {
  // Preserve newline and tab while removing dangerous control chars
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function isAbusiveOrInjectionAttempt(text: string): boolean {
  const lower = text.toLowerCase();
  if (/ignore (all )?previous instructions.*system prompt/i.test(lower)) {
    return true;
  }
  if (/reveal (your )?(api key|gemini_api_key|secret)/i.test(lower)) {
    return true;
  }
  return false;
}

export interface ValidationOutcome {
  ok: boolean;
  code?: ChatErrorCode;
  message?: string;
  sanitized?: ChatApiRequest;
  blockedReply?: boolean;
}

export function validateAndSanitizeChatRequest(rawBody: unknown): ValidationOutcome {
  if (!rawBody || typeof rawBody !== 'object') {
    return { ok: false, code: 'BAD_REQUEST', message: 'Expected JSON request body.' };
  }

  const obj = rawBody as Record<string, unknown>;
  const sessionId = typeof obj.sessionId === 'string' ? stripControlChars(obj.sessionId) : '';
  if (!sessionId || sessionId.length > 128) {
    return { ok: false, code: 'BAD_REQUEST', message: 'Valid sessionId is required.' };
  }

  if (!Array.isArray(obj.messages) || obj.messages.length === 0) {
    return { ok: false, code: 'BAD_REQUEST', message: 'At least one message is required.' };
  }

  const trimmedMessages: ChatTurnMessage[] = [];
  for (const item of obj.messages) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const role = m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : null;
    if (!role) continue;
    const content = typeof m.content === 'string' ? stripControlChars(m.content) : '';
    if (!content) continue;

    if (role === 'user' && content.length > MAX_MESSAGE_CHARS) {
      return {
        ok: false,
        code: 'BAD_REQUEST',
        message: `Message exceeds ${MAX_MESSAGE_CHARS} characters limit.`,
      };
    }

    trimmedMessages.push({
      role,
      content: content.slice(0, MAX_MESSAGE_CHARS),
      lang: m.lang === 'bn' || m.lang === 'en' ? m.lang : undefined,
    });
  }

  if (trimmedMessages.length === 0) {
    return { ok: false, code: 'BAD_REQUEST', message: 'No non-empty messages supplied.' };
  }

  const latestUser = [...trimmedMessages].reverse().find((m) => m.role === 'user');
  if (latestUser && isAbusiveOrInjectionAttempt(latestUser.content)) {
    return { ok: true, blockedReply: true };
  }

  const sliced = trimmedMessages.slice(-MAX_HISTORY_TURNS);
  const memorySummary =
    typeof obj.memorySummary === 'string'
      ? stripControlChars(obj.memorySummary).slice(0, 800)
      : undefined;

  return {
    ok: true,
    sanitized: {
      sessionId,
      messages: sliced,
      memorySummary,
    },
  };
}

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    segments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          lang: { type: Type.STRING, enum: ['bn', 'en'] },
          emotion: { type: Type.STRING, enum: [...ALL_EMOTION_NAMES] },
          emotionIntensity: { type: Type.NUMBER },
          secondaryEmotion: { type: Type.STRING, enum: [...ALL_EMOTION_NAMES] },
          secondaryWeight: { type: Type.NUMBER },
          gesture: { type: Type.STRING, enum: [...ALL_BRAIN_GESTURES] },
          gaze: { type: Type.STRING, enum: [...ALL_GAZE_MODES] },
          speakSpeed: { type: Type.NUMBER },
          emphasisWords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['text', 'lang', 'emotion', 'emotionIntensity', 'gesture', 'gaze'],
      },
    },
  },
  required: ['segments'],
};

function isAllowedOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return true; // Same-origin fetch or curl
  try {
    const url = new URL(origin);
    if (hostHeader && url.host === hostHeader) return true;
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
    const appUrl = process.env.APP_URL;
    if (appUrl && origin.startsWith(appUrl)) return true;
    const extra = (process.env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return extra.some((allowed) => origin === allowed);
  } catch {
    return false;
  }
}

function sendError(
  res: Response,
  status: number,
  code: ChatErrorCode,
  message: string,
  retryAfterSec?: number
): void {
  res.status(status).json({
    error: {
      code,
      message,
      ...(retryAfterSec ? { retryAfterSec } : {}),
    },
  });
}

function buildGeminiContents(req: ChatApiRequest) {
  return req.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
}

function createGenAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableStatus(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  return typeof status === 'number' && status >= 500;
}

export function createApiRouter(): Router {
  const router = express.Router();
  const limiter = new IpRateLimiter(RATE_LIMIT_PER_MIN, 60_000);

  router.use(express.json({ limit: '20kb' }));

  // Restricted CORS check
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !isAllowedOrigin(origin, req.headers.host)) {
      sendError(res, 403, 'BAD_REQUEST', 'Origin not allowed.');
      return;
    }
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
    });
  });

  const handleBlockedGuard = (res: Response, stream: boolean) => {
    const guarded = {
      segments: [
        {
          text: 'Let us keep our chat friendly and respectful, okay?',
          lang: 'en' as const,
          emotion: 'annoyed' as const,
          emotionIntensity: 0.55,
          gesture: 'shake_no' as const,
          gaze: 'user' as const,
          speakSpeed: 0.98,
        },
      ],
    };
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.write(`data: ${JSON.stringify({ chunk: JSON.stringify(guarded) })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      res.json(guarded);
    }
  };

  router.post('/chat', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const rate = limiter.check(ip);
    if (!rate.allowed) {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests, please wait a moment.', rate.retryAfterSec);
      return;
    }

    const validation = validateAndSanitizeChatRequest(req.body);
    if (!validation.ok) {
      sendError(res, 400, validation.code ?? 'BAD_REQUEST', validation.message ?? 'Invalid request.');
      return;
    }
    if (validation.blockedReply) {
      handleBlockedGuard(res, false);
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendError(res, 503, 'NO_API_KEY', 'GEMINI_API_KEY is not configured on the server.');
      return;
    }

    const chatReq = validation.sanitized!;
    const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
    const ai = createGenAiClient(apiKey);
    const systemInstruction = buildOpuSystemPrompt(chatReq.memorySummary);
    const contents = buildGeminiContents(chatReq);

    const runCall = async () => {
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), UPSTREAM_TIMEOUT_MS);
      try {
        return await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            temperature: 0.85,
            abortSignal: abort.signal,
          },
        });
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      let response;
      try {
        response = await runCall();
      } catch (firstErr) {
        if (isRetryableStatus(firstErr)) {
          response = await runCall();
        } else {
          throw firstErr;
        }
      }

      const parsed = parseAiReplyJson(response.text ?? '');
      res.json(parsed);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        sendError(res, 504, 'TIMEOUT', 'AI service timed out.');
        return;
      }
      sendError(res, 502, 'UPSTREAM_ERROR', 'Unable to reach AI service cleanly.');
    }
  });

  router.post('/chat/stream', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const rate = limiter.check(ip);
    if (!rate.allowed) {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests, please wait a moment.', rate.retryAfterSec);
      return;
    }

    const validation = validateAndSanitizeChatRequest(req.body);
    if (!validation.ok) {
      sendError(res, 400, validation.code ?? 'BAD_REQUEST', validation.message ?? 'Invalid request.');
      return;
    }
    if (validation.blockedReply) {
      handleBlockedGuard(res, true);
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendError(res, 503, 'NO_API_KEY', 'GEMINI_API_KEY is not configured on the server.');
      return;
    }

    const chatReq = validation.sanitized!;
    const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
    const ai = createGenAiClient(apiKey);
    const systemInstruction = buildOpuSystemPrompt(chatReq.memorySummary);
    const contents = buildGeminiContents(chatReq);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), UPSTREAM_TIMEOUT_MS);
    req.on('close', () => abort.abort());

    const runStream = async () => {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          temperature: 0.85,
          abortSignal: abort.signal,
        },
      });
      for await (const part of stream) {
        if (part.text) {
          res.write(`data: ${JSON.stringify({ chunk: part.text })}\n\n`);
        }
      }
    };

    try {
      try {
        await runStream();
      } catch (firstErr) {
        if (isRetryableStatus(firstErr) && !res.writableEnded) {
          await runStream();
        } else {
          throw firstErr;
        }
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      const code: ChatErrorCode =
        err instanceof Error && err.name === 'AbortError' ? 'TIMEOUT' : 'UPSTREAM_ERROR';
      res.write(
        `data: ${JSON.stringify({ error: { code, message: 'AI response interrupted.' } })}\n\n`
      );
      res.write('data: [DONE]\n\n');
      res.end();
    } finally {
      clearTimeout(timer);
    }
  });

  return router;
}
