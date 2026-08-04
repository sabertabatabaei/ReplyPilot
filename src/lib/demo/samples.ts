// Hand-written sample messages for the public demo — no real customer data,
// no dependency on the business inbox schema. Two per channel per language,
// covering a spread of tone (praise, complaint, plain question) so visitors
// see the reply style adapt.

export const DEMO_CHANNELS = ["google", "instagram", "whatsapp", "telegram", "email"] as const;
export type DemoChannel = (typeof DEMO_CHANNELS)[number];

export const DEMO_LANGUAGES = ["en", "fa"] as const;
export type DemoLanguage = (typeof DEMO_LANGUAGES)[number];

export const DEMO_TONES = ["formal", "friendly", "apologetic"] as const;
export type DemoTone = (typeof DEMO_TONES)[number];

export interface DemoSample {
  id: string;
  channel: DemoChannel;
  language: DemoLanguage;
  authorName: string;
  /** Only meaningful for the "google" channel. */
  rating?: number;
  content: string;
}

export const DEMO_SAMPLES: DemoSample[] = [
  // --- Google reviews ---
  {
    id: "google-en-1",
    channel: "google",
    language: "en",
    authorName: "Sarah M.",
    rating: 5,
    content:
      "Amazing service! The staff went above and beyond to help me find exactly what I needed. Will definitely come back.",
  },
  {
    id: "google-en-2",
    channel: "google",
    language: "en",
    authorName: "James K.",
    rating: 1,
    content:
      "Ordered online, item arrived damaged, and no one responded to my emails for a week. Very disappointed.",
  },
  {
    id: "google-fa-1",
    channel: "google",
    language: "fa",
    authorName: "مریم",
    rating: 5,
    content:
      "کیفیت خدمات فوق‌العاده بود! پرسنل خیلی مهربان و حرفه‌ای بودند، حتماً دوباره می‌آیم.",
  },
  {
    id: "google-fa-2",
    channel: "google",
    language: "fa",
    authorName: "علی",
    rating: 1,
    content:
      "سفارشم با تاخیر زیاد رسید و وقتی تماس گرفتم هیچ‌کس جواب نداد. واقعاً ناامیدکننده بود.",
  },

  // --- Instagram DMs ---
  {
    id: "instagram-en-1",
    channel: "instagram",
    language: "en",
    authorName: "@jenna.travels",
    content: "Hey! Do you ship internationally? I'm in Canada and love your products 😍",
  },
  {
    id: "instagram-en-2",
    channel: "instagram",
    language: "en",
    authorName: "@mike_fitness",
    content: "Is this still available in size M? Been trying to order for days!",
  },
  {
    id: "instagram-fa-1",
    channel: "instagram",
    language: "fa",
    authorName: "@sara_styles",
    content: "سلام! این محصول رنگ مشکی هم داره؟ خیلی خوشم اومد ازش 😍",
  },
  {
    id: "instagram-fa-2",
    channel: "instagram",
    language: "fa",
    authorName: "@reza.k",
    content: "سلام وقت بخیر، می‌شه بگید ارسال به شهرستان چقدر طول می‌کشه؟",
  },

  // --- WhatsApp ---
  {
    id: "whatsapp-en-1",
    channel: "whatsapp",
    language: "en",
    authorName: "+1 415 555 0199",
    content:
      "Hi, I placed order #4521 three days ago and haven't received a shipping update. Can you check?",
  },
  {
    id: "whatsapp-en-2",
    channel: "whatsapp",
    language: "en",
    authorName: "+44 7700 900123",
    content: "Quick question — do you offer gift wrapping for orders over $50?",
  },
  {
    id: "whatsapp-fa-1",
    channel: "whatsapp",
    language: "fa",
    authorName: "+98 912 345 6789",
    content:
      "سلام، سفارش من با کد ۴۵۲۱ سه روز پیش ثبت شده ولی هنوز وضعیت ارسال آپدیت نشده. می‌شه چک کنید؟",
  },
  {
    id: "whatsapp-fa-2",
    channel: "whatsapp",
    language: "fa",
    authorName: "+98 935 123 4567",
    content: "سلام ببخشید وقت خوبی هست؟ می‌خواستم بپرسم امکان تعویض سایز بعد از خرید هست؟",
  },

  // --- Telegram ---
  {
    id: "telegram-en-1",
    channel: "telegram",
    language: "en",
    authorName: "Alex N.",
    content:
      "Hey, is the workshop on Saturday still happening? Your last post didn't say if it's full yet.",
  },
  {
    id: "telegram-en-2",
    channel: "telegram",
    language: "en",
    authorName: "@priya_writes",
    content:
      "This is the second time my order's been missing an item at pickup. Not great — can someone actually sort this out?",
  },
  {
    id: "telegram-fa-1",
    channel: "telegram",
    language: "fa",
    authorName: "دانا ک.",
    content: "سلام، آیا امکانش هست کارت هدیه هم بخرم؟ برای تولد یه دوست می‌خوام.",
  },
  {
    id: "telegram-fa-2",
    channel: "telegram",
    language: "fa",
    authorName: "@yusuf.k",
    content:
      "برای سومین بار سفارشم ناقص تحویل داده شد. واقعاً راضی نیستم، لطفاً یه فکری براش بکنید.",
  },

  // --- Email ---
  {
    id: "email-en-1",
    channel: "email",
    language: "en",
    authorName: "David R.",
    content:
      "Hello, I've been a customer for over two years but the last two orders arrived late and customer service hasn't responded to my last three emails. I need this resolved.",
  },
  {
    id: "email-en-2",
    channel: "email",
    language: "en",
    authorName: "Emily T.",
    content:
      "Hi there, just wanted to say your new spring collection is beautiful! Quick question about the return policy though — how long do I have to return an item?",
  },
  {
    id: "email-fa-1",
    channel: "email",
    language: "fa",
    authorName: "حسین رضایی",
    content:
      "سلام، دو سال است مشتری شما هستم ولی دو سفارش آخر با تاخیر رسید و به سه ایمیل آخرم هم جواب داده نشده. لطفاً رسیدگی کنید.",
  },
  {
    id: "email-fa-2",
    channel: "email",
    language: "fa",
    authorName: "نگار احمدی",
    content:
      "سلام، مجموعه بهاره جدیدتان واقعاً زیباست! فقط یک سوال داشتم در مورد سیاست بازگشت کالا — چند روز فرصت دارم؟",
  },
];

export function getSamples(channel: DemoChannel, language: DemoLanguage): DemoSample[] {
  return DEMO_SAMPLES.filter((s) => s.channel === channel && s.language === language);
}
