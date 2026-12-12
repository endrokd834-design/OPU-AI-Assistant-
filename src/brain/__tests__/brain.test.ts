import { describe, expect, it } from 'vitest';
import { IpRateLimiter, validateAndSanitizeChatRequest } from '../../../server/index.ts';
import { matchOfflineIntent } from '../offline.ts';
import { IncrementalSegmentScanner, parseAiReplyJson } from '../parser.ts';

describe('AI Brain Parser, Streaming Scanner, Offline Matcher, and Server Security', () => {
  it('tolerates 26 messy or malformed LLM outputs and returns valid sanitized segments', () => {
    const samples: string[] = [
      // 1. Clean JSON
      '{"segments":[{"text":"Hello!","lang":"en","emotion":"happy","emotionIntensity":0.8,"gesture":"wave","gaze":"user"}]}',
      // 2. Markdown json fence
      '```json\n{"segments":[{"text":"হ্যালো!","lang":"bn","emotion":"big_smile","emotionIntensity":0.9,"gesture":"wave","gaze":"user"}]}\n```',
      // 3. Leading + trailing prose
      'Sure! Here is the response:\n{"segments":[{"text":"Okay!","lang":"en","emotion":"happy","emotionIntensity":0.7,"gesture":"nod_yes","gaze":"user"}]}\nHope that helps!',
      // 4. Trailing commas inside object and array
      '{"segments":[{"text":"Hi there,","lang":"en","emotion":"happy","emotionIntensity":0.7,"gesture":"wave","gaze":"user",},],}',
      // 5. Single quotes
      "{'segments':[{'text':'All good!','lang':'en','emotion':'proud','emotionIntensity':0.6,'gesture':'ok_sign','gaze':'user'}]}",
      // 6. Unquoted keys
      '{segments:[{text:"Nice!",lang:"en",emotion:"happy",emotionIntensity:0.8,gesture:"thumbs_up",gaze:"user"}]}',
      // 7. Unknown emotion synonym mapping (joy -> happy)
      '{"segments":[{"text":"Yay!","lang":"en","emotion":"joy","emotionIntensity":0.8,"gesture":"clap","gaze":"user"}]}',
      // 8. Synonym grief -> sad
      '{"segments":[{"text":"Aww no.","lang":"en","emotion":"grief","emotionIntensity":0.9,"gesture":"sad","gaze":"down"}]}',
      // 9. Unknown emotion falls back gracefully
      '{"segments":[{"text":"Hmm.","lang":"en","emotion":"ultra_mega_sparkle","emotionIntensity":0.5,"gesture":"none","gaze":"user"}]}',
      // 10. Invalid gesture falls back to 'none'
      '{"segments":[{"text":"Look!","lang":"en","emotion":"curious","emotionIntensity":0.5,"gesture":"backflip_triple","gaze":"user"}]}',
      // 11. Invalid gaze falls back to 'user'
      '{"segments":[{"text":"Hi","lang":"en","emotion":"neutral","emotionIntensity":0.5,"gesture":"none","gaze":"ceiling_corner"}]}',
      // 12. Extreme intensity > 1 clamped to 1
      '{"segments":[{"text":"Whoa!","lang":"en","emotion":"excited","emotionIntensity":99,"gesture":"excited_bounce","gaze":"user"}]}',
      // 13. Negative intensity clamped to 0
      '{"segments":[{"text":"Calm.","lang":"en","emotion":"neutral","emotionIntensity":-5,"gesture":"none","gaze":"user"}]}',
      // 14. Extreme speakSpeed clamped [0.8, 1.25]
      '{"segments":[{"text":"Fast.","lang":"en","emotion":"excited","emotionIntensity":0.8,"gesture":"none","gaze":"user","speakSpeed":4.5}]}',
      // 15. Legacy single-object format (no segments array)
      '{"text":"Legacy format hello","emotion":"wink","gesture":"wave"}',
      // 16. Top-level array without wrapper object
      '[{"text":"Direct array item","emotion":"shy"}]',
      // 17. Missing lang auto-detected to Bengali
      '{"segments":[{"text":"আমি তোমার কথা শুনছি।","emotion":"empathy","emotionIntensity":0.7,"gesture":"listen_nod","gaze":"user"}]}',
      // 18. Missing lang auto-detected to English
      '{"segments":[{"text":"Listening closely to you.","emotion":"curious","emotionIntensity":0.7,"gesture":"listen_nod","gaze":"user"}]}',
      // 19. Strips markdown, URLs & emojis from text
      '{"segments":[{"text":"**Check** https://x.test 😊 really nice!","lang":"en","emotion":"happy","emotionIntensity":0.8,"gesture":"thumbs_up","gaze":"user"}]}',
      // 20. Secondary emotion & clamped secondaryWeight
      '{"segments":[{"text":"Blush","lang":"en","emotion":"shy","emotionIntensity":0.7,"secondaryEmotion":"affectionate","secondaryWeight":2.5,"gesture":"shy_hands","gaze":"away"}]}',
      // 21. Smart quotes
      '{"segments":[{"text":“Warm wishes”, "lang":"en", "emotion":"love", "emotionIntensity":0.8, "gesture":"hand_on_chest", "gaze":"user"}]}',
      // 22. Gesture alias ("nod" -> "nod_yes")
      '{"segments":[{"text":"Yes!","lang":"en","emotion":"happy","emotionIntensity":0.7,"gesture":"nod","gaze":"user"}]}',
      // 23. Unclosed markdown fence
      '```json\n{"segments":[{"text":"Still works","lang":"en","emotion":"happy","emotionIntensity":0.6,"gesture":"none","gaze":"user"}]}',
      // 24. Empty text segment dropped; valid sibling kept
      '{"segments":[{"text":"   ","emotion":"happy"},{"text":"Valid second segment","emotion":"proud"}]}',
      // 25. Raw non-JSON plain text fallback
      'Sorry, I forgot to format as JSON, but আমি ভালো আছি!',
      // 26. Empty string total fallback
      '   ',
    ];

    expect(samples.length).toBeGreaterThanOrEqual(25);

    for (const raw of samples) {
      const res = parseAiReplyJson(raw);
      expect(res.segments.length).toBeGreaterThanOrEqual(1);
      for (const seg of res.segments) {
        expect(seg.text.length).toBeGreaterThan(0);
        expect(seg.emotionIntensity).toBeGreaterThanOrEqual(0);
        expect(seg.emotionIntensity).toBeLessThanOrEqual(1);
        expect(['bn', 'en']).toContain(seg.lang);
        if (seg.speakSpeed !== undefined) {
          expect(seg.speakSpeed).toBeGreaterThanOrEqual(0.8);
          expect(seg.speakSpeed).toBeLessThanOrEqual(1.25);
        }
        expect(seg.text).not.toContain('https://');
        expect(seg.text).not.toContain('**');
      }
    }

    // Spot checks
    expect(parseAiReplyJson(samples[6]).segments[0].emotion).toBe('happy');
    expect(parseAiReplyJson(samples[7]).segments[0].emotion).toBe('sad');
    expect(parseAiReplyJson(samples[11]).segments[0].emotionIntensity).toBe(1);
    expect(parseAiReplyJson(samples[12]).segments[0].emotionIntensity).toBe(0);
    expect(parseAiReplyJson(samples[16]).segments[0].lang).toBe('bn');
    expect(parseAiReplyJson(samples[21]).segments[0].gesture).toBe('nod_yes');
  });

  it('streams segments incrementally in arrival order across tiny chunk boundaries', () => {
    const full =
      '{"segments":[{"text":"First sentence!","lang":"en","emotion":"happy","emotionIntensity":0.8,"gesture":"wave","gaze":"user"},{"text":"দ্বিতীয় বাক্য।","lang":"bn","emotion":"curious","emotionIntensity":0.7,"gesture":"tilt_head_curious","gaze":"user"}]}';

    const scanner = new IncrementalSegmentScanner();
    const collected = [];
    // Feed in awkward 7-char pieces splitting inside keys, unicode & braces
    for (let i = 0; i < full.length; i += 7) {
      const piece = full.slice(i, i + 7);
      const got = scanner.feed(piece);
      collected.push(...got);
    }

    expect(collected.length).toBe(2);
    expect(collected[0].text).toBe('First sentence!');
    expect(collected[1].lang).toBe('bn');
    expect(collected[1].gesture).toBe('tilt_head_curious');
  });

  it('matches bilingual offline fallback intents cleanly', () => {
    const greetBn = matchOfflineIntent('হ্যালো অপু!');
    expect(greetBn.segments[0].lang).toBe('bn');
    expect(greetBn.segments[0].gesture).toBe('wave');

    const timeEn = matchOfflineIntent('What time is it?');
    expect(timeEn.segments[0].lang).toBe('en');
    expect(timeEn.segments[0].text.length).toBeGreaterThan(5);

    const unknownBn = matchOfflineIntent('কোয়ান্টাম কম্পিউটিং কীভাবে কাজ করে?');
    expect(unknownBn.isFallback).toBe(true);
    expect(unknownBn.segments[0].lang).toBe('bn');
  });

  it('validates chat requests, trims >20 messages, strips control chars, and enforces rate limit', () => {
    expect(validateAndSanitizeChatRequest(null).ok).toBe(false);
    expect(validateAndSanitizeChatRequest({ sessionId: '', messages: [] }).ok).toBe(false);

    // Over 1000 chars rejected
    const tooLong = 'a'.repeat(1001);
    const lenRes = validateAndSanitizeChatRequest({
      sessionId: 'sess_1',
      messages: [{ role: 'user', content: tooLong }],
    });
    expect(lenRes.ok).toBe(false);
    expect(lenRes.code).toBe('BAD_REQUEST');

    // Over 20 turns trimmed cleanly + control chars stripped
    const many = Array.from({ length: 28 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Turn\u0007 #${i}`,
    }));
    const valid = validateAndSanitizeChatRequest({ sessionId: 'sess_1', messages: many });
    expect(valid.ok).toBe(true);
    expect(valid.sanitized?.messages.length).toBe(20);
    expect(valid.sanitized?.messages[0].content).toBe('Turn #8');

    // Rate limiter: 20 per minute allowed, 21st rejected
    const limiter = new IpRateLimiter(20, 60_000);
    for (let i = 0; i < 20; i++) {
      expect(limiter.check('1.2.3.4', 1000 + i).allowed).toBe(true);
    }
    const blocked = limiter.check('1.2.3.4', 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
