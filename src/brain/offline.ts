import { detectSentenceLang, type OpuLang } from '../voice/langDetect.ts';
import type { OpuBrainResponse } from './schema.ts';

function formatCurrentTime(lang: OpuLang): string {
  const now = new Date();
  const hh = now.getHours();
  const mm = String(now.getMinutes()).padStart(2, '0');
  const periodEn = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;

  const weekdayEn = now.toLocaleDateString('en-US', { weekday: 'long' });
  const dateEn = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  if (lang === 'bn') {
    const dayPart =
      hh < 12 ? 'সকাল' : hh < 16 ? 'দুপুর' : hh < 19 ? 'বিকাল' : 'রাত';
    return `এখন ${dayPart} ${h12}টা ${mm} মিনিট, আজ ${weekdayEn}, ${dateEn}।`;
  }
  return `It's ${h12}:${mm} ${periodEn} right now on ${weekdayEn}, ${dateEn}.`;
}

/**
 * Built-in local fallback intent matcher when offline or server unreachable.
 * Handles common greetings, small talk, time/date, jokes, identity, thanks, goodbye, help.
 */
export function matchOfflineIntent(userText: string): OpuBrainResponse {
  const clean = userText.trim();
  const lower = clean.toLowerCase();
  const lang = detectSentenceLang(clean);

  // 1. Greeting
  if (
    /^(hi|hello|hey|good morning|good evening|good afternoon|yo|namaste|assalamu)\b/i.test(lower) ||
    /(হ্যালো|হাই|সালাম|কেমন আছো|নমস্কার|শুভ সকাল|শুভ সন্ধ্যা|কি খবর)/.test(clean)
  ) {
    if (lang === 'bn') {
      return {
        source: 'offline',
        segments: [
          {
            text: 'হাই! অনেক ভালো লাগছে তোমাকে দেখে। আমি এখন অফলাইনে আছি, কিন্তু তোমার সাথে গল্প করতে পারি!',
            lang: 'bn',
            emotion: 'big_smile',
            emotionIntensity: 0.85,
            gesture: 'wave',
            gaze: 'user',
            speakSpeed: 1.0,
          },
        ],
      };
    }
    return {
      source: 'offline',
      segments: [
        {
          text: 'Hey there! So lovely to see you. I am offline at the moment, but I am right here with you!',
          lang: 'en',
          emotion: 'big_smile',
          emotionIntensity: 0.85,
          gesture: 'wave',
          gaze: 'user',
          speakSpeed: 1.0,
        },
      ],
    };
  }

  // 2. How are you
  if (/(how are you|how r u|how's it going)/i.test(lower) || /(কেমন আছ|ভালো আছ|কি অবস্থা)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'আমি বেশ ফুরফুরে মেজাজে আছি! তুমি কেমন আছো আজ?',
              lang: 'bn',
              emotion: 'happy',
              emotionIntensity: 0.8,
              gesture: 'hand_on_chest',
              gaze: 'user',
              speakSpeed: 1.0,
            }
          : {
              text: 'I am feeling wonderful today, thank you for asking! How are you doing?',
              lang: 'en',
              emotion: 'happy',
              emotionIntensity: 0.8,
              gesture: 'hand_on_chest',
              gaze: 'user',
              speakSpeed: 1.0,
            },
      ],
    };
  }

  // 3. Thanks
  if (/(thank you|thanks|thx)/i.test(lower) || /(ধন্যবাদ|থ্যাংকস|অনেক ভালোবাসা)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'আরে না না, একদমই ধন্যবাদ লাগবে না! সবসময় পাশে আছি।',
              lang: 'bn',
              emotion: 'shy',
              emotionIntensity: 0.72,
              gesture: 'shy_hands',
              gaze: 'user',
              speakSpeed: 0.96,
            }
          : {
              text: 'Aww, you are always welcome! Happy to help anytime.',
              lang: 'en',
              emotion: 'shy',
              emotionIntensity: 0.72,
              gesture: 'shy_hands',
              gaze: 'user',
              speakSpeed: 0.96,
            },
      ],
    };
  }

  // 4. Goodbye
  if (/(bye|goodbye|see you|good night)/i.test(lower) || /(বাই|বিদায়|আসি|শুভ রাত্রি)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'আচ্ছা তাহলে, নিজের খেয়াল রেখো! আবার কথা হবে শিগগিরই।',
              lang: 'bn',
              emotion: 'empathy',
              emotionIntensity: 0.8,
              gesture: 'wave',
              gaze: 'user',
              speakSpeed: 0.95,
            }
          : {
              text: 'Take good care of yourself! Talk to you again very soon.',
              lang: 'en',
              emotion: 'empathy',
              emotionIntensity: 0.8,
              gesture: 'wave',
              gaze: 'user',
              speakSpeed: 0.95,
            },
      ],
    };
  }

  // 5. Who are you
  if (/(who are you|what is your name|tell me about yourself)/i.test(lower) || /(তুমি কে|তোমার নাম|পরিচয়)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'আমি অপু! তোমার বন্ধু আর ছোট্ট হলোগ্রাম সঙ্গী।',
              lang: 'bn',
              emotion: 'proud',
              emotionIntensity: 0.8,
              gesture: 'hand_on_chest',
              gaze: 'user',
              speakSpeed: 1.0,
            }
          : {
              text: 'I am OPU, your friendly little hologram companion!',
              lang: 'en',
              emotion: 'proud',
              emotionIntensity: 0.8,
              gesture: 'hand_on_chest',
              gaze: 'user',
              speakSpeed: 1.0,
            },
      ],
    };
  }

  // 6. Time / Date
  if (/(time|date|day today)/i.test(lower) || /(সময়|কয়টা বাজে|তারিখ|আজ কি বার)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        {
          text: formatCurrentTime(lang),
          lang,
          emotion: 'curious',
          emotionIntensity: 0.65,
          gesture: 'tilt_head_curious',
          gaze: 'user',
          speakSpeed: 1.0,
        },
      ],
    };
  }

  // 7. Joke
  if (/(joke|funny|laugh|হাসি)/i.test(lower) || /(মজার কথা|কৌতুক|হাসাও)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'একটা মজার কথা শুনবে? কম্পিউটার কেন কখনো ঠান্ডা লাগে না জানো? কারণ ওদের সবসময় উইন্ডোজ খোলা থাকে!',
              lang: 'bn',
              emotion: 'giggle',
              emotionIntensity: 0.85,
              gesture: 'lean_back_laugh',
              gaze: 'user',
              speakSpeed: 1.04,
            }
          : {
              text: 'Want a quick smile? Why did the hologram bring a flashlight? Because she wanted to brighten up the room!',
              lang: 'en',
              emotion: 'giggle',
              emotionIntensity: 0.85,
              gesture: 'lean_back_laugh',
              gaze: 'user',
              speakSpeed: 1.04,
            },
      ],
    };
  }

  // 8. Can't hear / audio problem
  if (/(can't hear|cannot hear|no sound|volume|mute)/i.test(lower) || /(শুনতে পাচ্ছি না|আওয়াজ|শোনা যাচ্ছে না)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'ওহ! আমার কথা কি শোনা যাচ্ছে না? ক্যাপশন চালু করে দিচ্ছি, আর তোমার ফোনের ভলিউম বাটন একটু বাড়িয়ে দেখো তো।',
              lang: 'bn',
              emotion: 'worried',
              emotionIntensity: 0.72,
              gesture: 'explain_open_palm',
              gaze: 'user',
              speakSpeed: 0.96,
            }
          : {
              text: 'Oh no, can you hear me okay? Try checking your device volume or turning on captions in the corner.',
              lang: 'en',
              emotion: 'worried',
              emotionIntensity: 0.72,
              gesture: 'explain_open_palm',
              gaze: 'user',
              speakSpeed: 0.96,
            },
      ],
    };
  }

  // 9. Help
  if (/(help|what can you do)/i.test(lower) || /(সাহায্য|কি করতে পার|হেল্প)/.test(clean)) {
    return {
      source: 'offline',
      segments: [
        lang === 'bn'
          ? {
              text: 'ইন্টারনেট থাকলে আমি তোমার সাথে সব বিষয়ে গল্প করতে আর সাহায্য করতে পারি। এখন অফলাইনে সময় বলা, শুভেচ্ছা আর ছোট গল্প করতে পারি।',
              lang: 'bn',
              emotion: 'empathy',
              emotionIntensity: 0.75,
              gesture: 'open_arms_welcome',
              gaze: 'user',
              speakSpeed: 0.98,
            }
          : {
              text: 'When online I can chat with you about anything in Bangla or English! While offline I can tell the time, share a quick joke, or just hang out.',
              lang: 'en',
              emotion: 'empathy',
              emotionIntensity: 0.75,
              gesture: 'open_arms_welcome',
              gaze: 'user',
              speakSpeed: 0.98,
            },
      ],
    };
  }

  // 10. General offline fallback
  return {
    source: 'offline',
    isFallback: true,
    segments: [
      lang === 'bn'
        ? {
            text: 'আমি এখন অফলাইনে আছি, তাই পুরো উত্তরটা আনতে পারছি না, তবে আমি এখনো তোমার সাথেই আছি।',
            lang: 'bn',
            emotion: 'empathy',
            emotionIntensity: 0.74,
            gesture: 'shrug',
            gaze: 'user',
            speakSpeed: 0.95,
          }
        : {
            text: 'I am offline right now so I cannot reach my full memory, but I am still right here with you.',
            lang: 'en',
            emotion: 'empathy',
            emotionIntensity: 0.74,
            gesture: 'shrug',
            gaze: 'user',
            speakSpeed: 0.95,
          },
    ],
  };
}
