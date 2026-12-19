// Batch 3/4/5 actions: Noor AI tutor + canvas/gallery, premium & manual
// bKash/Nagad payments, settings/profile/avatar, blog/FAQ/legal content,
// Facebook-like discussion, mock-exam wizard backend, history, sync/launch.
// Spread into the main Actions map in actions.ts.
import { defineAction, z, type Ctx } from "./sdk";
import { asc, desc, eq, and } from "./drizzle";
import * as schema from "./schema";
import { resolveSessionUser } from "./store";

type UserRow = typeof schema.users.$inferSelect;
type QuestionRow = typeof schema.questions.$inferSelect;
type ProfileRow = typeof schema.userProfiles.$inferSelect;

// Shared session behaviour: 90-day sliding expiry; only a truly
// missing/expired token is "মেয়াদ শেষ" (see store.resolveSessionUser).
async function requireUser(ctx: Ctx, token: string): Promise<UserRow> {
  return resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
}
async function requireAdmin(ctx: Ctx, token: string): Promise<UserRow> {
  const user = await requireUser(ctx, token);
  if (user.role !== "admin") throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
  return user;
}
async function optionalUser(ctx: Ctx, token: string): Promise<UserRow | null> {
  if (!token) return null;
  try { return await requireUser(ctx, token); } catch { return null; }
}

function parseArr(s: string): string[] {
  try { const v = JSON.parse(s) as unknown; return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
function parseObj(s: string): Record<string, unknown> {
  try { const v = JSON.parse(s) as unknown; return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; } catch { return {}; }
}
function todayKeyOf(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function validDayKey(s: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : todayKeyOf();
}
async function hashPassword(identifier: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`noor:${identifier.toLowerCase()}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function storeImage(ctx: Ctx, dataBase64: string, mimeType: string, prefix: string): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new Error("ছবি JPG, PNG বা WebP হতে হবে।");
  }
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength === 0 || bytes.byteLength > 4_000_000) throw new Error("ছবি ৪ MB-এর বেশি হতে পারবে না।");
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const key = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`;
  await ctx.blobs.put(key, bytes, { contentType: mimeType });
  return key;
}
async function blobUrl(ctx: Ctx, key: string): Promise<string> {
  if (!key) return "";
  try { return await ctx.blobs.getUrl(key); } catch { return ""; }
}
// link is a client navigation hint: "video:<id>", "discussion:<postId>",
// "friend:<userId>", "battle:<id>", "profile:<userId>" ("" = no target).
async function notify(ctx: Ctx, userId: number, kind: string, title: string, body = "", link = ""): Promise<void> {
  if (!userId) return;
  await ctx.db<typeof schema>().insert(schema.notifications).values({ userId, kind, title, body, link });
}

// ---- commerce / AI settings (admin-editable, stored in app_settings) ----
interface CreditPack { credits: number; price: number }
interface Commerce {
  bkashNumber: string; nagadNumber: string; instructions: string;
  creditPacks: CreditPack[];
  aiChatCost: number; aiCanvasCost: number; freeDailyCredits: number;
  explanationFreeLimit: number;
  youtubeChannelUrl: string; lastSyncNote: string; lastSyncAt: string;
  launchChecklist: Record<string, boolean>;
  premiumEnabled: boolean; premiumMessage: string;
  aiEnabled: boolean; canvasEnabled: boolean; discussionEnabled: boolean;
  avatarEnabled: boolean; explanationLockEnabled: boolean; premiumVideoLockEnabled: boolean;
}
const DEFAULT_COMMERCE: Commerce = {
  bkashNumber: "", nagadNumber: "",
  instructions: "নম্বরে Send Money করে Transaction ID (TrxID) ও যে নম্বর থেকে পাঠিয়েছেন তা নিচে দিন। অ্যাডমিন যাচাই করে অনুমোদন দিলেই Premium/ক্রেডিট চালু হবে।",
  creditPacks: [
    { credits: 50, price: 50 }, { credits: 150, price: 120 }, { credits: 500, price: 350 },
  ],
  aiChatCost: 1, aiCanvasCost: 5, freeDailyCredits: 10,
  explanationFreeLimit: 20,
  youtubeChannelUrl: "", lastSyncNote: "", lastSyncAt: "",
  launchChecklist: {},
  premiumEnabled: false,
  premiumMessage: "Premium শীঘ্রই আসছে। এখন সব ফিচার ফ্রি-তেই ব্যবহার করুন — চালু হলে এখানেই জানানো হবে।",
  aiEnabled: true, canvasEnabled: true, discussionEnabled: true,
  avatarEnabled: true, explanationLockEnabled: false, premiumVideoLockEnabled: true,
};
const commerceSchema = z.object({
  bkashNumber: z.string().trim().max(30), nagadNumber: z.string().trim().max(30),
  instructions: z.string().trim().max(1000),
  creditPacks: z.array(z.object({
    credits: z.number().int().min(1).max(100000), price: z.number().int().min(0).max(100000),
  })).max(10),
  aiChatCost: z.number().int().min(0).max(100),
  aiCanvasCost: z.number().int().min(0).max(500),
  freeDailyCredits: z.number().int().min(0).max(1000),
  explanationFreeLimit: z.number().int().min(0).max(10000),
  youtubeChannelUrl: z.string().trim().max(300),
  lastSyncNote: z.string().trim().max(500),
  lastSyncAt: z.string().max(40),
  launchChecklist: z.record(z.string().max(60), z.boolean()),
  premiumEnabled: z.boolean(), premiumMessage: z.string().trim().max(500),
  aiEnabled: z.boolean(), canvasEnabled: z.boolean(), discussionEnabled: z.boolean(),
  avatarEnabled: z.boolean(), explanationLockEnabled: z.boolean(),
  premiumVideoLockEnabled: z.boolean(),
});
async function getCommerce(ctx: Ctx): Promise<Commerce> {
  const rows = await ctx.db<typeof schema>().select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "commerce")).limit(1);
  if (!rows[0]) return { ...DEFAULT_COMMERCE };
  try {
    const parsed = JSON.parse(rows[0].value) as Partial<Commerce>;
    return {
      ...DEFAULT_COMMERCE, ...parsed,
      creditPacks: Array.isArray(parsed.creditPacks) && parsed.creditPacks.length ? parsed.creditPacks : DEFAULT_COMMERCE.creditPacks,
      launchChecklist: parsed.launchChecklist && typeof parsed.launchChecklist === "object" ? parsed.launchChecklist : {},
    };
  } catch { return { ...DEFAULT_COMMERCE }; }
}
async function saveCommerce(ctx: Ctx, c: Commerce): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "commerce")).limit(1);
  if (existing.length) {
    await db.update(schema.appSettings).set({ value: JSON.stringify(c) }).where(eq(schema.appSettings.key, "commerce"));
  } else {
    await db.insert(schema.appSettings).values({ key: "commerce", value: JSON.stringify(c) });
  }
}

// ---- profile / premium / credits ----
async function getProfile(ctx: Ctx, userId: number): Promise<ProfileRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.userProfiles).where(eq(schema.userProfiles.userId, userId)).limit(1);
  if (rows[0]) return rows[0];
  await db.insert(schema.userProfiles).values({ userId });
  const created = await db.select().from(schema.userProfiles).where(eq(schema.userProfiles.userId, userId)).limit(1);
  const row = created[0];
  if (!row) throw new Error("প্রোফাইল তৈরি করা যায়নি।");
  return row;
}
function premiumActive(p: ProfileRow): boolean {
  return Boolean(p.premiumUntil) && Date.parse(p.premiumUntil) > Date.now();
}
async function creditInfo(ctx: Ctx, user: UserRow, dayKeyRaw: string) {
  const commerce = await getCommerce(ctx);
  const profile = await getProfile(ctx, user.id);
  const dayKey = validDayKey(dayKeyRaw);
  const usedToday = profile.creditsDayKey === dayKey ? profile.creditsDayUsed : 0;
  const premium = user.role === "admin" || premiumActive(profile);
  return {
    commerce, profile, premium,
    balance: profile.credits,
    freeDaily: commerce.freeDailyCredits,
    freeLeftToday: Math.max(0, commerce.freeDailyCredits - usedToday),
    chatCost: commerce.aiChatCost, canvasCost: commerce.aiCanvasCost,
  };
}
async function spendCredits(ctx: Ctx, user: UserRow, cost: number, dayKeyRaw: string): Promise<{ balance: number; freeLeftToday: number; premium: boolean }> {
  const info = await creditInfo(ctx, user, dayKeyRaw);
  if (info.premium || cost <= 0) {
    return { balance: info.balance, freeLeftToday: info.freeLeftToday, premium: info.premium };
  }
  const dayKey = validDayKey(dayKeyRaw);
  const fromFree = Math.min(info.freeLeftToday, cost);
  const fromBalance = cost - fromFree;
  if (fromBalance > info.balance) {
    throw new Error(`ক্রেডিট শেষ। আজকের ফ্রি ক্রেডিট ${info.freeLeftToday}টি বাকি, ব্যালেন্স ${info.balance}টি — কাল আবার ফ্রি ক্রেডিট পাবেন, অথবা অ্যাডমিনকে ক্রেডিট বাড়াতে বলুন।`);
  }
  const db = ctx.db<typeof schema>();
  const usedToday = (info.profile.creditsDayKey === dayKey ? info.profile.creditsDayUsed : 0) + fromFree;
  await db.update(schema.userProfiles).set({
    credits: info.balance - fromBalance,
    creditsDayKey: dayKey, creditsDayUsed: usedToday, updatedAt: new Date(),
  }).where(eq(schema.userProfiles.userId, user.id));
  return { balance: info.balance - fromBalance, freeLeftToday: Math.max(0, info.freeDaily - usedToday), premium: false };
}

// ---- starter content (admin-editable; seeded once when tables are empty) ----
async function ensureContentSeed(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const plans = await db.select().from(schema.premiumPlans).limit(1);
  if (!plans.length) {
    await db.insert(schema.premiumPlans).values([
      { name: "১ মাস", days: 30, price: 199, oldPrice: 299, popular: 0, sortOrder: 1 },
      { name: "৩ মাস", days: 90, price: 499, oldPrice: 799, popular: 1, sortOrder: 2 },
      { name: "১ বছর", days: 365, price: 1499, oldPrice: 2499, popular: 0, sortOrder: 3 },
    ]);
  }
  const couponRows = await db.select().from(schema.coupons).limit(1);
  if (!couponRows.length) {
    await db.insert(schema.coupons).values([{ code: "WELCOME10", percent: 10, maxUses: 0, active: 1 }]);
  }
  const faqRows = await db.select().from(schema.faqs).limit(1);
  if (!faqRows.length) {
    await db.insert(schema.faqs).values([
      { question: "ভিডিও চলছে না কেন?", answer: "ভিডিও YouTube থেকে চলে। থাম্বনেইলে প্লে বাটনে ক্লিক করুন — প্লেয়ার লোড না হলে নিজে থেকে বিকল্প প্লেয়ারে যাবে। তবু না চললে ইন্টারনেট সংযোগ দেখুন, পেজ রিলোড করুন, অথবা প্রশ্নের ফ্ল্যাগ বাটনে রিপোর্ট করুন। ভিডিওতে embedding বন্ধ থাকলে অ্যাডমিনকে YouTube Studio-তে “Allow embedding” চালু করতে হবে।", sortOrder: 1 },
      { question: "প্রশ্নে ভুল থাকলে কী করব?", answer: "প্রতিটা প্রশ্নের পাশে ফ্ল্যাগ (রিপোর্ট) বাটন আছে। সমস্যার ধরন বেছে নিজের ভাষায় লিখে পাঠান। রিপোর্ট অ্যাডমিন প্যানেলে জমা হবে, অবস্থা সেটিংস → রিপোর্ট করা প্রশ্নে দেখতে পারবেন।", sortOrder: 2 },
      { question: "Premium কবে আসবে?", answer: "Premium শীঘ্রই আসছে। এখন সব ফিচার ফ্রি-তেই ব্যবহার করা যাচ্ছে; চালু হলে Premium পেজেই জানানো হবে।", sortOrder: 3 },
      { question: "Noor AI ক্রেডিট কী?", answer: "প্রতিদিন নির্দিষ্ট সংখ্যক ফ্রি ক্রেডিট পাবেন। AI চ্যাট ও AI ক্যানভাসে ক্রেডিট খরচ হয়; Premium থাকলে ক্রেডিট কাটে না। ক্রেডিট শেষ হলে পরদিন আবার ফ্রি ক্রেডিট পাবেন।", sortOrder: 4 },
      { question: "স্ট্রিক কীভাবে ধরে রাখব?", answer: "প্রতিদিন অন্তত কিছু প্র্যাকটিস, পরীক্ষা, ভিডিও ক্লাস বা রিভিশন করলেই ওই দিন স্ট্রিকে যোগ হবে। মিস হলে মাসে নির্দিষ্ট সংখ্যক স্ট্রিক ফ্রিজ নিজে থেকে ব্যবহার হয়ে স্ট্রিক রক্ষা করবে।", sortOrder: 5 },
      { question: "আমার পড়ার সময় ও রিপোর্ট কার্ড কোথায়?", answer: "প্রগ্রেস পেজের “আমার রিপোর্ট কার্ড” অংশে আজ/সপ্তাহ/মোট পড়ার সময়, ভিডিও ও প্রশ্নে দেওয়া সময়, সঠিক হার, স্ট্রিক, XP ও বিষয়ভিত্তিক রিপোর্ট দেখা যায়।", sortOrder: 6 },
      { question: "পরীক্ষা মাঝপথে বন্ধ হয়ে গেলে?", answer: "উত্তর সার্ভারে সেভ থাকে। আবার পরীক্ষা সেকশনে গেলে অসমাপ্ত পরীক্ষা চালিয়ে যাওয়ার অপশন পাবেন; সময় শেষ হয়ে গেলে অটো সাবমিট হবে।", sortOrder: 7 },
    ]);
  }
  const blogRows = await db.select().from(schema.blogPosts).limit(1);
  if (!blogRows.length) {
    await db.insert(schema.blogPosts).values([
      { title: "প্রতিদিন ৩০ মিনিটের রুটিনে স্ট্রিক ধরে রাখুন", category: "পড়াশোনা", featured: 1, body: "বড় লক্ষ্যের চেয়ে ছোট ধারাবাহিকতাই কাজ করে। প্রতিদিন একটি অধ্যায়ের ১০টি প্রশ্ন, ভুলগুলো স্মার্ট রিভিশনে ঝালাই, আর সপ্তাহে একটি মডেল টেস্ট — এই ছন্দেই সঠিক হার বাড়ে।\n\nসকালে ভিডিও ক্লাস, বিকেলে প্র্যাকটিস, রাতে ভুলের খাতা — সময় ভাগ করে নিলে একঘেয়েমি আসে না। স্ট্রিক ভাঙার ভয় নয়, অভ্যাসটাই আসল সম্পদ।" },
      { title: "ভুলের খাতা: সবচেয়ে দামি সম্পদ", category: "কৌশল", featured: 0, body: "ভুল প্রশ্ন মুছে ফেলার জিনিস নয়। প্র্যাকটিসে ভুল আর পরীক্ষায় ভুল আলাদা খাতায় জমে; ১, ৩, ৭, ১৫, ৩০ দিন পর স্মার্ট রিভিশনে ফিরে আসে। একই ভুল দ্বিতীয়বার না হলেই বুঝবেন শেখা হয়েছে।" },
      { title: "মেডিকেল/বুয়েট স্ট্যান্ডার্ড প্রশ্নে সময় ব্যবস্থাপনা", category: "অ্যাডমিশন", featured: 0, body: "১০০ প্রশ্নে ৬০ মিনিট মানে প্রশ্নপ্রতি ৩৬ সেকেন্ড। প্রথম পাসে সহজগুলো শেষ করুন, কঠিনে ফ্ল্যাগ দিয়ে এগিয়ে যান, শেষে ফিরে আসুন। নেগেটিভ মার্কিং থাকলে আন্দাজে উত্তর কমান।" },
      { title: "অধ্যায় ধরে পড়া বনাম এলোমেলো প্র্যাকটিস", category: "পড়াশোনা", featured: 0, body: "নতুন অধ্যায় শেখার সময় টপিক-সাবটপিক ধরে প্রশ্ন করুন, তারপর মক পরীক্ষায় সব মিশিয়ে দিন। প্রথমে গভীরতা, পরে গতি — এই ক্রমেই বোর্ড ও অ্যাডমিশন দুটোতেই ভালো করা যায়।" },
    ]);
  }
  const pageRows = await db.select().from(schema.sitePages).limit(1);
  if (!pageRows.length) {
    await db.insert(schema.sitePages).values([
      { key: "about", title: "আমাদের সম্পর্কে", body: "নূর এডুকেশন — একজন ছাত্রের শুধু মোবাইল বা কম্পিউটার থাকলেই পড়াশোনার সবকিছু এক জায়গায়: ভিডিও ক্লাস, প্রশ্নব্যাংক, পরীক্ষা, ভুলের খাতা, স্মার্ট রিভিশন, ডিসকাশন আর রিপোর্ট কার্ড।\n\nSSC, HSC ও অ্যাডমিশন (মেডিকেল, বুয়েট, ভার্সিটি) প্রস্তুতির জন্য অধ্যায়-টপিক-সাবটপিক ধরে সাজানো প্রশ্ন, ব্যাখ্যা ও ভিডিও ক্লাস এখানে পাবেন।" },
      { key: "terms", title: "ব্যবহারের শর্ত", body: "নূর এডুকেশন শিক্ষামূলক প্র্যাকটিসের জন্য। প্রশ্ন, ব্যাখ্যা ও ভিডিও ব্যক্তিগত পড়াশোনার কাজে ব্যবহার করুন; অ্যাকাউন্ট অন্যের সঙ্গে ভাগ করবেন না।\n\nভুল তথ্য পেলে রিপোর্ট করুন — যাচাই করে ঠিক করা হবে। ডিসকাশনে অশালীন বা অন্যের ক্ষতি করে এমন পোস্ট মুছে ফেলা হতে পারে এবং অ্যাকাউন্ট বন্ধ হতে পারে।" },
      { key: "privacy", title: "গোপনীয়তা নীতি", body: "আপনার প্র্যাকটিস, পরীক্ষা, ভিডিও দেখা ও পড়ার সময় আপনার অ্যাকাউন্টের সঙ্গেই সেভ থাকে — রিপোর্ট কার্ড, স্ট্রিক ও লিডারবোর্ড তৈরির জন্য। পাসওয়ার্ড হ্যাশ আকারে সংরক্ষিত হয়, মূল পাসওয়ার্ড কেউ দেখতে পারে না।\n\nআপনার তথ্য তৃতীয় পক্ষের কাছে বিক্রি করা হয় না। অ্যাকাউন্ট মুছতে চাইলে সেটিংস থেকে নিজেই মুছতে পারবেন।" },
      { key: "refund", title: "রিফান্ড নীতি", body: "এখন নূর এডুকেশনের সব ফিচার ফ্রি। Premium চালু হলে তার শর্ত ও রিফান্ড নীতি এখানেই প্রকাশ করা হবে।" },
    ]);
  }
  const groupRows = await db.select().from(schema.discussionGroups).limit(1);
  if (!groupRows.length) {
    await db.insert(schema.discussionGroups).values([
      { name: "HSC সবার আড্ডা", subject: "", track: "HSC", description: "HSC পরীক্ষার্থীদের সাধারণ আলোচনা, রুটিন আর টিপস।" },
      { name: "SSC সবার আড্ডা", subject: "", track: "SSC", description: "SSC পরীক্ষার্থীদের আলোচনা ও সাহায্য।" },
      { name: "অ্যাডমিশন যোদ্ধা", subject: "", track: "Admission", description: "মেডিকেল, বুয়েট, ভার্সিটি ভর্তি প্রস্তুতির আলোচনা।" },
      { name: "বাংলা", subject: "বাংলা", track: "", description: "বাংলা ১ম ও ২য় পত্রের প্রশ্নোত্তর।" },
      { name: "English", subject: "English", track: "", description: "English grammar, vocabulary and writing help." },
      { name: "ICT", subject: "ICT", track: "", description: "তথ্য ও যোগাযোগ প্রযুক্তির আলোচনা।" },
      { name: "পদার্থবিজ্ঞান", subject: "পদার্থবিজ্ঞান", track: "", description: "পদার্থবিজ্ঞানের কনসেপ্ট ও গাণিতিক সমস্যা।" },
      { name: "রসায়ন", subject: "রসায়ন", track: "", description: "রসায়নের বিক্রিয়া, গণনা ও কনসেপ্ট।" },
      { name: "জীববিজ্ঞান", subject: "জীববিজ্ঞান", track: "", description: "জীববিজ্ঞানের চিত্র, নামকরণ ও কনসেপ্ট।" },
      { name: "উচ্চতর গণিত", subject: "উচ্চতর গণিত", track: "", description: "গণিতের সমস্যা ও সমাধান।" },
    ]);
  }
}

const planSchema = z.object({
  id: z.number(), name: z.string(), days: z.number(), price: z.number(),
  oldPrice: z.number(), popular: z.boolean(), active: z.boolean(), sortOrder: z.number(),
});
function toPlan(p: typeof schema.premiumPlans.$inferSelect) {
  return { id: p.id, name: p.name, days: p.days, price: p.price, oldPrice: p.oldPrice, popular: p.popular === 1, active: p.active === 1, sortOrder: p.sortOrder };
}
const paymentSchema = z.object({
  id: z.number(), kind: z.string(), planId: z.number().nullable(), planName: z.string(),
  creditsAmount: z.number(), amount: z.number(), method: z.string(),
  senderNumber: z.string(), txnId: z.string(), couponCode: z.string(),
  status: z.string(), adminNote: z.string(), createdAt: z.string(),
  payerName: z.string(), beneficiaryName: z.string(), beneficiaryId: z.number(),
});
type PaymentRow = typeof schema.paymentRequests.$inferSelect;
function toPayment(p: PaymentRow, names: Map<number, string>, planNames: Map<number, string>) {
  return {
    id: p.id, kind: p.kind, planId: p.planId,
    planName: p.planId ? (planNames.get(p.planId) ?? "") : "",
    creditsAmount: p.creditsAmount, amount: p.amount, method: p.method,
    senderNumber: p.senderNumber, txnId: p.txnId, couponCode: p.couponCode,
    status: p.status, adminNote: p.adminNote, createdAt: p.createdAt.toISOString(),
    payerName: names.get(p.userId) ?? "", beneficiaryName: names.get(p.beneficiaryId) ?? "",
    beneficiaryId: p.beneficiaryId,
  };
}
async function paymentMaps(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const users = await db.select().from(schema.users);
  const plans = await db.select().from(schema.premiumPlans);
  return {
    names: new Map(users.map((u) => [u.id, u.name])),
    planNames: new Map(plans.map((p) => [p.id, p.name])),
  };
}

const profileOutSchema = z.object({
  userId: z.number(), name: z.string(), identifier: z.string(), role: z.string(),
  track: z.string(), examYear: z.number().nullable(), school: z.string(), district: z.string(),
  photoUrl: z.string(), dob: z.string(), gender: z.string(), address: z.string(),
  groupName: z.string(), avatar: z.record(z.string(), z.string()),
  language: z.string(), sound: z.boolean(), whatsappNotif: z.boolean(),
  premium: z.boolean(), premiumUntil: z.string(),
  credits: z.number(), freeLeftToday: z.number(), freeDaily: z.number(),
  chatCost: z.number(), canvasCost: z.number(), explanationFreeLimit: z.number(),
  premiumEnabled: z.boolean(), premiumMessage: z.string(),
  aiEnabled: z.boolean(), canvasEnabled: z.boolean(), discussionEnabled: z.boolean(),
  avatarEnabled: z.boolean(), explanationLockEnabled: z.boolean(),
  premiumVideoLockEnabled: z.boolean(),
  completionPct: z.number(), batchName: z.string(),
});
async function profileOut(ctx: Ctx, user: UserRow, dayKey: string) {
  const info = await creditInfo(ctx, user, dayKey);
  const p = info.profile;
  const avatarRaw = parseObj(p.avatar);
  const avatar: Record<string, string> = {};
  for (const [k, v] of Object.entries(avatarRaw)) avatar[k] = String(v);
  let batchName = "";
  if (user.batchId) {
    const rows = await ctx.db<typeof schema>().select().from(schema.batches)
      .where(eq(schema.batches.id, user.batchId)).limit(1);
    batchName = rows[0]?.name ?? "";
  }
  const checks = [
    Boolean(user.name), Boolean(p.photoBlobKey) || Object.keys(avatar).length > 0,
    Boolean(p.dob), Boolean(p.gender), Boolean(p.address), Boolean(user.school),
    Boolean(user.district), Boolean(p.groupName), Boolean(user.examYear), Boolean(user.track),
  ];
  return {
    userId: user.id, name: user.name, identifier: user.identifier, role: user.role,
    track: user.track, examYear: user.examYear, school: user.school, district: user.district,
    photoUrl: await blobUrl(ctx, p.photoBlobKey),
    dob: p.dob, gender: p.gender, address: p.address, groupName: p.groupName,
    avatar, language: p.language, sound: p.sound === 1, whatsappNotif: p.whatsappNotif === 1,
    premium: info.premium, premiumUntil: p.premiumUntil,
    credits: info.balance, freeLeftToday: info.freeLeftToday, freeDaily: info.freeDaily,
    chatCost: info.chatCost, canvasCost: info.canvasCost,
    explanationFreeLimit: info.commerce.explanationFreeLimit,
    premiumEnabled: info.commerce.premiumEnabled, premiumMessage: info.commerce.premiumMessage,
    aiEnabled: info.commerce.aiEnabled, canvasEnabled: info.commerce.canvasEnabled,
    discussionEnabled: info.commerce.discussionEnabled,
    avatarEnabled: info.commerce.avatarEnabled,
    explanationLockEnabled: info.commerce.explanationLockEnabled,
    premiumVideoLockEnabled: info.commerce.premiumVideoLockEnabled,
    completionPct: Math.round((checks.filter(Boolean).length / checks.length) * 100),
    batchName,
  };
}

export const extraActions = {
  myProfile: defineAction({
    description: "Returns the signed-in user's extended profile: photo, avatar, premium status, AI credits, app preferences, and profile completion.",
    request: z.object({ token: z.string().max(200), dayKey: z.string().max(10).default("") }),
    response: z.object({ profile: profileOutSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      return { profile: await profileOut(ctx, user, args.dayKey) };
    },
  }),

  saveProfileExtra: defineAction({
    description: "Saves extended profile fields: date of birth, gender, address, group, language, sound and WhatsApp notification preferences.",
    request: z.object({
      token: z.string().max(200),
      dob: z.string().max(10).default(""), gender: z.string().trim().max(30).default(""),
      address: z.string().trim().max(300).default(""), groupName: z.string().trim().max(60).default(""),
      language: z.string().max(10).default("bn"), sound: z.boolean().default(true),
      whatsappNotif: z.boolean().default(false),
    }),
    response: z.object({ profile: profileOutSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await getProfile(ctx, user.id);
      await ctx.db<typeof schema>().update(schema.userProfiles).set({
        dob: args.dob, gender: args.gender, address: args.address, groupName: args.groupName,
        language: args.language, sound: args.sound ? 1 : 0,
        whatsappNotif: args.whatsappNotif ? 1 : 0, updatedAt: new Date(),
      }).where(eq(schema.userProfiles.userId, user.id));
      ctx.invalidateQueries();
      return { profile: await profileOut(ctx, user, "") };
    },
  }),

  saveAvatar: defineAction({
    description: "Saves the student's SVG avatar-builder choices as their profile avatar.",
    request: z.object({
      token: z.string().max(200),
      avatar: z.record(z.string().max(40), z.string().max(60)),
    }),
    response: z.object({ profile: profileOutSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (!(await getCommerce(ctx)).avatarEnabled && user.role !== "admin") throw new Error("অ্যাভাটার এডিটর এখন বন্ধ আছে।");
      await getProfile(ctx, user.id);
      await ctx.db<typeof schema>().update(schema.userProfiles)
        .set({ avatar: JSON.stringify(args.avatar), updatedAt: new Date() })
        .where(eq(schema.userProfiles.userId, user.id));
      ctx.invalidateQueries();
      return { profile: await profileOut(ctx, user, "") };
    },
  }),

  uploadProfilePhoto: defineAction({
    description: "Uploads a profile photo image and stores it as an owned blob.",
    request: z.object({
      token: z.string().max(200),
      dataBase64: z.string().min(1).max(6_000_000), mimeType: z.string().max(60),
    }),
    response: z.object({ profile: profileOutSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await getProfile(ctx, user.id);
      const key = await storeImage(ctx, args.dataBase64, args.mimeType, `profile-${user.id}`);
      await ctx.db<typeof schema>().update(schema.userProfiles)
        .set({ photoBlobKey: key, updatedAt: new Date() })
        .where(eq(schema.userProfiles.userId, user.id));
      ctx.invalidateQueries();
      return { profile: await profileOut(ctx, user, "") };
    },
  }),

  deleteAccount: defineAction({
    description: "Permanently deletes the signed-in student's account and their personal data after password confirmation.",
    request: z.object({ token: z.string().max(200), password: z.string().min(1).max(72) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (user.role === "admin") throw new Error("অ্যাডমিন অ্যাকাউন্ট এখান থেকে মোছা যাবে না।");
      if (user.passwordHash !== (await hashPassword(user.identifier, args.password))) {
        throw new Error("পাসওয়ার্ড মেলেনি।");
      }
      const db = ctx.db<typeof schema>();
      const uid = user.id;
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, uid));
      await db.delete(schema.attempts).where(eq(schema.attempts.userId, uid));
      await db.delete(schema.savedQuestions).where(eq(schema.savedQuestions.userId, uid));
      await db.delete(schema.examAttempts).where(eq(schema.examAttempts.userId, uid));
      await db.delete(schema.examMistakes).where(eq(schema.examMistakes.userId, uid));
      await db.delete(schema.questionReports).where(eq(schema.questionReports.userId, uid));
      await db.delete(schema.userProfiles).where(eq(schema.userProfiles.userId, uid));
      await db.delete(schema.notifications).where(eq(schema.notifications.userId, uid));
      await db.delete(schema.aiMessages).where(eq(schema.aiMessages.userId, uid));
      await db.delete(schema.aiThreads).where(eq(schema.aiThreads.userId, uid));
      await db.delete(schema.users).where(eq(schema.users.id, uid));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  premiumCatalog: defineAction({
    description: "Premium page data: admin-set plans, credit packs, bKash/Nagad payment numbers and instructions, and the student's subscription + payment history.",
    request: z.object({ token: z.string().max(200), dayKey: z.string().max(10).default("") }),
    response: z.object({
      plans: z.array(planSchema),
      creditPacks: z.array(z.object({ credits: z.number(), price: z.number() })),
      bkashNumber: z.string(), nagadNumber: z.string(), instructions: z.string(),
      premiumEnabled: z.boolean(), premiumMessage: z.string(),
      profile: profileOutSchema,
      myPayments: z.array(paymentSchema),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const commerce = await getCommerce(ctx);
      const plans = (await db.select().from(schema.premiumPlans).orderBy(asc(schema.premiumPlans.sortOrder)))
        .filter((p) => p.active === 1).map(toPlan);
      const { names, planNames } = await paymentMaps(ctx);
      const myPayments = (await db.select().from(schema.paymentRequests)
        .where(eq(schema.paymentRequests.userId, user.id)).orderBy(desc(schema.paymentRequests.id)))
        .slice(0, 20).map((p) => toPayment(p, names, planNames));
      return {
        plans, creditPacks: commerce.creditPacks,
        bkashNumber: commerce.bkashNumber, nagadNumber: commerce.nagadNumber,
        instructions: commerce.instructions,
        premiumEnabled: commerce.premiumEnabled, premiumMessage: commerce.premiumMessage,
        profile: await profileOut(ctx, user, args.dayKey),
        myPayments,
      };
    },
  }),

  validateCoupon: defineAction({
    description: "Checks a coupon code against an amount and returns the discount.",
    request: z.object({ token: z.string().max(200), code: z.string().trim().min(1).max(40), amount: z.number().int().min(0).max(1000000) }),
    response: z.object({ ok: z.boolean(), percent: z.number(), discount: z.number(), finalAmount: z.number(), message: z.string() }),
    async handler(ctx, args) {
      await requireUser(ctx, args.token);
      await ensureContentSeed(ctx);
      const rows = await ctx.db<typeof schema>().select().from(schema.coupons)
        .where(eq(schema.coupons.code, args.code.toUpperCase())).limit(1);
      const coupon = rows[0];
      if (!coupon || coupon.active !== 1) {
        return { ok: false, percent: 0, discount: 0, finalAmount: args.amount, message: "এই কুপনটি ঠিক নেই বা বন্ধ আছে।" };
      }
      if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
        return { ok: false, percent: 0, discount: 0, finalAmount: args.amount, message: "এই কুপনের ব্যবহার শেষ হয়ে গেছে।" };
      }
      const discount = Math.round((args.amount * coupon.percent) / 100);
      return {
        ok: true, percent: coupon.percent, discount,
        finalAmount: Math.max(0, args.amount - discount),
        message: `কুপন লেগেছে — ${coupon.percent}% ছাড়!`,
      };
    },
  }),

  searchGiftUser: defineAction({
    description: "Finds a student by phone/identifier so Premium can be gifted to them. Returns only name and track.",
    request: z.object({ token: z.string().max(200), query: z.string().trim().min(4).max(60) }),
    response: z.object({
      results: z.array(z.object({ id: z.number(), name: z.string(), track: z.string(), identifierHint: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const q = args.query.toLowerCase();
      const users = await ctx.db<typeof schema>().select().from(schema.users);
      const results = users
        .filter((u) => u.id !== user.id && u.role === "student" && u.isSample === 0 && u.active === 1
          && u.identifier.toLowerCase().includes(q))
        .slice(0, 8)
        .map((u) => ({
          id: u.id, name: u.name, track: u.track,
          identifierHint: u.identifier.length > 4 ? `•••${u.identifier.slice(-4)}` : "•••",
        }));
      return { results };
    },
  }),

  submitPayment: defineAction({
    description: "Submits a manual bKash/Nagad payment (Premium plan, AI credits, or gift Premium) with transaction ID for admin approval. Amount is computed server-side from the plan/pack and coupon.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["premium", "credits", "gift"]),
      planId: z.number().int().nullable().default(null),
      creditsAmount: z.number().int().min(0).max(100000).default(0),
      beneficiaryId: z.number().int().nullable().default(null),
      method: z.enum(["bkash", "nagad"]),
      senderNumber: z.string().trim().min(6).max(30),
      txnId: z.string().trim().min(4).max(60),
      couponCode: z.string().trim().max(40).default(""),
    }),
    response: z.object({ payment: paymentSchema, message: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const commerce = await getCommerce(ctx);
      const number = args.method === "bkash" ? commerce.bkashNumber : commerce.nagadNumber;
      if (!number) {
        throw new Error(`${args.method === "bkash" ? "bKash" : "Nagad"} নম্বর এখনো অ্যাডমিন সেট করেননি। অন্য পদ্ধতি বেছে নিন বা অ্যাডমিনকে জানান।`);
      }
      let amount = 0;
      let beneficiaryId = user.id;
      if (args.kind === "credits") {
        const pack = commerce.creditPacks.find((p) => p.credits === args.creditsAmount);
        if (!pack) throw new Error("ক্রেডিট প্যাকটি পাওয়া যায়নি। পেজ রিলোড করে আবার চেষ্টা করুন।");
        amount = pack.price;
      } else {
        if (!args.planId) throw new Error("প্ল্যান বেছে নিন।");
        const plans = await db.select().from(schema.premiumPlans).where(eq(schema.premiumPlans.id, args.planId)).limit(1);
        const plan = plans[0];
        if (!plan || plan.active !== 1) throw new Error("প্ল্যানটি এখন পাওয়া যাচ্ছে না।");
        amount = plan.price;
        if (args.kind === "gift") {
          if (!args.beneficiaryId || args.beneficiaryId === user.id) throw new Error("যাকে উপহার দেবেন তাকে বেছে নিন।");
          const targets = await db.select().from(schema.users).where(eq(schema.users.id, args.beneficiaryId)).limit(1);
          if (!targets[0] || targets[0].role !== "student") throw new Error("উপহার পাওয়ার ছাত্রকে পাওয়া যায়নি।");
          beneficiaryId = args.beneficiaryId;
        }
      }
      let couponCode = "";
      if (args.couponCode) {
        const rows = await db.select().from(schema.coupons)
          .where(eq(schema.coupons.code, args.couponCode.toUpperCase())).limit(1);
        const coupon = rows[0];
        if (!coupon || coupon.active !== 1 || (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses)) {
          throw new Error("কুপনটি ঠিক নেই বা ব্যবহার শেষ। কুপন ছাড়া জমা দিন।");
        }
        amount = Math.max(0, amount - Math.round((amount * coupon.percent) / 100));
        couponCode = coupon.code;
      }
      const dupes = (await db.select().from(schema.paymentRequests)
        .where(eq(schema.paymentRequests.txnId, args.txnId)))
        .filter((p) => p.method === args.method && p.status !== "rejected");
      if (dupes.length) throw new Error("এই Transaction ID দিয়ে আগেই একটি পেমেন্ট জমা হয়েছে।");
      const inserted = await db.insert(schema.paymentRequests).values({
        userId: user.id, beneficiaryId, kind: args.kind,
        planId: args.kind === "credits" ? null : args.planId,
        creditsAmount: args.kind === "credits" ? args.creditsAmount : 0,
        amount, method: args.method, senderNumber: args.senderNumber,
        txnId: args.txnId, couponCode, status: "pending",
      }).returning();
      const row = inserted[0];
      if (!row) throw new Error("পেমেন্ট জমা হয়নি। আবার চেষ্টা করুন।");
      const { names, planNames } = await paymentMaps(ctx);
      ctx.invalidateQueries();
      return {
        payment: toPayment(row, names, planNames),
        message: "পেমেন্ট জমা হয়েছে। অ্যাডমিন যাচাই করে অনুমোদন দিলেই চালু হবে — অবস্থা এই পেজেই দেখতে পারবেন।",
      };
    },
  }),

  adminCommerce: defineAction({
    description: "Admin only: premium plans, coupons, payment requests inbox, commerce settings, and revenue summary.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      plans: z.array(planSchema),
      coupons: z.array(z.object({
        id: z.number(), code: z.string(), percent: z.number(),
        maxUses: z.number(), usedCount: z.number(), active: z.boolean(),
      })),
      payments: z.array(paymentSchema),
      settings: commerceSchema,
      revenue: z.object({
        totalApproved: z.number(), approvedCount: z.number(), pendingCount: z.number(),
        bkashTotal: z.number(), nagadTotal: z.number(), premiumUsers: z.number(),
      }),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const plans = (await db.select().from(schema.premiumPlans).orderBy(asc(schema.premiumPlans.sortOrder))).map(toPlan);
      const coupons = (await db.select().from(schema.coupons).orderBy(desc(schema.coupons.id))).map((c) => ({
        id: c.id, code: c.code, percent: c.percent, maxUses: c.maxUses,
        usedCount: c.usedCount, active: c.active === 1,
      }));
      const { names, planNames } = await paymentMaps(ctx);
      const allPayments = await db.select().from(schema.paymentRequests).orderBy(desc(schema.paymentRequests.id));
      const approved = allPayments.filter((p) => p.status === "approved");
      const profiles = await db.select().from(schema.userProfiles);
      return {
        plans, coupons,
        payments: allPayments.slice(0, 100).map((p) => toPayment(p, names, planNames)),
        settings: await getCommerce(ctx),
        revenue: {
          totalApproved: approved.reduce((s, p) => s + p.amount, 0),
          approvedCount: approved.length,
          pendingCount: allPayments.filter((p) => p.status === "pending").length,
          bkashTotal: approved.filter((p) => p.method === "bkash").reduce((s, p) => s + p.amount, 0),
          nagadTotal: approved.filter((p) => p.method === "nagad").reduce((s, p) => s + p.amount, 0),
          premiumUsers: profiles.filter((p) => premiumActive(p)).length,
        },
      };
    },
  }),

  adminSavePlan: defineAction({
    description: "Admin only: creates or edits a Premium plan (name, days, price, old price, popular badge, active).",
    request: z.object({
      token: z.string().max(200),
      plan: z.object({
        id: z.number().int().nullable().default(null),
        name: z.string().trim().min(1).max(60), days: z.number().int().min(1).max(3650),
        price: z.number().int().min(0).max(1000000), oldPrice: z.number().int().min(0).max(1000000),
        popular: z.boolean(), active: z.boolean(), sortOrder: z.number().int().min(0).max(100),
      }),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.plan.name, days: args.plan.days, price: args.plan.price,
        oldPrice: args.plan.oldPrice, popular: args.plan.popular ? 1 : 0,
        active: args.plan.active ? 1 : 0, sortOrder: args.plan.sortOrder,
      };
      if (args.plan.id) {
        await db.update(schema.premiumPlans).set(values).where(eq(schema.premiumPlans.id, args.plan.id));
      } else {
        await db.insert(schema.premiumPlans).values(values);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDeletePlan: defineAction({
    description: "Admin only: deletes a Premium plan.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.premiumPlans).where(eq(schema.premiumPlans.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminSaveCoupon: defineAction({
    description: "Admin only: creates or edits a discount coupon.",
    request: z.object({
      token: z.string().max(200),
      coupon: z.object({
        id: z.number().int().nullable().default(null),
        code: z.string().trim().min(2).max(40), percent: z.number().int().min(1).max(100),
        maxUses: z.number().int().min(0).max(1000000), active: z.boolean(),
      }),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        code: args.coupon.code.toUpperCase(), percent: args.coupon.percent,
        maxUses: args.coupon.maxUses, active: args.coupon.active ? 1 : 0,
      };
      if (args.coupon.id) {
        await db.update(schema.coupons).set(values).where(eq(schema.coupons.id, args.coupon.id));
      } else {
        await db.insert(schema.coupons).values(values);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDeleteCoupon: defineAction({
    description: "Admin only: deletes a coupon.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.coupons).where(eq(schema.coupons.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDecidePayment: defineAction({
    description: "Admin only: approves or rejects a manual payment. Approval activates/extends Premium or adds AI credits to the beneficiary and notifies them.",
    request: z.object({
      token: z.string().max(200), id: z.number().int(),
      approve: z.boolean(), note: z.string().trim().max(300).default(""),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.paymentRequests).where(eq(schema.paymentRequests.id, args.id)).limit(1);
      const payment = rows[0];
      if (!payment) throw new Error("পেমেন্টটি পাওয়া যায়নি।");
      if (payment.status !== "pending") throw new Error("এই পেমেন্টের সিদ্ধান্ত আগেই হয়ে গেছে।");
      await db.update(schema.paymentRequests).set({
        status: args.approve ? "approved" : "rejected",
        adminNote: args.note, decidedAt: new Date(),
      }).where(eq(schema.paymentRequests.id, payment.id));
      if (!args.approve) {
        await notify(ctx, payment.userId, "payment", "পেমেন্ট অনুমোদন হয়নি",
          args.note || "Transaction ID মেলেনি। সঠিক তথ্য দিয়ে আবার জমা দিন বা সাপোর্টে জানান।");
        ctx.invalidateQueries();
        return { ok: true, message: "পেমেন্ট বাতিল করা হয়েছে।" };
      }
      if (payment.couponCode) {
        const couponRows = await db.select().from(schema.coupons)
          .where(eq(schema.coupons.code, payment.couponCode)).limit(1);
        const coupon = couponRows[0];
        if (coupon) {
          await db.update(schema.coupons).set({ usedCount: coupon.usedCount + 1 })
            .where(eq(schema.coupons.id, coupon.id));
        }
      }
      const profile = await getProfile(ctx, payment.beneficiaryId);
      if (payment.kind === "credits") {
        await db.update(schema.userProfiles)
          .set({ credits: profile.credits + payment.creditsAmount, updatedAt: new Date() })
          .where(eq(schema.userProfiles.userId, payment.beneficiaryId));
        await notify(ctx, payment.beneficiaryId, "credits", `${payment.creditsAmount}টি AI ক্রেডিট যোগ হয়েছে`,
          "Noor AI চ্যাট ও ক্যানভাসে ব্যবহার করুন।");
      } else {
        let days = 30;
        if (payment.planId) {
          const plans = await db.select().from(schema.premiumPlans)
            .where(eq(schema.premiumPlans.id, payment.planId)).limit(1);
          days = plans[0]?.days ?? 30;
        }
        const base = premiumActive(profile) ? Date.parse(profile.premiumUntil) : Date.now();
        const until = new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
        await db.update(schema.userProfiles)
          .set({ premiumUntil: until, updatedAt: new Date() })
          .where(eq(schema.userProfiles.userId, payment.beneficiaryId));
        await notify(ctx, payment.beneficiaryId, "premium",
          payment.kind === "gift" ? "আপনাকে Premium উপহার দেওয়া হয়েছে!" : "Premium চালু হয়েছে!",
          `${days} দিনের Premium সক্রিয়। মেয়াদ: ${new Date(until).toLocaleDateString("bn-BD")}`);
        if (payment.kind === "gift" && payment.userId !== payment.beneficiaryId) {
          await notify(ctx, payment.userId, "premium", "উপহার পৌঁছে গেছে", "আপনার দেওয়া Premium উপহার চালু হয়েছে।");
        }
      }
      ctx.invalidateQueries();
      return { ok: true, message: "অনুমোদন হয়েছে — Premium/ক্রেডিট চালু করা হয়েছে।" };
    },
  }),

  adminSaveCommerce: defineAction({
    description: "Admin only: saves payment numbers/instructions, credit packs, AI credit costs, free daily credits, explanation limit, YouTube channel sync info, and launch checklist.",
    request: z.object({ token: z.string().max(200), settings: commerceSchema }),
    response: z.object({ ok: z.boolean(), settings: commerceSchema }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await saveCommerce(ctx, args.settings);
      ctx.invalidateQueries();
      return { ok: true, settings: await getCommerce(ctx) };
    },
  }),

  // ---- Noor AI tutor (answers from the question bank + the student's own data) ----
  aiHome: defineAction({
    description: "Noor AI home: chat threads, credit balance, and subjects for suggestion chips.",
    request: z.object({ token: z.string().max(200), dayKey: z.string().max(10).default("") }),
    response: z.object({
      threads: z.array(z.object({ id: z.number(), title: z.string(), updatedAt: z.string(), messageCount: z.number() })),
      profile: profileOutSchema,
      subjects: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const threads = await db.select().from(schema.aiThreads)
        .where(eq(schema.aiThreads.userId, user.id)).orderBy(desc(schema.aiThreads.updatedAt));
      const messages = await db.select().from(schema.aiMessages).where(eq(schema.aiMessages.userId, user.id));
      const counts = new Map<number, number>();
      for (const m of messages) counts.set(m.threadId, (counts.get(m.threadId) ?? 0) + 1);
      const questions = await db.select().from(schema.questions);
      const subjects = [...new Set(questions.map((q) => q.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
      return {
        threads: threads.slice(0, 50).map((t) => ({
          id: t.id, title: t.title, updatedAt: t.updatedAt.toISOString(),
          messageCount: counts.get(t.id) ?? 0,
        })),
        profile: await profileOut(ctx, user, args.dayKey),
        subjects,
      };
    },
  }),

  aiThread: defineAction({
    description: "Returns one Noor AI chat thread with its messages.",
    request: z.object({ token: z.string().max(200), threadId: z.number().int() }),
    response: z.object({
      thread: z.object({ id: z.number(), title: z.string() }),
      messages: z.array(z.object({
        id: z.number(), role: z.string(), body: z.string(), imageUrl: z.string(),
        meta: z.record(z.string(), z.unknown()), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const threads = await db.select().from(schema.aiThreads)
        .where(and(eq(schema.aiThreads.id, args.threadId), eq(schema.aiThreads.userId, user.id))).limit(1);
      const thread = threads[0];
      if (!thread) throw new Error("চ্যাটটি পাওয়া যায়নি।");
      const rows = await db.select().from(schema.aiMessages)
        .where(eq(schema.aiMessages.threadId, thread.id)).orderBy(asc(schema.aiMessages.id));
      const messages = [];
      for (const m of rows) {
        messages.push({
          id: m.id, role: m.role, body: m.body,
          imageUrl: await blobUrl(ctx, m.imageBlobKey),
          meta: parseObj(m.meta), createdAt: m.createdAt.toISOString(),
        });
      }
      return { thread: { id: thread.id, title: thread.title }, messages };
    },
  }),

  aiDeleteThread: defineAction({
    description: "Deletes one of the student's Noor AI chat threads.",
    request: z.object({ token: z.string().max(200), threadId: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.aiMessages)
        .where(and(eq(schema.aiMessages.threadId, args.threadId), eq(schema.aiMessages.userId, user.id)));
      await db.delete(schema.aiThreads)
        .where(and(eq(schema.aiThreads.id, args.threadId), eq(schema.aiThreads.userId, user.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  aiAsk: defineAction({
    description: "Asks the in-app Noor AI tutor (no credits). Answers are built from the question bank, lessons taxonomy, and the student's own mistakes/report data; can find similar questions, propose an exam, give study advice, or summarize progress.",
    request: z.object({
      token: z.string().max(200),
      threadId: z.number().int().nullable().default(null),
      text: z.string().trim().max(2000).default(""),
      image: z.object({
        dataBase64: z.string().min(1).max(6_000_000), mimeType: z.string().max(60),
      }).nullable().default(null),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      threadId: z.number(),
      answer: z.string(),
      meta: z.record(z.string(), z.unknown()),
      credits: z.number(), freeLeftToday: z.number(), premium: z.boolean(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (!args.text && !args.image) throw new Error("প্রশ্ন লিখুন বা ছবি দিন।");
      // Completely free platform: no credits, no feature toggle.
      const spent = await spendCredits(ctx, user, 0, args.dayKey);
      const db = ctx.db<typeof schema>();
      let threadId = args.threadId ?? 0;
      if (threadId) {
        const rows = await db.select().from(schema.aiThreads)
          .where(and(eq(schema.aiThreads.id, threadId), eq(schema.aiThreads.userId, user.id))).limit(1);
        if (!rows[0]) threadId = 0;
      }
      if (!threadId) {
        const title = (args.text || "ছবির প্রশ্ন").slice(0, 60);
        const inserted = await db.insert(schema.aiThreads).values({ userId: user.id, title }).returning();
        threadId = inserted[0]?.id ?? 0;
        if (!threadId) throw new Error("চ্যাট তৈরি হয়নি।");
      }
      let imageKey = "";
      if (args.image) imageKey = await storeImage(ctx, args.image.dataBase64, args.image.mimeType, `ai-${user.id}`);
      await db.insert(schema.aiMessages).values({
        threadId, userId: user.id, role: "user",
        body: args.text, imageBlobKey: imageKey, meta: "{}",
      });

      const text = args.text;
      const lower = text.toLowerCase();
      const questions = (await db.select().from(schema.questions)).filter((q) => q.qtype === "mcq");
      const distinct = (pick: (q: QuestionRow) => string) =>
        [...new Set(questions.map(pick).filter(Boolean))].sort((a, b) => b.length - a.length);
      const findIn = (values: string[]) => values.find((v) => text.includes(v)) ?? "";
      const subjectHit = findIn(distinct((q) => q.subject));
      const chapterHit = findIn(distinct((q) => q.chapter));
      const topicHit = findIn(distinct((q) => q.topic));
      const sourceHit = ["মেডিকেল", "বুয়েট", "ঢাবি", "রুয়েট", "কুয়েট", "চুয়েট", "ভার্সিটি", "বোর্ড"]
        .find((s) => text.includes(s)) ?? "";

      const myAttempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id));
      const qMap = new Map(questions.map((q) => [q.id, q]));
      const chapStats = new Map<string, { subject: string; chapter: string; total: number; correct: number }>();
      for (const a of myAttempts) {
        const q = qMap.get(a.questionId);
        if (!q || !q.chapter) continue;
        const key = `${q.subject}|${q.chapter}`;
        const row = chapStats.get(key) ?? { subject: q.subject, chapter: q.chapter, total: 0, correct: 0 };
        row.total += 1; row.correct += a.correct;
        chapStats.set(key, row);
      }
      const weak = [...chapStats.values()].filter((c) => c.total >= 2)
        .sort((a, b) => (a.correct / a.total) - (b.correct / b.total)).slice(0, 3);

      const tokens = lower.split(/[\s,।?？!ঃ;()\[\]"'“”]+/).filter((w) => w.length >= 3);
      const scored = questions.map((q) => {
        const hay = `${q.text} ${q.subject} ${q.chapter} ${q.topic} ${q.subtopic}`.toLowerCase();
        let score = 0;
        for (const t of tokens) if (hay.includes(t)) score += t.length;
        if (subjectHit && q.subject === subjectHit) score += 6;
        if (chapterHit && q.chapter === chapterHit) score += 8;
        if (topicHit && q.topic === topicHit) score += 8;
        if (sourceHit && parseArr(q.sources).some((s) => s.includes(sourceHit))) score += 5;
        return { q, score };
      }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
      const similar = scored.slice(0, 5).map(({ q }) => {
        const options = parseArr(q.options);
        return {
          id: q.id, text: q.text, options, correctIndex: q.correctIndex,
          correctText: options[q.correctIndex] ?? "", explanation: q.explanation,
          subject: q.subject, chapter: q.chapter, topic: q.topic,
        };
      });

      let answer = "";
      const meta: Record<string, unknown> = {};
      const wantsExam = /পরীক্ষা বানাও|মক|এক্সাম|exam|টেস্ট বানাও/.test(lower);
      const wantsProgress = /প্রগ্রেস|অগ্রগতি|রিপোর্ট|progress|কেমন করছি/.test(lower);
      const wantsAdvice = /পরামর্শ|কীভাবে পড়|কিভাবে পড়|দুর্বল|advice|রুটিন/.test(lower);

      if (wantsExam) {
        const subject = subjectHit || weak[0]?.subject || "";
        const chapter = chapterHit || (subjectHit ? "" : weak[0]?.chapter ?? "");
        const pool = questions.filter((q) =>
          (!subject || q.subject === subject) && (!chapter || q.chapter === chapter)
          && (!sourceHit || parseArr(q.sources).some((s) => s.includes(sourceHit))));
        const count = Math.min(20, Math.max(5, pool.length));
        meta.exam = {
          title: `Noor AI পরীক্ষা${subject ? ` — ${subject}` : ""}${chapter ? ` · ${chapter}` : ""}`,
          subject, chapter, topic: topicHit, source: sourceHit,
          count, minutes: count, negativeMark: 0.25, poolSize: pool.length,
        };
        answer = pool.length
          ? `ঠিক আছে! ${subject || "সব বিষয়"}${chapter ? ` · ${chapter}` : ""} থেকে ${count}টি প্রশ্নের পরীক্ষা বানিয়ে দিলাম (পুলে ${pool.length}টি প্রশ্ন আছে)। সময় ${count} মিনিট, ভুলে −০.২৫ নেগেটিভ। নিচের বাটনে চাপলেই পরীক্ষা শুরু হবে।`
          : "এই বিষয়/অধ্যায়ে এখনো প্রশ্ন নেই। অন্য বিষয় লিখে আবার বলুন, যেমন: “পদার্থবিজ্ঞানের পরীক্ষা বানাও”।";
        if (!subject && weak[0]) {
          answer += `\n\nআপনার সবচেয়ে দুর্বল অধ্যায় “${weak[0].chapter}” (${weak[0].subject}) ধরে পরীক্ষাটা সাজিয়েছি।`;
        }
      } else if (wantsProgress) {
        const attempted = myAttempts.length;
        const correct = myAttempts.filter((a) => a.correct === 1).length;
        const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;
        const xpRows = await db.select().from(schema.xpEvents).where(eq(schema.xpEvents.userId, user.id));
        const xp = xpRows.reduce((s, r) => s + r.amount, 0);
        const exams = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, user.id)))
          .filter((e) => e.status === "submitted");
        const avg = exams.length
          ? Math.round(exams.reduce((s, e) => s + (e.totalMarks ? (e.score / e.totalMarks) * 100 : 0), 0) / exams.length)
          : 0;
        meta.progress = { attempted, correct, accuracy, xp, examCount: exams.length, examAvgPct: avg };
        if (weak.length) meta.weak = weak;
        answer = attempted
          ? `আপনার প্রগ্রেস:\n• প্র্যাকটিস: ${attempted}টি প্রশ্ন, সঠিক ${correct}টি (${accuracy}%)\n• মোট XP: ${xp}\n• পরীক্ষা: ${exams.length}টি${exams.length ? `, গড় ${avg}%` : ""}`
            + (weak.length ? `\n• দুর্বল অধ্যায়: ${weak.map((w) => `${w.chapter} (${w.subject}, ${Math.round((w.correct / w.total) * 100)}%)`).join(", ")}` : "")
            + "\n\nবিস্তারিত রিপোর্ট কার্ড প্রগ্রেস পেজে পাবেন।"
          : "এখনো প্র্যাকটিস শুরু হয়নি। প্রশ্নব্যাংক থেকে একটি অধ্যায় বেছে ১০টি প্রশ্ন দিয়ে শুরু করুন — তারপর আমি আপনার দুর্বল জায়গা ধরে পরামর্শ দিতে পারব।";
      } else if (wantsAdvice) {
        if (weak.length) meta.weak = weak;
        meta.practice = weak[0]
          ? { subject: weak[0].subject, chapter: weak[0].chapter }
          : { subject: subjectHit, chapter: chapterHit };
        answer = weak.length
          ? `আপনার ডেটা দেখে পরামর্শ:\n${weak.map((w, i) => `${i + 1}. ${w.subject} · ${w.chapter} — সঠিক হার ${Math.round((w.correct / w.total) * 100)}% (${w.correct}/${w.total})। এই অধ্যায়ের ভিডিও ক্লাস দেখে আবার প্র্যাকটিস করুন।`).join("\n")}\n\nপ্রতিদিনের ছন্দ: ১টি ভিডিও ক্লাস + দুর্বল অধ্যায়ের ১৫টি প্রশ্ন + স্মার্ট রিভিশনের বাকি প্রশ্ন। সপ্তাহে ১টি মক পরীক্ষা। ভুলের খাতা নিয়মিত ঝালাই করলেই একই ভুল কমবে।`
          : "আগে কিছু প্র্যাকটিস করুন, তাহলে আপনার দুর্বল অধ্যায় ধরে নির্দিষ্ট পরামর্শ দিতে পারব। সাধারণ ছন্দ: প্রতিদিন ১টি ভিডিও ক্লাস, ১৫–২০টি প্রশ্ন, ভুলগুলো স্মার্ট রিভিশনে; সপ্তাহে ১টি মক পরীক্ষা।";
      } else if (similar.length) {
        const top = similar[0];
        meta.questions = similar;
        meta.practice = { subject: top?.subject ?? subjectHit, chapter: top?.chapter ?? chapterHit };
        answer = top
          ? `প্রশ্নব্যাংকে মিল পেয়েছি। সবচেয়ে কাছের প্রশ্ন:\n\n${top.text}\nসঠিক উত্তর: ${top.correctText}${top.explanation ? `\nব্যাখ্যা: ${top.explanation}` : ""}\n\nনিচে আরও ${similar.length - 1}টি একই ধরনের প্রশ্ন দিলাম — উত্তর ও ব্যাখ্যাসহ। চাইলে এই অধ্যায়ের প্র্যাকটিসও শুরু করতে পারবেন।`
          : "";
      } else if (args.image && text.length < 10) {
        answer = "ছবিটা পেয়েছি। আমি অ্যাপের ভেতরের টিউটর — ছবির হাতের লেখা নির্ভরযোগ্যভাবে পড়তে পারি না, তাই ভুল উত্তর দেব না। ছবির প্রশ্নটা লিখে পাঠান বা বিষয়/অধ্যায়ের নাম লিখুন (যেমন: “জীববিজ্ঞান কোষ বিভাজন”), তাহলে প্রশ্নব্যাংক থেকে মিলিয়ে উত্তর, ব্যাখ্যা আর একই ধরনের প্রশ্ন দেব।";
      } else {
        meta.practice = { subject: subjectHit, chapter: chapterHit };
        answer = `“${text.slice(0, 80)}” — এই লেখার সঙ্গে প্রশ্নব্যাংকে সরাসরি মিল পাইনি। বিষয় বা অধ্যায়ের নাম যোগ করে আবার লিখুন (যেমন: “রসায়ন জৈব যৌগের প্রশ্ন খুঁজো”), অথবা বলুন “পরীক্ষা বানাও”, “পরামর্শ দাও”, “আমার প্রগ্রেস”।`;
      }
      if (args.image && text.length >= 10 && similar.length) {
        answer += "\n\n(ছবিসহ পাঠিয়েছেন — লেখা অংশ ধরে খুঁজেছি। ছবির লেখা আমি পড়তে পারি না।)";
      }

      await db.insert(schema.aiMessages).values({
        threadId, userId: user.id, role: "assistant", body: answer,
        imageBlobKey: "", meta: JSON.stringify(meta),
      });
      await db.update(schema.aiThreads).set({ updatedAt: new Date() })
        .where(eq(schema.aiThreads.id, threadId));
      ctx.invalidateQueries();
      return {
        threadId, answer, meta,
        credits: spent.balance, freeLeftToday: spent.freeLeftToday, premium: spent.premium,
      };
    },
  }),

  // ---- AI Canvas + Videos Gallery ----
  canvasCreate: defineAction({
    description: "Creates an animated lesson 'video' (slide scenes with narration text) from a topic/text and subject, using related bank questions and explanations. Deducts AI credits.",
    request: z.object({
      token: z.string().max(200),
      title: z.string().trim().min(2).max(160),
      subject: z.string().trim().max(80).default(""),
      text: z.string().trim().max(4000).default(""),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      video: z.object({
        id: z.number(), title: z.string(), subject: z.string(),
        scenes: z.array(z.object({ title: z.string(), body: z.string(), visual: z.string() })),
        published: z.boolean(),
      }),
      credits: z.number(), freeLeftToday: z.number(), premium: z.boolean(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const spent = await spendCredits(ctx, user, 0, args.dayKey);
      const db = ctx.db<typeof schema>();
      const scenes: { title: string; body: string; visual: string }[] = [];
      scenes.push({
        title: args.title, visual: "title",
        body: `${args.subject ? `${args.subject} · ` : ""}আজকের পাঠ: ${args.title}। মন দিয়ে দেখুন, শেষে নিজেকে যাচাইয়ের প্রশ্ন থাকবে।`,
      });
      if (args.text.length > 140) {
        const sentences = args.text.split(/(?<=[।.!?])\s+/).map((s) => s.trim()).filter(Boolean);
        const chunkSize = Math.max(1, Math.ceil(sentences.length / 5));
        for (let i = 0; i < sentences.length && scenes.length < 7; i += chunkSize) {
          scenes.push({
            title: `অংশ ${scenes.length}`, visual: scenes.length % 2 ? "points" : "diagram",
            body: sentences.slice(i, i + chunkSize).join(" "),
          });
        }
      } else {
        const questions = (await db.select().from(schema.questions)).filter((q) => q.qtype === "mcq");
        const hay = `${args.title} ${args.text}`.toLowerCase();
        const related = questions.map((q) => {
          let score = 0;
          if (args.subject && q.subject === args.subject) score += 3;
          for (const field of [q.chapter, q.topic, q.subtopic]) {
            if (field && hay.includes(field.toLowerCase())) score += 6;
          }
          for (const w of hay.split(/\s+/).filter((x) => x.length >= 3)) {
            if (`${q.text} ${q.chapter} ${q.topic}`.toLowerCase().includes(w)) score += 1;
          }
          return { q, score };
        }).filter((r) => r.score > 0 && r.q.explanation)
          .sort((a, b) => b.score - a.score).slice(0, 4);
        if (args.text) {
          scenes.push({ title: "মূল ধারণা", body: args.text, visual: "points" });
        }
        related.forEach(({ q }, i) => {
          scenes.push({
            title: i === 0 ? "জেনে নিন" : `গুরুত্বপূর্ণ পয়েন্ট ${i + 1}`,
            visual: i % 2 ? "diagram" : "points",
            body: q.explanation,
          });
        });
        const example = related[0]?.q;
        if (example) {
          const options = parseArr(example.options);
          scenes.push({
            title: "নিজেকে যাচাই করুন", visual: "question",
            body: `${example.text}\nসঠিক উত্তর: ${options[example.correctIndex] ?? ""}`,
          });
        }
        if (scenes.length === 1) {
          scenes.push({
            title: "মূল ধারণা", visual: "points",
            body: `${args.title} — এই টপিকে প্রশ্নব্যাংকে এখনো যথেষ্ট প্রশ্ন নেই। নিজের নোটের লেখা বসিয়ে আবার বানালে সেই লেখা দিয়েই স্লাইড তৈরি হবে।`,
          });
        }
      }
      scenes.push({
        title: "সারসংক্ষেপ", visual: "recap",
        body: `${args.title} শেষ হলো। এখন প্রশ্নব্যাংকে এই টপিকের প্রশ্ন প্র্যাকটিস করুন, ভুল হলে ভুলের খাতায় জমবে আর স্মার্ট রিভিশনে ফিরে আসবে।`,
      });
      const inserted = await db.insert(schema.canvasVideos).values({
        userId: user.id, title: args.title, subject: args.subject,
        scenes: JSON.stringify(scenes), published: 0, views: 0,
      }).returning();
      const row = inserted[0];
      if (!row) throw new Error("ভিডিও তৈরি হয়নি।");
      ctx.invalidateQueries();
      return {
        video: { id: row.id, title: row.title, subject: row.subject, scenes, published: false },
        credits: spent.balance, freeLeftToday: spent.freeLeftToday, premium: spent.premium,
      };
    },
  }),

  canvasGallery: defineAction({
    description: "Videos Gallery: community or my canvas videos with search, subject filter, likes and comment counts.",
    request: z.object({
      token: z.string().max(200),
      scope: z.enum(["community", "mine"]).default("community"),
      search: z.string().trim().max(120).default(""),
      subject: z.string().trim().max(80).default(""),
    }),
    response: z.object({
      videos: z.array(z.object({
        id: z.number(), title: z.string(), subject: z.string(), sceneCount: z.number(),
        published: z.boolean(), views: z.number(), likes: z.number(), comments: z.number(),
        likedByMe: z.boolean(), mine: z.boolean(), creatorName: z.string(), createdAt: z.string(),
      })),
      subjects: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const all = await db.select().from(schema.canvasVideos).orderBy(desc(schema.canvasVideos.id));
      const users = await db.select().from(schema.users);
      const names = new Map(users.map((u) => [u.id, u.name]));
      const likes = await db.select().from(schema.canvasLikes);
      const comments = await db.select().from(schema.canvasComments);
      const likeCount = new Map<number, number>();
      const myLikes = new Set<number>();
      for (const l of likes) {
        likeCount.set(l.videoId, (likeCount.get(l.videoId) ?? 0) + 1);
        if (l.userId === user.id) myLikes.add(l.videoId);
      }
      const commentCount = new Map<number, number>();
      for (const c of comments) commentCount.set(c.videoId, (commentCount.get(c.videoId) ?? 0) + 1);
      const subjects = [...new Set(all.map((v) => v.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
      const videos = all
        .filter((v) => (args.scope === "mine" ? v.userId === user.id : v.published === 1))
        .filter((v) => !args.subject || v.subject === args.subject)
        .filter((v) => !args.search || v.title.toLowerCase().includes(args.search.toLowerCase()))
        .slice(0, 60)
        .map((v) => {
          let sceneCount = 0;
          try { const parsed = JSON.parse(v.scenes) as unknown; sceneCount = Array.isArray(parsed) ? parsed.length : 0; } catch { sceneCount = 0; }
          return {
            id: v.id, title: v.title, subject: v.subject, sceneCount,
            published: v.published === 1, views: v.views,
            likes: likeCount.get(v.id) ?? 0, comments: commentCount.get(v.id) ?? 0,
            likedByMe: myLikes.has(v.id), mine: v.userId === user.id,
            creatorName: names.get(v.userId) ?? "ছাত্র", createdAt: v.createdAt.toISOString(),
          };
        });
      return { videos, subjects };
    },
  }),

  canvasOpen: defineAction({
    description: "Opens a canvas video with its scenes and comments; counts a view.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({
      video: z.object({
        id: z.number(), title: z.string(), subject: z.string(),
        scenes: z.array(z.object({ title: z.string(), body: z.string(), visual: z.string() })),
        published: z.boolean(), views: z.number(), mine: z.boolean(), creatorName: z.string(),
      }),
      comments: z.array(z.object({ id: z.number(), name: z.string(), body: z.string(), createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.canvasVideos).where(eq(schema.canvasVideos.id, args.id)).limit(1);
      const video = rows[0];
      if (!video || (video.published !== 1 && video.userId !== user.id && user.role !== "admin")) {
        throw new Error("ভিডিওটি পাওয়া যায়নি।");
      }
      const views = video.views + 1;
      await db.update(schema.canvasVideos).set({ views }).where(eq(schema.canvasVideos.id, video.id));
      let scenes: { title: string; body: string; visual: string }[] = [];
      try {
        const parsed = JSON.parse(video.scenes) as unknown;
        if (Array.isArray(parsed)) {
          scenes = parsed.map((s) => {
            const o = (s ?? {}) as Record<string, unknown>;
            return { title: String(o.title ?? ""), body: String(o.body ?? ""), visual: String(o.visual ?? "points") };
          });
        }
      } catch { scenes = []; }
      const users = await db.select().from(schema.users);
      const names = new Map(users.map((u) => [u.id, u.name]));
      const comments = (await db.select().from(schema.canvasComments)
        .where(eq(schema.canvasComments.videoId, video.id)).orderBy(asc(schema.canvasComments.id)))
        .map((c) => ({ id: c.id, name: names.get(c.userId) ?? "ছাত্র", body: c.body, createdAt: c.createdAt.toISOString() }));
      return {
        video: {
          id: video.id, title: video.title, subject: video.subject, scenes,
          published: video.published === 1, views, mine: video.userId === user.id,
          creatorName: names.get(video.userId) ?? "ছাত্র",
        },
        comments,
      };
    },
  }),

  canvasLike: defineAction({
    description: "Toggles a like on a canvas gallery video.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ liked: z.boolean(), likes: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.canvasLikes)
        .where(and(eq(schema.canvasLikes.videoId, args.id), eq(schema.canvasLikes.userId, user.id)));
      let liked = true;
      if (existing.length) {
        await db.delete(schema.canvasLikes)
          .where(and(eq(schema.canvasLikes.videoId, args.id), eq(schema.canvasLikes.userId, user.id)));
        liked = false;
      } else {
        await db.insert(schema.canvasLikes).values({ videoId: args.id, userId: user.id });
      }
      const likes = (await db.select().from(schema.canvasLikes)
        .where(eq(schema.canvasLikes.videoId, args.id))).length;
      ctx.invalidateQueries();
      return { liked, likes };
    },
  }),

  canvasComment: defineAction({
    description: "Adds a comment to a canvas gallery video.",
    request: z.object({ token: z.string().max(200), id: z.number().int(), body: z.string().trim().min(1).max(1000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ctx.db<typeof schema>().insert(schema.canvasComments)
        .values({ videoId: args.id, userId: user.id, body: args.body });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  canvasPublish: defineAction({
    description: "Publishes or unpublishes the student's own canvas video in the community gallery.",
    request: z.object({ token: z.string().max(200), id: z.number().int(), published: z.boolean() }),
    response: z.object({ ok: z.boolean(), published: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.canvasVideos).where(eq(schema.canvasVideos.id, args.id)).limit(1);
      const video = rows[0];
      if (!video || (video.userId !== user.id && user.role !== "admin")) throw new Error("এটি আপনার ভিডিও নয়।");
      await db.update(schema.canvasVideos).set({ published: args.published ? 1 : 0 })
        .where(eq(schema.canvasVideos.id, video.id));
      ctx.invalidateQueries();
      return { ok: true, published: args.published };
    },
  }),

  canvasDelete: defineAction({
    description: "Deletes the student's own canvas video.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.canvasVideos).where(eq(schema.canvasVideos.id, args.id)).limit(1);
      const video = rows[0];
      if (!video || (video.userId !== user.id && user.role !== "admin")) throw new Error("এটি আপনার ভিডিও নয়।");
      await db.delete(schema.canvasLikes).where(eq(schema.canvasLikes.videoId, video.id));
      await db.delete(schema.canvasComments).where(eq(schema.canvasComments.videoId, video.id));
      await db.delete(schema.canvasVideos).where(eq(schema.canvasVideos.id, video.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- blog / FAQ / legal content ----
  contentCatalog: defineAction({
    description: "Public content: FAQs, blog posts, and About/Terms/Privacy/Refund pages (admin-editable).",
    request: z.object({ token: z.string().max(200).default("") }),
    response: z.object({
      faqs: z.array(z.object({ id: z.number(), question: z.string(), answer: z.string() })),
      blog: z.array(z.object({
        id: z.number(), title: z.string(), body: z.string(), category: z.string(),
        featured: z.boolean(), createdAt: z.string(),
      })),
      pages: z.array(z.object({ key: z.string(), title: z.string(), body: z.string() })),
    }),
    async handler(ctx, args) {
      await optionalUser(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const faqs = (await db.select().from(schema.faqs).orderBy(asc(schema.faqs.sortOrder)))
        .filter((f) => f.active === 1)
        .map((f) => ({ id: f.id, question: f.question, answer: f.answer }));
      const blog = (await db.select().from(schema.blogPosts).orderBy(desc(schema.blogPosts.id)))
        .filter((b) => b.active === 1)
        .map((b) => ({
          id: b.id, title: b.title, body: b.body, category: b.category,
          featured: b.featured === 1, createdAt: b.createdAt.toISOString(),
        }));
      const pages = (await db.select().from(schema.sitePages))
        .map((p) => ({ key: p.key, title: p.title, body: p.body }));
      return { faqs, blog, pages };
    },
  }),

  adminContent: defineAction({
    description: "Admin only: all FAQs, blog posts, and legal pages including inactive ones, for editing.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      faqs: z.array(z.object({ id: z.number(), question: z.string(), answer: z.string(), sortOrder: z.number(), active: z.boolean() })),
      blog: z.array(z.object({
        id: z.number(), title: z.string(), body: z.string(), category: z.string(),
        featured: z.boolean(), active: z.boolean(), createdAt: z.string(),
      })),
      pages: z.array(z.object({ key: z.string(), title: z.string(), body: z.string() })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      return {
        faqs: (await db.select().from(schema.faqs).orderBy(asc(schema.faqs.sortOrder)))
          .map((f) => ({ id: f.id, question: f.question, answer: f.answer, sortOrder: f.sortOrder, active: f.active === 1 })),
        blog: (await db.select().from(schema.blogPosts).orderBy(desc(schema.blogPosts.id)))
          .map((b) => ({
            id: b.id, title: b.title, body: b.body, category: b.category,
            featured: b.featured === 1, active: b.active === 1, createdAt: b.createdAt.toISOString(),
          })),
        pages: (await db.select().from(schema.sitePages)).map((p) => ({ key: p.key, title: p.title, body: p.body })),
      };
    },
  }),

  adminSaveFaq: defineAction({
    description: "Admin only: creates or edits an FAQ entry.",
    request: z.object({
      token: z.string().max(200),
      faq: z.object({
        id: z.number().int().nullable().default(null),
        question: z.string().trim().min(2).max(300), answer: z.string().trim().min(2).max(4000),
        sortOrder: z.number().int().min(0).max(1000), active: z.boolean(),
      }),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        question: args.faq.question, answer: args.faq.answer,
        sortOrder: args.faq.sortOrder, active: args.faq.active ? 1 : 0,
      };
      if (args.faq.id) await db.update(schema.faqs).set(values).where(eq(schema.faqs.id, args.faq.id));
      else await db.insert(schema.faqs).values(values);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDeleteFaq: defineAction({
    description: "Admin only: deletes an FAQ entry.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.faqs).where(eq(schema.faqs.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminSaveBlog: defineAction({
    description: "Admin only: creates or edits a blog post.",
    request: z.object({
      token: z.string().max(200),
      post: z.object({
        id: z.number().int().nullable().default(null),
        title: z.string().trim().min(2).max(200), body: z.string().trim().min(2).max(20000),
        category: z.string().trim().min(1).max(60), featured: z.boolean(), active: z.boolean(),
      }),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.post.title, body: args.post.body, category: args.post.category,
        featured: args.post.featured ? 1 : 0, active: args.post.active ? 1 : 0,
      };
      if (args.post.id) await db.update(schema.blogPosts).set(values).where(eq(schema.blogPosts.id, args.post.id));
      else await db.insert(schema.blogPosts).values(values);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDeleteBlog: defineAction({
    description: "Admin only: deletes a blog post.",
    request: z.object({ token: z.string().max(200), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.blogPosts).where(eq(schema.blogPosts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminSavePage: defineAction({
    description: "Admin only: edits an About/Terms/Privacy/Refund page.",
    request: z.object({
      token: z.string().max(200),
      key: z.enum(["about", "terms", "privacy", "refund"]),
      title: z.string().trim().min(1).max(120), body: z.string().trim().min(2).max(20000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.sitePages).where(eq(schema.sitePages.key, args.key)).limit(1);
      if (rows.length) {
        await db.update(schema.sitePages).set({ title: args.title, body: args.body })
          .where(eq(schema.sitePages.key, args.key));
      } else {
        await db.insert(schema.sitePages).values({ key: args.key, title: args.title, body: args.body });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- discussion sector ----
  discussionFeed: defineAction({
    description: "Discussion feed: posts with author/avatar, reactions, saves, attached question, groups with membership, and unseen notification count. Filters: all, friends, saved, group, search.",
    request: z.object({
      token: z.string().max(200),
      filter: z.enum(["all", "friends", "saved", "mine"]).default("all"),
      groupId: z.number().int().nullable().default(null),
      search: z.string().trim().max(120).default(""),
    }),
    response: z.object({
      posts: z.array(z.object({
        id: z.number(), body: z.string(), subject: z.string(), chapter: z.string(),
        imageUrl: z.string(), pinned: z.boolean(), hidden: z.boolean(), mine: z.boolean(),
        authorId: z.number(), authorName: z.string(), authorTrack: z.string(),
        authorPhotoUrl: z.string(), authorAvatar: z.record(z.string(), z.string()),
        groupId: z.number().nullable(), groupName: z.string(),
        question: z.object({ id: z.number(), text: z.string(), subject: z.string(), chapter: z.string() }).nullable(),
        shareOf: z.object({ id: z.number(), body: z.string(), authorName: z.string() }).nullable(),
        reactions: z.object({ like: z.number(), love: z.number(), insight: z.number() }),
        myReaction: z.string(), savedByMe: z.boolean(), commentCount: z.number(),
        shareCount: z.number(), createdAt: z.string(),
      })),
      groups: z.array(z.object({
        id: z.number(), name: z.string(), subject: z.string(), track: z.string(),
        description: z.string(), memberCount: z.number(), joined: z.boolean(), postCount: z.number(),
      })),
      subjects: z.array(z.string()),
      unseenNotifications: z.number(),
      isAdmin: z.boolean(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const users = await db.select().from(schema.users);
      const userMap = new Map(users.map((u) => [u.id, u]));
      const profiles = await db.select().from(schema.userProfiles);
      const profileMap = new Map(profiles.map((p) => [p.userId, p]));
      const groups = (await db.select().from(schema.discussionGroups)).filter((g) => g.active === 1);
      const groupMap = new Map(groups.map((g) => [g.id, g]));
      const members = await db.select().from(schema.groupMembers);
      const myGroups = new Set(members.filter((m) => m.userId === user.id).map((m) => m.groupId));
      const allPosts = await db.select().from(schema.discussionPosts).orderBy(desc(schema.discussionPosts.id));
      const postMap = new Map(allPosts.map((p) => [p.id, p]));
      const reactions = await db.select().from(schema.discussionReactions);
      const saves = await db.select().from(schema.discussionSaves);
      const comments = await db.select().from(schema.discussionComments);
      const questions = await db.select().from(schema.questions);
      const qMap = new Map(questions.map((q) => [q.id, q]));
      const friendships = (await db.select().from(schema.friendships))
        .filter((f) => f.status === "accepted" && (f.requesterId === user.id || f.addresseeId === user.id));
      const friendIds = new Set(friendships.map((f) => (f.requesterId === user.id ? f.addresseeId : f.requesterId)));
      const mySaved = new Set(saves.filter((s) => s.userId === user.id).map((s) => s.postId));
      const commentCount = new Map<number, number>();
      for (const c of comments) if (!c.hidden) commentCount.set(c.postId, (commentCount.get(c.postId) ?? 0) + 1);
      const shareCount = new Map<number, number>();
      for (const p of allPosts) if (p.shareOfId) shareCount.set(p.shareOfId, (shareCount.get(p.shareOfId) ?? 0) + 1);

      let visible = allPosts.filter((p) => user.role === "admin" || p.hidden === 0 || p.userId === user.id);
      if (args.groupId) visible = visible.filter((p) => p.groupId === args.groupId);
      if (args.filter === "friends") visible = visible.filter((p) => friendIds.has(p.userId) || p.userId === user.id);
      if (args.filter === "saved") visible = visible.filter((p) => mySaved.has(p.id));
      if (args.filter === "mine") visible = visible.filter((p) => p.userId === user.id);
      if (args.search) {
        const s = args.search.toLowerCase();
        visible = visible.filter((p) =>
          p.body.toLowerCase().includes(s) || p.subject.toLowerCase().includes(s)
          || p.chapter.toLowerCase().includes(s)
          || (userMap.get(p.userId)?.name.toLowerCase().includes(s) ?? false));
      }
      visible.sort((a, b) => (b.pinned - a.pinned) || (b.id - a.id));
      const posts = [];
      for (const p of visible.slice(0, 60)) {
        const author = userMap.get(p.userId);
        const profile = profileMap.get(p.userId);
        const avatarRaw = profile ? parseObj(profile.avatar) : {};
        const avatar: Record<string, string> = {};
        for (const [k, v] of Object.entries(avatarRaw)) avatar[k] = String(v);
        const postReactions = reactions.filter((r) => r.postId === p.id);
        const q = p.questionId ? qMap.get(p.questionId) : undefined;
        const shared = p.shareOfId ? postMap.get(p.shareOfId) : undefined;
        posts.push({
          id: p.id, body: p.body, subject: p.subject, chapter: p.chapter,
          imageUrl: await blobUrl(ctx, p.imageBlobKey),
          pinned: p.pinned === 1, hidden: p.hidden === 1, mine: p.userId === user.id,
          authorId: p.userId, authorName: author?.name ?? "ছাত্র", authorTrack: author?.track ?? "",
          authorPhotoUrl: profile ? await blobUrl(ctx, profile.photoBlobKey) : "",
          authorAvatar: avatar,
          groupId: p.groupId, groupName: p.groupId ? (groupMap.get(p.groupId)?.name ?? "") : "",
          question: q ? { id: q.id, text: q.text, subject: q.subject, chapter: q.chapter } : null,
          shareOf: shared ? {
            id: shared.id, body: shared.body,
            authorName: userMap.get(shared.userId)?.name ?? "ছাত্র",
          } : null,
          reactions: {
            like: postReactions.filter((r) => r.kind === "like").length,
            love: postReactions.filter((r) => r.kind === "love").length,
            insight: postReactions.filter((r) => r.kind === "insight").length,
          },
          myReaction: postReactions.find((r) => r.userId === user.id)?.kind ?? "",
          savedByMe: mySaved.has(p.id),
          commentCount: commentCount.get(p.id) ?? 0,
          shareCount: shareCount.get(p.id) ?? 0,
          createdAt: p.createdAt.toISOString(),
        });
      }
      const unseen = (await db.select().from(schema.notifications)
        .where(and(eq(schema.notifications.userId, user.id), eq(schema.notifications.seen, 0)))).length;
      return {
        posts,
        groups: groups.map((g) => ({
          id: g.id, name: g.name, subject: g.subject, track: g.track,
          description: g.description,
          memberCount: members.filter((m) => m.groupId === g.id).length,
          joined: myGroups.has(g.id),
          postCount: allPosts.filter((p) => p.groupId === g.id && p.hidden === 0).length,
        })),
        subjects: [...new Set(questions.map((q) => q.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn")),
        unseenNotifications: unseen,
        isAdmin: user.role === "admin",
      };
    },
  }),

  discussionCreate: defineAction({
    description: "Creates a discussion post with optional image, subject/chapter tags, group, and attached bank question.",
    request: z.object({
      token: z.string().max(200),
      body: z.string().trim().max(4000).default(""),
      subject: z.string().trim().max(80).default(""),
      chapter: z.string().trim().max(120).default(""),
      groupId: z.number().int().nullable().default(null),
      questionId: z.number().int().nullable().default(null),
      image: z.object({
        dataBase64: z.string().min(1).max(6_000_000), mimeType: z.string().max(60),
      }).nullable().default(null),
    }),
    response: z.object({ ok: z.boolean(), postId: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (!(await getCommerce(ctx)).discussionEnabled && user.role !== "admin") throw new Error("ডিসকাশনে পোস্ট করা এখন বন্ধ আছে।");
      if (!args.body && !args.image && !args.questionId) {
        throw new Error("কিছু লিখুন, ছবি দিন, বা প্রশ্ন যোগ করুন।");
      }
      const db = ctx.db<typeof schema>();
      let imageKey = "";
      if (args.image) imageKey = await storeImage(ctx, args.image.dataBase64, args.image.mimeType, `post-${user.id}`);
      const inserted = await db.insert(schema.discussionPosts).values({
        userId: user.id, groupId: args.groupId, subject: args.subject, chapter: args.chapter,
        body: args.body, imageBlobKey: imageKey, questionId: args.questionId,
      }).returning();
      ctx.invalidateQueries();
      return { ok: true, postId: inserted[0]?.id ?? 0 };
    },
  }),

  discussionReact: defineAction({
    description: "Reacts to a discussion post (like/love/insight); tapping the same reaction removes it.",
    request: z.object({
      token: z.string().max(200), postId: z.number().int(),
      kind: z.enum(["like", "love", "insight"]),
    }),
    response: z.object({ ok: z.boolean(), myReaction: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.discussionReactions)
        .where(and(eq(schema.discussionReactions.postId, args.postId), eq(schema.discussionReactions.userId, user.id)));
      const current = existing[0];
      let myReaction: string = args.kind;
      if (current && current.kind === args.kind) {
        await db.delete(schema.discussionReactions).where(eq(schema.discussionReactions.id, current.id));
        myReaction = "";
      } else if (current) {
        await db.update(schema.discussionReactions).set({ kind: args.kind })
          .where(eq(schema.discussionReactions.id, current.id));
      } else {
        await db.insert(schema.discussionReactions)
          .values({ postId: args.postId, userId: user.id, kind: args.kind });
        const posts = await db.select().from(schema.discussionPosts)
          .where(eq(schema.discussionPosts.id, args.postId)).limit(1);
        const post = posts[0];
        if (post && post.userId !== user.id) {
          await notify(ctx, post.userId, "discussion", `${user.name} আপনার পোস্টে রিঅ্যাক্ট করেছেন`, post.body.slice(0, 80), `discussion:${post.id}`);
        }
      }
      ctx.invalidateQueries();
      return { ok: true, myReaction };
    },
  }),

  discussionSave: defineAction({
    description: "Saves or unsaves a discussion post.",
    request: z.object({ token: z.string().max(200), postId: z.number().int() }),
    response: z.object({ ok: z.boolean(), saved: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.discussionSaves)
        .where(and(eq(schema.discussionSaves.postId, args.postId), eq(schema.discussionSaves.userId, user.id)));
      let saved = true;
      if (existing.length) {
        await db.delete(schema.discussionSaves)
          .where(and(eq(schema.discussionSaves.postId, args.postId), eq(schema.discussionSaves.userId, user.id)));
        saved = false;
      } else {
        await db.insert(schema.discussionSaves).values({ postId: args.postId, userId: user.id });
      }
      ctx.invalidateQueries();
      return { ok: true, saved };
    },
  }),

  discussionShare: defineAction({
    description: "Shares a discussion post to the feed as a quoted repost with an optional comment.",
    request: z.object({ token: z.string().max(200), postId: z.number().int(), body: z.string().trim().max(1000).default("") }),
    response: z.object({ ok: z.boolean(), postId: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.discussionPosts)
        .where(eq(schema.discussionPosts.id, args.postId)).limit(1);
      const original = rows[0];
      if (!original || original.hidden === 1) throw new Error("পোস্টটি পাওয়া যায়নি।");
      const inserted = await db.insert(schema.discussionPosts).values({
        userId: user.id, groupId: null, subject: original.subject, chapter: original.chapter,
        body: args.body || "শেয়ার করেছেন", shareOfId: original.id,
      }).returning();
      if (original.userId !== user.id) {
        await notify(ctx, original.userId, "discussion", `${user.name} আপনার পোস্ট শেয়ার করেছেন`, original.body.slice(0, 80), `discussion:${original.id}`);
      }
      ctx.invalidateQueries();
      return { ok: true, postId: inserted[0]?.id ?? 0 };
    },
  }),

  discussionReport: defineAction({
    description: "Reports a discussion post to admins for moderation.",
    request: z.object({ token: z.string().max(200), postId: z.number().int(), reason: z.string().trim().min(2).max(300) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ctx.db<typeof schema>().insert(schema.discussionReports)
        .values({ postId: args.postId, userId: user.id, reason: args.reason, status: "pending" });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  discussionComments: defineAction({
    description: "Lists comments and replies on a discussion post.",
    request: z.object({ token: z.string().max(200), postId: z.number().int() }),
    response: z.object({
      comments: z.array(z.object({
        id: z.number(), parentId: z.number().nullable(), body: z.string(),
        authorId: z.number(), authorName: z.string(), authorPhotoUrl: z.string(),
        authorAvatar: z.record(z.string(), z.string()), mine: z.boolean(), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const users = await db.select().from(schema.users);
      const userMap = new Map(users.map((u) => [u.id, u]));
      const profiles = await db.select().from(schema.userProfiles);
      const profileMap = new Map(profiles.map((p) => [p.userId, p]));
      const rows = (await db.select().from(schema.discussionComments)
        .where(eq(schema.discussionComments.postId, args.postId)).orderBy(asc(schema.discussionComments.id)))
        .filter((c) => c.hidden === 0 || user.role === "admin");
      const comments = [];
      for (const c of rows) {
        const profile = profileMap.get(c.userId);
        const avatarRaw = profile ? parseObj(profile.avatar) : {};
        const avatar: Record<string, string> = {};
        for (const [k, v] of Object.entries(avatarRaw)) avatar[k] = String(v);
        comments.push({
          id: c.id, parentId: c.parentId, body: c.body,
          authorId: c.userId, authorName: userMap.get(c.userId)?.name ?? "ছাত্র",
          authorPhotoUrl: profile ? await blobUrl(ctx, profile.photoBlobKey) : "",
          authorAvatar: avatar, mine: c.userId === user.id,
          createdAt: c.createdAt.toISOString(),
        });
      }
      return { comments };
    },
  }),

  discussionAddComment: defineAction({
    description: "Adds a comment or reply to a discussion post and notifies the post author.",
    request: z.object({
      token: z.string().max(200), postId: z.number().int(),
      parentId: z.number().int().nullable().default(null),
      body: z.string().trim().min(1).max(2000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const posts = await db.select().from(schema.discussionPosts)
        .where(eq(schema.discussionPosts.id, args.postId)).limit(1);
      const post = posts[0];
      if (!post || post.hidden === 1) throw new Error("পোস্টটি পাওয়া যায়নি।");
      await db.insert(schema.discussionComments).values({
        postId: args.postId, userId: user.id, parentId: args.parentId, body: args.body,
      });
      if (post.userId !== user.id) {
        await notify(ctx, post.userId, "discussion",
          `${user.name} আপনার পোস্টে মন্তব্য করেছেন`, args.body.slice(0, 100),
          `discussion:${post.id}`);
      }
      // Reply: also notify the parent comment's author (if not already the
      // post author / self), so threaded replies are not missed.
      if (args.parentId) {
        const parent = (await db.select().from(schema.discussionComments)
          .where(eq(schema.discussionComments.id, args.parentId)).limit(1))[0];
        if (parent && parent.userId !== user.id && parent.userId !== post.userId) {
          await notify(ctx, parent.userId, "discussion",
            `${user.name} আপনার মন্তব্যের উত্তর দিয়েছেন`, args.body.slice(0, 100),
            `discussion:${post.id}`);
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  discussionGroupJoin: defineAction({
    description: "Joins or leaves a discussion group.",
    request: z.object({ token: z.string().max(200), groupId: z.number().int(), join: z.boolean() }),
    response: z.object({ ok: z.boolean(), joined: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.groupMembers)
        .where(and(eq(schema.groupMembers.groupId, args.groupId), eq(schema.groupMembers.userId, user.id)));
      if (args.join && !existing.length) {
        await db.insert(schema.groupMembers).values({ groupId: args.groupId, userId: user.id });
      }
      if (!args.join && existing.length) {
        await db.delete(schema.groupMembers)
          .where(and(eq(schema.groupMembers.groupId, args.groupId), eq(schema.groupMembers.userId, user.id)));
      }
      ctx.invalidateQueries();
      return { ok: true, joined: args.join };
    },
  }),

  discussionModerate: defineAction({
    description: "Moderates a discussion post: admin can pin/unpin/hide/unhide/delete; authors can delete their own post.",
    request: z.object({
      token: z.string().max(200), postId: z.number().int(),
      action: z.enum(["pin", "unpin", "hide", "unhide", "delete"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.discussionPosts)
        .where(eq(schema.discussionPosts.id, args.postId)).limit(1);
      const post = rows[0];
      if (!post) throw new Error("পোস্টটি পাওয়া যায়নি।");
      const isAdmin = user.role === "admin";
      if (!isAdmin && !(args.action === "delete" && post.userId === user.id)) {
        throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
      }
      if (args.action === "delete") {
        await db.delete(schema.discussionReactions).where(eq(schema.discussionReactions.postId, post.id));
        await db.delete(schema.discussionSaves).where(eq(schema.discussionSaves.postId, post.id));
        await db.delete(schema.discussionComments).where(eq(schema.discussionComments.postId, post.id));
        await db.delete(schema.discussionReports).where(eq(schema.discussionReports.postId, post.id));
        await db.delete(schema.discussionPosts).where(eq(schema.discussionPosts.id, post.id));
      } else {
        await db.update(schema.discussionPosts).set({
          pinned: args.action === "pin" ? 1 : args.action === "unpin" ? 0 : post.pinned,
          hidden: args.action === "hide" ? 1 : args.action === "unhide" ? 0 : post.hidden,
        }).where(eq(schema.discussionPosts.id, post.id));
        if (args.action === "hide") {
          await db.update(schema.discussionReports).set({ status: "resolved" })
            .where(eq(schema.discussionReports.postId, post.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminDiscussion: defineAction({
    description: "Admin only: discussion reports, hidden posts, and groups for moderation.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      reports: z.array(z.object({
        id: z.number(), postId: z.number(), reason: z.string(), status: z.string(),
        reporterName: z.string(), postBody: z.string(), postAuthor: z.string(), createdAt: z.string(),
      })),
      groups: z.array(z.object({
        id: z.number(), name: z.string(), subject: z.string(), track: z.string(),
        description: z.string(), active: z.boolean(), memberCount: z.number(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const users = await db.select().from(schema.users);
      const names = new Map(users.map((u) => [u.id, u.name]));
      const posts = await db.select().from(schema.discussionPosts);
      const postMap = new Map(posts.map((p) => [p.id, p]));
      const reports = (await db.select().from(schema.discussionReports).orderBy(desc(schema.discussionReports.id)))
        .slice(0, 50).map((r) => {
          const post = postMap.get(r.postId);
          return {
            id: r.id, postId: r.postId, reason: r.reason, status: r.status,
            reporterName: names.get(r.userId) ?? "ছাত্র",
            postBody: post?.body ?? "(মুছে ফেলা পোস্ট)",
            postAuthor: post ? (names.get(post.userId) ?? "ছাত্র") : "",
            createdAt: r.createdAt.toISOString(),
          };
        });
      const members = await db.select().from(schema.groupMembers);
      const groups = (await db.select().from(schema.discussionGroups)).map((g) => ({
        id: g.id, name: g.name, subject: g.subject, track: g.track,
        description: g.description, active: g.active === 1,
        memberCount: members.filter((m) => m.groupId === g.id).length,
      }));
      return { reports, groups };
    },
  }),

  adminSaveGroup: defineAction({
    description: "Admin only: creates or edits a discussion group.",
    request: z.object({
      token: z.string().max(200),
      group: z.object({
        id: z.number().int().nullable().default(null),
        name: z.string().trim().min(2).max(80), subject: z.string().trim().max(80).default(""),
        track: z.string().trim().max(40).default(""),
        description: z.string().trim().max(400).default(""), active: z.boolean(),
      }),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.group.name, subject: args.group.subject, track: args.group.track,
        description: args.group.description, active: args.group.active ? 1 : 0,
      };
      if (args.group.id) await db.update(schema.discussionGroups).set(values).where(eq(schema.discussionGroups.id, args.group.id));
      else await db.insert(schema.discussionGroups).values(values);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  notificationsList: defineAction({
    description: "Lists the student's notifications (video, discussion, friend, battle, payment, premium, credits) with seen state and a link target hint (e.g. video:<id>, discussion:<postId>, friend:<userId>, battle:<id>).",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      notifications: z.array(z.object({
        id: z.number(), kind: z.string(), title: z.string(), body: z.string(),
        link: z.string(), target: z.string(),
        seen: z.boolean(), createdAt: z.string(),
      })),
      unseen: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const rows = (await ctx.db<typeof schema>().select().from(schema.notifications)
        .where(eq(schema.notifications.userId, user.id)).orderBy(desc(schema.notifications.id))).slice(0, 60);
      return {
        notifications: rows.map((n) => {
          // Legacy rows have no link column value; recover a hint from body.
          const link = typeof n.link === "string" && n.link ? n.link
            : (String(n.body ?? "").match(/\b(?:video|discussion|friend|battle|profile):\d+/)?.[0] ?? "");
          const at = n.createdAt instanceof Date ? n.createdAt
            : new Date(typeof n.createdAt === "number" ? n.createdAt : Date.parse(String(n.createdAt)) || Date.now());
          return {
            id: n.id, kind: n.kind ?? "info", title: n.title ?? "", body: n.body ?? "",
            link, target: link,
            seen: n.seen === 1, createdAt: at.toISOString(),
          };
        }),
        unseen: rows.filter((n) => n.seen === 0).length,
      };
    },
  }),

  notificationSeenOne: defineAction({
    description: "Marks ONE of the student's own notifications as seen (by id). Other users' notifications are never touched.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), unseen: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.notifications).set({ seen: 1 })
        .where(and(eq(schema.notifications.id, args.id), eq(schema.notifications.userId, user.id)));
      const unseen = (await db.select().from(schema.notifications)
        .where(and(eq(schema.notifications.userId, user.id), eq(schema.notifications.seen, 0)))).length;
      ctx.invalidateQueries();
      return { ok: true, unseen };
    },
  }),

  notificationsSeen: defineAction({
    description: "Marks all of the student's notifications as seen.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ctx.db<typeof schema>().update(schema.notifications).set({ seen: 1 })
        .where(eq(schema.notifications.userId, user.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- mock wizard / quick practice / history ----
  taxonomyProgress: defineAction({
    description: "Subject → paper → chapter → topic tree with total and attempted question counts for the mock-exam wizard and quick practice, plus source counts.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      subjects: z.array(z.object({
        subject: z.string(), total: z.number(), attempted: z.number(),
        papers: z.array(z.object({ paper: z.string(), total: z.number() })),
        chapters: z.array(z.object({
          chapter: z.string(), paper: z.string(), total: z.number(), attempted: z.number(),
          topics: z.array(z.object({ topic: z.string(), total: z.number(), attempted: z.number() })),
        })),
      })),
      sources: z.array(z.object({ source: z.string(), count: z.number() })),
      mistakeCount: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const questions = (await db.select().from(schema.questions)).filter((q) => q.qtype === "mcq");
      const attempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id));
      const attemptedIds = new Set(attempts.map((a) => a.questionId));
      interface TopicNode { topic: string; total: number; attempted: number }
      interface ChapterNode { chapter: string; paper: string; total: number; attempted: number; topics: Map<string, TopicNode> }
      interface SubjectNode {
        subject: string; total: number; attempted: number;
        papers: Map<string, number>; chapters: Map<string, ChapterNode>;
      }
      const subjectMap = new Map<string, SubjectNode>();
      const sourceCounts = new Map<string, number>();
      for (const q of questions) {
        for (const s of parseArr(q.sources)) sourceCounts.set(s, (sourceCounts.get(s) ?? 0) + 1);
        let subj = subjectMap.get(q.subject);
        if (!subj) {
          subj = { subject: q.subject, total: 0, attempted: 0, papers: new Map(), chapters: new Map() };
          subjectMap.set(q.subject, subj);
        }
        subj.total += 1;
        if (attemptedIds.has(q.id)) subj.attempted += 1;
        if (q.paper) subj.papers.set(q.paper, (subj.papers.get(q.paper) ?? 0) + 1);
        if (!q.chapter) continue;
        let chap = subj.chapters.get(q.chapter);
        if (!chap) {
          chap = { chapter: q.chapter, paper: q.paper, total: 0, attempted: 0, topics: new Map() };
          subj.chapters.set(q.chapter, chap);
        }
        if (!chap.paper && q.paper) chap.paper = q.paper;
        chap.total += 1;
        if (attemptedIds.has(q.id)) chap.attempted += 1;
        if (!q.topic) continue;
        let topic = chap.topics.get(q.topic);
        if (!topic) { topic = { topic: q.topic, total: 0, attempted: 0 }; chap.topics.set(q.topic, topic); }
        topic.total += 1;
        if (attemptedIds.has(q.id)) topic.attempted += 1;
      }
      const latest = new Map<number, number>();
      for (const a of [...attempts].sort((x, y) => y.id - x.id)) {
        if (!latest.has(a.questionId)) latest.set(a.questionId, a.correct);
      }
      const mistakeCount = [...latest.values()].filter((c) => c === 0).length;
      return {
        subjects: [...subjectMap.values()]
          .sort((a, b) => b.total - a.total)
          .map((s) => ({
            subject: s.subject, total: s.total, attempted: s.attempted,
            papers: [...s.papers.entries()].map(([paper, total]) => ({ paper, total })),
            chapters: [...s.chapters.values()]
              .sort((a, b) => b.total - a.total)
              .map((c) => ({
                chapter: c.chapter, paper: c.paper, total: c.total, attempted: c.attempted,
                topics: [...c.topics.values()].sort((a, b) => b.total - a.total),
              })),
          })),
        sources: [...sourceCounts.entries()]
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count),
        mistakeCount,
      };
    },
  }),

  startMockExam: defineAction({
    description: "Starts a mock/quick exam from wizard selections (subjects, chapters, topics, standard source, MCQ/CQ/Written, past-mistakes inclusion, negative marking). Returns the exam attempt id for the existing exam player.",
    request: z.object({
      token: z.string().max(200),
      title: z.string().trim().min(2).max(160),
      subjects: z.array(z.string().max(80)).max(20).default([]),
      chapters: z.array(z.string().max(120)).max(100).default([]),
      topics: z.array(z.string().max(120)).max(200).default([]),
      sources: z.array(z.string().max(80)).max(20).default([]),
      exerciseType: z.string().max(20).default(""),
      qtype: z.enum(["mcq", "cq", "written"]).default("mcq"),
      count: z.number().int().min(1).max(200).default(20),
      minutes: z.number().int().min(1).max(600).default(20),
      negativeMark: z.number().min(0).max(5).default(0),
      includeMistakes: z.boolean().default(false),
      feedback: z.enum(["end", "instant"]).default("end"),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({ attemptId: z.number(), poolSize: z.number(), questionCount: z.number(), note: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const all = await db.select().from(schema.questions);
      const wantedQtype = args.qtype === "cq" ? "cq" : "mcq";
      const pool = all.filter((q) => q.qtype === wantedQtype
        && (!args.subjects.length || args.subjects.includes(q.subject))
        && (!args.chapters.length || args.chapters.includes(q.chapter))
        && (!args.topics.length || args.topics.includes(q.topic))
        && (!args.exerciseType || q.exerciseType === args.exerciseType)
        && (!args.sources.length || parseArr(q.sources).some((s) => args.sources.some((w) => s.includes(w)))));
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      const chosen: QuestionRow[] = [];
      const seen = new Set<number>();
      if (args.includeMistakes && wantedQtype === "mcq") {
        const attempts = (await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id)))
          .sort((a, b) => b.id - a.id);
        const latest = new Map<number, number>();
        for (const a of attempts) if (!latest.has(a.questionId)) latest.set(a.questionId, a.correct);
        const examMistakeRows = await db.select().from(schema.examMistakes)
          .where(and(eq(schema.examMistakes.userId, user.id), eq(schema.examMistakes.resolved, 0)));
        const mistakeIds = new Set<number>([
          ...[...latest.entries()].filter(([, c]) => c === 0).map(([id]) => id),
          ...examMistakeRows.map((r) => r.questionId),
        ]);
        for (const q of shuffled) {
          if (mistakeIds.has(q.id) && chosen.length < args.count) { chosen.push(q); seen.add(q.id); }
        }
      }
      for (const q of shuffled) {
        if (chosen.length >= args.count) break;
        if (!seen.has(q.id)) { chosen.push(q); seen.add(q.id); }
      }
      if (!chosen.length) {
        throw new Error(args.qtype === "cq"
          ? "এই নির্বাচনে কোনো সৃজনশীল (CQ) প্রশ্ন নেই। অধ্যায় বদলান বা MCQ বেছে নিন।"
          : "এই নির্বাচনে কোনো প্রশ্ন নেই। অধ্যায়/টপিক বদলে আবার চেষ্টা করুন।");
      }
      const kind = args.qtype === "cq" ? "mockcq" : args.qtype === "written" ? "written" : "custom";
      const inserted = await db.insert(schema.examAttempts).values({
        userId: user.id, kind, refId: null, title: args.title,
        questionIds: JSON.stringify(chosen.map((q) => q.id)),
        answers: JSON.stringify(chosen.map(() => null)),
        flags: JSON.stringify(chosen.map(() => false)),
        minutes: args.minutes, marksPerQuestion: 1,
        negativeMark: args.qtype === "mcq" ? args.negativeMark : 0,
        feedback: args.feedback, status: "in_progress",
        totalMarks: chosen.length, dayKey: validDayKey(args.dayKey),
      }).returning();
      const attempt = inserted[0];
      if (!attempt) throw new Error("পরীক্ষা তৈরি হয়নি।");
      const note = chosen.length < args.count
        ? `পুলে ${pool.length}টি প্রশ্ন ছিল, তাই পরীক্ষায় ${chosen.length}টি এসেছে।`
        : "";
      ctx.invalidateQueries();
      return { attemptId: attempt.id, poolSize: pool.length, questionCount: chosen.length, note };
    },
  }),

  historyData: defineAction({
    description: "Full history: bookmarked, practice mistakes, exam mistakes (with answer text and subject), and submitted exams.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      bookmarked: z.array(z.object({
        id: z.number(), text: z.string(), subject: z.string(), chapter: z.string(), topic: z.string(),
        correctText: z.string(), explanation: z.string(),
      })),
      mistakes: z.array(z.object({
        id: z.number(), text: z.string(), subject: z.string(), chapter: z.string(), topic: z.string(),
        correctText: z.string(), explanation: z.string(),
      })),
      examMistakes: z.array(z.object({
        id: z.number(), text: z.string(), subject: z.string(), chapter: z.string(), topic: z.string(),
        correctText: z.string(), explanation: z.string(),
      })),
      exams: z.array(z.object({
        id: z.number(), title: z.string(), kind: z.string(),
        correctCount: z.number(), wrongCount: z.number(), skippedCount: z.number(),
        score: z.number(), totalMarks: z.number(), submittedAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const questions = await db.select().from(schema.questions);
      const qMap = new Map(questions.map((q) => [q.id, q]));
      const summarize = (q: QuestionRow) => {
        const options = parseArr(q.options);
        return {
          id: q.id, text: q.text, subject: q.subject, chapter: q.chapter, topic: q.topic,
          correctText: options[q.correctIndex] ?? "", explanation: q.explanation,
        };
      };
      const savedRows = await db.select().from(schema.savedQuestions)
        .where(eq(schema.savedQuestions.userId, user.id)).orderBy(desc(schema.savedQuestions.createdAt));
      const bookmarked = savedRows.map((s) => qMap.get(s.questionId))
        .filter((q): q is QuestionRow => Boolean(q)).map(summarize);
      const attempts = (await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id)))
        .sort((a, b) => b.id - a.id);
      const latest = new Map<number, number>();
      for (const a of attempts) {
        if (a.mode !== "practice") continue;
        if (!latest.has(a.questionId)) latest.set(a.questionId, a.correct);
      }
      const mistakes = [...latest.entries()].filter(([, c]) => c === 0)
        .map(([id]) => qMap.get(id)).filter((q): q is QuestionRow => Boolean(q)).map(summarize);
      const examMistakeRows = await db.select().from(schema.examMistakes)
        .where(and(eq(schema.examMistakes.userId, user.id), eq(schema.examMistakes.resolved, 0)))
        .orderBy(desc(schema.examMistakes.id));
      const examMistakes = examMistakeRows.map((r) => qMap.get(r.questionId))
        .filter((q): q is QuestionRow => Boolean(q)).map(summarize);
      const exams = (await db.select().from(schema.examAttempts)
        .where(eq(schema.examAttempts.userId, user.id)).orderBy(desc(schema.examAttempts.id)))
        .filter((e) => e.status === "submitted")
        .map((e) => ({
          id: e.id, title: e.title, kind: e.kind,
          correctCount: e.correctCount, wrongCount: e.wrongCount, skippedCount: e.skippedCount,
          score: e.score, totalMarks: e.totalMarks,
          submittedAt: e.submittedAt ? e.submittedAt.toISOString() : "",
        }));
      return { bookmarked, mistakes, examMistakes, exams };
    },
  }),


  // ---- Admin: canvas/gallery moderation, credits & premium grants (no payment) ----
  adminCanvas: defineAction({
    description: "Admin only: lists all AI canvas/gallery videos with creator, views, likes and publish state for moderation.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      videos: z.array(z.object({
        id: z.number(), title: z.string(), subject: z.string(), creatorName: z.string(),
        published: z.boolean(), views: z.number(), likes: z.number(), comments: z.number(),
        createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [videos, users, likes, comments] = await Promise.all([
        db.select().from(schema.canvasVideos).orderBy(desc(schema.canvasVideos.id)),
        db.select().from(schema.users),
        db.select().from(schema.canvasLikes),
        db.select().from(schema.canvasComments),
      ]);
      const names = new Map(users.map((u) => [u.id, u.name]));
      return {
        videos: videos.slice(0, 200).map((v) => ({
          id: v.id, title: v.title, subject: v.subject,
          creatorName: names.get(v.userId) ?? "", published: v.published === 1,
          views: v.views,
          likes: likes.filter((l) => l.videoId === v.id).length,
          comments: comments.filter((c) => c.videoId === v.id).length,
          createdAt: v.createdAt.toISOString(),
        })),
      };
    },
  }),
  adminCanvasModerate: defineAction({
    description: "Admin only: publish/unpublish or delete any AI canvas/gallery video.",
    request: z.object({
      token: z.string().max(200), id: z.number().int(),
      action: z.enum(["publish", "unpublish", "delete"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.action === "delete") {
        await db.delete(schema.canvasLikes).where(eq(schema.canvasLikes.videoId, args.id));
        await db.delete(schema.canvasComments).where(eq(schema.canvasComments.videoId, args.id));
        await db.delete(schema.canvasVideos).where(eq(schema.canvasVideos.id, args.id));
      } else {
        await db.update(schema.canvasVideos)
          .set({ published: args.action === "publish" ? 1 : 0 })
          .where(eq(schema.canvasVideos.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
  adminAdjustStudent: defineAction({
    description: "Admin only: grant/remove AI credits or set/clear Premium days for a student found by phone/ID (no payment involved).",
    request: z.object({
      token: z.string().max(200),
      identifier: z.string().trim().min(3).max(80),
      creditsDelta: z.number().int().min(-100000).max(100000).default(0),
      premiumDays: z.number().int().min(-1).max(3650).default(-1),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users)
        .where(eq(schema.users.identifier, args.identifier)).limit(1);
      const target = rows[0];
      if (!target || target.role !== "student") throw new Error("এই ফোন/আইডির ছাত্র অ্যাকাউন্ট পাওয়া যায়নি।");
      const profile = await getProfile(ctx, target.id);
      const credits = Math.max(0, profile.credits + args.creditsDelta);
      let premiumUntil = profile.premiumUntil;
      if (args.premiumDays === 0) premiumUntil = "";
      else if (args.premiumDays > 0) {
        const base = premiumActive(profile) ? Date.parse(profile.premiumUntil) : Date.now();
        premiumUntil = new Date(base + args.premiumDays * 86400000).toISOString();
      }
      await db.update(schema.userProfiles).set({ credits, premiumUntil, updatedAt: new Date() })
        .where(eq(schema.userProfiles.userId, target.id));
      await notify(ctx, target.id, "admin", "অ্যাডমিন আপডেট",
        `ক্রেডিট ব্যালেন্স এখন ${credits}টি${premiumUntil ? `, Premium ${new Date(premiumUntil).toLocaleDateString("bn-BD")} পর্যন্ত` : ""}।`);
      ctx.invalidateQueries();
      return { ok: true, message: `${target.name}: ক্রেডিট ${credits}টি${premiumUntil ? `, Premium ${new Date(premiumUntil).toLocaleDateString("bn-BD")} পর্যন্ত` : ", Premium নেই"}।` };
    },
  }),

  // ---- YouTube sync status + launch readiness (admin) ----
  syncLaunchAdmin: defineAction({
    description: "Admin only: YouTube channel sync status (saved channel URL, video/playlist counts, last import) and launch-readiness facts with saved checklist states.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      settings: commerceSchema,
      stats: z.object({
        channels: z.number(), videos: z.number(), playlists: z.number(),
        lastVideoAt: z.string(), questions: z.number(), students: z.number(),
        plans: z.number(), pendingPayments: z.number(), premiumUsers: z.number(),
        discussionPosts: z.number(), blogPosts: z.number(),
      }),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureContentSeed(ctx);
      const db = ctx.db<typeof schema>();
      const videos = await db.select().from(schema.channelVideos);
      const lastVideo = videos.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      const profiles = await db.select().from(schema.userProfiles);
      return {
        settings: await getCommerce(ctx),
        stats: {
          channels: (await db.select().from(schema.videoChannels)).length,
          videos: videos.length,
          playlists: (await db.select().from(schema.videoPlaylists)).length,
          lastVideoAt: lastVideo ? lastVideo.createdAt.toISOString() : "",
          questions: (await db.select().from(schema.questions)).length,
          students: (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0).length,
          plans: (await db.select().from(schema.premiumPlans)).filter((p) => p.active === 1).length,
          pendingPayments: (await db.select().from(schema.paymentRequests)).filter((p) => p.status === "pending").length,
          premiumUsers: profiles.filter((p) => premiumActive(p)).length,
          discussionPosts: (await db.select().from(schema.discussionPosts)).length,
          blogPosts: (await db.select().from(schema.blogPosts)).filter((b) => b.active === 1).length,
        },
      };
    },
  }),
};
