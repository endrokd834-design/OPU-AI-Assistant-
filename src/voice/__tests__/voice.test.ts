import { describe, expect, it } from 'vitest';
import { detectSentenceLang, splitIntoLangSegments } from '../langDetect.ts';
import { computeEmotionProsody, prepareSpokenText, splitSpeechChunks } from '../textPrep.ts';

describe('Voice Detection, Cleaning, Chunking, and Prosody', () => {
  it('detects Bengali, English, mixed runs, numbers, and empty strings accurately', () => {
    expect(detectSentenceLang('আমি আজ অনেক খুশি!')).toBe('bn');
    expect(detectSentenceLang('I am feeling great today!')).toBe('en');
    // Majority Bengali with 2 English words stays 'bn'
    expect(detectSentenceLang('আজকের weather বেশ cool লাগছে।')).toBe('bn');
    // Numbers-only respects AI hint or defaults cleanly
    expect(detectSentenceLang('123456', 'bn')).toBe('bn');
    expect(detectSentenceLang('', 'en')).toBe('en');

    // Mixed sentence with 4+ consecutive English words splits cleanly
    const parts = splitIntoLangSegments(
      'আমি চাই you speak very clearly and kindly সবসময়।'
    );
    expect(parts.some((p) => p.lang === 'bn')).toBe(true);
    expect(parts.some((p) => p.lang === 'en' && p.text.includes('speak very clearly'))).toBe(true);
  });

  it('strips markdown/URLs/emojis and expands numbers & percentages cleanly', () => {
    const enClean = prepareSpokenText(
      '**Hello!** Check https://example.com 🎉 25% of 42 items!',
      'en'
    );
    expect(enClean).not.toContain('https://');
    expect(enClean).not.toContain('**');
    expect(enClean).toContain('twenty five percent');
    expect(enClean).toContain('forty two');

    const bnClean = prepareSpokenText('আজ ৫০% ছাড়! 😊 `হ্যালো`', 'bn');
    expect(bnClean).toContain('শতাংশ');
    expect(bnClean).not.toContain('`');
    expect(bnClean).not.toContain('😊');
  });

  it('splits long text into chunks under 180 characters for Android Chrome reliability', () => {
    const longText =
      'This is a long sentence designed to check whether our speech synthesis chunker breaks clauses cleanly under the maximum Android Chrome buffer limit, while preserving natural punctuation pauses, commas, periods, and exclamation marks! And here is a second sentence too.';
    const chunks = splitSpeechChunks(longText, 176);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.text.length).toBeLessThanOrEqual(180);
      expect(c.pauseAfterMs).toBeGreaterThanOrEqual(140);
    }
  });

  it('computes safe bounded prosody across emotions and AI speed clamps', () => {
    const sad = computeEmotionProsody('sad', 1.0, 0.5, -0.05);
    expect(sad.rate).toBeGreaterThanOrEqual(0.7);
    expect(sad.pitch).toBeGreaterThanOrEqual(0.8);

    const excited = computeEmotionProsody('excited', 1.0, 2.0, 0.05);
    expect(excited.rate).toBeLessThanOrEqual(1.38);
    expect(excited.pitch).toBeLessThanOrEqual(1.25);
  });
});
