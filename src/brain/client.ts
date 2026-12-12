import { detectSentenceLang } from '../voice/langDetect.ts';
import { matchOfflineIntent } from './offline.ts';
import { IncrementalSegmentScanner, parseAiReplyJson } from './parser.ts';
import type {
  ChatApiErrorBody,
  ChatApiRequest,
  ChatErrorCode,
  OpuBrainResponse,
  OpuReplySegment,
} from './schema.ts';

export interface BrainStreamCallbacks {
  onSegment?: (seg: OpuReplySegment) => void;
  onComplete?: (full: OpuBrainResponse) => void;
  onError?: (errMessage: string, code: ChatErrorCode) => void;
}

function getOrCreateSessionId(): string {
  try {
    if (typeof window !== 'undefined') {
      const existing = window.sessionStorage.getItem('opu_session_id');
      if (existing) return existing;
      const fresh = `opu_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      window.sessionStorage.setItem('opu_session_id', fresh);
      return fresh;
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  return `opu_${Date.now().toString(36)}`;
}

export function friendlyErrorSegment(
  code: ChatErrorCode,
  userText: string
): OpuReplySegment {
  const lang = detectSentenceLang(userText);
  if (code === 'RATE_LIMITED') {
    return {
      text:
        lang === 'bn'
          ? 'একটু ধীরে কথা বলো না প্লিজ, আমি এক মিনিট জিরিয়ে নিচ্ছি!'
          : 'Ooh, give me a tiny breather for a few seconds and try again!',
      lang,
      emotion: 'worried',
      emotionIntensity: 0.68,
      gesture: 'shy_hands',
      gaze: 'user',
      speakSpeed: 0.96,
    };
  }
  if (code === 'NO_API_KEY') {
    return {
      text:
        lang === 'bn'
          ? 'আমার সার্ভার কানেকশনটা এখনো সেট করা হয়নি, তাই আমি অফলাইন মুডে উত্তর দিচ্ছি।'
          : 'My server brain key is not configured yet, so I am using offline mode for now.',
      lang,
      emotion: 'worried',
      emotionIntensity: 0.7,
      gesture: 'explain_open_palm',
      gaze: 'user',
      speakSpeed: 0.96,
    };
  }
  if (code === 'TIMEOUT') {
    return {
      text:
        lang === 'bn'
          ? 'নেটওয়ার্কটা একটু ধীর লাগছে, তাই উত্তর আসতে দেরি হলো। আবার বলো?'
          : 'The connection took too long to answer. Mind saying that again?',
      lang,
      emotion: 'worried',
      emotionIntensity: 0.65,
      gesture: 'shrug',
      gaze: 'user',
      speakSpeed: 0.96,
    };
  }
  return {
    text:
      lang === 'bn'
        ? 'দুঃখিত, একটু সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করে দেখবে?'
        : 'Sorry, something hiccuped on the connection. Shall we try that again?',
    lang,
    emotion: 'worried',
    emotionIntensity: 0.68,
    gesture: 'shrug',
    gaze: 'user',
    speakSpeed: 0.96,
  };
}

export class BrainClient {
  private readonly sessionId = getOrCreateSessionId();
  private activeAbort: AbortController | null = null;

  public abortActive(): void {
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
  }

  public async sendTurn(
    req: Omit<ChatApiRequest, 'sessionId'>,
    callbacks: BrainStreamCallbacks = {}
  ): Promise<OpuBrainResponse> {
    this.abortActive();
    const lastUserText =
      [...req.messages].reverse().find((m) => m.role === 'user')?.content ?? '';

    // Immediate offline short-circuit when navigator is offline
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineResp = matchOfflineIntent(lastUserText);
      for (const seg of offlineResp.segments) callbacks.onSegment?.(seg);
      callbacks.onComplete?.(offlineResp);
      return offlineResp;
    }

    const abort = new AbortController();
    this.activeAbort = abort;
    const timeoutId =
      typeof window !== 'undefined'
        ? window.setTimeout(() => abort.abort(), 16_000)
        : null;

    const payload: ChatApiRequest = {
      sessionId: this.sessionId,
      messages: req.messages.slice(-20),
      memorySummary: req.memorySummary,
    };

    try {
      const resp = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: abort.signal,
      });

      if (!resp.ok) {
        let errCode: ChatErrorCode = 'UPSTREAM_ERROR';
        let errMsg = `Server error (${resp.status})`;
        try {
          const errJson = (await resp.json()) as Partial<ChatApiErrorBody>;
          if (errJson.error?.code) errCode = errJson.error.code;
          if (errJson.error?.message) errMsg = errJson.error.message;
        } catch {
          // Ignore unparseable error body
        }

        // If server lacks key cleanly fall back to offline matcher if recognizable, else friendly error
        if (errCode === 'NO_API_KEY') {
          const offline = matchOfflineIntent(lastUserText);
          if (!offline.isFallback) {
            for (const s of offline.segments) callbacks.onSegment?.(s);
            callbacks.onComplete?.(offline);
            return offline;
          }
        }

        callbacks.onError?.(errMsg, errCode);
        const seg = friendlyErrorSegment(errCode, lastUserText);
        const errResp: OpuBrainResponse = { segments: [seg], isFallback: true, source: 'error' };
        callbacks.onSegment?.(seg);
        callbacks.onComplete?.(errResp);
        return errResp;
      }

      const contentType = resp.headers.get('content-type') || '';
      if (!resp.body || contentType.includes('application/json')) {
        const data = (await resp.json()) as OpuBrainResponse;
        const normalized = parseAiReplyJson(JSON.stringify(data));
        for (const s of normalized.segments) callbacks.onSegment?.(s);
        callbacks.onComplete?.(normalized);
        return normalized;
      }

      // Stream SSE events line-by-line & scan JSON segments incrementally
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      const scanner = new IncrementalSegmentScanner();
      let sseBuffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        let nlIdx = sseBuffer.indexOf('\n');
        while (nlIdx >= 0) {
          const line = sseBuffer.slice(0, nlIdx).trim();
          sseBuffer = sseBuffer.slice(nlIdx + 1);
          if (line.startsWith('data:')) {
            const dataStr = line.slice(5).trim();
            if (dataStr === '[DONE]') break;
            try {
              const ev = JSON.parse(dataStr) as {
                chunk?: string;
                error?: ChatApiErrorBody['error'];
              };
              if (ev.error) {
                callbacks.onError?.(ev.error.message, ev.error.code);
              } else if (ev.chunk) {
                const completed = scanner.feed(ev.chunk);
                for (const seg of completed) {
                  callbacks.onSegment?.(seg);
                }
              }
            } catch {
              // Treat raw chunk fallback if non-JSON SSE line
              const completed = scanner.feed(dataStr);
              for (const seg of completed) callbacks.onSegment?.(seg);
            }
          }
          nlIdx = sseBuffer.indexOf('\n');
        }
      }

      const finalSegs = scanner.finalize();
      const alreadyEmitted = scanner.getEmittedSegments().length;
      if (alreadyEmitted === 0) {
        for (const seg of finalSegs) {
          callbacks.onSegment?.(seg);
        }
      }
      const out: OpuBrainResponse = { segments: finalSegs, source: 'gemini' };
      callbacks.onComplete?.(out);
      return out;
    } catch (err) {
      if (abort.signal.aborted && timeoutId === null) {
        return { segments: [], source: 'error', isFallback: true };
      }

      const isTimeout = err instanceof Error && err.name === 'AbortError';
      if (isTimeout) {
        const seg = friendlyErrorSegment('TIMEOUT', lastUserText);
        const out: OpuBrainResponse = { segments: [seg], source: 'error', isFallback: true };
        callbacks.onError?.('Request timed out', 'TIMEOUT');
        callbacks.onSegment?.(seg);
        callbacks.onComplete?.(out);
        return out;
      }

      // Network drop -> offline matcher
      const offlineResp = matchOfflineIntent(lastUserText);
      callbacks.onError?.('Network unavailable; switched to offline response.', 'NETWORK_ERROR');
      for (const s of offlineResp.segments) callbacks.onSegment?.(s);
      callbacks.onComplete?.(offlineResp);
      return offlineResp;
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      if (this.activeAbort === abort) {
        this.activeAbort = null;
      }
    }
  }
}
