export type OpuLang = 'bn' | 'en';

export interface LangSegment {
  text: string;
  lang: OpuLang;
  pauseAfterMs: number;
}

/**
 * Classifies text as 'bn' if > 30% of letters are Bengali Unicode (U+0980..U+09FF),
 * otherwise 'en'. Accepts AI hint only when no letters are present.
 */
export function detectSentenceLang(text: string, aiHint?: OpuLang): OpuLang {
  let bnLetters = 0;
  let totalLetters = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x0980 && code <= 0x09ff) {
      // Exclude Bengali punctuation danda (।, ॥) and digits (০-৯) from letter count
      if (code !== 0x0964 && code !== 0x0965 && (code < 0x09e6 || code > 0x09ef)) {
        bnLetters++;
        totalLetters++;
      }
    } else if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
      totalLetters++;
    }
  }

  if (totalLetters === 0) {
    return aiHint === 'bn' ? 'bn' : 'en';
  }
  return bnLetters / totalLetters > 0.3 ? 'bn' : 'en';
}

function splitMixedEnglishRuns(sentence: string, majority: OpuLang, pauseAfterMs: number): LangSegment[] {
  const hasBengaliLetters = /[\u0980-\u09FF]/.test(sentence);
  // Only split embedded English runs of 4+ consecutive Latin words when Bengali is present
  if (!hasBengaliLetters) {
    return [{ text: sentence, lang: majority, pauseAfterMs }];
  }

  const regex = /\b(?:[A-Za-z][A-Za-z0-9'’-]*\s+){3,}[A-Za-z][A-Za-z0-9'’-]*/g;
  const parts: LangSegment[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null = regex.exec(sentence);

  while (match !== null) {
    const before = sentence.slice(cursor, match.index).trim();
    if (before) {
      parts.push({ text: before, lang: 'bn', pauseAfterMs: 120 });
    }
    const enRun = match[0].trim();
    if (enRun) {
      parts.push({ text: enRun, lang: 'en', pauseAfterMs: 120 });
    }
    cursor = match.index + match[0].length;
    match = regex.exec(sentence);
  }

  const tail = sentence.slice(cursor).trim();
  if (tail) {
    parts.push({ text: tail, lang: detectSentenceLang(tail, 'bn'), pauseAfterMs });
  } else if (parts.length > 0) {
    parts[parts.length - 1].pauseAfterMs = pauseAfterMs;
  }

  return parts.length > 0 ? parts : [{ text: sentence, lang: majority, pauseAfterMs }];
}

/**
 * Splits multi-sentence text cleanly across English and Bengali punctuation (., ?, !, ।, ;, \n),
 * computing per-sentence language and post-pause duration.
 */
export function splitIntoLangSegments(text: string, aiHint?: OpuLang): LangSegment[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  const result: LangSegment[] = [];
  let start = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const isBoundary =
      ch === '.' || ch === '?' || ch === '!' || ch === '।' || ch === ';' || ch === '\n';

    if (isBoundary || i === cleaned.length - 1) {
      const sliceEnd = isBoundary ? i + 1 : cleaned.length;
      const chunk = cleaned.slice(start, sliceEnd).trim();
      start = sliceEnd;
      if (!chunk) continue;

      let pauseAfterMs = 240;
      if (ch === '\n') pauseAfterMs = 600;
      else if (ch === '?' || ch === '!') pauseAfterMs = 400;
      else if (ch === '.' || ch === '।') pauseAfterMs = 350;
      else if (ch === ';') pauseAfterMs = 220;

      const lang = detectSentenceLang(chunk, aiHint);
      const subSegments = splitMixedEnglishRuns(chunk, lang, pauseAfterMs);
      for (const seg of subSegments) {
        result.push(seg);
      }
    }
  }

  return result;
}
