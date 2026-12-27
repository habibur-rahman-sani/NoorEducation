import { defineAction, z, type ActionsModule, type Ctx } from "./sdk";
import { asc, desc, eq, and } from "./drizzle";
import * as schema from "./schema";
import { buildSeedQuestions } from "./questionSeed";
import { DHAKA_CHEM_2025 } from "./dhakaChem2025";
import { RAJSHAHI_CHEM_2025 } from "./rajshahiChem2025";
import { CUMILLA_CHEM_2025 } from "./cumillaChem2025";
import { JASHORE_CHEM_2025 } from "./jashoreChem2025";
import { BIOLOGY_CH1, BIOLOGY_CH1_NOTE } from "./biologyCh1";
import { BIOLOGY_CH2, BIOLOGY_CH2_NOTE } from "./biologyCh2";
import { BIOLOGY_CH3, BIOLOGY_CH3_NOTE } from "./biologyCh3";
import { BIOLOGY_CH4, BIOLOGY_CH4_NOTE } from "./biologyCh4";
import { BIOLOGY_CH5, BIOLOGY_CH5_NOTE } from "./biologyCh5";
import { BIOLOGY_CH6, BIOLOGY_CH6_NOTE } from "./biologyCh6";
import { BIOLOGY_CH7, BIOLOGY_CH7_NOTE } from "./biologyCh7";
import { BIOLOGY_CH8, BIOLOGY_CH8_NOTE } from "./biologyCh8";
import { BIOLOGY_CH9, BIOLOGY_CH9_NOTE } from "./biologyCh9";
import { BIOLOGY_CH10, BIOLOGY_CH10_NOTE } from "./biologyCh10";
import { BIOLOGY_CH11, BIOLOGY_CH11_NOTE } from "./biologyCh11";
import { BIOLOGY_CH12, BIOLOGY_CH12_NOTE } from "./biologyCh12";
import { extraActions } from "./extra";
import { bookActions } from "./books";
import { noteActions } from "./notes";
import { admissionActions } from "./admission";
import { routineActions } from "./routine";
import { resolveSessionUser, insertSession } from "./store";

const TRACKS = ["Class 6-8", "SSC", "HSC", "Admission", "English Medium", "BCS & Jobs"] as const;

const userSchema = z.object({
  id: z.number(), name: z.string(), identifier: z.string(),
  role: z.enum(["student", "admin"]), track: z.string(), examYear: z.number().nullable(),
  school: z.string(), district: z.string(), isSample: z.boolean(),
});
const questionSchema = z.object({
  id: z.number(), text: z.string(), options: z.array(z.string()),
  correctIndex: z.number(), explanation: z.string(), videoId: z.string().nullable(),
  sources: z.array(z.string()), exerciseType: z.string(), author: z.string(),
  subject: z.string(), chapter: z.string(), topic: z.string(), subtopic: z.string(),
  tags: z.array(z.string()), paper: z.string(), year: z.number().nullable(),
  difficulty: z.string(), track: z.string(), isSample: z.boolean(),
  stimulus: z.string(), qtype: z.string(),
  parts: z.array(z.object({ label: z.string(), text: z.string(), answer: z.string() })),
  // Book reference: which library book / page this question comes from
  // (0 / "" = none). Lets the client deep-link into the book reader.
  bookId: z.number(), bookPage: z.number(), bookQuote: z.string(),
});
type QuestionOut = z.infer<typeof questionSchema>;
type UserRow = typeof schema.users.$inferSelect;
type QuestionRow = typeof schema.questions.$inferSelect;

function toUser(u: UserRow) {
  return { id: u.id, name: u.name, identifier: u.identifier, role: u.role, track: u.track, examYear: u.examYear, school: u.school, district: u.district, isSample: u.isSample === 1 };
}
function parseArr(s: string): string[] {
  try { const v = JSON.parse(s) as unknown; return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
function parseParts(s: string): { label: string; text: string; answer: string }[] {
  try {
    const v = JSON.parse(s) as unknown;
    if (!Array.isArray(v)) return [];
    return v.map((p) => {
      const o = (p ?? {}) as Record<string, unknown>;
      return { label: String(o.label ?? ""), text: String(o.text ?? ""), answer: String(o.answer ?? "") };
    }).filter((p) => p.text);
  } catch { return []; }
}
function toQuestion(q: QuestionRow): QuestionOut {
  return {
    id: q.id, text: q.text, options: parseArr(q.options), correctIndex: q.correctIndex,
    explanation: q.explanation, videoId: q.videoId, sources: parseArr(q.sources),
    exerciseType: q.exerciseType, author: q.author, subject: q.subject, chapter: q.chapter,
    topic: q.topic, subtopic: q.subtopic, tags: parseArr(q.tags), paper: q.paper,
    year: q.year, difficulty: q.difficulty, track: q.track, isSample: q.isSample === 1,
    stimulus: q.stimulus, qtype: q.qtype, parts: parseParts(q.parts),
    bookId: typeof q.bookId === "number" ? q.bookId : 0,
    bookPage: typeof q.bookPage === "number" ? q.bookPage : 0,
    bookQuote: typeof q.bookQuote === "string" ? q.bookQuote : "",
  };
}
async function hashPassword(identifier: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`noor:${identifier.toLowerCase()}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// The ONE admin account. Only the owner knows the password (given to him
// privately); only its hash lives here, never the plaintext. There is no
// public admin-login button and no first-admin setup flow: the owner signs
// in through the normal sign-in form with this username, and only this
// account ever has role "admin". Random signups are always students.
const ADMIN_USERNAME = "nooradmine6d48f";
const ADMIN_PASSWORD_HASH = "c51e0163c9793490a5167c1b1cc6117d7c258466ab48521083cff7c4132ef1c8";
let adminSeedDone = false;
async function ensureAdmin(ctx: Ctx): Promise<void> {
  if (adminSeedDone) return;
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.users)
    .where(eq(schema.users.identifier, ADMIN_USERNAME)).limit(1);
  if (rows.length === 0) {
    await db.insert(schema.users).values({
      name: "NoorEducation Admin", identifier: ADMIN_USERNAME,
      passwordHash: ADMIN_PASSWORD_HASH,
      role: "admin", track: "HSC", examYear: null, active: 1, isSample: 0,
    });
  } else if (rows[0].role !== "admin" || rows[0].passwordHash !== ADMIN_PASSWORD_HASH || rows[0].active === 0) {
    await db.update(schema.users)
      .set({ role: "admin", passwordHash: ADMIN_PASSWORD_HASH, active: 1 })
      .where(eq(schema.users.id, rows[0].id));
  }
  adminSeedDone = true;
}

function extractVideoId(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  // watch?v=, watch?list=..&v=, youtu.be/, shorts/, live/, embed/, v/,
  // music.youtube.com, youtube-nocookie.com — with any extra params.
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{6,})/,
    /(?:youtube\.com|youtube-nocookie\.com|music\.youtube\.com)\/(?:embed|shorts|live|v|clip)\/([A-Za-z0-9_-]{6,})/,
    /youtu\.be\/([A-Za-z0-9_-]{6,})/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m?.[1]) return m[1];
  }
  if (/^[A-Za-z0-9_-]{6,}$/.test(s) && !s.includes(".")) return s;
  return null;
}
function extractTimestampSec(input: string): number {
  const hm = input.match(/[?&#]t=(\d+)m(\d+)s/);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  const m = input.match(/[?&#](?:t|start)=(\d+)s?/);
  return m ? Number(m[1]) || 0 : 0;
}

// [text, options, correctIndex, explanation, sources, exerciseType, author, subject, chapter, year, difficulty, track]
type Seed = [string, string[], number, string, string[], string, string, string, string, number | null, string, string];
const SEED: Seed[] = [
  ["‘অপরিচিতা’ গল্পের লেখক কে?", ["কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "শরৎচন্দ্র চট্টোপাধ্যায়", "মানিক বন্দ্যোপাধ্যায়"], 1, "‘অপরিচিতা’ রবীন্দ্রনাথ ঠাকুরের বিখ্যাত ছোটগল্প; নায়িকা কল্যাণী, নায়ক অনুপম।", ["বোর্ড"], "book", "", "বাংলা", "গদ্য", 2024, "easy", "HSC"],
  ["কোনটি তৎসম শব্দ?", ["হাত", "হস্ত", "কাজ", "গাঁ"], 1, "সংস্কৃত থেকে সরাসরি আসা শব্দ তৎসম; ‘হস্ত’ তৎসম, ‘হাত’ তার তদ্ভব রূপ।", [], "direct", "", "বাংলা", "ব্যাকরণ", null, "medium", "SSC"],
  ["‘সোনার তরী’ কবিতায় ‘সোনার ধান’ কীসের প্রতীক?", ["জীবনের সৃষ্টিকর্ম", "ধনসম্পদ", "মাঠের ফসল", "নৌকার পণ্য"], 0, "সোনার ধান মানুষের জীবনের সৃষ্টি ও কর্মফলের প্রতীক; মহাকাল সৃষ্টিকে গ্রহণ করে, স্রষ্টাকে নয়।", ["ঢাকা বিশ্ববিদ্যালয়"], "author", "রবীন্দ্রনাথ ঠাকুর", "বাংলা", "কবিতা", 2023, "medium", "Admission"],
  ["‘বিদ্যালয়’ শব্দের সন্ধি বিচ্ছেদ কোনটি?", ["বিদ্যা + লয়", "বিদ্যা + আলয়", "বিদ্ + আলয়", "বিদ্যা + অলয়"], 1, "বিদ্যা + আলয় = বিদ্যালয়; আ + আ = আ (স্বরসন্ধি)।", ["বোর্ড"], "book", "", "বাংলা", "সন্ধি", 2024, "easy", "SSC"],
  ["‘আমার পথ’ প্রবন্ধের লেখক কে?", ["প্রমথ চৌধুরী", "কাজী নজরুল ইসলাম", "বেগম রোকেয়া", "জসীমউদ্দীন"], 1, "‘আমার পথ’ কাজী নজরুল ইসলামের প্রবন্ধ, যেখানে তিনি সত্য ও আত্মনির্ভরতার কথা বলেছেন।", ["বোর্ড"], "book", "", "বাংলা", "গদ্য", 2023, "easy", "HSC"],
  ["What is the synonym of ‘Candid’?", ["Deceptive", "Frank", "Rude", "Clever"], 1, "Candid means frank and honest in expression.", ["ঢাকা বিশ্ববিদ্যালয়"], "direct", "", "English", "Vocabulary", 2024, "medium", "Admission"],
  ["He ___ to school every day.", ["go", "goes", "going", "gone"], 1, "Third person singular subject (he) takes verb + s/es in present indefinite tense.", ["বোর্ড"], "book", "", "English", "Grammar", 2024, "easy", "SSC"],
  ["Passive voice of ‘She wrote a letter’ is —", ["A letter is written by her", "A letter was written by her", "A letter has written by her", "A letter wrote by her"], 1, "Past indefinite active becomes was/were + past participle in passive.", ["বোর্ড"], "book", "", "English", "Voice", 2023, "medium", "HSC"],
  ["Antonym of ‘Expand’ is —", ["Extend", "Enlarge", "Contract", "Spread"], 2, "Expand means to make larger; its opposite is contract.", [], "direct", "", "English", "Vocabulary", null, "easy", "BCS & Jobs"],
  ["Which sentence is correct?", ["Neither of the boys were present", "Neither of the boys was present", "Neither of the boys are present", "Neither of the boys have present"], 1, "‘Neither of’ takes a singular verb: was.", ["রুয়েট"], "author", "Wren & Martin", "English", "Subject-Verb Agreement", 2023, "hard", "Admission"],
  ["বলের SI একক কোনটি?", ["জুল", "নিউটন", "ওয়াট", "প্যাসকেল"], 1, "বলের SI একক নিউটন (N); জুল শক্তির, ওয়াট ক্ষমতার, প্যাসকেল চাপের একক।", ["বোর্ড"], "book", "", "পদার্থবিজ্ঞান", "ভৌত জগৎ ও পরিমাপ", 2024, "easy", "HSC"],
  ["মুক্তভাবে পড়ন্ত বস্তুর ত্বরণ g-এর মান প্রায় কত?", ["9.8 m/s²", "8.9 m/s²", "10.8 m/s²", "7.8 m/s²"], 0, "পৃথিবীর পৃষ্ঠে g ≈ 9.8 m/s²।", ["Medical"], "book", "", "পদার্থবিজ্ঞান", "গতিবিদ্যা", 2024, "easy", "Admission"],
  ["100 J কাজ 5 সেকেন্ডে করা হলে ক্ষমতা কত?", ["500 W", "20 W", "105 W", "95 W"], 1, "P = W/t = 100/5 = 20 W।", ["BUET", "রুয়েট"], "direct", "", "পদার্থবিজ্ঞান", "কাজ, শক্তি ও ক্ষমতা", 2023, "medium", "Admission"],
  ["লেন্সের ক্ষমতার একক কোনটি?", ["মিটার", "ডায়াপ্টার", "রেডিয়ান", "লুমেন"], 1, "লেন্সের ক্ষমতা P = 1/f (মিটারে), একক ডায়াপ্টার (D)।", ["Medical"], "book", "", "পদার্থবিজ্ঞান", "জ্যামিতিক আলোকবিজ্ঞান", 2024, "medium", "Admission"],
  ["সরল দোলকের পর্যায়কাল T = ?", ["2π√(g/L)", "2π√(L/g)", "π√(L/g)", "2π(L/g)"], 1, "T = 2π√(L/g); L দোলকের কার্যকর দৈর্ঘ্য।", [], "author", "শাহজাহান তপন", "পদার্থবিজ্ঞান", "পর্যায়বৃত্ত গতি", null, "medium", "HSC"],
  ["পানির রাসায়নিক সংকেত কোনটি?", ["HO", "H₂O", "H₂O₂", "OH"], 1, "পানির অণুতে দুটি হাইড্রোজেন ও একটি অক্সিজেন পরমাণু থাকে: H₂O।", ["বোর্ড"], "book", "", "রসায়ন", "রাসায়নিক সংকেত", 2024, "easy", "SSC"],
  ["কোনো দ্রবণের pH = 7 হলে দ্রবণটি —", ["অম্লীয়", "ক্ষারীয়", "নিরপেক্ষ", "বাফার"], 2, "25°C-এ pH 7 নিরপেক্ষ; 7-এর কম অম্লীয়, বেশি ক্ষারীয়।", ["বোর্ড"], "book", "", "রসায়ন", "এসিড-ক্ষার", 2024, "easy", "HSC"],
  ["সোডিয়াম (Na)-এর পারমাণবিক সংখ্যা কত?", ["9", "10", "11", "12"], 2, "Na-এর প্রোটন সংখ্যা 11, তাই পারমাণবিক সংখ্যা 11।", ["Medical"], "book", "", "রসায়ন", "পর্যায় সারণি", 2023, "easy", "Admission"],
  ["মোলার গ্যাস ধ্রুবক R-এর মান কত?", ["8.314 J/mol·K", "0.082 J/mol·K", "1.38 J/mol·K", "6.02 J/mol·K"], 0, "R = 8.314 J mol⁻¹ K⁻¹ (SI এককে)।", ["BUET"], "direct", "", "রসায়ন", "গ্যাসের ধর্ম", 2023, "hard", "Admission"],
  ["কোনটি জৈব যৌগ?", ["CO₂", "NaCl", "CH₄", "H₂O"], 2, "মিথেন (CH₄) হাইড্রোকার্বন, একটি জৈব যৌগ।", [], "author", "হাজারী ও নাগ", "রসায়ন", "জৈব রসায়ন", null, "medium", "HSC"],
  ["কোষের ‘পাওয়ার হাউস’ কোনটি?", ["রাইবোসোম", "মাইটোকন্ড্রিয়া", "গলগি বস্তু", "নিউক্লিয়াস"], 1, "মাইটোকন্ড্রিয়ায় ATP তৈরি হয় বলে একে কোষের পাওয়ার হাউস বলা হয়।", ["Medical"], "book", "", "জীববিজ্ঞান", "কোষ ও এর গঠন", 2024, "easy", "Admission"],
  ["DNA-এর ডাবল হেলিক্স মডেল দেন কারা?", ["ডারউইন ও ল্যামার্ক", "ওয়াটসন ও ক্রিক", "মেন্ডেল ও মরগান", "পাস্তুর ও কোখ"], 1, "1953 সালে ওয়াটসন ও ক্রিক DNA-এর দ্বি-সূত্রক হেলিক্স মডেল দেন।", ["ঢাকা বিশ্ববিদ্যালয়"], "book", "", "জীববিজ্ঞান", "জিনতত্ত্ব", 2023, "medium", "Admission"],
  ["ইনসুলিন হরমোন নিঃসৃত হয় কোথা থেকে?", ["যকৃত", "অগ্ন্যাশয়ের বিটা কোষ", "থাইরয়েড", "অ্যাড্রেনাল গ্রন্থি"], 1, "অগ্ন্যাশয়ের আইলেটস অব ল্যাঙ্গারহ্যানসের বিটা কোষ থেকে ইনসুলিন নিঃসৃত হয়।", ["Medical"], "direct", "", "জীববিজ্ঞান", "মানব শারীরস্থান", 2024, "medium", "Admission"],
  ["সালোকসংশ্লেষণে নির্গত অক্সিজেনের উৎস কোনটি?", ["CO₂", "পানি", "গ্লুকোজ", "ক্লোরোফিল"], 1, "পানির ফটোলাইসিস থেকে অক্সিজেন নির্গত হয়।", ["বোর্ড"], "book", "", "জীববিজ্ঞান", "উদ্ভিদ শারীরতত্ত্ব", 2024, "medium", "SSC"],
  ["মানুষের দেহকোষে ক্রোমোজোমের সংখ্যা কত?", ["23টি", "44টি", "46টি", "48টি"], 2, "মানুষের দেহকোষে 23 জোড়া অর্থাৎ 46টি ক্রোমোজোম থাকে।", [], "author", "আবুল হাসান", "জীববিজ্ঞান", "কোষ বিভাজন", null, "easy", "HSC"],
  ["d/dx (x³) = ?", ["x²", "3x²", "3x", "x³/3"], 1, "ঘাতের নিয়ম: d/dx(xⁿ) = n·xⁿ⁻¹, তাই 3x²।", ["BUET"], "book", "", "উচ্চতর গণিত", "অন্তরীকরণ", 2024, "easy", "Admission"],
  ["∫cos x dx = ?", ["−sin x + c", "sin x + c", "cos x + c", "−cos x + c"], 1, "sin x-এর অন্তরজ cos x, তাই ∫cos x dx = sin x + c।", ["বোর্ড"], "book", "", "উচ্চতর গণিত", "যোগজীকরণ", 2024, "easy", "HSC"],
  ["log₂8-এর মান কত?", ["2", "3", "4", "8"], 1, "2³ = 8, তাই log₂8 = 3।", ["বোর্ড"], "book", "", "উচ্চতর গণিত", "সূচক ও লগারিদম", 2023, "easy", "SSC"],
  ["(1 + i)²-এর মান কোনটি?", ["2", "2i", "1 + 2i", "−2i"], 1, "(1+i)² = 1 + 2i + i² = 1 + 2i − 1 = 2i।", [], "author", "কেতাব উদ্দিন", "উচ্চতর গণিত", "জটিল সংখ্যা", null, "hard", "HSC"],
  ["x² + y² = 25 বৃত্তের ব্যাসার্ধ কত?", ["25", "5", "10", "√5"], 1, "x² + y² = r² আকারে r² = 25, তাই r = 5।", ["ঢাকা বিশ্ববিদ্যালয়"], "direct", "", "উচ্চতর গণিত", "সরলরেখা ও বৃত্ত", 2023, "medium", "Admission"],
  ["বাইনারি সংখ্যা (1010)₂-এর দশমিক মান কত?", ["8", "10", "12", "5"], 1, "1×8 + 0×4 + 1×2 + 0×1 = 10।", ["বোর্ড"], "book", "", "ICT", "সংখ্যা পদ্ধতি", 2024, "easy", "HSC"],
  ["HTML-এর পূর্ণরূপ কোনটি?", ["HyperText Markup Language", "HighText Machine Language", "Hyperlink Text Mode Language", "Home Tool Markup Language"], 0, "HTML = HyperText Markup Language, ওয়েবপেজ তৈরির ভাষা।", ["বোর্ড"], "book", "", "ICT", "ওয়েব ডিজাইন", 2024, "easy", "HSC"],
  ["কোনটি ইনপুট ডিভাইস?", ["মনিটর", "প্রিন্টার", "কীবোর্ড", "স্পিকার"], 2, "কীবোর্ড দিয়ে কম্পিউটারে তথ্য দেওয়া হয়, তাই এটি ইনপুট ডিভাইস।", ["বোর্ড"], "book", "", "ICT", "কম্পিউটার সিস্টেম", 2024, "easy", "SSC"],
  ["1 Byte = কত Bit?", ["4 bit", "8 bit", "16 bit", "1024 bit"], 1, "1 Byte = 8 Bit।", [], "direct", "", "ICT", "কম্পিউটার সিস্টেম", null, "easy", "BCS & Jobs"],
  ["AND গেটের আউটপুট 1 হয় যখন —", ["যেকোনো একটি ইনপুট 1", "সব ইনপুট 1", "সব ইনপুট 0", "ইনপুট দুটি ভিন্ন"], 1, "AND গেটে সব ইনপুট 1 হলেই আউটপুট 1 হয়।", ["রুয়েট"], "author", "মাহবুবুর রহমান", "ICT", "লজিক গেট", 2023, "medium", "HSC"],
  ["বাংলাদেশের জাতীয় সংগীতের রচয়িতা কে?", ["কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "জসীমউদ্দীন", "দ্বিজেন্দ্রলাল রায়"], 1, "‘আমার সোনার বাংলা’ রবীন্দ্রনাথ ঠাকুরের রচনা।", ["বোর্ড"], "book", "", "সাধারণ জ্ঞান", "বাংলাদেশ", 2024, "easy", "BCS & Jobs"],
  ["মুক্তিযুদ্ধে বাংলাদেশকে কয়টি সেক্টরে ভাগ করা হয়েছিল?", ["9টি", "10টি", "11টি", "12টি"], 2, "1971 সালে মুক্তিযুদ্ধ পরিচালনার জন্য 11টি সেক্টর গঠন করা হয়।", [], "direct", "", "সাধারণ জ্ঞান", "মুক্তিযুদ্ধ", null, "easy", "BCS & Jobs"],
  ["পদ্মা সেতুর দৈর্ঘ্য কত?", ["5.15 km", "6.15 km", "7.15 km", "4.15 km"], 1, "পদ্মা সেতুর দৈর্ঘ্য 6.15 কিলোমিটার।", [], "direct", "", "সাধারণ জ্ঞান", "বাংলাদেশ", null, "medium", "BCS & Jobs"],
  ["জাতিসংঘ প্রতিষ্ঠিত হয় কোন সালে?", ["1919", "1945", "1952", "1971"], 1, "দ্বিতীয় বিশ্বযুদ্ধের পর 1945 সালে জাতিসংঘ প্রতিষ্ঠিত হয়।", [], "direct", "", "সাধারণ জ্ঞান", "আন্তর্জাতিক", null, "easy", "SSC"],
  ["বাংলাদেশের সংবিধান কার্যকর হয় কবে?", ["26 মার্চ 1971", "16 ডিসেম্বর 1972", "4 নভেম্বর 1972", "10 জানুয়ারি 1972"], 1, "সংবিধান গৃহীত হয় 4 নভেম্বর 1972, কার্যকর হয় 16 ডিসেম্বর 1972।", ["ঢাকা বিশ্ববিদ্যালয়"], "book", "", "সাধারণ জ্ঞান", "সংবিধান", 2023, "medium", "BCS & Jobs"],
];

let seedDone = false;
async function ensureSeed(ctx: Ctx) {
  await ensureAdmin(ctx);
  if (seedDone) return;
  await ensureBiologyCh1(ctx);
  await ensureBiologyCh2(ctx);
  await ensureBiologyCh3(ctx);
  await ensureBiologyCh4(ctx);
  await ensureBiologyCh5(ctx);
  await ensureBiologyCh6(ctx);
  await ensureBiologyCh7(ctx);
  await ensureBiologyCh8(ctx);
  await ensureBiologyCh9(ctx);
  await ensureBiologyCh10(ctx);
  await ensureBiologyCh11(ctx);
  await ensureBiologyCh12(ctx);
  const db = ctx.db<typeof schema>();
  // Master flag: once the full seed bundle has run, every cold start is a
  // single indexed flag lookup instead of dozens of seed scans (this was
  // the main cause of the ~9s bootstrap).
  const master = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "seed_bundle_v4")).limit(1);
  if (master.length) { seedDone = true; return; }
  // Claim the seed bundle atomically so concurrent cold instances cannot
  // insert the same board questions twice. Losers serve immediately; the
  // winner finishes seeding within seconds.
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "seed_bundle_v4_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) { seedDone = true; return; }
  // The old public demo student (known password) is disabled for good:
  // nobody should be able to sign in with a published credential.
  const demo = await db.select().from(schema.users).where(eq(schema.users.identifier, "01700000000")).limit(1);
  if (demo.length) {
    await db.update(schema.users)
      .set({ passwordHash: await hashPassword("01700000000", crypto.randomUUID()), active: 0 })
      .where(eq(schema.users.id, demo[0].id));
  }
  const existingQ = await db.select().from(schema.questions).limit(1);
  if (existingQ.length === 0) {
    await db.insert(schema.questions).values(SEED.map((s) => ({
      text: s[0], options: JSON.stringify(s[1]), correctIndex: s[2], explanation: s[3],
      videoId: null, sources: JSON.stringify(s[4]), exerciseType: s[5], author: s[6],
      subject: s[7], chapter: s[8], year: s[9], difficulty: s[10], track: s[11], isSample: 1,
    })));
    const tagSet = new Map<string, { kind: string; value: string }>();
    for (const s of SEED) {
      for (const src of s[4]) tagSet.set(`source:${src}`, { kind: "source", value: src });
      if (s[6]) tagSet.set(`author:${s[6]}`, { kind: "author", value: s[6] });
      tagSet.set(`subject:${s[7]}`, { kind: "subject", value: s[7] });
      if (s[8]) tagSet.set(`chapter:${s[8]}`, { kind: "chapter", value: s[8] });
    }
    await db.insert(schema.tags).values([...tagSet.values()]);
  }
  // Phase-1 restructure samples (original, labeled নমুনা): one stimulus group,
  // two CQs, and extra institution-tagged MCQs so institution cards filter to
  // real rows. Seeded once, only when absent; never rewrites existing rows.
  const allQ = await db.select().from(schema.questions);
  const hasStimulus = allQ.some((q) => q.stimulus.trim().length > 0);
  if (!hasStimulus) {
    const stimulus = "উদ্দীপকটি পড়ে প্রশ্নগুলোর উত্তর দাও: গ্রামের স্কুলশিক্ষক রহিম উদ্দিন প্রতিদিন ভোরে উঠে নিজের ছোট বাগানে কাজ করেন। তিনি বলেন, ‘গাছ যেমন যত্ন ছাড়া বড় হয় না, মানুষের মনও তেমনি চর্চা ছাড়া বিকশিত হয় না।’ তাঁর ছাত্ররা তাঁকে ‘বাগান-স্যার’ বলে ডাকে।";
    await db.insert(schema.questions).values([
      {
        text: "উদ্দীপকের রহিম উদ্দিনের বক্তব্যে কোনটির গুরুত্ব বোঝানো হয়েছে?",
        options: JSON.stringify(["ধনসম্পদের", "নিয়মিত চর্চার", "শারীরিক শক্তির", "খ্যাতির"]),
        correctIndex: 1, explanation: "গাছের যত্নের সঙ্গে তুলনা করে তিনি মনের বিকাশে নিয়মিত চর্চার গুরুত্ব বুঝিয়েছেন।",
        sources: JSON.stringify(["বোর্ড"]), exerciseType: "direct", author: "",
        subject: "বাংলা", chapter: "গদ্য", year: null, difficulty: "easy", track: "HSC",
        stimulus, qtype: "mcq", parts: "[]", isSample: 1,
      },
      {
        text: "‘বাগান-স্যার’ ডাকনামটি ছাত্রদের কোন মনোভাব প্রকাশ করে?",
        options: JSON.stringify(["উপহাস", "শ্রদ্ধা ও স্নেহ", "ভয়", "উদাসীনতা"]),
        correctIndex: 1, explanation: "শিক্ষকের বাগানপ্রীতিকে ঘিরে দেওয়া স্নেহময় ডাকনাম শ্রদ্ধা ও ভালোবাসার প্রকাশ।",
        sources: JSON.stringify(["বোর্ড"]), exerciseType: "direct", author: "",
        subject: "বাংলা", chapter: "গদ্য", year: null, difficulty: "medium", track: "HSC",
        stimulus, qtype: "mcq", parts: "[]", isSample: 1,
      },
    ]);
  }
  const hasCq = allQ.some((q) => q.qtype === "cq");
  if (!hasCq) {
    await db.insert(schema.questions).values([
      {
        text: "সৃজনশীল প্রশ্ন (নমুনা)",
        options: JSON.stringify(["ক", "খ", "গ", "ঘ"]), correctIndex: 0,
        explanation: "", sources: JSON.stringify(["বোর্ড"]), exerciseType: "direct", author: "",
        subject: "বাংলা", chapter: "গদ্য", year: null, difficulty: "medium", track: "HSC",
        stimulus: "নদীপাড়ের গ্রামের মেয়ে নুসরাত প্রতিদিন তিন কিলোমিটার হেঁটে স্কুলে যায়। বর্ষায় পথ কাদায় ভরে গেলে সে বইগুলো পলিথিনে মুড়ে মাথায় নিয়ে হাঁটে। তার বাবা রিকশা চালান; তিনি বলেন, ‘আমার মেয়ে পড়াশোনা করে বড় হবে, এই স্বপ্নেই আমার সব ক্লান্তি দূর হয়।’ নুসরাত স্কুলের বিজ্ঞান মেলায় সৌরশক্তিচালিত পানি বিশুদ্ধকরণ যন্ত্র বানিয়ে প্রথম পুরস্কার পায়। পুরস্কারের টাকা দিয়ে সে গ্রামের মেয়েদের জন্য একটি ছোট পাঠাগার গড়ে তোলে।",
        qtype: "cq",
        parts: JSON.stringify([
          { label: "ক", text: "নুসরাত বর্ষায় বই কীভাবে রক্ষা করত?", answer: "নমুনা উত্তর: বইগুলো পলিথিনে মুড়ে মাথায় নিয়ে হাঁটত, যাতে বৃষ্টি ও কাদায় বই নষ্ট না হয়।" },
          { label: "খ", text: "‘এই স্বপ্নেই আমার সব ক্লান্তি দূর হয়’ — বাবার এই উক্তির তাৎপর্য ব্যাখ্যা করো।", answer: "নমুনা উত্তর: মেয়ের শিক্ষা ও ভবিষ্যৎ নিয়ে বাবার আশা তাঁর কঠোর পরিশ্রমের প্রেরণা; সন্তানের সাফল্যের স্বপ্নই তাঁর ক্লান্তি ভুলিয়ে দেয়।" },
          { label: "গ", text: "নুসরাতের চরিত্রে অধ্যবসায়ের কোন দিকগুলো ফুটে উঠেছে? উদ্দীপকের আলোকে লেখো।", answer: "নমুনা উত্তর: দূরের পথ হেঁটে স্কুলে যাওয়া, বর্ষায়ও পড়াশোনা না ছাড়া এবং বিজ্ঞান মেলায় পুরস্কার পাওয়া — সবই তার অধ্যবসায় ও লক্ষ্যে অবিচল থাকার প্রমাণ।" },
          { label: "ঘ", text: "“নুসরাতের পাঠাগার গড়া শুধু দান নয়, সমাজ বদলের সূচনা।” — মন্তব্যটির যথার্থতা মূল্যায়ন করো।", answer: "নমুনা উত্তর: নিজের সাফল্যকে গ্রামের মেয়েদের শিক্ষার সুযোগে রূপ দেওয়ায় এটি ব্যক্তিগত অর্জন ছাড়িয়ে সামাজিক পরিবর্তনের বীজ; যুক্তিসহ মূল্যায়ন করতে হবে।" },
        ]),
        isSample: 1,
      },
      {
        text: "সৃজনশীল প্রশ্ন (নমুনা)",
        options: JSON.stringify(["ক", "খ", "গ", "ঘ"]), correctIndex: 0,
        explanation: "", sources: JSON.stringify(["বোর্ড"]), exerciseType: "direct", author: "",
        subject: "পদার্থবিজ্ঞান", chapter: "গতিবিদ্যা", year: null, difficulty: "medium", track: "HSC",
        stimulus: "একটি গাড়ি স্থির অবস্থা থেকে 2 m/s² ত্বরণে চলতে শুরু করে 10 সেকেন্ড পর সমবেগে চলতে থাকে। আরও 20 সেকেন্ড পর চালক ব্রেক করে 4 সেকেন্ডে গাড়িটি থামিয়ে দেন।",
        qtype: "cq",
        parts: JSON.stringify([
          { label: "ক", text: "ত্বরণ কাকে বলে?", answer: "সময়ের সঙ্গে বেগ পরিবর্তনের হারকে ত্বরণ বলে।" },
          { label: "খ", text: "সমবেগে চলমান বস্তুর ত্বরণ শূন্য কেন — ব্যাখ্যা করো।", answer: "বেগের মান ও দিক অপরিবর্তিত থাকলে বেগের পরিবর্তন শূন্য, তাই ত্বরণও শূন্য।" },
          { label: "গ", text: "প্রথম 10 সেকেন্ডে গাড়িটি কত দূরত্ব অতিক্রম করবে?", answer: "s = ½at² = ½ × 2 × 10² = 100 m।" },
          { label: "ঘ", text: "পুরো যাত্রায় গাড়িটির গড় বেগ নির্ণয় করো এবং মন্তব্য করো।", answer: "সর্বোচ্চ বেগ v = at = 20 m/s। দূরত্ব: ত্বরণে 100 m + সমবেগে 400 m + মন্দনে 40 m = 540 m। মোট সময় 34 s, গড় বেগ ≈ 15.9 m/s।" },
        ]),
        isSample: 1,
      },
    ]);
  }
  const hasExtraInstitutions = allQ.some((q) => parseArr(q.sources).includes("জাবি"));
  if (!hasExtraInstitutions) {
    const extra: Seed[] = [
      ["‘মানুষের মৃত্যু হলে তবুও মানব থেকে যায়’ — পঙ্‌ক্তিটি কোন কবির?", ["জীবনানন্দ দাশ", "কাজী নজরুল ইসলাম", "সুকান্ত ভট্টাচার্য", "আহসান হাবীব"], 0, "পঙ্‌ক্তিটি জীবনানন্দ দাশের কবিতা থেকে নেওয়া।", ["জাবি"], "direct", "", "বাংলা", "কবিতা", null, "medium", "Admission"],
      ["Choose the correct spelling:", ["Occassion", "Occasion", "Ocassion", "Occation"], 1, "The correct spelling is ‘occasion’.", ["রাবি"], "direct", "", "English", "Vocabulary", null, "easy", "Admission"],
      ["কোনটি ভেক্টর রাশি?", ["দ্রুতি", "বেগ", "ভর", "তাপমাত্রা"], 1, "বেগের মান ও দিক দুটোই আছে, তাই এটি ভেক্টর রাশি।", ["চবি"], "direct", "", "পদার্থবিজ্ঞান", "ভেক্টর", null, "easy", "Admission"],
      ["sin²θ + cos²θ = ?", ["0", "1", "2", "tan θ"], 1, "মৌলিক ত্রিকোণমিতিক অভেদ: sin²θ + cos²θ = 1।", ["কুয়েট"], "direct", "", "উচ্চতর গণিত", "ত্রিকোণমিতি", null, "easy", "Admission"],
      ["কোন ধাতুটি তরল অবস্থায় থাকে (সাধারণ তাপমাত্রায়)?", ["লোহা", "পারদ", "তামা", "অ্যালুমিনিয়াম"], 1, "পারদ (Hg) সাধারণ তাপমাত্রায় তরল ধাতু।", ["চুয়েট"], "direct", "", "রসায়ন", "মৌল ও যৌগ", null, "easy", "Admission"],
      ["বাংলাদেশের প্রথম রাষ্ট্রপতি কে ছিলেন?", ["শেখ মুজিবুর রহমান", "তাজউদ্দীন আহমদ", "জিয়াউর রহমান", "আবু সাঈদ চৌধুরী"], 0, "বঙ্গবন্ধু শেখ মুজিবুর রহমান বাংলাদেশের প্রথম রাষ্ট্রপতি।", ["বিসিএস প্রিলি"], "direct", "", "সাধারণ জ্ঞান", "বাংলাদেশ", null, "easy", "BCS & Jobs"],
      ["কোষ বিভাজনের কোন ধাপে ক্রোমোজোম সবচেয়ে স্পষ্ট দেখা যায়?", ["প্রোফেজ", "মেটাফেজ", "অ্যানাফেজ", "টেলোফেজ"], 1, "মেটাফেজে ক্রোমোজোম সবচেয়ে ঘন ও স্পষ্ট থাকে।", ["জাতীয় বিশ্ববিদ্যালয়"], "direct", "", "জীববিজ্ঞান", "কোষ বিভাজন", null, "medium", "Admission"],
      ["‘ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয়’ কোন শহরে অবস্থিত?", ["ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা"], 0, "নামেই বোঝা যাচ্ছে — ঢাকায়। (নমুনা প্রশ্ন)", ["ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয়"], "direct", "", "সাধারণ জ্ঞান", "বাংলাদেশ", null, "easy", "Admission"],
    ];
    await db.insert(schema.questions).values(extra.map((s) => ({
      text: s[0], options: JSON.stringify(s[1]), correctIndex: s[2], explanation: s[3],
      videoId: null, sources: JSON.stringify(s[4]), exerciseType: s[5], author: s[6],
      subject: s[7], chapter: s[8], year: s[9], difficulty: s[10], track: s[11], isSample: 1,
    })));
  }
  await ensureBigSeed(ctx);
  await ensureDhakaChem2025(ctx);
  await ensureRajshahiChem2025(ctx);
  await ensureCumillaChem2025(ctx);
  await ensureJashoreChem2025(ctx);
  await dedupeSeedDuplicates(ctx);
  await dedupeSampleVideosV2(ctx);
  await ensureBatch2(ctx);
  await ensureSampleVideosPlayable(ctx);
  await ensureVideoSeed(ctx);
  await dedupeQuestionsV2(ctx);
  await db.insert(schema.appSettings).values({
    key: "seed_bundle_v4", value: JSON.stringify({ at: new Date().toISOString() }),
  });
  seedDone = true;
}


// One-time cleanup of duplicates created by interrupted first seeds on the
// public deployment (same question text / channel handle / video id twice).
async function dedupeSeedDuplicates(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "dedupe_v1")).limit(1);
  if (flag.length) return;
  const jobs: (() => Promise<unknown>)[] = [];
  const seenQ = new Set<string>();
  for (const q of await db.select().from(schema.questions).orderBy(asc(schema.questions.id))) {
    const k = q.text.trim().toLowerCase();
    if (seenQ.has(k)) jobs.push(() => db.delete(schema.questions).where(eq(schema.questions.id, q.id)));
    else seenQ.add(k);
  }
  const seenCh = new Set<string>();
  for (const c of await db.select().from(schema.videoChannels).orderBy(asc(schema.videoChannels.id))) {
    const k = (c.handle || c.name).trim().toLowerCase();
    if (seenCh.has(k)) jobs.push(() => db.delete(schema.videoChannels).where(eq(schema.videoChannels.id, c.id)));
    else seenCh.add(k);
  }
  const seenV = new Set<string>();
  for (const v of await db.select().from(schema.channelVideos).orderBy(asc(schema.channelVideos.id))) {
    const k = `${v.youtubeId}:${v.title.trim().toLowerCase()}`;
    if (seenV.has(k)) jobs.push(() => db.delete(schema.channelVideos).where(eq(schema.channelVideos.id, v.id)));
    else seenV.add(k);
  }
  for (let i = 0; i < jobs.length; i += 50) await Promise.all(jobs.slice(i, i + 50).map((j) => j()));
  await db.insert(schema.appSettings).values({ key: "dedupe_v1", value: JSON.stringify({ removed: jobs.length, at: new Date().toISOString() }) });
}

// Dhaka Board 2025 HSC Chemistry 1st Paper: 25 real board MCQs from the
// owner's PDF, seeded once and deduped by question text so re-runs and a
// later manual JSON import of the same file never duplicate them.
async function ensureDhakaChem2025(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "dhaka_chem_2025_v1")).limit(1);
  if (flag.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = DHAKA_CHEM_2025.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify(["ঢাকা বোর্ড ২০২৫"]),
      exerciseType: "direct", author: "", subject: "রসায়ন", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic].filter(Boolean)),
      year: 2025, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
    })));
  }
  await db.insert(schema.appSettings).values({
    key: "dhaka_chem_2025_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}


// Rajshahi Board 2025 HSC Chemistry 1st Paper: 24 board MCQs, seeded once.
async function ensureRajshahiChem2025(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "rajshahi_chem_2025_v1")).limit(1);
  if (flag.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = RAJSHAHI_CHEM_2025.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify(["রাজশাহী বোর্ড ২০২৫"]),
      exerciseType: "direct", author: "", subject: "রসায়ন", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic].filter(Boolean)),
      year: 2025, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
    })));
  }
  await db.insert(schema.appSettings).values({
    key: "rajshahi_chem_2025_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Cumilla Board 2025 HSC Chemistry 1st: 25 board MCQs, seeded once.
async function ensureCumillaChem2025(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "cumilla_chem_2025_v1")).limit(1);
  if (flag.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = CUMILLA_CHEM_2025.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify(["কুমিল্লা বোর্ড ২০২৫"]),
      exerciseType: "direct", author: "", subject: "রসায়ন", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic].filter(Boolean)),
      year: 2025, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
    })));
  }
  await db.insert(schema.appSettings).values({
    key: "cumilla_chem_2025_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Jashore Board 2025 HSC Chemistry 1st: 25 board MCQs, seeded once.
async function ensureJashoreChem2025(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "jashore_chem_2025_v1")).limit(1);
  if (flag.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = JASHORE_CHEM_2025.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify(["যশোর বোর্ড ২০২৫"]),
      exerciseType: "direct", author: "", subject: "রসায়ন", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic].filter(Boolean)),
      year: 2025, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
    })));
  }
  await db.insert(schema.appSettings).values({
    key: "jashore_chem_2025_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}


// Biology 1st Ch1: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh1(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch1_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch1_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH1.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH1_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH1_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "কোষ ও এর গঠন", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH1_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "কোষ ও এর গঠন", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch1_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch2: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh2(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch2_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch2_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH2.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH2_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH2_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "কোষ বিভাজন", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH2_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "কোষ বিভাজন", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch2_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch3: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh3(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch3_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch3_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH3.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH3_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH3_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "কোষ রসায়ন", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH3_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "কোষ রসায়ন", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch3_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch4: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh4(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch4_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch4_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH4.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH4_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH4_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "অণুজীব", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH4_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "অণুজীব", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch4_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch5: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh5(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch5_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch5_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH5.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH5_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH5_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "শৈবাল ও ছত্রাক", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH5_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "শৈবাল ও ছত্রাক", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch5_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch6: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh6(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch6_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch6_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH6.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH6_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH6_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "ব্রায়োফাইটা ও টেরিডোফাইটা", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH6_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "ব্রায়োফাইটা ও টেরিডোফাইটা", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch6_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch7: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh7(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch7_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch7_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH7.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH7_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH7_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "নগ্নবীজী ও আবৃতবীজী উদ্ভিদ", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH7_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "নগ্নবীজী ও আবৃতবীজী উদ্ভিদ", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch7_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch8: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh8(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch8_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch8_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH8.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH8_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH8_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "টিস্যু ও টিস্যুতন্ত্র", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH8_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "টিস্যু ও টিস্যুতন্ত্র", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch8_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch9: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh9(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch9_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch9_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH9.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH9_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH9_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "উদ্ভিদ শারীরতত্ত্ব", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH9_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "উদ্ভিদ শারীরতত্ত্ব", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch9_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch10: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh10(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch10_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch10_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH10.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH10_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH10_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "জীবপ্রযুক্তি", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH10_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "জীবপ্রযুক্তি", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch10_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st Ch11: 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh11(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch11_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch11_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH11.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH11_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH11_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "জীবের পরিবেশ, বিস্তার ও সংরক্ষণ", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH11_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "জীবের পরিবেশ, বিস্তার ও সংরক্ষণ", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch11_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Biology 1st উদ্ভিদ প্রজনন (book Ch10, local batch ch12): 50 book-line MCQs + published short-technique note, once.
// Runs before the seed_bundle_v4 master gate (own flag + atomic claim).
async function ensureBiologyCh12(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "biology_ch12_v1")).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "biology_ch12_v1_claim", value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existingTexts = new Set(
    (await db.select().from(schema.questions)).map((q) => q.text.trim().toLowerCase()));
  const fresh = BIOLOGY_CH12.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  if (fresh.length) {
    await db.insert(schema.questions).values(fresh.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null,
      sources: JSON.stringify([q.source]),
      exerciseType: "direct", author: "", subject: "জীববিজ্ঞান", paper: "১ম পত্র",
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify([q.topic, q.subtopic, ...q.targets].filter(Boolean)),
      year: null, difficulty: q.difficulty, track: "HSC",
      stimulus: "", qtype: "mcq", parts: "[]", isSample: 0,
      bookId: 0, bookPage: q.bookPage, bookQuote: q.bookQuote,
    })));
  }
  const notes = await db.select().from(schema.learningNotes);
  if (!notes.some((n: any) => n.title === BIOLOGY_CH12_NOTE.title)) {
    await db.insert(schema.learningNotes).values({
      title: BIOLOGY_CH12_NOTE.title, subject: "জীববিজ্ঞান", track: "HSC",
      chapter: "উদ্ভিদ প্রজনন", topic: "", subtopic: "",
      targets: JSON.stringify(["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়"]),
      body: BIOLOGY_CH12_NOTE.body, videoUrl: "", bookId: 0, bookPage: 0,
      practiceSubject: "জীববিজ্ঞান", practiceChapter: "উদ্ভিদ প্রজনন", practiceTopic: "",
      examLabel: "অধ্যায় পরীক্ষা", published: 1, createdAt: Date.now(),
    });
  }
  await db.insert(schema.appSettings).values({
    key: "biology_ch12_v1",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// One-time cleanup (2026-12-19): the live home feed showed the same sample
// video twice in a row (e.g. অন্তরজ, বাইনারি, অপরিচিতা) because a second
// interrupted seed landed after dedupe_v1 had already run. Remove duplicate
// SAMPLE videos by title and sample videos whose channel no longer exists.
// Real (isSample=0) videos, including the owner's channel, are never touched.
async function dedupeSampleVideosV2(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "dedupe_videos_v2")).limit(1);
  if (flag.length) return;
  const channelIds = new Set(
    (await db.select().from(schema.videoChannels)).map((c) => c.id));
  const seen = new Set<string>();
  const jobs: (() => Promise<unknown>)[] = [];
  for (const v of await db.select().from(schema.channelVideos).orderBy(asc(schema.channelVideos.id))) {
    if (v.isSample !== 1) continue;
    const k = v.title.trim().toLowerCase();
    if (!channelIds.has(v.channelId) || seen.has(k)) {
      jobs.push(() => db.delete(schema.channelVideos).where(eq(schema.channelVideos.id, v.id)));
    } else seen.add(k);
  }
  for (let i = 0; i < jobs.length; i += 50) await Promise.all(jobs.slice(i, i + 50).map((j) => j()));
  await db.insert(schema.appSettings).values({
    key: "dedupe_videos_v2",
    value: JSON.stringify({ removed: jobs.length, at: new Date().toISOString() }),
  });
}

// One-time cleanup (2026-12-19): concurrent seed instances inserted the
// Cumilla/Jashore board sets more than once. Delete exact duplicates
// (same text + stimulus + options), keeping the lowest id.
async function dedupeQuestionsV2(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "dedupe_questions_v2")).limit(1);
  if (flag.length) return;
  const seen = new Set<string>();
  const jobs: (() => Promise<unknown>)[] = [];
  for (const q of await db.select().from(schema.questions).orderBy(asc(schema.questions.id))) {
    const k = `${q.text.trim().toLowerCase()}|${(q.stimulus || "").trim().toLowerCase()}|${q.options}`;
    if (seen.has(k)) jobs.push(() => db.delete(schema.questions).where(eq(schema.questions.id, q.id)));
    else seen.add(k);
  }
  for (let i = 0; i < jobs.length; i += 50) await Promise.all(jobs.slice(i, i + 50).map((j) => j()));
  await db.insert(schema.appSettings).values({
    key: "dedupe_questions_v2",
    value: JSON.stringify({ removed: jobs.length, at: new Date().toISOString() }),
  });
}

// ---- 1000+ question database seed (original, SSC/HSC/Admission only) ----
const CHAPTER_TOPIC: Record<string, [string, string]> = {
  "গদ্য": ["গদ্য বিশ্লেষণ", "মূলভাব ও চরিত্র"], "কবিতা": ["কবিতা বিশ্লেষণ", "রূপক ও মূলভাব"],
  "ব্যাকরণ": ["ব্যাকরণিক বিশ্লেষণ", "শব্দ ও বাক্য"], "সন্ধি": ["সন্ধি ও সমাস", "সন্ধি বিচ্ছেদ"],
  "Vocabulary": ["Synonym", "Word meaning"], "Grammar": ["Correct form", "Sentence structure"],
  "Voice": ["Voice change", "Active to passive"], "Subject-Verb Agreement": ["Correct form", "Agreement rules"],
  "ভৌত জগৎ ও পরিমাপ": ["একক ও মাত্রা", "SI একক"], "গতিবিদ্যা": ["গতির সমীকরণ", "বেগ ও ত্বরণ"],
  "কাজ, শক্তি ও ক্ষমতা": ["শক্তি ও ক্ষমতা", "সূত্রের প্রয়োগ"], "জ্যামিতিক আলোকবিজ্ঞান": ["লেন্স ও দর্পণ", "লেন্সের ক্ষমতা"],
  "পর্যায়বৃত্ত গতি": ["সরল দোলক", "পর্যায়কাল"], "রাসায়নিক সংকেত": ["সংকেত লেখা", "যৌগের সংকেত"],
  "এসিড-ক্ষার": ["pH হিসাব", "এসিড-ক্ষার শনাক্তকরণ"], "পর্যায় সারণি": ["মৌলের ধর্ম", "প্রতীক ও সংখ্যা"],
  "গ্যাসের ধর্ম": ["আদর্শ গ্যাস", "PV = nRT"], "জৈব রসায়ন": ["হাইড্রোকার্বন", "কার্যকরী মূলক"],
  "কোষ ও এর গঠন": ["কোষ অঙ্গাণু", "অঙ্গাণুর কাজ"], "জিনতত্ত্ব": ["বংশগতি", "DNA ও জিন"],
  "মানব শারীরস্থান": ["হরমোন ও গ্রন্থি", "অন্তঃক্ষরা গ্রন্থি"], "উদ্ভিদ শারীরতত্ত্ব": ["সালোকসংশ্লেষণ", "উদ্ভিদের প্রক্রিয়া"],
  "কোষ বিভাজন": ["মাইটোসিস ও মিয়োসিস", "বিভাজনের ধাপ"], "অন্তরীকরণ": ["ঘাতের নিয়ম", "অন্তরজ নির্ণয়"],
  "যোগজীকরণ": ["মৌলিক যোগজ", "যোগজ নির্ণয়"], "সূচক ও লগারিদম": ["সূচক ও লগ", "মান নির্ণয়"],
  "জটিল সংখ্যা": ["মডুলাস ও অনুবন্ধী", "জটিল সংখ্যার হিসাব"], "সরলরেখা ও বৃত্ত": ["বৃত্তের সমীকরণ", "ব্যাসার্ধ নির্ণয়"],
  "সংখ্যা পদ্ধতি": ["বাইনারি রূপান্তর", "রূপান্তর"], "ওয়েব ডিজাইন": ["HTML ট্যাগ", "ট্যাগের ব্যবহার"],
  "কম্পিউটার সিস্টেম": ["হার্ডওয়্যার ও একক", "মৌলিক ধারণা"], "লজিক গেট": ["গেটের আউটপুট", "সত্যক সারণি"],
  "বাংলাদেশ": ["ভূগোল ও ইতিহাস", "বাংলাদেশ পরিচিতি"], "মুক্তিযুদ্ধ": ["ভূগোল ও ইতিহাস", "মুক্তিযুদ্ধ"],
  "আন্তর্জাতিক": ["বিশ্ব পরিচিতি", "আন্তর্জাতিক তথ্য"], "সংবিধান": ["ভূগোল ও ইতিহাস", "সংবিধান"],
  "ভেক্টর": ["ভেক্টর রাশি", "স্কেলার ও ভেক্টর"], "ত্রিকোণমিতি": ["মান ও অভেদ", "ত্রিকোণমিতিক মান"],
  "মৌল ও যৌগ": ["মৌলের ধর্ম", "ধাতু ও অধাতু"],
};
const SOURCE_RENAME: Record<string, string> = {
  "Medical": "মেডিকেল স্ট্যান্ডার্ড", "মেডিকেল": "মেডিকেল স্ট্যান্ডার্ড",
  "BUET": "বুয়েট স্ট্যান্ডার্ড", "বুয়েট": "বুয়েট স্ট্যান্ডার্ড",
  "রুয়েট": "রুয়েট স্ট্যান্ডার্ড", "কুয়েট": "কুয়েট স্ট্যান্ডার্ড", "চুয়েট": "চুয়েট স্ট্যান্ডার্ড",
  "ঢাবি": "ঢাবি স্ট্যান্ডার্ড", "ঢাকা বিশ্ববিদ্যালয়": "ঢাবি স্ট্যান্ডার্ড",
  "জাবি": "জাবি স্ট্যান্ডার্ড", "রাবি": "রাবি স্ট্যান্ডার্ড", "চবি": "চবি স্ট্যান্ডার্ড",
  "কুবি": "কুবি স্ট্যান্ডার্ড", "জাতীয় বিশ্ববিদ্যালয়": "জাতীয় বিশ্ববিদ্যালয় স্ট্যান্ডার্ড",
  "ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয়": "ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয় স্ট্যান্ডার্ড",
  "চারুকলা": "চারুকলা স্ট্যান্ডার্ড", "কৃষি গুচ্ছ": "কৃষি গুচ্ছ স্ট্যান্ডার্ড",
  "বিসিএস প্রিলি": "ভার্সিটি স্ট্যান্ডার্ড", "শিক্ষক নিবন্ধন": "ভার্সিটি স্ট্যান্ডার্ড",
  "বোর্ড": "ঢাকা বোর্ড স্ট্যান্ডার্ড",
};

async function ensureBigSeed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "big_seed_v3")).limit(1);
  if (flag.length) return;

  // 1) Normalize pre-existing questions: SSC/HSC/Admission only, standard
  //    source tags, topic/subtopic filled, no more "নমুনা" dummy feel.
  const existing = await db.select().from(schema.questions);
  const normalizeJobs: (() => Promise<unknown>)[] = [];
  for (const q of existing) {
    const track = q.track === "BCS & Jobs" ? "Admission"
      : q.track === "Class 6-8" ? "SSC"
      : q.track === "English Medium" ? "HSC" : q.track;
    const sources = [...new Set(parseArr(q.sources).map((s) => SOURCE_RENAME[s] ?? s))];
    const [topic, subtopic] = CHAPTER_TOPIC[q.chapter] ?? [q.chapter || "মূল ধারণা", "মূল ধারণা"];
    normalizeJobs.push(() => db.update(schema.questions).set({
      track, sources: JSON.stringify(sources),
      topic: q.topic || topic, subtopic: q.subtopic || subtopic,
      tags: q.tags && q.tags !== "[]" ? q.tags : JSON.stringify([topic, subtopic]),
      isSample: 0,
    }).where(eq(schema.questions.id, q.id)));
  }
  for (let i = 0; i < normalizeJobs.length; i += 50) {
    await Promise.all(normalizeJobs.slice(i, i + 50).map((j) => j()));
  }

  // 2) Insert the generated 900+ original questions (once).
  const generated = buildSeedQuestions();
  const existingTexts = new Set(existing.map((q) => q.text.trim().toLowerCase()));
  const fresh = generated.filter((q) => !existingTexts.has(q.text.trim().toLowerCase()));
  for (let i = 0; i < fresh.length; i += 150) {
    const chunk = fresh.slice(i, i + 150);
    await db.insert(schema.questions).values(chunk.map((q) => ({
      text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
      explanation: q.explanation, videoId: null, sources: JSON.stringify(q.sources),
      exerciseType: q.exerciseType, author: q.author, subject: q.subject,
      chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: JSON.stringify(q.tags), paper: q.paper, year: q.year,
      difficulty: q.difficulty, track: q.track, stimulus: "", qtype: "mcq",
      parts: "[]", isSample: 0,
    })));
  }

  // 3) Taxonomy tags for admin/filters.
  const tagSet = new Map<string, { kind: string; value: string }>();
  for (const q of generated) {
    tagSet.set(`subject:${q.subject}`, { kind: "subject", value: q.subject });
    tagSet.set(`chapter:${q.chapter}`, { kind: "chapter", value: q.chapter });
    tagSet.set(`topic:${q.topic}`, { kind: "topic", value: q.topic });
    tagSet.set(`subtopic:${q.subtopic}`, { kind: "subtopic", value: q.subtopic });
    for (const s of q.sources) tagSet.set(`source:${s}`, { kind: "source", value: s });
    if (q.author) tagSet.set(`author:${q.author}`, { kind: "author", value: q.author });
  }
  const haveTags = new Set((await db.select().from(schema.tags)).map((t) => `${t.kind}:${t.value}`));
  const newTags = [...tagSet.values()].filter((t) => !haveTags.has(`${t.kind}:${t.value}`));
  for (let i = 0; i < newTags.length; i += 150) {
    await db.insert(schema.tags).values(newTags.slice(i, i + 150));
  }

  await db.insert(schema.appSettings).values({
    key: "big_seed_v3",
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

// Point exam templates/sets/model tests at the real (standard) pools:
// medical = 100 questions from the মেডিকেল স্ট্যান্ডার্ড pool, etc.
async function ensureBigExam(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "big_exam_v3")).limit(1);
  if (flag.length) return;
  const templates = await db.select().from(schema.examTemplates);
  if (templates.length === 0) return; // ensureExamSeed will create, then call us again
  const all = await db.select().from(schema.questions).orderBy(asc(schema.questions.id));
  const mcq = all.filter((q) => q.qtype === "mcq");

  const updates: Record<string, Partial<typeof schema.examTemplates.$inferInsert>> = {
    "মেডিকেল স্ট্যান্ডার্ড": {
      description: "মেডিকেল স্ট্যান্ডার্ড পুল থেকে ১০০টি প্রশ্ন — আসল মেডিকেল ভর্তি পরীক্ষার ধরনে",
      poolSources: JSON.stringify(["মেডিকেল স্ট্যান্ডার্ড"]),
      questionCount: 100, minutes: 60, marksPerQuestion: 1, negativeMark: 0.25, isSample: 0,
    },
    "বুয়েট স্ট্যান্ডার্ড": {
      description: "বুয়েট স্ট্যান্ডার্ড ইঞ্জিনিয়ারিং প্রশ্নের পুল থেকে",
      poolSources: JSON.stringify(["বুয়েট স্ট্যান্ডার্ড", "রুয়েট স্ট্যান্ডার্ড", "কুয়েট স্ট্যান্ডার্ড", "চুয়েট স্ট্যান্ডার্ড"]),
      questionCount: 40, minutes: 60, isSample: 0,
    },
    "ভার্সিটি ক ইউনিট": {
      description: "ঢাবি/জাবি/রাবি/চবি স্ট্যান্ডার্ড বিজ্ঞান বিভাগের প্রশ্ন",
      poolSources: JSON.stringify(["ঢাবি স্ট্যান্ডার্ড", "জাবি স্ট্যান্ডার্ড", "রাবি স্ট্যান্ডার্ড", "চবি স্ট্যান্ডার্ড", "কুবি স্ট্যান্ডার্ড"]),
      questionCount: 60, minutes: 60, isSample: 0,
    },
    "ভার্সিটি খ ইউনিট": {
      description: "বাংলা, ইংরেজি ও সাধারণ জ্ঞান — মানবিক বিভাগ",
      poolSubjects: JSON.stringify(["বাংলা", "English", "সাধারণ জ্ঞান"]),
      poolSources: JSON.stringify(["ঢাবি স্ট্যান্ডার্ড", "জাবি স্ট্যান্ডার্ড", "রাবি স্ট্যান্ডার্ড", "চবি স্ট্যান্ডার্ড", "ভার্সিটি স্ট্যান্ডার্ড"]),
      questionCount: 60, minutes: 60, isSample: 0,
    },
    "ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড": {
      description: "বুয়েট, রুয়েট, কুয়েট, চুয়েট স্ট্যান্ডার্ড প্রশ্ন",
      poolSources: JSON.stringify(["বুয়েট স্ট্যান্ডার্ড", "রুয়েট স্ট্যান্ডার্ড", "কুয়েট স্ট্যান্ডার্ড", "চুয়েট স্ট্যান্ডার্ড"]),
      questionCount: 60, minutes: 60, isSample: 0,
    },
    "এডমিশন সাইন্স": {
      description: "Admission ট্র্যাকের সব বিজ্ঞান প্রশ্নের পুল থেকে",
      track: "Admission", questionCount: 100, minutes: 60, isSample: 0,
    },
    "এডমিশন আর্টস": {
      description: "বাংলা, ইংরেজি, সাধারণ জ্ঞান — মানবিক",
      poolSubjects: JSON.stringify(["বাংলা", "English", "সাধারণ জ্ঞান"]),
      track: "Admission", questionCount: 60, minutes: 60, isSample: 0,
    },
  };
  for (const t of templates) {
    const u = updates[t.name];
    if (u) await db.update(schema.examTemplates).set(u).where(eq(schema.examTemplates.id, t.id));
  }

  // Fixed sets get real pool questions (board sets 30, medical set 100).
  const sets = await db.select().from(schema.examSets);
  const bySubject = (s: string, n: number) => mcq.filter((q) => q.subject === s).slice(0, n).map((q) => q.id);
  const bySource = (s: string, n: number) => mcq.filter((q) => sourceHit(parseArr(q.sources), s)).slice(0, n).map((q) => q.id);
  for (const set of sets) {
    let ids: number[] = [];
    let minutes = set.minutes;
    if (set.board === "মেডিকেল" || set.name.includes("মেডিকেল")) {
      ids = bySource("মেডিকেল স্ট্যান্ডার্ড", 100); minutes = 60;
    } else if (set.board === "বুয়েট" || set.name.includes("বুয়েট")) {
      const seen = new Set<number>();
      ids = [];
      for (const src of ["বুয়েট স্ট্যান্ডার্ড", "রুয়েট স্ট্যান্ডার্ড", "কুয়েট স্ট্যান্ডার্ড", "চুয়েট স্ট্যান্ডার্ড"]) {
        for (const id of bySource(src, 60)) {
          if (!seen.has(id) && ids.length < 40) { seen.add(id); ids.push(id); }
        }
      }
      minutes = 60;
    } else if (set.subject) {
      ids = bySubject(set.subject, 30); minutes = 30;
    }
    if (ids.length) {
      await db.update(schema.examSets).set({
        questionIds: JSON.stringify(ids), minutes, isSample: 0,
        name: set.name.replace(/\(নমুনা সেট\)/g, "(স্ট্যান্ডার্ড সেট)").replace(/\(নমুনা\)/g, "").replace(/বিগত প্রশ্ন সেট/g, "স্ট্যান্ডার্ড প্রশ্ন সেট").trim(),
      }).where(eq(schema.examSets.id, set.id));
    }
  }
  const models = await db.select().from(schema.modelTests);
  for (const m of models) {
    await db.update(schema.modelTests).set({ isSample: 0 }).where(eq(schema.modelTests.id, m.id));
  }
  await db.insert(schema.appSettings).values({
    key: "big_exam_v3", value: JSON.stringify({ at: new Date().toISOString() }),
  });
}

// Shared session behaviour: 90-day sliding expiry; only a truly
// missing/expired token is "মেয়াদ শেষ", transient DB errors retry and
// surface as a temporary server problem (see store.resolveSessionUser).
// Seed routines never delete sessions.
async function requireUser(ctx: Ctx, token: string): Promise<UserRow> {
  return resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
}
async function requireAdmin(ctx: Ctx, token: string): Promise<UserRow> {
  const user = await requireUser(ctx, token);
  if (user.role !== "admin") throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
  return user;
}
async function newSession(ctx: Ctx, userId: number): Promise<string> {
  const token = crypto.randomUUID();
  // insertSession stamps createdAt/expiresAt (90d) and reads the row back,
  // so a returned token is guaranteed to resolve on the next refresh.
  await insertSession(ctx.db<typeof schema>(), schema.sessions, token, userId);
  return token;
}

// Notifications (link = client navigation hint, e.g. "video:<id>",
// "discussion:<postId>", "friend:<userId>", "battle:<id>").
async function notifyUser(
  ctx: Ctx, userId: number, kind: string, title: string, body = "", link = "",
): Promise<void> {
  if (!userId) return;
  try {
    await ctx.db<typeof schema>().insert(schema.notifications)
      .values({ userId, kind, title, body, link });
  } catch { /* a failed notification must never fail the main action */ }
}
// New public video -> channel subscribers who did not mute the bell.
// One row per subscriber, bulk-inserted in chunks (no per-user round-trips).
async function notifyChannelSubscribers(
  ctx: Ctx, channelId: number, title: string, body: string, link: string,
): Promise<void> {
  try {
    const db = ctx.db<typeof schema>();
    const subs = await db.select().from(schema.channelSubscriptions)
      .where(eq(schema.channelSubscriptions.channelId, channelId));
    const targets = [...new Set(
      subs.filter((x: any) => x.bell !== "none").map((x: any) => x.userId as number),
    )];
    for (let i = 0; i < targets.length; i += 500) {
      await db.insert(schema.notifications).values(
        targets.slice(i, i + 500).map((userId) => ({ userId, kind: "video", title, body, link })),
      );
    }
  } catch { /* best-effort */ }
}

const questionInput = z.object({
  id: z.number().optional(),
  text: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().max(4000).default(""),
  video: z.string().max(500).default(""),
  sources: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  exerciseType: z.enum(["book", "author", "direct"]).default("direct"),
  author: z.string().max(120).default(""),
  subject: z.string().trim().min(1).max(80),
  chapter: z.string().max(120).default(""),
  topic: z.string().max(120).default(""),
  subtopic: z.string().max(120).default(""),
  tags: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  paper: z.string().max(20).default(""),
  year: z.number().int().min(1990).max(2100).nullable().default(null),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  track: z.enum(TRACKS).default("HSC"),
  stimulus: z.string().max(4000).default(""),
  qtype: z.enum(["mcq", "cq"]).default("mcq"),
  parts: z.array(z.object({
    label: z.string().max(10), text: z.string().trim().min(1).max(2000), answer: z.string().max(4000).default(""),
  })).max(8).default([]),
  bookId: z.number().int().min(0).max(100000000).default(0),
  bookPage: z.number().int().min(0).max(100000).default(0),
  bookQuote: z.string().max(2000).default(""),
});


// ---- Phase 2: exam engine helpers ----
type ExamTemplateRow = typeof schema.examTemplates.$inferSelect;
type ExamAttemptRow = typeof schema.examAttempts.$inferSelect;

const SOURCE_ALIASES: Record<string, string[]> = {
  "ঢাবি": ["ঢাবি", "ঢাকা বিশ্ববিদ্যালয়"], "ঢাকা বিশ্ববিদ্যালয়": ["ঢাবি", "ঢাকা বিশ্ববিদ্যালয়"],
  "মেডিকেল": ["মেডিকেল", "Medical"], Medical: ["মেডিকেল", "Medical"],
  "বুয়েট": ["বুয়েট", "BUET"], BUET: ["বুয়েট", "BUET"],
  "রুয়েট": ["রুয়েট", "RUET"], RUET: ["রুয়েট", "RUET"],
};
function sourceHit(questionSources: string[], wanted: string): boolean {
  const aliases = SOURCE_ALIASES[wanted] ?? [wanted];
  return questionSources.some((s) =>
    aliases.some((a) => s === a || s.startsWith(`${a} `) || a.startsWith(`${s} `)));
}

interface PoolRules {
  sources: string[]; subjects: string[]; chapters: string[];
  topics: string[]; subtopics: string[];
  exerciseType: string; author: string; track: string;
  year: number | null; difficulty: string;
}
const EMPTY_POOL: PoolRules = {
  sources: [], subjects: [], chapters: [], topics: [], subtopics: [],
  exerciseType: "", author: "", track: "", year: null, difficulty: "",
};

function poolQuestions(all: QuestionRow[], rules: PoolRules): QuestionRow[] {
  return all.filter((q) => {
    if (q.qtype !== "mcq") return false;
    if (rules.sources.length && !rules.sources.some((s) => sourceHit(parseArr(q.sources), s))) return false;
    if (rules.subjects.length && !rules.subjects.includes(q.subject)) return false;
    if (rules.chapters.length && !rules.chapters.includes(q.chapter)) return false;
    if (rules.topics.length && !rules.topics.includes(q.topic)) return false;
    if (rules.subtopics.length && !rules.subtopics.includes(q.subtopic)) return false;
    if (rules.year != null && q.year !== rules.year) return false;
    if (rules.difficulty && q.difficulty !== rules.difficulty) return false;
    if (rules.exerciseType && q.exerciseType !== rules.exerciseType) return false;
    if (rules.author && q.author !== rules.author) return false;
    if (rules.track && q.track !== rules.track) return false;
    return true;
  });
}
function templateRules(t: ExamTemplateRow): PoolRules {
  return {
    ...EMPTY_POOL,
    sources: parseArr(t.poolSources), subjects: parseArr(t.poolSubjects),
    chapters: parseArr(t.poolChapters), exerciseType: t.exerciseType,
    author: t.author, track: t.track,
  };
}
// Random draw keeping stimulus groups together.
function drawQuestions(pool: QuestionRow[], count: number): QuestionRow[] {
  const groups = new Map<string, QuestionRow[]>();
  for (const q of pool) {
    const key = q.stimulus.trim() ? `stim:${q.stimulus}` : `q:${q.id}`;
    const g = groups.get(key) ?? [];
    g.push(q);
    groups.set(key, g);
  }
  const shuffled = [...groups.values()];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = shuffled[i] as QuestionRow[]; const b = shuffled[j] as QuestionRow[];
    shuffled[i] = b; shuffled[j] = a;
  }
  const picked: QuestionRow[] = [];
  for (const g of shuffled) {
    if (picked.length >= count) break;
    if (picked.length + g.length <= count || picked.length === 0) picked.push(...g);
  }
  // If stimulus grouping left us short, top up with remaining singles.
  if (picked.length < count) {
    const have = new Set(picked.map((q) => q.id));
    for (const g of shuffled) {
      for (const q of g) {
        if (picked.length >= count) break;
        if (!have.has(q.id)) { picked.push(q); have.add(q.id); }
      }
    }
  }
  return picked.slice(0, Math.max(count, picked.length));
}
function parseIds(s: string): number[] {
  try {
    const v = JSON.parse(s) as unknown;
    return Array.isArray(v) ? v.map(Number).filter((n) => Number.isFinite(n)) : [];
  } catch { return []; }
}
function parseAnswers(s: string): (number | null)[] {
  try {
    const v = JSON.parse(s) as unknown;
    return Array.isArray(v) ? v.map((x) => (typeof x === "number" && x >= 0 && x <= 3 ? x : null)) : [];
  } catch { return []; }
}
function parseFlags(s: string): boolean[] {
  try {
    const v = JSON.parse(s) as unknown;
    return Array.isArray(v) ? v.map(Boolean) : [];
  } catch { return []; }
}
const round2 = (n: number) => Math.round(n * 100) / 100;

const examSetSchema = z.object({
  id: z.number(), name: z.string(), kind: z.string(), subject: z.string(),
  board: z.string(), year: z.number().nullable(), questionIds: z.array(z.number()),
  questionCount: z.number(), minutes: z.number(), marksPerQuestion: z.number(),
  negativeMark: z.number(), isSample: z.boolean(), active: z.boolean(), participants: z.number(),
});
const examTemplateSchema = z.object({
  id: z.number(), name: z.string(), description: z.string(),
  poolSources: z.array(z.string()), poolSubjects: z.array(z.string()), poolChapters: z.array(z.string()),
  exerciseType: z.string(), author: z.string(), track: z.string(),
  questionCount: z.number(), poolSize: z.number(), minutes: z.number(),
  marksPerQuestion: z.number(), negativeMark: z.number(), isSample: z.boolean(),
  active: z.boolean(), participants: z.number(),
});
const modelTestSchema = z.object({
  id: z.number(), name: z.string(), cadence: z.string(),
  templateId: z.number().nullable(), setId: z.number().nullable(),
  scheduleLabel: z.string(), live: z.boolean(), isSample: z.boolean(), active: z.boolean(),
  groupId: z.number().nullable(), unitId: z.number().nullable(),
  startsAt: z.string(), endsAt: z.string(),
  questionCount: z.number(), poolSize: z.number(), minutes: z.number(),
  marksPerQuestion: z.number(), negativeMark: z.number(), participants: z.number(),
  participantNames: z.array(z.string()), topScore: z.number().nullable(),
  myBestScore: z.number().nullable(),
});
const examAttemptSummarySchema = z.object({
  id: z.number(), kind: z.string(), refId: z.number().nullable(), title: z.string(),
  status: z.string(), questionCount: z.number(), answeredCount: z.number(),
  minutes: z.number(), marksPerQuestion: z.number(), negativeMark: z.number(),
  feedback: z.string(), startedAt: z.string(), submittedAt: z.string().nullable(),
  timeTakenSec: z.number(), correctCount: z.number(), wrongCount: z.number(),
  skippedCount: z.number(), score: z.number(), totalMarks: z.number(), xpEarned: z.number(),
});
type ExamAttemptSummary = z.infer<typeof examAttemptSummarySchema>;
function toAttemptSummary(a: ExamAttemptRow): ExamAttemptSummary {
  const answers = parseAnswers(a.answers);
  return {
    id: a.id, kind: a.kind, refId: a.refId, title: a.title, status: a.status,
    questionCount: parseIds(a.questionIds).length,
    answeredCount: answers.filter((x) => x != null).length,
    minutes: a.minutes, marksPerQuestion: a.marksPerQuestion, negativeMark: a.negativeMark,
    feedback: a.feedback, startedAt: a.startedAt.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    timeTakenSec: a.timeTakenSec, correctCount: a.correctCount, wrongCount: a.wrongCount,
    skippedCount: a.skippedCount, score: a.score, totalMarks: a.totalMarks, xpEarned: a.xpEarned,
  };
}
function participantsOf(attempts: ExamAttemptRow[], kind: string, refId: number): number {
  return new Set(attempts.filter((a) => a.kind === kind && a.refId === refId && a.status === "submitted").map((a) => a.userId)).size;
}
function modelExtras(attempts: ExamAttemptRow[], users: { id: number; name: string }[], refId: number) {
  const submitted = attempts.filter((a) => a.kind === "model" && a.refId === refId && a.status === "submitted");
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const names = [...new Set(submitted.map((a) => nameOf.get(a.userId) ?? "ছাত্র"))];
  return {
    participantNames: names.slice(0, 5),
    topScore: submitted.length ? Math.max(...submitted.map((a) => a.score)) : null,
  };
}

// Seed Phase 2 templates / sets / model tests once (original, labeled নমুনা).
async function ensureExamSeed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const existingTemplates = await db.select().from(schema.examTemplates).limit(1);
  if (existingTemplates.length === 0) {
    const templates: (typeof schema.examTemplates.$inferInsert)[] = [
      { name: "মেডিকেল স্ট্যান্ডার্ড", description: "মেডিকেল ট্যাগ করা প্রশ্নের পুল থেকে র‍্যান্ডম", poolSources: JSON.stringify(["Medical"]), questionCount: 20, minutes: 20, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "বুয়েট স্ট্যান্ডার্ড", description: "বুয়েট ট্যাগ করা ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড প্রশ্ন", poolSources: JSON.stringify(["BUET"]), questionCount: 15, minutes: 20, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "ভার্সিটি ক ইউনিট", description: "ঢাবি/জাবি/রাবি/চবি বিজ্ঞান বিভাগের প্রশ্ন", poolSources: JSON.stringify(["ঢাবি", "জাবি", "রাবি", "চবি"]), questionCount: 20, minutes: 20, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "ভার্সিটি খ ইউনিট", description: "বাংলা, ইংরেজি ও সাধারণ জ্ঞান", poolSubjects: JSON.stringify(["বাংলা", "English", "সাধারণ জ্ঞান"]), questionCount: 15, minutes: 15, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড", description: "বুয়েট, রুয়েট, কুয়েট, চুয়েট ট্যাগের প্রশ্ন", poolSources: JSON.stringify(["BUET", "রুয়েট", "কুয়েট", "চুয়েট"]), questionCount: 15, minutes: 20, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "এডমিশন সাইন্স", description: "Admission ট্র্যাকের সব বিজ্ঞান প্রশ্ন", track: "Admission", questionCount: 25, minutes: 25, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "এডমিশন আর্টস", description: "বাংলা, ইংরেজি, সাধারণ জ্ঞান — মানবিক", poolSubjects: JSON.stringify(["বাংলা", "English", "সাধারণ জ্ঞান"]), questionCount: 20, minutes: 20, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
    ];
    await db.insert(schema.examTemplates).values(templates);
  }
  const existingSets = await db.select().from(schema.examSets).limit(1);
  if (existingSets.length === 0) {
    const all = await db.select().from(schema.questions).orderBy(asc(schema.questions.id));
    const mcq = all.filter((q) => q.qtype === "mcq");
    const bySubject = (s: string) => mcq.filter((q) => q.subject === s).map((q) => q.id);
    const bySource = (s: string) => mcq.filter((q) => sourceHit(parseArr(q.sources), s)).map((q) => q.id);
    const sets: (typeof schema.examSets.$inferInsert)[] = [
      { name: "সকল বোর্ড ২০২৬ — বাংলা ১ম পত্র (নমুনা সেট)", kind: "board", subject: "বাংলা", board: "সকল বোর্ড", year: 2026, questionIds: JSON.stringify(bySubject("বাংলা")), minutes: 10, marksPerQuestion: 1, negativeMark: 0, isSample: 1 },
      { name: "ঢাকা বোর্ড ২০২৫ — বাংলা ১ম পত্র (নমুনা সেট)", kind: "board", subject: "বাংলা", board: "ঢাকা বোর্ড", year: 2025, questionIds: JSON.stringify(bySubject("বাংলা").slice().reverse()), minutes: 10, marksPerQuestion: 1, negativeMark: 0, isSample: 1 },
      { name: "মাদ্রাসা বোর্ড ২০২৬ — বাংলা (নমুনা সেট)", kind: "madrasa", subject: "বাংলা", board: "মাদ্রাসা বোর্ড", year: 2026, questionIds: JSON.stringify(bySubject("বাংলা")), minutes: 10, marksPerQuestion: 1, negativeMark: 0, isSample: 1 },
      { name: "সকল বোর্ড ২০২৬ — পদার্থবিজ্ঞান (নমুনা সেট)", kind: "board", subject: "পদার্থবিজ্ঞান", board: "সকল বোর্ড", year: 2026, questionIds: JSON.stringify(bySubject("পদার্থবিজ্ঞান")), minutes: 8, marksPerQuestion: 1, negativeMark: 0, isSample: 1 },
      { name: "ঢাকা বোর্ড ২০২৫ — রসায়ন (নমুনা সেট)", kind: "board", subject: "রসায়ন", board: "ঢাকা বোর্ড", year: 2025, questionIds: JSON.stringify(bySubject("রসায়ন")), minutes: 8, marksPerQuestion: 1, negativeMark: 0, isSample: 1 },
      { name: "মেডিকেল ভর্তি — বিগত প্রশ্ন সেট (নমুনা)", kind: "institution", subject: "", board: "মেডিকেল", year: 2025, questionIds: JSON.stringify(bySource("Medical")), minutes: 8, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
      { name: "বুয়েট ভর্তি — বিগত প্রশ্ন সেট (নমুনা)", kind: "institution", subject: "", board: "বুয়েট", year: 2025, questionIds: JSON.stringify(bySource("BUET")), minutes: 6, marksPerQuestion: 1, negativeMark: 0.25, isSample: 1 },
    ].filter((s) => parseIds(s.questionIds ?? "[]").length > 0);
    if (sets.length) await db.insert(schema.examSets).values(sets);
  }
  const existingModels = await db.select().from(schema.modelTests).limit(1);
  if (existingModels.length === 0) {
    const templates = await db.select().from(schema.examTemplates);
    const find = (name: string) => templates.find((t) => t.name === name)?.id ?? null;
    const models: (typeof schema.modelTests.$inferInsert)[] = [
      { name: "এডমিশন সাইন্স ডেইলি মডেল টেস্ট", cadence: "daily", templateId: find("এডমিশন সাইন্স"), scheduleLabel: "প্রতিদিন · যেকোনো সময়", live: 1, isSample: 1 },
      { name: "মেডিকেল ডেইলি মডেল টেস্ট", cadence: "daily", templateId: find("মেডিকেল স্ট্যান্ডার্ড"), scheduleLabel: "প্রতিদিন রাত ৯টা", live: 1, isSample: 1 },
      { name: "ভার্সিটি ক ইউনিট ডেইলি মডেল টেস্ট", cadence: "daily", templateId: find("ভার্সিটি ক ইউনিট"), scheduleLabel: "প্রতিদিন সন্ধ্যা ৭টা", live: 1, isSample: 1 },
      { name: "ইঞ্জিনিয়ারিং উইকলি মডেল টেস্ট", cadence: "weekly", templateId: find("ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড"), scheduleLabel: "প্রতি শুক্রবার সকাল ১০টা", live: 1, isSample: 1 },
      { name: "ভার্সিটি খ ইউনিট উইকলি মডেল টেস্ট", cadence: "weekly", templateId: find("ভার্সিটি খ ইউনিট"), scheduleLabel: "প্রতি শনিবার বিকেল ৪টা", live: 0, isSample: 1 },
      { name: "এডমিশন আর্টস উইকলি মডেল টেস্ট", cadence: "weekly", templateId: find("এডমিশন আর্টস"), scheduleLabel: "প্রতি রবিবার সন্ধ্যা ৭টা", live: 0, isSample: 1 },
    ].filter((m) => m.templateId != null);
    if (models.length) await db.insert(schema.modelTests).values(models);
  }
  await ensureBigExam(ctx);
}

async function submitExamAttempt(ctx: Ctx, attempt: ExamAttemptRow, answers: (number | null)[], flags: boolean[], dayKey: string): Promise<ExamAttemptRow> {
  const db = ctx.db<typeof schema>();
  if (attempt.status === "submitted") return attempt;
  const ids = parseIds(attempt.questionIds);
  const all = await db.select().from(schema.questions);
  const qMap = new Map(all.map((q) => [q.id, q]));
  let correct = 0, wrong = 0, skipped = 0;
  const attemptRows: (typeof schema.attempts.$inferInsert)[] = [];
  const mistakeIds: number[] = [];
  ids.forEach((qid, i) => {
    const q = qMap.get(qid);
    const chosen = answers[i] ?? null;
    if (!q || chosen == null) { skipped += 1; return; }
    const isCorrect = chosen === q.correctIndex;
    if (isCorrect) correct += 1; else { wrong += 1; mistakeIds.push(qid); }
    attemptRows.push({
      userId: attempt.userId, questionId: qid, chosenIndex: chosen,
      correct: isCorrect ? 1 : 0, mode: "exam", timeMs: 0, dayKey,
    });
  });
  const score = round2(correct * attempt.marksPerQuestion - wrong * attempt.negativeMark);
  const totalMarks = round2(ids.length * attempt.marksPerQuestion);
  const settings = await getSettings(ctx);
  const scorePct = totalMarks > 0 ? Math.max(0, Math.min(100, (score / totalMarks) * 100)) : 0;
  const xpWanted = settings.examBaseXp + Math.round(scorePct / 10);
  const xpRes = await awardXp(ctx, attempt.userId, xpWanted, "exam", `exam:${attempt.id}`, validDayKey(dayKey), { onceEver: true });
  const xpEarned = xpRes.granted;
  const now = new Date();
  const timeTakenSec = Math.min(
    Math.max(0, Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000)),
    attempt.minutes * 60 + 300,
  );
  await db.update(schema.examAttempts).set({
    answers: JSON.stringify(answers), flags: JSON.stringify(flags),
    status: "submitted", submittedAt: now, timeTakenSec,
    correctCount: correct, wrongCount: wrong, skippedCount: skipped,
    score, totalMarks, xpEarned, dayKey,
  }).where(eq(schema.examAttempts.id, attempt.id));
  if (attemptRows.length) await db.insert(schema.attempts).values(attemptRows);
  for (const qid of mistakeIds) {
    const existing = await db.select().from(schema.examMistakes)
      .where(and(eq(schema.examMistakes.userId, attempt.userId), eq(schema.examMistakes.questionId, qid), eq(schema.examMistakes.resolved, 0)))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(schema.examMistakes).values({ userId: attempt.userId, questionId: qid, examAttemptId: attempt.id });
    } else if (existing[0]) {
      await db.update(schema.examMistakes).set({ examAttemptId: attempt.id }).where(eq(schema.examMistakes.id, existing[0].id));
    }
  }
  await markActivity(ctx, attempt.userId, validDayKey(dayKey), "exam");
  await syncRevision(ctx, attempt.userId, validDayKey(dayKey));
  await logActivity(ctx, attempt.userId, "exam", `পরীক্ষা শেষ: ${attempt.title}`,
    `মার্কস ${score}/${totalMarks} · সঠিক ${correct} · +${xpEarned} XP`);
  ctx.invalidateQueries();
  const rows = await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.id, attempt.id)).limit(1);
  return rows[0] ?? attempt;
}

async function examResultPayload(ctx: Ctx, attempt: ExamAttemptRow) {
  const db = ctx.db<typeof schema>();
  const ids = parseIds(attempt.questionIds);
  const answers = parseAnswers(attempt.answers);
  const all = await db.select().from(schema.questions);
  const qMap = new Map(all.map((q) => [q.id, q]));
  const savedRows = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, attempt.userId));
  const review = ids.map((qid, i) => {
    const q = qMap.get(qid);
    return {
      question: q ? toQuestion(q) : null,
      chosenIndex: answers[i] ?? null,
    };
  }).filter((r): r is { question: QuestionOut; chosenIndex: number | null } => r.question != null);
  // Rank among submitted attempts of the same exam (kind + ref, or same title for board sets).
  const allAttempts = await db.select().from(schema.examAttempts);
  const peers = allAttempts.filter((a) =>
    a.status === "submitted" && a.kind === attempt.kind &&
    (attempt.refId != null ? a.refId === attempt.refId : a.title === attempt.title));
  const bestByUser = new Map<number, ExamAttemptRow>();
  for (const p of peers) {
    const cur = bestByUser.get(p.userId);
    if (!cur || p.score > cur.score || (p.score === cur.score && p.timeTakenSec < cur.timeTakenSec)) {
      bestByUser.set(p.userId, p);
    }
  }
  const ranked = [...bestByUser.values()].sort((a, b) => b.score - a.score || a.timeTakenSec - b.timeTakenSec);
  const users = await db.select().from(schema.users);
  const uName = new Map(users.map((u) => [u.id, u.name]));
  const myRankIdx = ranked.findIndex((a) => a.userId === attempt.userId);
  return {
    attempt: toAttemptSummary(attempt),
    review,
    savedIds: savedRows.map((s) => s.questionId),
    rank: attempt.status === "submitted" && myRankIdx >= 0 ? myRankIdx + 1 : null,
    participants: ranked.length,
    highestScore: ranked.length ? Math.max(...ranked.map((a) => a.score)) : null,
    leaderboard: ranked.slice(0, 10).map((a, i) => ({
      rank: i + 1, name: uName.get(a.userId) ?? "ছাত্র", score: a.score,
      totalMarks: a.totalMarks, timeTakenSec: a.timeTakenSec, isMe: a.userId === attempt.userId,
    })),
  };
}
const examResultSchema = z.object({
  attempt: examAttemptSummarySchema,
  review: z.array(z.object({ question: questionSchema, chosenIndex: z.number().nullable() })),
  savedIds: z.array(z.number()),
  rank: z.number().nullable(),
  participants: z.number(),
  highestScore: z.number().nullable(),
  leaderboard: z.array(z.object({
    rank: z.number(), name: z.string(), score: z.number(), totalMarks: z.number(),
    timeTakenSec: z.number(), isMe: z.boolean(),
  })),
});



// ---- Batch 1: lessons / admission / explanation videos / model groups ----
type LessonClassRow = typeof schema.lessonClasses.$inferSelect;

const PLACEHOLDER_VIDEO_ID = "aqz-KE-bpKQ"; // sample embed; admin replaces per class

function parseClips(s: string): { label: string; seconds: number }[] {
  try {
    const v = JSON.parse(s) as unknown;
    if (!Array.isArray(v)) return [];
    return v.map((c) => {
      const o = (c ?? {}) as Record<string, unknown>;
      return { label: String(o.label ?? ""), seconds: Number(o.seconds ?? 0) || 0 };
    }).filter((c) => c.label);
  } catch { return []; }
}
function dateKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function offsetDateTime(days: number, time: string): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${dateKeyOf(d)}T${time}`;
}
function offsetDateKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dateKeyOf(d);
}

const lessonChapterSchema = z.object({
  id: z.number(), subject: z.string(), title: z.string(), track: z.string(),
  sortOrder: z.number(), isSample: z.boolean(), active: z.boolean(),
  classCount: z.number(), totalDurationMin: z.number(), completedCount: z.number(), hasNew: z.boolean(),
});
const lessonClassSchema = z.object({
  id: z.number(), chapterId: z.number(), title: z.string(), subject: z.string(),
  chapterTitle: z.string(), videoId: z.string().nullable(), durationMin: z.number(),
  teacher: z.string(), isFree: z.boolean(), isNew: z.boolean(), scheduledAt: z.string(),
  sortOrder: z.number(), clips: z.array(z.object({ label: z.string(), seconds: z.number() })),
  isSample: z.boolean(), active: z.boolean(),
  likeCount: z.number(), likedByMe: z.boolean(), viewCount: z.number(), commentCount: z.number(),
  watchedSec: z.number(), completed: z.boolean(),
});
type LessonClassOut = z.infer<typeof lessonClassSchema>;
const videoCommentSchema = z.object({
  id: z.number(), authorName: z.string(), body: z.string(), createdAt: z.string(), isMine: z.boolean(),
});
const explanationVideoSchema = z.object({
  key: z.string(), kind: z.string(), targetId: z.number(), title: z.string(),
  subject: z.string(), chapter: z.string(), topic: z.string(), subtopic: z.string(),
  questionId: z.number().nullable(),
  videoId: z.string().nullable(), sources: z.array(z.string()),
  questionText: z.string(), isSample: z.boolean(),
  likeCount: z.number(), likedByMe: z.boolean(), viewCount: z.number(), commentCount: z.number(),
});
const calendarEntrySchema = z.object({
  id: z.number(), institution: z.string(), category: z.string(), dateKey: z.string(),
  timeLabel: z.string(), venue: z.string(), notice: z.string(), isSample: z.boolean(), active: z.boolean(),
});
const noticeSchema = z.object({
  id: z.number(), title: z.string(), body: z.string(), isSample: z.boolean(), active: z.boolean(),
  createdAt: z.string(),
});
const modelGroupSchema = z.object({
  id: z.number(), name: z.string(), kind: z.string(), parentId: z.number().nullable(),
  category: z.string(), sortOrder: z.number(), isSample: z.boolean(), active: z.boolean(),
  liveCount: z.number(), examCount: z.number(),
});

async function videoStats(ctx: Ctx, userId: number) {
  const db = ctx.db<typeof schema>();
  const likes = await db.select().from(schema.videoLikes);
  const comments = await db.select().from(schema.videoComments);
  const views = await db.select().from(schema.videoViews);
  return {
    likeCount: (kind: string, id: number) => likes.filter((l) => l.targetKind === kind && l.targetId === id).length,
    likedByMe: (kind: string, id: number) => likes.some((l) => l.targetKind === kind && l.targetId === id && l.userId === userId),
    commentCount: (kind: string, id: number) => comments.filter((c) => c.targetKind === kind && c.targetId === id).length,
    viewCount: (kind: string, id: number) => views.find((v) => v.targetKind === kind && v.targetId === id)?.views ?? 0,
  };
}

function toLessonClass(
  c: LessonClassRow,
  stats: Awaited<ReturnType<typeof videoStats>>,
  progress: { watchedSec: number; completed: number } | undefined,
): LessonClassOut {
  return {
    id: c.id, chapterId: c.chapterId, title: c.title, subject: c.subject,
    chapterTitle: c.chapterTitle, videoId: c.videoId, durationMin: c.durationMin,
    teacher: c.teacher, isFree: c.isFree === 1, isNew: c.isNew === 1,
    scheduledAt: c.scheduledAt, sortOrder: c.sortOrder, clips: parseClips(c.clips),
    isSample: c.isSample === 1, active: c.active === 1,
    likeCount: stats.likeCount("lesson", c.id), likedByMe: stats.likedByMe("lesson", c.id),
    viewCount: stats.viewCount("lesson", c.id), commentCount: stats.commentCount("lesson", c.id),
    watchedSec: progress?.watchedSec ?? 0, completed: (progress?.completed ?? 0) === 1,
  };
}

async function ensureBatch1Seed(ctx: Ctx) {
  await ensureSeed(ctx);
  await ensureExamSeed(ctx);
  const db = ctx.db<typeof schema>();

  const existingChapters = await db.select().from(schema.lessonChapters).limit(1);
  if (existingChapters.length === 0) {
    // [subject, chapter, [[title, durationMin, isFree, isNew, scheduleDayOffset, time], ...]]
    type ClassSeed = [string, number, number, number, number, string];
    const seed: [string, string, ClassSeed[]][] = [
      ["পদার্থবিজ্ঞান", "ভেক্টর", [
        ["ভেক্টর পরিচিতি: স্কেলার ও ভেক্টর রাশি", 24, 1, 1, 0, "19:00"],
        ["ভেক্টরের যোগ-বিয়োগ ও লব্ধি", 32, 1, 0, 1, "19:00"],
        ["ডট ও ক্রস গুণফল সহজে", 38, 0, 0, 3, "19:00"],
      ]],
      ["পদার্থবিজ্ঞান", "গতিবিদ্যা", [
        ["গতি, বেগ ও ত্বরণের ধারণা", 26, 1, 0, 2, "20:00"],
        ["গতির সমীকরণ ও গ্রাফ", 34, 0, 1, 4, "20:00"],
        ["প্রাসের গতি: সূত্র ও অঙ্ক", 41, 0, 0, 6, "20:00"],
      ]],
      ["রসায়ন", "জৈব রসায়ন", [
        ["জৈব যৌগের পরিচিতি ও নামকরণ", 30, 1, 1, 0, "17:00"],
        ["হাইড্রোকার্বন: অ্যালকেন, অ্যালকিন, অ্যালকাইন", 36, 0, 0, 2, "17:00"],
        ["কার্যকরী মূলক চেনার কৌশল", 28, 0, 0, 5, "17:00"],
      ]],
      ["রসায়ন", "এসিড-ক্ষার", [
        ["pH স্কেল ও হিসাব", 22, 1, 0, 1, "16:00"],
        ["বাফার দ্রবণ বোঝা সহজে", 29, 0, 0, 4, "16:00"],
      ]],
      ["জীববিজ্ঞান", "কোষ ও এর গঠন", [
        ["কোষের অঙ্গাণুসমূহ এক নজরে", 27, 1, 1, 0, "18:00"],
        ["মাইটোকন্ড্রিয়া ও শক্তি উৎপাদন", 25, 1, 0, 3, "18:00"],
        ["কোষ বিভাজন: মাইটোসিস ও মিয়োসিস", 39, 0, 0, 5, "18:00"],
      ]],
      ["উচ্চতর গণিত", "অন্তরীকরণ", [
        ["অন্তরজের মৌলিক ধারণা", 31, 1, 0, 1, "21:00"],
        ["শৃঙ্খল নিয়ম ও ত্রিকোণমিতিক ফাংশন", 35, 0, 1, 3, "21:00"],
        ["সর্বোচ্চ-সর্বনিম্ন মানের অঙ্ক", 33, 0, 0, 6, "21:00"],
      ]],
      ["বাংলা", "গদ্য", [
        ["‘অপরিচিতা’ গল্প বিশ্লেষণ", 29, 1, 0, 2, "15:00"],
        ["‘আমার পথ’ প্রবন্ধের মূলভাব", 24, 1, 0, 4, "15:00"],
        ["গদ্য থেকে MCQ কৌশল", 21, 0, 0, 6, "15:00"],
      ]],
      ["English", "Grammar", [
        ["Subject-Verb Agreement সহজে", 23, 1, 1, 0, "14:00"],
        ["Voice Change-এর নিয়ম", 27, 0, 0, 2, "14:00"],
        ["Vocabulary: Synonym-Antonym কৌশল", 20, 1, 0, 5, "14:00"],
      ]],
      ["ICT", "সংখ্যা পদ্ধতি", [
        ["বাইনারি, অক্টাল, হেক্সাডেসিমাল রূপান্তর", 26, 1, 0, 1, "13:00"],
        ["লজিক গেট ও সত্যক সারণি", 30, 0, 0, 4, "13:00"],
      ]],
    ];
    let order = 0;
    for (const [subject, chapter, classes] of seed) {
      order += 1;
      const [ch] = await db.insert(schema.lessonChapters).values({
        subject, title: chapter, track: "HSC", sortOrder: order, isSample: 1, active: 1,
      }).returning();
      if (!ch) continue;
      await db.insert(schema.lessonClasses).values(classes.map((c, i) => ({
        chapterId: ch.id, title: c[0], subject, chapterTitle: chapter,
        videoId: PLACEHOLDER_VIDEO_ID, durationMin: c[1],
        teacher: "নূর এডুকেশন শিক্ষক", isFree: c[2], isNew: c[3],
        scheduledAt: offsetDateTime(c[4], c[5]), sortOrder: i + 1,
        clips: JSON.stringify([
          { label: "ক্লাসের শুরু ও লক্ষ্য", seconds: 0 },
          { label: "মূল ধারণা", seconds: 300 },
          { label: "উদাহরণ ও অঙ্ক", seconds: Math.min(900, c[1] * 30) },
          { label: "সারসংক্ষেপ ও বাড়ির কাজ", seconds: Math.max(60, c[1] * 60 - 180) },
        ]),
        isSample: 1, active: 1,
      })));
    }
  }

  const existingExp = await db.select().from(schema.explanationVideos).limit(1);
  if (existingExp.length === 0) {
    await db.insert(schema.explanationVideos).values([
      { title: "কোষের পাওয়ার হাউস কোনটি? — ব্যাখ্যা", subject: "জীববিজ্ঞান", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["Medical"]), isSample: 1 },
      { title: "d/dx (x³) কেন 3x²? — ধাপে ধাপে", subject: "উচ্চতর গণিত", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["BUET"]), isSample: 1 },
      { title: "pH = 7 হলে দ্রবণ নিরপেক্ষ কেন?", subject: "রসায়ন", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["বোর্ড"]), isSample: 1 },
      { title: "‘অপরিচিতা’ গল্পের লেখক ও মূলভাব", subject: "বাংলা", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["বোর্ড", "ঢাবি"]), isSample: 1 },
      { title: "ক্ষমতার অঙ্ক: 100 J কাজ 5 সেকেন্ডে", subject: "পদার্থবিজ্ঞান", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["BUET", "রুয়েট"]), isSample: 1 },
      { title: "বাইনারি (1010)₂-এর দশমিক মান বের করা", subject: "ICT", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["বোর্ড"]), isSample: 1 },
      { title: "Candid-এর synonym মনে রাখার কৌশল", subject: "English", videoId: PLACEHOLDER_VIDEO_ID, sources: JSON.stringify(["ঢাবি"]), isSample: 1 },
    ]);
  }

  const existingCal = await db.select().from(schema.admissionCalendar).limit(1);
  if (existingCal.length === 0) {
    await db.insert(schema.admissionCalendar).values([
      { institution: "মেডিকেল ভর্তি পরীক্ষা", category: "Medical", dateKey: offsetDateKey(9), timeLabel: "সকাল ১০টা", venue: "নির্ধারিত কেন্দ্র (নমুনা)", notice: "নমুনা তারিখ — অফিসিয়াল বিজ্ঞপ্তি এলে অ্যাডমিন আপডেট করবেন।", isSample: 1 },
      { institution: "ঢাকা বিশ্ববিদ্যালয় ক ইউনিট", category: "Varsity", dateKey: offsetDateKey(14), timeLabel: "সকাল ১১টা", venue: "ঢাবি ক্যাম্পাস (নমুনা)", notice: "নমুনা তারিখ।", isSample: 1 },
      { institution: "বুয়েট ভর্তি পরীক্ষা", category: "Engineering", dateKey: offsetDateKey(18), timeLabel: "সকাল ৯টা", venue: "বুয়েট ক্যাম্পাস (নমুনা)", notice: "নমুনা তারিখ।", isSample: 1 },
      { institution: "জাহাঙ্গীরনগর বিশ্ববিদ্যালয়", category: "Varsity", dateKey: offsetDateKey(6), timeLabel: "বিকেল ৩টা", venue: "জাবি ক্যাম্পাস (নমুনা)", notice: "নমুনা তারিখ।", isSample: 1 },
      { institution: "গুচ্ছ ইঞ্জিনিয়ারিং (রুয়েট/কুয়েট/চুয়েট)", category: "Engineering", dateKey: offsetDateKey(21), timeLabel: "সকাল ১০টা", venue: "নির্ধারিত কেন্দ্র (নমুনা)", notice: "নমুনা তারিখ।", isSample: 1 },
      { institution: "ঢাবি ইউনিট পরিবর্তন আবেদন শেষ দিন", category: "Unit change", dateKey: offsetDateKey(3), timeLabel: "রাত ১১:৫৯", venue: "অনলাইন (নমুনা)", notice: "নমুনা তারিখ — ইউনিট বদলাতে চাইলে সময়মতো আবেদন করুন।", isSample: 1 },
      { institution: "রাজশাহী বিশ্ববিদ্যালয়", category: "Varsity", dateKey: offsetDateKey(0), timeLabel: "সকাল ১০টা", venue: "রাবি ক্যাম্পাস (নমুনা)", notice: "আজকের নমুনা এন্ট্রি — আসল তারিখ অ্যাডমিন বসাবেন।", isSample: 1 },
      { institution: "ডেন্টাল ভর্তি পরীক্ষা", category: "Medical", dateKey: offsetDateKey(25), timeLabel: "সকাল ১০টা", venue: "নির্ধারিত কেন্দ্র (নমুনা)", notice: "নমুনা তারিখ।", isSample: 1 },
    ]);
    await db.insert(schema.admissionNotices).values([
      { title: "অ্যাডমিশন ক্যালেন্ডার চালু হয়েছে (নমুনা)", body: "এখানে ভর্তি পরীক্ষার তারিখ, কেন্দ্র ও নোটিশ আসবে। নমুনা তারিখগুলো অফিসিয়াল বিজ্ঞপ্তি অনুযায়ী অ্যাডমিন আপডেট করবেন।", isSample: 1 },
      { title: "মডেল টেস্টের রুটিন দেখুন", body: "মডেল টেস্ট গ্রুপ পেজে ডেইলি ও উইকলি পরীক্ষার রুটিন ডাউনলোড করা যাবে।", isSample: 1 },
      { title: "যোগ্যতা যাচাই করুন", body: "‘আমার টার্গেট’ ট্যাবে SSC ও HSC GPA বসিয়ে সাধারণ যোগ্যতার ধারণা নিন।", isSample: 1 },
    ]);
  }

  const existingGroups = await db.select().from(schema.modelGroups).limit(1);
  if (existingGroups.length === 0) {
    const [group] = await db.insert(schema.modelGroups).values({
      name: "এডমিশন মডেল টেস্ট ২০২৬ বিজ্ঞান", kind: "group", parentId: null, category: "", sortOrder: 1, isSample: 1,
    }).returning();
    if (group) {
      const subs: [string, string, string[]][] = [
        ["Medical", "মেডিকেল", ["মেডিকেল ভর্তি", "ডেন্টাল"]],
        ["Varsity", "ভার্সিটি", ["ঢাবি ক ইউনিট", "ঢাবি খ ইউনিট", "জাবি", "রাবি", "চবি"]],
        ["Engineering", "ইঞ্জিনিয়ারিং", ["বুয়েট", "গুচ্ছ ইঞ্জিনিয়ারিং"]],
      ];
      const subIds = new Map<string, number>();
      const unitIds = new Map<string, number>();
      let so = 0;
      for (const [category, subName, units] of subs) {
        so += 1;
        const [sub] = await db.insert(schema.modelGroups).values({
          name: subName, kind: "subgroup", parentId: group.id, category, sortOrder: so, isSample: 1,
        }).returning();
        if (!sub) continue;
        subIds.set(category, sub.id);
        let uo = 0;
        for (const unit of units) {
          uo += 1;
          const [u] = await db.insert(schema.modelGroups).values({
            name: unit, kind: "unit", parentId: sub.id, category, sortOrder: uo, isSample: 1,
          }).returning();
          if (u) unitIds.set(unit, u.id);
        }
      }
      // Extra sample model tests so unit exam lists have Recent/Upcoming/Past rows.
      const templates = await db.select().from(schema.examTemplates);
      const tplId = (name: string) => templates.find((t) => t.name === name)?.id ?? null;
      const models = await db.select().from(schema.modelTests);
      const extra: (typeof schema.modelTests.$inferInsert)[] = [
        { name: "ডেন্টাল ডেইলি মডেল টেস্ট", cadence: "daily", templateId: tplId("মেডিকেল স্ট্যান্ডার্ড"), scheduleLabel: "প্রতিদিন সন্ধ্যা ৬টা", live: 0, isSample: 1 },
        { name: "জাবি ক ইউনিট উইকলি মডেল টেস্ট", cadence: "weekly", templateId: tplId("ভার্সিটি ক ইউনিট"), scheduleLabel: "প্রতি বৃহস্পতিবার বিকেল ৪টা", live: 0, isSample: 1 },
        { name: "রাবি ডেইলি মডেল টেস্ট", cadence: "daily", templateId: tplId("ভার্সিটি ক ইউনিট"), scheduleLabel: "প্রতিদিন বিকেল ৫টা", live: 1, isSample: 1 },
        { name: "চবি ক ইউনিট ডেইলি মডেল টেস্ট", cadence: "daily", templateId: tplId("ভার্সিটি ক ইউনিট"), scheduleLabel: "প্রতিদিন দুপুর ২টা", live: 0, isSample: 1 },
        { name: "গুচ্ছ ইঞ্জিনিয়ারিং উইকলি মডেল টেস্ট", cadence: "weekly", templateId: tplId("ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড"), scheduleLabel: "প্রতি শনিবার সকাল ১০টা", live: 0, isSample: 1 },
      ].filter((m) => m.templateId != null && !models.some((x) => x.name === m.name));
      if (extra.length) await db.insert(schema.modelTests).values(extra);

      // Link model tests to subgroup/unit and give seeded ones start/end windows.
      const allModels = await db.select().from(schema.modelTests);
      const placement: Record<string, { sub: string; unit: string; start: string; end: string }> = {
        "মেডিকেল ডেইলি মডেল টেস্ট": { sub: "Medical", unit: "মেডিকেল ভর্তি", start: offsetDateTime(0, "00:00"), end: offsetDateTime(1, "00:00") },
        "ডেন্টাল ডেইলি মডেল টেস্ট": { sub: "Medical", unit: "ডেন্টাল", start: offsetDateTime(2, "18:00"), end: offsetDateTime(3, "18:00") },
        "এডমিশন সাইন্স ডেইলি মডেল টেস্ট": { sub: "Varsity", unit: "ঢাবি ক ইউনিট", start: offsetDateTime(0, "00:00"), end: offsetDateTime(1, "00:00") },
        "ভার্সিটি ক ইউনিট ডেইলি মডেল টেস্ট": { sub: "Varsity", unit: "ঢাবি ক ইউনিট", start: offsetDateTime(0, "19:00"), end: offsetDateTime(1, "19:00") },
        "ভার্সিটি খ ইউনিট উইকলি মডেল টেস্ট": { sub: "Varsity", unit: "ঢাবি খ ইউনিট", start: offsetDateTime(4, "16:00"), end: offsetDateTime(5, "16:00") },
        "এডমিশন আর্টস উইকলি মডেল টেস্ট": { sub: "Varsity", unit: "ঢাবি খ ইউনিট", start: offsetDateTime(-3, "19:00"), end: offsetDateTime(-2, "19:00") },
        "জাবি ক ইউনিট উইকলি মডেল টেস্ট": { sub: "Varsity", unit: "জাবি", start: offsetDateTime(-2, "16:00"), end: offsetDateTime(-1, "16:00") },
        "রাবি ডেইলি মডেল টেস্ট": { sub: "Varsity", unit: "রাবি", start: offsetDateTime(0, "17:00"), end: offsetDateTime(1, "17:00") },
        "চবি ক ইউনিট ডেইলি মডেল টেস্ট": { sub: "Varsity", unit: "চবি", start: offsetDateTime(-1, "14:00"), end: offsetDateTime(0, "14:00") },
        "ইঞ্জিনিয়ারিং উইকলি মডেল টেস্ট": { sub: "Engineering", unit: "বুয়েট", start: offsetDateTime(0, "10:00"), end: offsetDateTime(1, "10:00") },
        "গুচ্ছ ইঞ্জিনিয়ারিং উইকলি মডেল টেস্ট": { sub: "Engineering", unit: "গুচ্ছ ইঞ্জিনিয়ারিং", start: offsetDateTime(3, "10:00"), end: offsetDateTime(4, "10:00") },
      };
      for (const m of allModels) {
        const place = placement[m.name];
        if (!place) continue;
        await db.update(schema.modelTests).set({
          groupId: subIds.get(place.sub) ?? null,
          unitId: unitIds.get(place.unit) ?? null,
          startsAt: m.startsAt || place.start,
          endsAt: m.endsAt || place.end,
        }).where(eq(schema.modelTests.id, m.id));
      }
    }
  }
}

function inferCategory(name: string): string {
  if (/মেডিকেল|ডেন্টাল/.test(name)) return "Medical";
  if (/বুয়েট|ইঞ্জিনিয়ারিং|রুয়েট|কুয়েট|চুয়েট/.test(name)) return "Engineering";
  return "Varsity";
}



// ---- Batch 2: gamification / friends / battles / revision helpers ----
const LEAGUES = [
  { key: "iron", name: "আয়রন লীগ", short: "আয়রন", color: "#94a3b8" },
  { key: "bronze", name: "ব্রোঞ্জ লীগ", short: "ব্রোঞ্জ", color: "#d97706" },
  { key: "silver", name: "সিলভার লীগ", short: "সিলভার", color: "#cbd5e1" },
  { key: "gold", name: "গোল্ড লীগ", short: "গোল্ড", color: "#f59e0b" },
  { key: "diamond", name: "ডায়মন্ড লীগ", short: "ডায়মন্ড", color: "#38bdf8" },
  { key: "infinity", name: "ইনফিনিটি লীগ", short: "ইনফিনিটি", color: "#a78bfa" },
] as const;
const LEAGUE_XP_THRESHOLDS = [0, 200, 700, 1500, 3000, 5000];
const REVISION_INTERVALS = [1, 3, 7, 15, 30];

interface GameSettings {
  practiceCorrectXp: number; practiceWrongXp: number; examBaseXp: number;
  dailyChallengeXp: number; weeklyChallengeXp: number; battleWinXp: number;
  lessonCompleteXp: number; revisionCorrectXp: number; dailyXpCap: number;
  freezesPerMonth: number; dailyChallengeTarget: number; weeklyChallengeTarget: number;
  disabledBadges: string[];
}
const DEFAULT_SETTINGS: GameSettings = {
  practiceCorrectXp: 5, practiceWrongXp: 0, examBaseXp: 20,
  dailyChallengeXp: 30, weeklyChallengeXp: 100, battleWinXp: 25,
  lessonCompleteXp: 10, revisionCorrectXp: 3, dailyXpCap: 300,
  freezesPerMonth: 2, dailyChallengeTarget: 10, weeklyChallengeTarget: 200,
  disabledBadges: [],
};
const settingsSchema = z.object({
  practiceCorrectXp: z.number().int().min(0).max(100),
  practiceWrongXp: z.number().int().min(0).max(100),
  examBaseXp: z.number().int().min(0).max(500),
  dailyChallengeXp: z.number().int().min(0).max(1000),
  weeklyChallengeXp: z.number().int().min(0).max(2000),
  battleWinXp: z.number().int().min(0).max(500),
  lessonCompleteXp: z.number().int().min(0).max(200),
  revisionCorrectXp: z.number().int().min(0).max(100),
  dailyXpCap: z.number().int().min(10).max(10000),
  freezesPerMonth: z.number().int().min(0).max(10),
  dailyChallengeTarget: z.number().int().min(1).max(200),
  weeklyChallengeTarget: z.number().int().min(10).max(10000),
  disabledBadges: z.array(z.string().max(60)).max(50),
});

const BADGES = [
  { key: "first_practice", title: "প্রথম পদক্ষেপ", desc: "প্রথম প্রশ্নের উত্তর দিন", icon: "footprints" },
  { key: "first_exam", title: "প্রথম পরীক্ষা", desc: "প্রথম পরীক্ষা শেষ করুন", icon: "file" },
  { key: "correct_100", title: "শতক হাঁকানো", desc: "১০০টি সঠিক উত্তর", icon: "target" },
  { key: "correct_500", title: "পাঁচশোর ক্লাব", desc: "৫০০টি সঠিক উত্তর", icon: "trophy" },
  { key: "streak_7", title: "সপ্তাহের আগুন", desc: "৭ দিনের স্ট্রিক", icon: "flame" },
  { key: "streak_30", title: "মাসের আগুন", desc: "৩০ দিনের স্ট্রিক", icon: "flame" },
  { key: "battle_winner", title: "ব্যাটল বিজয়ী", desc: "প্রথম 1v1 ব্যাটল জিতুন", icon: "swords" },
  { key: "battle_5wins", title: "ব্যাটল চ্যাম্পিয়ন", desc: "৫টি ব্যাটল জয়", icon: "crown" },
  { key: "league_silver", title: "লিগ প্রমোশন", desc: "সিলভার লীগ বা তার উপরে উঠুন", icon: "shield" },
  { key: "lesson_finisher", title: "ক্লাস শেষকারী", desc: "৫টি লেসন ক্লাস শেষ করুন", icon: "play" },
  { key: "revision_master", title: "রিভিশন মাস্টার", desc: "স্মার্ট রিভিশনে ২০টি সঠিক", icon: "repeat" },
  { key: "xp_1000", title: "হাজার XP", desc: "মোট ১০০০ XP অর্জন করুন", icon: "star" },
  { key: "first_friend", title: "বন্ধু বানানো", desc: "প্রথম বন্ধু যোগ করুন", icon: "users" },
  { key: "challenge_7", title: "চ্যালেঞ্জার", desc: "৭টি ডেইলি চ্যালেঞ্জ শেষ করুন", icon: "zap" },
] as const;

function validDayKey(s: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : dateKeyOf(new Date());
}
function addDaysKey(dayKey: string, days: number): string {
  const d = new Date(`${dayKey}T00:00:00`);
  d.setDate(d.getDate() + days);
  return dateKeyOf(d);
}
function weekStartKey(dayKey: string): string {
  const d = new Date(`${dayKey}T00:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); // Saturday start (BD week)
  return dateKeyOf(d);
}
function levelForXp(xp: number): { level: number; levelStartXp: number; nextLevelXp: number; progressPct: number } {
  let level = 1;
  while (100 * level * level <= xp) level += 1;
  const levelStartXp = 100 * (level - 1) * (level - 1);
  const nextLevelXp = 100 * level * level;
  const progressPct = Math.min(100, Math.round(((xp - levelStartXp) / Math.max(1, nextLevelXp - levelStartXp)) * 100));
  return { level, levelStartXp, nextLevelXp, progressPct };
}
function leagueIndexForXp(xp: number): number {
  let idx = 0;
  LEAGUE_XP_THRESHOLDS.forEach((t, i) => { if (xp >= t) idx = i; });
  return idx;
}

async function getSettings(ctx: Ctx): Promise<GameSettings> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "game")).limit(1);
  if (!rows[0]) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(rows[0].value) as Partial<GameSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed, disabledBadges: Array.isArray(parsed.disabledBadges) ? parsed.disabledBadges.map(String) : [] };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
async function saveSettings(ctx: Ctx, s: GameSettings): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "game")).limit(1);
  if (existing.length) {
    await db.update(schema.appSettings).set({ value: JSON.stringify(s) }).where(eq(schema.appSettings.key, "game"));
  } else {
    await db.insert(schema.appSettings).values({ key: "game", value: JSON.stringify(s) });
  }
}

async function xpTotals(ctx: Ctx): Promise<Map<number, number>> {
  const rows = await ctx.db<typeof schema>().select().from(schema.xpEvents);
  const map = new Map<number, number>();
  for (const r of rows) map.set(r.userId, (map.get(r.userId) ?? 0) + r.amount);
  return map;
}
async function logActivity(ctx: Ctx, userId: number, kind: string, title: string, detail = ""): Promise<void> {
  await ctx.db<typeof schema>().insert(schema.activities).values({ userId, kind, title, detail });
}
async function markActivity(ctx: Ctx, userId: number, dayKey: string, kind: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const key = validDayKey(dayKey);
  const existing = await db.select().from(schema.activityDays)
    .where(and(eq(schema.activityDays.userId, userId), eq(schema.activityDays.dayKey, key), eq(schema.activityDays.kind, kind))).limit(1);
  if (existing.length === 0) await db.insert(schema.activityDays).values({ userId, dayKey: key, kind });
}

/** Awards XP with anti-farming (refKey once per day / once ever) and the daily cap. */
async function awardXp(
  ctx: Ctx, userId: number, amount: number, reason: string, refKey: string, dayKey: string,
  opts: { oncePerDay?: boolean; onceEver?: boolean; ignoreCap?: boolean } = {},
): Promise<{ granted: number; capped: boolean; leveledUp: boolean; newLevel: number }> {
  const db = ctx.db<typeof schema>();
  const key = validDayKey(dayKey);
  const totalsBefore = (await xpTotals(ctx)).get(userId) ?? 0;
  const levelBefore = levelForXp(totalsBefore).level;
  if (amount <= 0) return { granted: 0, capped: false, leveledUp: false, newLevel: levelBefore };
  if (refKey && (opts.oncePerDay || opts.onceEver)) {
    const rows = await db.select().from(schema.xpEvents)
      .where(and(eq(schema.xpEvents.userId, userId), eq(schema.xpEvents.refKey, refKey)));
    const hit = opts.onceEver ? rows.length > 0 : rows.some((r) => r.dayKey === key);
    if (hit) return { granted: 0, capped: false, leveledUp: false, newLevel: levelBefore };
  }
  let granted = amount;
  let capped = false;
  if (!opts.ignoreCap) {
    const settings = await getSettings(ctx);
    const todayRows = await db.select().from(schema.xpEvents)
      .where(and(eq(schema.xpEvents.userId, userId), eq(schema.xpEvents.dayKey, key)));
    const todaySum = todayRows.reduce((s, r) => s + r.amount, 0);
    if (todaySum + granted > settings.dailyXpCap) {
      granted = Math.max(0, settings.dailyXpCap - todaySum);
      capped = true;
    }
  }
  if (granted > 0) {
    await db.insert(schema.xpEvents).values({ userId, amount: granted, reason, refKey, dayKey: key });
  }
  const newLevel = levelForXp(totalsBefore + granted).level;
  if (newLevel > levelBefore) {
    await logActivity(ctx, userId, "level", `লেভেল ${newLevel}-এ উঠেছেন`, `মোট ${totalsBefore + granted} XP`);
  }
  return { granted, capped, leveledUp: newLevel > levelBefore, newLevel };
}

interface StreakInfo {
  streak: number; longest: number; activeDays: string[]; freezeDays: string[];
  freezesUsedThisMonth: number; freezesLeft: number; freezeJustApplied: string;
  practicedToday: boolean; totalPracticeDays: number;
}
async function streakInfo(ctx: Ctx, userId: number, todayKeyRaw: string, settings: GameSettings, applyFreeze = true): Promise<StreakInfo> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const actRows = await db.select().from(schema.activityDays).where(eq(schema.activityDays.userId, userId));
  const active = new Set(actRows.map((r) => r.dayKey));
  let freezeRows = await db.select().from(schema.streakFreezes).where(eq(schema.streakFreezes.userId, userId));
  let freezeJustApplied = "";
  if (applyFreeze && settings.freezesPerMonth > 0 && active.size > 0) {
    const frozen = new Set(freezeRows.map((r) => r.dayKey));
    // Bridge consecutive missed days ending yesterday, up to remaining freezes,
    // only if an active/frozen day exists right before the gap (a live streak).
    let cursor = addDaysKey(today, -1);
    const gap: string[] = [];
    while (!active.has(cursor) && !frozen.has(cursor) && gap.length < 7) {
      gap.push(cursor);
      cursor = addDaysKey(cursor, -1);
    }
    if (gap.length > 0 && (active.has(cursor) || frozen.has(cursor))) {
      for (const day of gap) {
        const month = day.slice(0, 7);
        const usedInMonth = freezeRows.filter((r) => r.monthKey === month).length;
        if (usedInMonth >= settings.freezesPerMonth) break;
        await db.insert(schema.streakFreezes).values({ userId, dayKey: day, monthKey: month });
        freezeRows = [...freezeRows, { id: 0, userId, dayKey: day, monthKey: month, createdAt: new Date() }];
        freezeJustApplied = day;
      }
      if (freezeJustApplied) {
        await logActivity(ctx, userId, "streak", "স্ট্রিক ফ্রিজ ব্যবহার হয়েছে", `${freezeJustApplied} তারিখের স্ট্রিক ফ্রিজ দিয়ে রক্ষা পেয়েছে`);
      }
    }
  }
  const freezeDays = freezeRows.map((r) => r.dayKey);
  const covered = new Set([...active, ...freezeDays]);
  let streak = 0;
  let cursor = covered.has(today) ? today : addDaysKey(today, -1);
  while (covered.has(cursor)) { streak += 1; cursor = addDaysKey(cursor, -1); }
  const sorted = [...covered].sort();
  let longest = 0; let run = 0; let prev = "";
  for (const day of sorted) {
    run = prev && addDaysKey(prev, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  }
  const month = today.slice(0, 7);
  const freezesUsedThisMonth = freezeRows.filter((r) => r.monthKey === month).length;
  return {
    streak, longest,
    activeDays: [...active].sort(), freezeDays: [...new Set(freezeDays)].sort(),
    freezesUsedThisMonth,
    freezesLeft: Math.max(0, settings.freezesPerMonth - freezesUsedThisMonth),
    freezeJustApplied,
    practicedToday: active.has(today),
    totalPracticeDays: active.size,
  };
}

async function friendIdsOf(ctx: Ctx, userId: number): Promise<number[]> {
  const rows = await ctx.db<typeof schema>().select().from(schema.friendships)
    .where(eq(schema.friendships.status, "accepted"));
  const ids: number[] = [];
  for (const r of rows) {
    if (r.requesterId === userId) ids.push(r.addresseeId);
    if (r.addresseeId === userId) ids.push(r.requesterId);
  }
  return ids;
}

async function syncRevision(ctx: Ctx, userId: number, todayKeyRaw: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const existing = await db.select().from(schema.revisionItems).where(eq(schema.revisionItems.userId, userId));
  const have = new Set(existing.map((r) => r.questionId));
  const toAdd = new Map<number, string>();
  const myAttempts = await db.select().from(schema.attempts)
    .where(eq(schema.attempts.userId, userId)).orderBy(desc(schema.attempts.id));
  const latestPractice = new Map<number, number>();
  for (const a of myAttempts) {
    if (a.mode !== "practice") continue;
    if (!latestPractice.has(a.questionId)) latestPractice.set(a.questionId, a.correct);
  }
  for (const [qid, correct] of latestPractice) {
    if (correct === 0 && !have.has(qid)) toAdd.set(qid, "mistake");
  }
  const examMistakes = await db.select().from(schema.examMistakes)
    .where(and(eq(schema.examMistakes.userId, userId), eq(schema.examMistakes.resolved, 0)));
  for (const m of examMistakes) if (!have.has(m.questionId) && !toAdd.has(m.questionId)) toAdd.set(m.questionId, "examMistake");
  const saved = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, userId));
  for (const s of saved) if (!have.has(s.questionId) && !toAdd.has(s.questionId)) toAdd.set(s.questionId, "saved");
  if (toAdd.size) {
    await db.insert(schema.revisionItems).values(
      [...toAdd.entries()].map(([questionId, source]) => ({ userId, questionId, source, stage: 0, dueDayKey: today })),
    );
  }
}

async function evaluateChallenges(ctx: Ctx, user: UserRow, todayKeyRaw: string, settings: GameSettings): Promise<void> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const claims = await db.select().from(schema.challengeClaims).where(eq(schema.challengeClaims.userId, user.id));
  const hasClaim = (kind: string, period: string) => claims.some((c) => c.kind === kind && c.periodKey === period);
  // Daily: solve N questions today (practice + exam + revision attempts).
  if (!hasClaim("daily", today)) {
    const todays = await db.select().from(schema.attempts)
      .where(and(eq(schema.attempts.userId, user.id), eq(schema.attempts.dayKey, today)));
    if (todays.length >= settings.dailyChallengeTarget) {
      const res = await awardXp(ctx, user.id, settings.dailyChallengeXp, "challenge", `challenge:daily:${today}`, today, { onceEver: true, ignoreCap: true });
      await db.insert(schema.challengeClaims).values({ userId: user.id, periodKey: today, kind: "daily", xp: res.granted });
      await logActivity(ctx, user.id, "challenge", "ডেইলি চ্যালেঞ্জ শেষ", `${settings.dailyChallengeTarget}টি প্রশ্ন সমাধান · +${res.granted} XP`);
    }
  }
  // Weekly: earn N XP this week (Sat–Fri).
  const weekStart = weekStartKey(today);
  if (!hasClaim("weekly", weekStart)) {
    const weekEnd = addDaysKey(weekStart, 6);
    const rows = await db.select().from(schema.xpEvents).where(eq(schema.xpEvents.userId, user.id));
    const weekXp = rows.filter((r) => r.dayKey >= weekStart && r.dayKey <= weekEnd).reduce((s, r) => s + r.amount, 0);
    if (weekXp >= settings.weeklyChallengeTarget) {
      const res = await awardXp(ctx, user.id, settings.weeklyChallengeXp, "challenge", `challenge:weekly:${weekStart}`, today, { onceEver: true, ignoreCap: true });
      await db.insert(schema.challengeClaims).values({ userId: user.id, periodKey: weekStart, kind: "weekly", xp: res.granted });
      await logActivity(ctx, user.id, "challenge", "উইকলি চ্যালেঞ্জ শেষ", `সপ্তাহে ${settings.weeklyChallengeTarget} XP · +${res.granted} XP`);
    }
  }
}

async function evaluateBadges(ctx: Ctx, user: UserRow, todayKeyRaw: string, settings: GameSettings): Promise<string[]> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const owned = new Set((await db.select().from(schema.userBadges).where(eq(schema.userBadges.userId, user.id))).map((b) => b.badgeKey));
  const disabled = new Set(settings.disabledBadges);
  const attempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id));
  const correctCount = attempts.filter((a) => a.correct === 1).length;
  const examCount = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, user.id)))
    .filter((a) => a.status === "submitted").length;
  const streak = (await streakInfo(ctx, user.id, today, settings, false)).streak;
  const myBattles = (await db.select().from(schema.battles))
    .filter((b) => b.winnerId === user.id && (b.status === "finished" || b.status === "expired"));
  const lessonsDone = (await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, user.id)))
    .filter((p) => p.completed === 1).length;
  const revisionCorrect = (await db.select().from(schema.revisionItems).where(eq(schema.revisionItems.userId, user.id)))
    .reduce((s, r) => s + r.correctCount, 0);
  const totalXp = (await xpTotals(ctx)).get(user.id) ?? 0;
  const friends = (await friendIdsOf(ctx, user.id)).length;
  const dailyClaims = (await db.select().from(schema.challengeClaims).where(eq(schema.challengeClaims.userId, user.id)))
    .filter((c) => c.kind === "daily").length;
  const leagueRow = (await db.select().from(schema.leagueState).where(eq(schema.leagueState.userId, user.id)).limit(1))[0];
  const leagueIndex = leagueRow?.leagueIndex ?? leagueIndexForXp(totalXp);
  const checks: Record<string, boolean> = {
    first_practice: attempts.length >= 1,
    first_exam: examCount >= 1,
    correct_100: correctCount >= 100,
    correct_500: correctCount >= 500,
    streak_7: streak >= 7,
    streak_30: streak >= 30,
    battle_winner: myBattles.length >= 1,
    battle_5wins: myBattles.length >= 5,
    league_silver: leagueIndex >= 2,
    lesson_finisher: lessonsDone >= 5,
    revision_master: revisionCorrect >= 20,
    xp_1000: totalXp >= 1000,
    first_friend: friends >= 1,
    challenge_7: dailyClaims >= 7,
  };
  const newly: string[] = [];
  for (const badge of BADGES) {
    if (owned.has(badge.key) || disabled.has(badge.key)) continue;
    if (checks[badge.key]) {
      await db.insert(schema.userBadges).values({ userId: user.id, badgeKey: badge.key });
      await logActivity(ctx, user.id, "badge", `ব্যাজ পেয়েছেন: ${badge.title}`, badge.desc);
      newly.push(badge.key);
    }
  }
  return newly;
}

/** Weekly league promotion/demotion, evaluated deterministically on read. */
async function evaluateLeagues(ctx: Ctx, todayKeyRaw: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const currentWeek = weekStartKey(today);
  const students = (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0);
  const totals = await xpTotals(ctx);
  const states = await db.select().from(schema.leagueState);
  const stateMap = new Map(states.map((s) => [s.userId, s]));
  for (const u of students) {
    if (!stateMap.has(u.id)) {
      const row = { userId: u.id, leagueIndex: leagueIndexForXp(totals.get(u.id) ?? 0), weekKey: currentWeek, lastResult: "" };
      await db.insert(schema.leagueState).values(row);
      stateMap.set(u.id, row);
    }
  }
  const stale = students
    .map((u) => stateMap.get(u.id))
    .filter((s): s is { userId: number; leagueIndex: number; weekKey: string; lastResult: string } =>
      s != null && s.weekKey !== "" && s.weekKey < currentWeek);
  if (stale.length === 0) return;
  const xpRows = await db.select().from(schema.xpEvents);
  const weekXpOf = (userId: number, weekStart: string) => {
    const end = addDaysKey(weekStart, 6);
    return xpRows.filter((r) => r.userId === userId && r.dayKey >= weekStart && r.dayKey <= end)
      .reduce((s, r) => s + r.amount, 0);
  };
  // Group stale students by their stored week + league, rank by that week's XP.
  const groups = new Map<string, typeof stale>();
  for (const s of stale) {
    const key = `${s.weekKey}|${s.leagueIndex}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const group of groups.values()) {
    const ranked = group
      .map((s) => ({ state: s, xp: weekXpOf(s.userId, s.weekKey) }))
      .sort((a, b) => b.xp - a.xp);
    const n = ranked.length;
    for (let i = 0; i < ranked.length; i++) {
      const entry = ranked[i];
      if (!entry) continue;
      const { state, xp } = entry;
      let next = state.leagueIndex;
      let result = "stayed";
      if (n >= 5) {
        const zone = Math.max(1, Math.floor(n * 0.3));
        if (i < zone && xp > 0 && next < LEAGUES.length - 1) { next += 1; result = "promoted"; }
        else if (i >= n - zone && next > 0) { next -= 1; result = "demoted"; }
      } else {
        if (xp >= 150 && next < LEAGUES.length - 1) { next += 1; result = "promoted"; }
        else if (xp === 0 && next > 0) { next -= 1; result = "demoted"; }
      }
      await db.update(schema.leagueState)
        .set({ leagueIndex: next, weekKey: currentWeek, lastResult: result })
        .where(eq(schema.leagueState.userId, state.userId));
    }
  }
}

type BattleRow = typeof schema.battles.$inferSelect;
async function finalizeBattle(ctx: Ctx, battle: BattleRow, settings: GameSettings): Promise<BattleRow> {
  const db = ctx.db<typeof schema>();
  if (battle.status !== "open") return battle;
  const now = new Date();
  const expired = battle.expiresAt !== "" && new Date(battle.expiresAt).getTime() < now.getTime();
  const challengerDone = battle.challengerFinishedAt != null;
  const opponentDone = battle.isSampleOpponent === 1 || battle.opponentFinishedAt != null;
  if (!expired && !(challengerDone && opponentDone)) return battle;
  let status = "finished";
  let winnerId: number | null = null;
  let sampleWon = 0;
  if (challengerDone && opponentDone) {
    const cs = battle.challengerScore ?? 0;
    const os = battle.opponentScore ?? 0;
    const ct = battle.challengerTimeSec ?? 999999;
    const ot = battle.opponentTimeSec ?? 999999;
    if (cs > os || (cs === os && ct < ot)) winnerId = battle.challengerId;
    else if (os > cs || (cs === os && ot < ct)) {
      if (battle.isSampleOpponent === 1) sampleWon = 1;
      else winnerId = battle.opponentId;
    }
  } else if (expired) {
    if (challengerDone && !opponentDone && battle.isSampleOpponent === 0) { winnerId = battle.challengerId; status = "expired"; }
    else if (opponentDone && !challengerDone && battle.isSampleOpponent === 0) { winnerId = battle.opponentId; status = "expired"; }
    else status = "cancelled";
  }
  let xpAwarded = battle.xpAwarded;
  if (winnerId != null && xpAwarded === 0) {
    const today = dateKeyOf(now);
    const res = await awardXp(ctx, winnerId, settings.battleWinXp, "battle", `battle:${battle.id}`, today, { onceEver: true, ignoreCap: true });
    xpAwarded = res.granted;
    await markActivity(ctx, winnerId, today, "battle");
    await logActivity(ctx, winnerId, "battle", "1v1 ব্যাটল জিতেছেন", `+${res.granted} XP`);
    const loserId = winnerId === battle.challengerId ? battle.opponentId : battle.challengerId;
    if (loserId != null) await logActivity(ctx, loserId, "battle", "1v1 ব্যাটলে হেরেছেন", "পরের বার জিতবেন ইনশাআল্লাহ");
  }
  await db.update(schema.battles).set({ status, winnerId, sampleWon, xpAwarded })
    .where(eq(schema.battles.id, battle.id));
  const rows = await db.select().from(schema.battles).where(eq(schema.battles.id, battle.id)).limit(1);
  return rows[0] ?? battle;
}

const SAMPLE_STUDENTS = [
  { name: "রাকিবুল হাসান (নমুনা)", identifier: "sample.rakib@noor.local", track: "HSC", examYear: 2026, school: "ঢাকা কলেজ", district: "ঢাকা" },
  { name: "তানিয়া আক্তার (নমুনা)", identifier: "sample.tania@noor.local", track: "Admission", examYear: 2026, school: "ভিকারুননিসা নূন কলেজ", district: "ঢাকা" },
  { name: "সাকিব হোসেন (নমুনা)", identifier: "sample.sakib@noor.local", track: "SSC", examYear: 2027, school: "রাজশাহী কলেজিয়েট স্কুল", district: "রাজশাহী" },
  { name: "নুসরাত জাহান (নমুনা)", identifier: "sample.nusrat@noor.local", track: "HSC", examYear: 2026, school: "চট্টগ্রাম কলেজ", district: "চট্টগ্রাম" },
];

/** One-time Batch 2 seed/backfill: labeled sample students, XP + activity
 *  backfill from existing attempts (old 10/2 rates preserved), revision queue
 *  from mistakes/saved, league placement from total XP. Never rewrites rows. */
async function ensureBatch2(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  for (const s of SAMPLE_STUDENTS) {
    const existing = await db.select().from(schema.users).where(eq(schema.users.identifier, s.identifier)).limit(1);
    if (existing.length === 0) {
      await db.insert(schema.users).values({
        name: s.name, identifier: s.identifier,
        passwordHash: await hashPassword(s.identifier, crypto.randomUUID()),
        role: "student", track: s.track, examYear: s.examYear,
        school: s.school, district: s.district, isSample: 1,
      });
    }
  }
  const flag = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "batch2_backfilled")).limit(1);
  if (flag.length > 0) return;
  const today = dateKeyOf(new Date());
  const attempts = await db.select().from(schema.attempts);
  const perUserDay = new Map<string, { userId: number; dayKey: string; amount: number }>();
  const activitySet = new Set<string>();
  for (const a of attempts) {
    const dayKey = a.dayKey || dateKeyOf(a.createdAt);
    const key = `${a.userId}|${dayKey}`;
    const entry = perUserDay.get(key) ?? { userId: a.userId, dayKey, amount: 0 };
    entry.amount += a.correct === 1 ? 10 : 2; // preserve pre-Batch-2 XP totals
    perUserDay.set(key, entry);
    activitySet.add(`${a.userId}|${dayKey}|${a.mode === "exam" ? "exam" : "practice"}`);
  }
  const watchLog = await db.select().from(schema.lessonWatchLog);
  for (const w of watchLog) {
    if (w.dayKey) activitySet.add(`${w.userId}|${w.dayKey}|lesson`);
  }
  const existingXp = await db.select().from(schema.xpEvents).limit(1);
  if (existingXp.length === 0 && perUserDay.size > 0) {
    await db.insert(schema.xpEvents).values(
      [...perUserDay.values()].map((e) => ({ ...e, reason: "backfill", refKey: "backfill" })),
    );
  }
  const existingActivity = await db.select().from(schema.activityDays).limit(1);
  if (existingActivity.length === 0 && activitySet.size > 0) {
    await db.insert(schema.activityDays).values(
      [...activitySet].map((s) => {
        const [userId = "0", dayKey = today, kind = "practice"] = s.split("|");
        return { userId: Number(userId), dayKey, kind };
      }),
    );
  }
  const students = (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0);
  const totals = await xpTotals(ctx);
  for (const u of students) {
    await syncRevision(ctx, u.id, today);
    const existingLeague = await db.select().from(schema.leagueState).where(eq(schema.leagueState.userId, u.id)).limit(1);
    if (existingLeague.length === 0) {
      await db.insert(schema.leagueState).values({
        userId: u.id, leagueIndex: leagueIndexForXp(totals.get(u.id) ?? 0),
        weekKey: weekStartKey(today), lastResult: "",
      });
    }
  }
  await db.insert(schema.appSettings).values({ key: "batch2_backfilled", value: JSON.stringify({ at: today }) });
}

const studentCardSchema = z.object({
  userId: z.number(), name: z.string(), track: z.string(), examYear: z.number().nullable(),
  school: z.string(), district: z.string(), isSample: z.boolean(), isMe: z.boolean(),
  xp: z.number(), level: z.number(), leagueIndex: z.number(), leagueName: z.string(),
  streak: z.number(), activeToday: z.boolean(),
  relation: z.string(), // none | friends | sent | received | me
});
type StudentCard = z.infer<typeof studentCardSchema>;

async function studentCards(ctx: Ctx, me: UserRow, todayKeyRaw: string, settings: GameSettings): Promise<StudentCard[]> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const students = (await db.select().from(schema.users)).filter((u) => u.role === "student");
  const totals = await xpTotals(ctx);
  const leagueRows = await db.select().from(schema.leagueState);
  const leagueMap = new Map(leagueRows.map((r) => [r.userId, r.leagueIndex]));
  const friendships = await db.select().from(schema.friendships);
  const relationOf = (otherId: number): string => {
    if (otherId === me.id) return "me";
    const f = friendships.find((r) =>
      (r.requesterId === me.id && r.addresseeId === otherId) ||
      (r.requesterId === otherId && r.addresseeId === me.id));
    if (!f) return "none";
    if (f.status === "accepted") return "friends";
    return f.requesterId === me.id ? "sent" : "received";
  };
  const cards: StudentCard[] = [];
  for (const u of students) {
    const xp = totals.get(u.id) ?? 0;
    const leagueIndex = leagueMap.get(u.id) ?? leagueIndexForXp(xp);
    const info = await streakInfo(ctx, u.id, today, settings, u.id === me.id);
    cards.push({
      userId: u.id, name: u.name, track: u.track, examYear: u.examYear,
      school: u.school, district: u.district, isSample: u.isSample === 1, isMe: u.id === me.id,
      xp, level: levelForXp(xp).level, leagueIndex,
      leagueName: LEAGUES[leagueIndex]?.name ?? "আয়রন লীগ",
      streak: info.streak, activeToday: info.practicedToday,
      relation: relationOf(u.id),
    });
  }
  return cards;
}

// ---- Video class sector: subject channels + synced YouTube videos ----
type ChannelRow = typeof schema.videoChannels.$inferSelect;
type ChannelVideoRow = typeof schema.channelVideos.$inferSelect;
type PlaylistRow = typeof schema.videoPlaylists.$inferSelect;

const channelOutSchema = z.object({
  id: z.number(), name: z.string(), handle: z.string(), subject: z.string(), paper: z.string(),
  description: z.string(), avatarText: z.string(), color: z.string(), bannerColor: z.string(),
  subscribers: z.number(), videoCount: z.number(), isSample: z.boolean(), active: z.boolean(),
  createdAt: z.number(),
});
const channelVideoOutSchema = z.object({
  id: z.number(), channelId: z.number(), youtubeId: z.string(), title: z.string(),
  description: z.string(), subject: z.string(), chapter: z.string(), tags: z.array(z.string()),
  durationSec: z.number(), thumbnailUrl: z.string(), visibility: z.string(), publishAt: z.string(),
  views: z.number(), likes: z.number(), dislikes: z.number(), commentCount: z.number(),
  isSample: z.boolean(), createdAt: z.number(),
});
const playlistOutSchema = z.object({
  id: z.number(), ownerId: z.number().nullable(), channelId: z.number().nullable(),
  title: z.string(), description: z.string(), visibility: z.string(), isSample: z.boolean(),
  videoIds: z.array(z.number()), createdAt: z.number(),
});
type ChannelOut = z.infer<typeof channelOutSchema>;
type ChannelVideoOut = z.infer<typeof channelVideoOutSchema>;
type PlaylistOut = z.infer<typeof playlistOutSchema>;

function toChannelOut(c: ChannelRow, subscribers: number, videoCount: number): ChannelOut {
  return {
    id: c.id, name: c.name, handle: c.handle, subject: c.subject, paper: c.paper,
    description: c.description, avatarText: c.avatarText, color: c.color, bannerColor: c.bannerColor,
    subscribers, videoCount, isSample: c.isSample === 1, active: c.active === 1,
    createdAt: c.createdAt.getTime(),
  };
}
async function thumbUrlOf(ctx: Ctx, v: ChannelVideoRow): Promise<string> {
  if (v.thumbnailBlobKey) {
    try { return await ctx.blobs.getUrl(v.thumbnailBlobKey); } catch { return v.thumbnailUrl; }
  }
  return v.thumbnailUrl;
}
async function toVideoOut(ctx: Ctx, v: ChannelVideoRow, likes: number, dislikes: number, commentCount: number): Promise<ChannelVideoOut> {
  return {
    id: v.id, channelId: v.channelId, youtubeId: v.youtubeId, title: v.title,
    description: v.description, subject: v.subject, chapter: v.chapter, tags: parseArr(v.tags),
    durationSec: v.durationSec, thumbnailUrl: await thumbUrlOf(ctx, v),
    visibility: v.visibility, publishAt: v.publishAt, views: v.views,
    likes, dislikes, commentCount, isSample: v.isSample === 1, createdAt: v.createdAt.getTime(),
  };
}
function toPlaylistOut(p: PlaylistRow, videoIds: number[]): PlaylistOut {
  return {
    id: p.id, ownerId: p.ownerId, channelId: p.channelId, title: p.title,
    description: p.description, visibility: p.visibility, isSample: p.isSample === 1,
    videoIds, createdAt: p.createdAt.getTime(),
  };
}
function videoVisibleTo(v: ChannelVideoRow, user: UserRow | null): boolean {
  if (user?.role === "admin") return true;
  if (v.visibility === "unlisted") return false;
  if (v.publishAt && Date.parse(v.publishAt) > Date.now()) return false;
  return true;
}
async function fetchOEmbed(youtubeId: string): Promise<{ title: string; author: string; thumbnailUrl: string } | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`,
      { headers: { accept: "application/json" } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    return {
      title: String(data.title ?? ""), author: String(data.author_name ?? ""),
      thumbnailUrl: String(data.thumbnail_url ?? ""),
    };
  } catch { return null; }
}
async function storeThumbnail(ctx: Ctx, url: string, youtubeId: string): Promise<string> {
  if (!url) return "";
  try {
    const res = await fetch(url);
    if (!res.ok) return "";
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 3_000_000) return "";
    const key = `thumb-${youtubeId}-${Date.now()}.jpg`;
    await ctx.blobs.put(key, buf, { contentType: res.headers.get("content-type") ?? "image/jpeg" });
    return key;
  } catch { return ""; }
}
function extractPlaylistId(input: string): string | null {
  const m = input.match(/[?&]list=([A-Za-z0-9_-]{10,})/);
  return m?.[1] ?? null;
}


// ---- YouTube channel sync without an API key ----
// A channel's public RSS feed (youtube.com/feeds/videos.xml?channel_id=UC…)
// lists its latest ~15 uploads. We resolve whatever the admin pastes
// (channel URL, @handle, /c/name, raw UC… id, or a playlist URL) to a
// channel id, then import new videos into a Noor subject channel.
function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}
interface RssVideo { youtubeId: string; title: string; description: string; published: string; thumbnailUrl: string }
function parseChannelRss(xml: string): { channelTitle: string; videos: RssVideo[] } {
  const channelTitle = decodeXmlEntities(xml.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
  const videos: RssVideo[] = [];
  for (const entry of xml.split("<entry>").slice(1)) {
    const youtubeId = entry.match(/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/)?.[1] ?? "";
    if (!youtubeId) continue;
    videos.push({
      youtubeId,
      title: decodeXmlEntities(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""),
      description: decodeXmlEntities(entry.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? ""),
      published: entry.match(/<published>([^<]+)<\/published>/)?.[1] ?? "",
      thumbnailUrl: entry.match(/<media:thumbnail[^>]*url="([^"]+)"/)?.[1] ?? "",
    });
  }
  return { channelTitle, videos };
}
async function resolveChannelId(input: string): Promise<string> {
  const text = input.trim();
  const direct = text.match(/\b(UC[A-Za-z0-9_-]{22})\b/);
  if (direct?.[1]) return direct[1];
  // @handle, /c/name, /user/name, or a bare handle: read the channel page
  // and pull the canonical channel id out of its metadata.
  let url = text;
  if (/^@[A-Za-z0-9._-]+$/.test(text)) url = `https://www.youtube.com/${text}`;
  else if (/^[A-Za-z0-9._-]+$/.test(text)) url = `https://www.youtube.com/@${text}`;
  else if (!/^https?:\/\//i.test(text)) url = `https://${text}`;
  try {
    const res = await fetch(url, {
      headers: { "accept-language": "en", "user-agent": "Mozilla/5.0 (compatible; NoorEducation/1.0)" },
      redirect: "follow",
    });
    if (!res.ok) return "";
    const html = await res.text();
    return html.match(/"channelId":"(UC[A-Za-z0-9_-]{22})"/)?.[1]
      ?? html.match(/"externalId":"(UC[A-Za-z0-9_-]{22})"/)?.[1]
      ?? html.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1]
      ?? "";
  } catch { return ""; }
}

// Owner's real YouTube channel (given 2026-12-19): seeded once as the main
// NoorEducation channel with its first video, so the home feed and the
// playback diagnostic have the real embed to test. Deduped by handle and
// youtubeId; admin edits/deletes are respected afterwards via the flag.
async function ensureMainChannel(ctx: Ctx) {
  // Concurrent first loads (desktop + mobile) can race this seed; a loser
  // must not 500 the home feed — the winner's rows are what matter.
  try {
    await ensureMainChannelInner(ctx);
  } catch { /* raced seed; rows exist or next load retries */ }
}
async function ensureMainChannelInner(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  // Claim the seed first: concurrent first loads (desktop + mobile) race
  // here, and only the claim winner may insert — otherwise the same
  // channel/video lands twice in the home feed.
  const claimed = await db.insert(schema.appSettings)
    .values({ key: "main_channel_seed_v2", value: "1" })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  // Clean any duplicates an earlier racy seed created: keep the first
  // channel/video, remove the rest.
  const dupChannels = await db.select().from(schema.videoChannels)
    .where(eq(schema.videoChannels.handle, "@nooreducation01"))
    .orderBy(asc(schema.videoChannels.id));
  for (const extra of dupChannels.slice(1)) {
    await db.delete(schema.channelVideos)
      .where(eq(schema.channelVideos.channelId, extra.id));
    await db.delete(schema.videoChannels).where(eq(schema.videoChannels.id, extra.id));
  }
  const dupVideos = await db.select().from(schema.channelVideos)
    .where(eq(schema.channelVideos.youtubeId, "jocBpgeRtbI"))
    .orderBy(asc(schema.channelVideos.id));
  for (const extra of dupVideos.slice(1)) {
    await db.delete(schema.channelVideos).where(eq(schema.channelVideos.id, extra.id));
  }
  let channel = dupChannels[0];
  if (!channel) {
    const [row] = await db.insert(schema.videoChannels).values({
      name: "NoorEducation", handle: "@nooreducation01", subject: "", paper: "",
      description: "NoorEducation-এর অফিসিয়াল YouTube চ্যানেল — পড়াশোনার ভিডিও ক্লাস। চ্যানেল: https://www.youtube.com/@nooreducation01",
      avatarText: "নূ",
      color: "linear-gradient(135deg,#14532d,#22c55e)",
      bannerColor: "linear-gradient(120deg,#052e16,#14532d)",
      sortOrder: 0, isSample: 0, active: 1,
    }).returning();
    channel = row;
  }
  if (channel) {
    const existingVideo = await db.select().from(schema.channelVideos)
      .where(eq(schema.channelVideos.youtubeId, "jocBpgeRtbI")).limit(1);
    if (!existingVideo.length) {
      const thumbKey = await storeThumbnail(
        ctx, "https://i.ytimg.com/vi/jocBpgeRtbI/hqdefault.jpg", "jocBpgeRtbI",
      ).catch(() => "");
      await db.insert(schema.channelVideos).values({
        channelId: channel.id, youtubeId: "jocBpgeRtbI", title: "test",
        description: "NoorEducation অফিসিয়াল চ্যানেলের প্রথম ভিডিও।",
        subject: "", chapter: "", tags: JSON.stringify(["NoorEducation"]),
        durationSec: 0, thumbnailUrl: "", thumbnailBlobKey: thumbKey,
        visibility: "public", isSample: 0,
      });
    }
  }
}

let videoSeedDone = false;
async function ensureVideoSeed(ctx: Ctx) {
  if (videoSeedDone) return;
  const db = ctx.db<typeof schema>();
  await ensureMainChannel(ctx);
  const existing = await db.select().from(schema.videoChannels)
    .where(eq(schema.videoChannels.isSample, 1)).limit(1);
  if (existing.length > 0) { videoSeedDone = true; return; }
  type VSeed = [string, string, number, number, string[]];
  const seed: [string, string, string, string, string, string, string, string, VSeed[]][] = [
    ["বাংলা ১ম পত্র", "@bangla-1st", "বাংলা", "১ম পত্র", "অ",
      "linear-gradient(135deg,#a16207,#eab308)", "linear-gradient(120deg,#422006,#a16207)",
      "HSC বাংলা ১ম পত্রের গদ্য, কবিতা, উপন্যাস ও নাটকের অধ্যায়ভিত্তিক ক্লাস। বোর্ড ও ভর্তি পরীক্ষার জন্য গুরুত্বপূর্ণ অংশ ধরে ধরে পড়ানো হয়।",
      [["‘অপরিচিতা’ গল্প বিশ্লেষণ — কল্যাণী ও অনুপম", "গদ্য", 29, 2, ["অপরিচিতা", "গদ্য", "HSC"]],
       ["‘সোনার তরী’ কবিতা: রূপক ও মূলভাব", "কবিতা", 24, 6, ["সোনার তরী", "কবিতা"]]]],
    ["বাংলা ২য় পত্র", "@bangla-2nd", "বাংলা", "২য় পত্র", "আ",
      "linear-gradient(135deg,#b45309,#f59e0b)", "linear-gradient(120deg,#451a03,#b45309)",
      "ব্যাকরণ, নির্মিতি ও অনুবাদ — বাংলা ২য় পত্রের সব নিয়ম উদাহরণসহ সহজ করে।",
      [["সন্ধি: স্বরসন্ধির সব নিয়ম এক ক্লাসে", "সন্ধি", 26, 3, ["সন্ধি", "ব্যাকরণ"]],
       ["সমাস চেনার সহজ কৌশল ও MCQ প্র্যাকটিস", "ব্যাকরণ", 31, 9, ["সমাস", "ব্যাকরণ"]]]],
    ["English 1st Paper", "@english-1st", "English", "১ম পত্র", "A",
      "linear-gradient(135deg,#7f1d1d,#dc2626)", "linear-gradient(120deg,#450a0a,#991b1b)",
      "Seen passage, vocabulary, summary writing and poem analysis for HSC English 1st Paper.",
      [["Vocabulary Mastery: Synonym-Antonym কৌশল", "Vocabulary", 22, 1, ["vocabulary", "synonym"]],
       ["Seen Passage: প্রশ্নের ধরন ও উত্তর কৌশল", "Reading", 28, 7, ["passage", "reading"]]]],
    ["English 2nd Paper", "@english-2nd", "English", "২য় পত্র", "a",
      "linear-gradient(135deg,#991b1b,#ef4444)", "linear-gradient(120deg,#450a0a,#b91c1c)",
      "Grammar rules with examples: narration, voice, modifiers, connectors and writing skills.",
      [["Subject-Verb Agreement সহজে — সব নিয়ম", "Grammar", 27, 4, ["grammar", "agreement"]],
       ["Voice Change: Active থেকে Passive ধাপে ধাপে", "Voice", 25, 11, ["voice", "grammar"]]]],
    ["ICT", "@ict-noor", "ICT", "", "ICT",
      "linear-gradient(135deg,#312e81,#6d28d9)", "linear-gradient(120deg,#1e1b4b,#5b21b6)",
      "তথ্য ও যোগাযোগ প্রযুক্তি: সংখ্যা পদ্ধতি, লজিক গেট, HTML, প্রোগ্রামিং ও ডাটাবেসের ক্লাস।",
      [["বাইনারি, অক্টাল, হেক্সাডেসিমাল রূপান্তর", "সংখ্যা পদ্ধতি", 26, 2, ["binary", "সংখ্যা পদ্ধতি"]],
       ["লজিক গেট ও সত্যক সারণি সম্পূর্ণ ক্লাস", "লজিক গেট", 30, 8, ["logic gate", "ICT"]]]],
    ["পদার্থবিজ্ঞান ১ম পত্র", "@physics-1st", "পদার্থবিজ্ঞান", "১ম পত্র", "⚛",
      "linear-gradient(135deg,#1e3a8a,#2563eb)", "linear-gradient(120deg,#172554,#1d4ed8)",
      "ভেক্টর, গতিবিদ্যা, কাজ-শক্তি-ক্ষমতা, মহাকর্ষ — পদার্থবিজ্ঞান ১ম পত্রের অঙ্কসহ ক্লাস।",
      [["গতি, বেগ ও ত্বরণ — গতির সমীকরণ", "গতিবিদ্যা", 34, 3, ["গতিবিদ্যা", "physics"]],
       ["কাজ, শক্তি ও ক্ষমতা: সূত্র ও বোর্ড অঙ্ক", "কাজ, শক্তি ও ক্ষমতা", 38, 10, ["শক্তি", "ক্ষমতা"]]]],
    ["পদার্থবিজ্ঞান ২য় পত্র", "@physics-2nd", "পদার্থবিজ্ঞান", "২য় পত্র", "Ω",
      "linear-gradient(135deg,#1d4ed8,#38bdf8)", "linear-gradient(120deg,#0c4a6e,#0284c7)",
      "তাপ, স্থির তড়িৎ, চল তড়িৎ, আলোকবিজ্ঞান ও আধুনিক পদার্থবিজ্ঞানের ক্লাস।",
      [["জ্যামিতিক আলোকবিজ্ঞান: লেন্সের ক্ষমতা", "জ্যামিতিক আলোকবিজ্ঞান", 29, 5, ["লেন্স", "আলোকবিজ্ঞান"]],
       ["পর্যায়বৃত্ত গতি: সরল দোলকের পর্যায়কাল", "পর্যায়বৃত্ত গতি", 27, 13, ["দোলক", "পর্যায়কাল"]]]],
    ["রসায়ন ১ম পত্র", "@chemistry-1st", "রসায়ন", "১ম পত্র", "⚗",
      "linear-gradient(135deg,#581c87,#a21caf)", "linear-gradient(120deg,#3b0764,#86198f)",
      "গুণগত রসায়ন, মৌলের পর্যায়বৃত্ত ধর্ম, রাসায়নিক পরিবর্তন — রসায়ন ১ম পত্রের ক্লাস।",
      [["pH স্কেল ও হিসাব — এসিড-ক্ষার সম্পূর্ণ", "এসিড-ক্ষার", 32, 2, ["pH", "এসিড"]],
       ["পর্যায় সারণি: মৌলের ধর্মের পর্যায়বৃত্ততা", "পর্যায় সারণি", 28, 12, ["পর্যায় সারণি"]]]],
    ["রসায়ন ২য় পত্র", "@chemistry-2nd", "রসায়ন", "২য় পত্র", "🧪",
      "linear-gradient(135deg,#7e22ce,#d946ef)", "linear-gradient(120deg,#4a044e,#a21caf)",
      "জৈব রসায়ন, তড়িৎ রসায়ন, অর্থনৈতিক রসায়ন — রসায়ন ২য় পত্রের অধ্যায়ভিত্তিক ক্লাস।",
      [["জৈব যৌগের নামকরণ ও কার্যকরী মূলক", "জৈব রসায়ন", 36, 4, ["জৈব রসায়ন", "নামকরণ"]],
       ["হাইড্রোকার্বন: অ্যালকেন, অ্যালকিন, অ্যালকাইন", "জৈব রসায়ন", 33, 14, ["হাইড্রোকার্বন"]]]],
    ["জীববিজ্ঞান ১ম পত্র", "@biology-1st", "জীববিজ্ঞান", "১ম পত্র", "🧬",
      "linear-gradient(135deg,#14532d,#16a34a)", "linear-gradient(120deg,#052e16,#15803d)",
      "কোষ, কোষ বিভাজন, জীবপ্রযুক্তি — জীববিজ্ঞান ১ম পত্র (উদ্ভিদবিজ্ঞান) ক্লাস।",
      [["কোষের অঙ্গাণুসমূহ এক নজরে", "কোষ ও এর গঠন", 27, 3, ["কোষ", "biology"]],
       ["সালোকসংশ্লেষণ: ধাপ ও গুরুত্ব", "উদ্ভিদ শারীরতত্ত্ব", 25, 9, ["সালোকসংশ্লেষণ"]]]],
    ["জীববিজ্ঞান ২য় পত্র", "@biology-2nd", "জীববিজ্ঞান", "২য় পত্র", "🌿",
      "linear-gradient(135deg,#166534,#65a30d)", "linear-gradient(120deg,#1a2e05,#4d7c0f)",
      "মানব শারীরস্থান, জিনতত্ত্ব, জীবের পরিবেশ — জীববিজ্ঞান ২য় পত্র (প্রাণিবিজ্ঞান) ক্লাস।",
      [["DNA ডাবল হেলিক্স ও জিনতত্ত্বের ভিত্তি", "জিনতত্ত্ব", 30, 6, ["DNA", "জিনতত্ত্ব"]],
       ["মানবদেহের হরমোন: ইনসুলিন ও ডায়াবেটিস", "মানব শারীরস্থান", 26, 15, ["হরমোন", "ইনসুলিন"]]]],
    ["উচ্চতর গণিত ১ম পত্র", "@math-1st", "উচ্চতর গণিত", "১ম পত্র", "∑",
      "linear-gradient(135deg,#92400e,#d97706)", "linear-gradient(120deg,#451a03,#b45309)",
      "ম্যাট্রিক্স, সরলরেখা, বৃত্ত, ত্রিকোণমিতি ও অন্তরীকরণ — উচ্চতর গণিত ১ম পত্রের ক্লাস।",
      [["অন্তরজের মৌলিক ধারণা ও ঘাতের নিয়ম", "অন্তরীকরণ", 31, 2, ["অন্তরীকরণ", "calculus"]],
       ["সরলরেখা ও বৃত্ত: সমীকরণের অঙ্ক", "সরলরেখা ও বৃত্ত", 35, 11, ["বৃত্ত", "সরলরেখা"]]]],
    ["উচ্চতর গণিত ২য় পত্র", "@math-2nd", "উচ্চতর গণিত", "২য় পত্র", "π",
      "linear-gradient(135deg,#9a3412,#ea580c)", "linear-gradient(120deg,#431407,#c2410c)",
      "জটিল সংখ্যা, বহুপদী, কণিক, যোগজীকরণ ও গতিবিদ্যা — উচ্চতর গণিত ২য় পত্রের ক্লাস।",
      [["যোগজীকরণ: ∫cos x থেকে নির্দিষ্ট যোগজ", "যোগজীকরণ", 33, 5, ["যোগজ", "integration"]],
       ["জটিল সংখ্যা: মডুলাস, আর্গুমেন্ট ও অঙ্ক", "জটিল সংখ্যা", 29, 16, ["জটিল সংখ্যা"]]]],
  ];
  const channelIds: number[] = [];
  const videoIdsByChannel: number[][] = [];
  for (let i = 0; i < seed.length; i++) {
    const s = seed[i];
    if (!s) continue;
    const [ch] = await db.insert(schema.videoChannels).values({
      name: s[0], handle: s[1], subject: s[2], paper: s[3], avatarText: s[4],
      color: s[5], bannerColor: s[6], description: s[7],
      sortOrder: i + 1, isSample: 1, active: 1,
    }).returning();
    if (!ch) continue;
    channelIds.push(ch.id);
    const vids: number[] = [];
    for (const v of s[8]) {
      const [row] = await db.insert(schema.channelVideos).values({
        channelId: ch.id, youtubeId: PLACEHOLDER_VIDEO_ID, title: v[0],
        description: `${s[0]} — ${v[1]} অধ্যায়ের ক্লাস। ক্লাস শেষে নিচের বোতাম থেকে এই অধ্যায়ের প্রশ্ন প্র্যাকটিস করুন।\n\nনমুনা ভিডিও: অ্যাডমিন Noor Studio থেকে নিজের YouTube ভিডিও সিঙ্ক করলে আসল ক্লাস চলবে।`,
        subject: s[2], chapter: v[1], tags: JSON.stringify(v[4]),
        durationSec: v[2] * 60, visibility: "public", isSample: 1,
        createdAt: new Date(Date.now() - v[3] * 86_400_000),
        updatedAt: new Date(Date.now() - v[3] * 86_400_000),
      }).returning();
      if (row) vids.push(row.id);
    }
    videoIdsByChannel.push(vids);
  }
  const playlistSeed: [number, string][] = [
    [0, "বাংলা ১ম পত্র — অধ্যায়ভিত্তিক ক্লাস"],
    [4, "ICT — সম্পূর্ণ কোর্স প্লেলিস্ট"],
    [5, "পদার্থবিজ্ঞান ১ম পত্র — অধ্যায়ভিত্তিক ক্লাস"],
    [7, "রসায়ন ১ম পত্র — অধ্যায়ভিত্তিক ক্লাস"],
    [9, "জীববিজ্ঞান ১ম পত্র — অধ্যায়ভিত্তিক ক্লাস"],
    [11, "উচ্চতর গণিত ১ম পত্র — অধ্যায়ভিত্তিক ক্লাস"],
  ];
  for (const [idx, title] of playlistSeed) {
    const channelId = channelIds[idx];
    const vids = videoIdsByChannel[idx] ?? [];
    if (!channelId || vids.length === 0) continue;
    const [pl] = await db.insert(schema.videoPlaylists).values({
      ownerId: null, channelId, title,
      description: "অধ্যায় অনুযায়ী সাজানো ক্লাসের প্লেলিস্ট। একটার পর একটা দেখুন, তারপর প্রশ্ন প্র্যাকটিস করুন।",
      visibility: "public", isSample: 1,
    }).returning();
    if (!pl) continue;
    await db.insert(schema.playlistItems).values(
      vids.map((videoId, i) => ({ playlistId: pl.id, videoId, sortOrder: i + 1 })),
    );
  }
  videoSeedDone = true;
}


// ---- প্রশ্ন ডাটাবেস import parsing (CSV template / JSON) ----
const IMPORT_COLUMNS = [
  "id", "track", "subject", "chapter", "topic", "subtopic", "type", "question",
  "option_a", "option_b", "option_c", "option_d", "correct_option", "explanation",
  "source", "year", "difficulty", "exercise_type", "author", "video_url", "tags",
  "paper", "stimulus", "book_id", "book_page", "book_quote",
] as const;

export interface QuestionImportDefaults {
  track: string; subject: string; paper: string; chapter: string;
  topic: string; subtopic?: string; source: string; year: number | null;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i] as string;
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

interface ImportRow {
  line: number;
  id: number | null;
  values: typeof schema.questions.$inferInsert & { text: string; subject: string };
}
function parseQuestionImport(
  text: string, format: "csv" | "json",
  defaults: QuestionImportDefaults = { track: "", subject: "", paper: "", chapter: "", topic: "", source: "", year: null },
): {
  rows: ImportRow[];
  errors: { line: number; message: string }[];
} {
  const rows: ImportRow[] = [];
  const errors: { line: number; message: string }[] = [];
  let records: { line: number; rec: Record<string, string> }[] = [];
  if (format === "json") {
    try {
      const parsedRaw = JSON.parse(text) as unknown;
      const parsed = Array.isArray(parsedRaw)
        ? parsedRaw
        : Array.isArray((parsedRaw as { questions?: unknown })?.questions)
          ? (parsedRaw as { questions: unknown[] }).questions
          : null;
      if (!parsed) throw new Error("not array");
      records = parsed.map((item, i) => {
        const o = (item ?? {}) as Record<string, unknown>;
        const rec: Record<string, string> = {};
        for (const col of IMPORT_COLUMNS) rec[col] = o[col] == null ? "" : String(o[col]);
        // tolerate alternate key names
        if (!rec.question && o.text) rec.question = String(o.text);
        if (!rec.correct_option && o.correct != null) rec.correct_option = String(o.correct);
        if (!rec.correct_option && typeof o.correctIndex === "number") rec.correct_option = String(o.correctIndex + 1);
        if (!rec.correct_option && typeof o.correct_index === "number") rec.correct_option = String(o.correct_index + 1);
        if (!rec.source && o.source != null && !Array.isArray(o.source)) rec.source = String(o.source);
        if (Array.isArray(o.options)) {
          rec.option_a = String(o.options[0] ?? ""); rec.option_b = String(o.options[1] ?? "");
          rec.option_c = String(o.options[2] ?? ""); rec.option_d = String(o.options[3] ?? "");
        }
        if (Array.isArray(o.sources)) rec.source = o.sources.map(String).join(";");
        if (Array.isArray(o.tags)) rec.tags = o.tags.map(String).join(";");
        if (!rec.book_id && o.bookId != null) rec.book_id = String(o.bookId);
        if (!rec.book_page && o.bookPage != null) rec.book_page = String(o.bookPage);
        if (!rec.book_quote && o.bookQuote != null) rec.book_quote = String(o.bookQuote);
        return { line: i + 1, rec };
      });
    } catch {
      return { rows, errors: [{ line: 1, message: "JSON পড়া যায়নি। [ { ... }, { ... } ] আকারে দিন।" }] };
    }
  } else {
    const table = parseCsv(text);
    if (table.length === 0) return { rows, errors: [{ line: 1, message: "ফাইল খালি।" }] };
    const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
    const hasHeader = header.includes("question") || header.includes("subject");
    const cols = hasHeader ? header : [...IMPORT_COLUMNS];
    const body = hasHeader ? table.slice(1) : table;
    records = body.map((cells, i) => {
      const rec: Record<string, string> = {};
      cols.forEach((col, j) => { rec[col] = (cells[j] ?? "").trim(); });
      return { line: i + (hasHeader ? 2 : 1), rec };
    });
  }
  for (const { line, rec } of records) {
    // PDF->AI->JSON pipeline: admin-set defaults (subject/paper/chapter/...)
    // fill any field the AI left blank, so one chapter PDF needs no repeats.
    if (!(rec.subject ?? "").trim()) rec.subject = defaults.subject;
    if (!(rec.chapter ?? "").trim()) rec.chapter = defaults.chapter;
    if (!(rec.topic ?? "").trim()) rec.topic = defaults.topic;
    if (!(rec.subtopic ?? "").trim() && defaults.subtopic) rec.subtopic = defaults.subtopic;
    if (!(rec.source ?? "").trim()) rec.source = defaults.source;
    if (!(rec.track ?? "").trim()) rec.track = defaults.track;
    if (!(rec.paper ?? "").trim()) rec.paper = defaults.paper;
    if (!(rec.year ?? "").trim() && defaults.year != null) rec.year = String(defaults.year);
    const question = (rec.question ?? "").trim();
    const subject = (rec.subject ?? "").trim();
    const options = [rec.option_a, rec.option_b, rec.option_c, rec.option_d].map((o) => (o ?? "").trim());
    const typeRaw = (rec.type ?? "mcq").trim().toLowerCase();
    const qtype = typeRaw === "cq" || typeRaw === "ka" || typeRaw === "kha" ? "cq" : "mcq";
    let correctIndex = -1;
    const c = (rec.correct_option ?? "").trim();
    if (/^[1-4]$/.test(c)) correctIndex = Number(c) - 1;
    else if (/^[কখগঘ]$/.test(c)) correctIndex = "কখগঘ".indexOf(c);
    else if (/^[a-dA-D]$/.test(c)) correctIndex = c.toLowerCase().charCodeAt(0) - 97;
    if (!question) { errors.push({ line, message: "প্রশ্ন (question কলাম) খালি" }); continue; }
    if (!subject) { errors.push({ line, message: "বিষয় (subject কলাম) খালি" }); continue; }
    if (qtype === "mcq" && (options.some((o) => !o) || correctIndex < 0)) {
      errors.push({ line, message: "MCQ-তে ৪টি অপশন ও সঠিক উত্তর (correct_option: 1-4 / ক-ঘ / a-d) লাগবে" });
      continue;
    }
    const trackRaw = (rec.track ?? "").trim();
    const track = ["SSC", "HSC", "Admission"].includes(trackRaw) ? trackRaw
      : trackRaw.toLowerCase().startsWith("adm") ? "Admission"
      : trackRaw.toUpperCase() === "SSC" ? "SSC" : "HSC";
    const yearNum = Number(rec.year);
    const diffRaw = (rec.difficulty ?? "").trim();
    const difficulty = ["easy", "medium", "hard"].includes(diffRaw) ? diffRaw
      : diffRaw === "সহজ" ? "easy" : diffRaw === "কঠিন" ? "hard" : "medium";
    const exerciseType = ["book", "author", "direct"].includes((rec.exercise_type ?? "").trim())
      ? (rec.exercise_type as string).trim() : "direct";
    const idNum = Number(rec.id);
    rows.push({
      line,
      id: Number.isFinite(idNum) && idNum > 0 ? Math.trunc(idNum) : null,
      values: {
        text: question,
        options: JSON.stringify(qtype === "cq" && options.every((o) => !o) ? ["ক", "খ", "গ", "ঘ"] : options),
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        explanation: (rec.explanation ?? "").trim(),
        videoId: extractVideoId(rec.video_url ?? ""),
        sources: JSON.stringify((rec.source ?? "").split(/[;|]/).map((s) => s.trim()).filter(Boolean)),
        exerciseType, author: (rec.author ?? "").trim(),
        subject, chapter: (rec.chapter ?? "").trim(),
        topic: (rec.topic ?? "").trim(), subtopic: (rec.subtopic ?? "").trim(),
        tags: JSON.stringify((rec.tags ?? "").split(/[;|]/).map((s) => s.trim()).filter(Boolean)),
        paper: (rec.paper ?? "").trim(),
        year: Number.isFinite(yearNum) && yearNum >= 1990 && yearNum <= 2100 ? Math.trunc(yearNum) : null,
        difficulty, track, stimulus: (rec.stimulus ?? "").trim(), qtype, parts: "[]", isSample: 0,
        bookId: Math.max(0, Math.trunc(Number(rec.book_id) || 0)),
        bookPage: Math.max(0, Math.trunc(Number(rec.book_page) || 0)),
        bookQuote: (rec.book_quote ?? "").trim().slice(0, 2000),
      },
    });
  }
  return { rows, errors };
}

// ---- Tracking / report card / admin control helpers ----
// Verified embeddable educational sample videos (oEmbed-checked 2026-12-18:
// HTTP 200 with title/author). They replace the old single placeholder so
// sample classes actually play; admin replaces them with own channel videos.
const SAMPLE_VIDEOS_BY_SUBJECT: Record<string, string[]> = {
  "উচ্চতর গণিত": ["fNk_zzaMoSs", "WUvTyaaNkzM", "kYB8IZa5AuE", "NybHckSEQBI"],
  "গণিত": ["NybHckSEQBI", "fNk_zzaMoSs", "WUvTyaaNkzM"],
  "পদার্থবিজ্ঞান": ["b1t41Q3xRM8", "e-P5IFTqB98", "spUNpyF58BY", "Iy7NzjCmUf0"],
  "রসায়ন": ["FSyAehMdpyI", "QnQe0xW_JY4"],
  "জীববিজ্ঞান": ["QnQe0xW_JY4", "zQGOcOUBi6s", "LXb3EKWsInQ"],
  ICT: ["tpIctyqH29Q", "aircAruvnKk"],
  English: ["Unzc731iCUY", "LXb3EKWsInQ"],
  "বাংলা": ["Unzc731iCUY", "LXb3EKWsInQ"],
  "সাধারণ জ্ঞান": ["Iy7NzjCmUf0", "LXb3EKWsInQ", "e-P5IFTqB98"],
};
const SAMPLE_VIDEO_FALLBACK = ["LXb3EKWsInQ", "Iy7NzjCmUf0", "Unzc731iCUY"];
function sampleVideoFor(subject: string, seed: number): string {
  const list = SAMPLE_VIDEOS_BY_SUBJECT[subject] ?? SAMPLE_VIDEO_FALLBACK;
  return list[Math.abs(seed) % list.length] ?? SAMPLE_VIDEO_FALLBACK[0] ?? PLACEHOLDER_VIDEO_ID;
}
let sampleFixDone = false;
async function ensureSampleVideosPlayable(ctx: Ctx): Promise<void> {
  if (sampleFixDone) return;
  sampleFixDone = true;
  const db = ctx.db<typeof schema>();
  try {
    const vids = await db.select().from(schema.channelVideos);
    for (const v of vids) {
      if (v.isSample !== 1) continue;
      const needsVideo = v.youtubeId === PLACEHOLDER_VIDEO_ID;
      const staleThumb = v.thumbnailUrl.includes(PLACEHOLDER_VIDEO_ID);
      if (!needsVideo && !staleThumb) continue;
      const nextId = needsVideo ? sampleVideoFor(v.subject, v.id) : v.youtubeId;
      await db.update(schema.channelVideos)
        .set({
          youtubeId: nextId,
          // Keep the card thumbnail in sync with the playable video.
          thumbnailUrl: staleThumb || needsVideo
            ? `https://i.ytimg.com/vi/${nextId}/hqdefault.jpg`
            : v.thumbnailUrl,
          updatedAt: new Date(),
        })
        .where(eq(schema.channelVideos.id, v.id));
    }
    const classes = await db.select().from(schema.lessonClasses);
    for (const c of classes) {
      if (c.isSample === 1 && c.videoId === PLACEHOLDER_VIDEO_ID) {
        await db.update(schema.lessonClasses)
          .set({ videoId: sampleVideoFor(c.subject, c.id) })
          .where(eq(schema.lessonClasses.id, c.id));
      }
    }
    const exps = await db.select().from(schema.explanationVideos);
    for (const v of exps) {
      if (v.isSample === 1 && v.videoId === PLACEHOLDER_VIDEO_ID) {
        await db.update(schema.explanationVideos)
          .set({ videoId: sampleVideoFor(v.subject, v.id) })
          .where(eq(schema.explanationVideos.id, v.id));
      }
    }
    // Taxonomy backfill: every MCQ must carry topic + subtopic so the
    // subject > chapter > topic > subtopic division is always real.
    const qs = await db.select().from(schema.questions);
    for (const q of qs) {
      if (q.qtype === "mcq" && (!q.topic.trim() || !q.subtopic.trim())) {
        const [topic, subtopic] = CHAPTER_TOPIC[q.chapter] ?? [q.chapter || "মূল ধারণা", "মূল ধারণা"];
        await db.update(schema.questions)
          .set({ topic: q.topic.trim() || topic, subtopic: q.subtopic.trim() || subtopic })
          .where(eq(schema.questions.id, q.id));
      }
    }
  } catch {
    sampleFixDone = false;
  }
}

interface SiteSettings {
  siteName: string;
  tracksEnabled: string[];
  premiumNote: string;
  announcement: string;
  // Branding & channel (admin "ব্র্যান্ডিং ও চ্যানেল" sector). brandName is the
  // joined English wordmark shown beside the logo and in the footer.
  brandName: string;
  tagline: string;
  logoBlobKey: string;
  primaryColor: string;
  accentColor: string;
  channelName: string;
  channelHandle: string;
  channelUrl: string;
  channelId: string;
  channelDescription: string;
  footerText: string;
}
const DEFAULT_SITE: SiteSettings = {
  siteName: "নূর এডুকেশন",
  tracksEnabled: ["SSC", "HSC", "Admission"],
  premiumNote: "",
  announcement: "",
  brandName: "NoorEducation",
  tagline: "পড়াশোনার ভিডিও, প্রশ্নব্যাংক ও পরীক্ষা",
  logoBlobKey: "",
  primaryColor: "#22c55e",
  accentColor: "#f59e0b",
  channelName: "NoorEducation",
  channelHandle: "@nooreducation01",
  channelUrl: "https://www.youtube.com/@nooreducation01",
  channelId: "UCIXvw_VJKM0mzDNL56Di-QA",
  channelDescription: "NoorEducation-এর অফিসিয়াল YouTube চ্যানেল — পড়াশোনার ভিডিও ক্লাস।",
  footerText: "",
};
const siteOutSchema = z.object({
  siteName: z.string(), tracksEnabled: z.array(z.string()),
  premiumNote: z.string(), announcement: z.string(),
  brandName: z.string(), tagline: z.string(),
  logoBlobKey: z.string(), logoUrl: z.string(),
  primaryColor: z.string(), accentColor: z.string(),
  channelName: z.string(), channelHandle: z.string(),
  channelUrl: z.string(), channelId: z.string(),
  channelDescription: z.string(), footerText: z.string(),
});
type SiteOut = z.infer<typeof siteOutSchema>;
async function getSiteSettings(ctx: Ctx): Promise<SiteSettings> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "site")).limit(1);
  if (!rows[0]) return { ...DEFAULT_SITE };
  try {
    const v = JSON.parse(rows[0].value) as Partial<SiteSettings>;
    return {
      siteName: typeof v.siteName === "string" && v.siteName ? v.siteName : DEFAULT_SITE.siteName,
      tracksEnabled: Array.isArray(v.tracksEnabled) && v.tracksEnabled.length
        ? v.tracksEnabled.map(String) : [...DEFAULT_SITE.tracksEnabled],
      premiumNote: typeof v.premiumNote === "string" ? v.premiumNote : "",
      announcement: typeof v.announcement === "string" ? v.announcement : "",
      brandName: typeof v.brandName === "string" && v.brandName ? v.brandName : DEFAULT_SITE.brandName,
      tagline: typeof v.tagline === "string" && v.tagline && !v.tagline.includes("সম্পূর্ণ ফ্রি") ? v.tagline : DEFAULT_SITE.tagline,
      logoBlobKey: typeof v.logoBlobKey === "string" ? v.logoBlobKey : "",
      primaryColor: typeof v.primaryColor === "string" && v.primaryColor ? v.primaryColor : DEFAULT_SITE.primaryColor,
      accentColor: typeof v.accentColor === "string" && v.accentColor ? v.accentColor : DEFAULT_SITE.accentColor,
      channelName: typeof v.channelName === "string" && v.channelName ? v.channelName : DEFAULT_SITE.channelName,
      channelHandle: typeof v.channelHandle === "string" && v.channelHandle ? v.channelHandle : DEFAULT_SITE.channelHandle,
      channelUrl: typeof v.channelUrl === "string" && v.channelUrl ? v.channelUrl : DEFAULT_SITE.channelUrl,
      channelId: typeof v.channelId === "string" && v.channelId ? v.channelId : DEFAULT_SITE.channelId,
      channelDescription: typeof v.channelDescription === "string" && v.channelDescription ? v.channelDescription : DEFAULT_SITE.channelDescription,
      footerText: typeof v.footerText === "string" ? v.footerText : "",
    };
  } catch { return { ...DEFAULT_SITE }; }
}
async function siteOut(ctx: Ctx): Promise<SiteOut> {
  const site = await getSiteSettings(ctx);
  let logoUrl = "";
  if (site.logoBlobKey) {
    try { logoUrl = await ctx.blobs.getUrl(site.logoBlobKey); } catch { logoUrl = ""; }
  }
  return { ...site, logoUrl };
}
async function saveAppSetting(ctx: Ctx, key: string, value: unknown): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, key)).limit(1);
  if (existing.length) {
    await db.update(schema.appSettings).set({ value: JSON.stringify(value) }).where(eq(schema.appSettings.key, key));
  } else {
    await db.insert(schema.appSettings).values({ key, value: JSON.stringify(value) });
  }
}

interface CustomChallenge { id: string; title: string; desc: string; target: number; xp: number; period: string; active: boolean }
interface CustomBadge { id: string; title: string; desc: string; icon: string; xpAtLeast: number; active: boolean }
interface CustomRewards { challenges: CustomChallenge[]; badges: CustomBadge[] }
async function getCustomRewards(ctx: Ctx): Promise<CustomRewards> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, "custom_rewards")).limit(1);
  if (!rows[0]) return { challenges: [], badges: [] };
  try {
    const v = JSON.parse(rows[0].value) as Partial<CustomRewards>;
    return {
      challenges: Array.isArray(v.challenges) ? v.challenges : [],
      badges: Array.isArray(v.badges) ? v.badges : [],
    };
  } catch { return { challenges: [], badges: [] }; }
}

const reportCardSchema = z.object({
  userId: z.number(), name: z.string(), track: z.string(),
  todaySec: z.number(), weekSec: z.number(), totalSec: z.number(),
  videoSec: z.number(), questionSec: z.number(), examSec: z.number(), pageSec: z.number(),
  attempted: z.number(), correctCount: z.number(), accuracy: z.number(),
  examCount: z.number(), examAvgPct: z.number(),
  streak: z.number(), longestStreak: z.number(), activeDays: z.number(),
  xp: z.number(), level: z.number(), leagueName: z.string(), rank: z.number().nullable(),
  totalStudents: z.number(),
  bySubject: z.array(z.object({
    subject: z.string(), total: z.number(), correct: z.number(),
    accuracy: z.number(), seconds: z.number(),
  })),
  timeline: z.array(z.object({
    id: z.string(), kind: z.string(), label: z.string(), subject: z.string(),
    seconds: z.number(), at: z.string(),
  })),
  lastActiveAt: z.string().nullable(),
});
type ReportCard = z.infer<typeof reportCardSchema>;

async function buildReportCard(ctx: Ctx, userId: number, todayKeyRaw: string): Promise<ReportCard> {
  const db = ctx.db<typeof schema>();
  const today = validDayKey(todayKeyRaw);
  const weekStart = addDaysKey(today, -6);
  const user = (await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1))[0];
  const events = await db.select().from(schema.studyEvents)
    .where(eq(schema.studyEvents.userId, userId)).orderBy(desc(schema.studyEvents.id));
  const ats = await db.select().from(schema.attempts)
    .where(eq(schema.attempts.userId, userId)).orderBy(desc(schema.attempts.id));
  const exams = (await db.select().from(schema.examAttempts)
    .where(eq(schema.examAttempts.userId, userId)).orderBy(desc(schema.examAttempts.id)))
    .filter((a) => a.status === "submitted");
  const allQ = await db.select().from(schema.questions);
  const qMap = new Map(allQ.map((q) => [q.id, q]));
  const secOf = (kind: string, from = "") => events
    .filter((e) => e.kind === kind && (!from || e.dayKey >= from))
    .reduce((sum, e) => sum + e.seconds, 0);
  const questionSec = Math.round(ats.reduce((sum, a) => sum + Math.min(a.timeMs, 3600000), 0) / 1000)
    + secOf("question");
  const examSec = exams.reduce((sum, a) => sum + a.timeTakenSec, 0);
  const videoSec = secOf("video");
  const pageSec = secOf("page");
  const lessonSec = secOf("lesson");
  const totalSec = Math.max(pageSec, videoSec + questionSec + examSec + lessonSec);
  const todayQuestionSec = Math.round(
    ats.filter((a) => a.dayKey === today).reduce((sum, a) => sum + Math.min(a.timeMs, 3600000), 0) / 1000);
  const todaySec = Math.max(
    secOf("page", today) - secOf("page", addDaysKey(today, 1)),
    events.filter((e) => e.dayKey === today && e.kind !== "page").reduce((s, e) => s + e.seconds, 0)
      + todayQuestionSec,
  );
  const weekQuestionSec = Math.round(
    ats.filter((a) => a.dayKey >= weekStart).reduce((sum, a) => sum + Math.min(a.timeMs, 3600000), 0) / 1000);
  const weekSec = Math.max(
    secOf("page", weekStart),
    events.filter((e) => e.dayKey >= weekStart && e.kind !== "page").reduce((s, e) => s + e.seconds, 0)
      + weekQuestionSec,
  );
  const settings = await getSettings(ctx);
  const streak = await streakInfo(ctx, userId, today, settings, false);
  const totals = await xpTotals(ctx);
  const xp = totals.get(userId) ?? 0;
  const students = (await db.select().from(schema.users))
    .filter((u) => u.role === "student" && u.isSample === 0);
  const ranked = students
    .map((u) => ({ id: u.id, xp: totals.get(u.id) ?? 0 }))
    .sort((a, b) => b.xp - a.xp);
  const rankIdx = ranked.findIndex((r) => r.id === userId);
  const leagueRow = (await db.select().from(schema.leagueState)
    .where(eq(schema.leagueState.userId, userId)).limit(1))[0];
  const subjMap = new Map<string, { subject: string; total: number; correct: number; seconds: number }>();
  for (const a of ats) {
    const q = qMap.get(a.questionId);
    if (!q) continue;
    const cur = subjMap.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0, seconds: 0 };
    cur.total += 1; cur.correct += a.correct;
    cur.seconds += Math.round(Math.min(a.timeMs, 3600000) / 1000);
    subjMap.set(q.subject, cur);
  }
  for (const e of events) {
    if (!e.subject || e.kind === "page") continue;
    const cur = subjMap.get(e.subject) ?? { subject: e.subject, total: 0, correct: 0, seconds: 0 };
    cur.seconds += e.seconds;
    subjMap.set(e.subject, cur);
  }
  const timeline = [
    ...events.slice(0, 40).map((e) => ({
      id: `ev-${e.id}`, kind: e.kind, label: e.label, subject: e.subject,
      seconds: e.seconds, at: e.createdAt.toISOString(),
    })),
    ...exams.slice(0, 10).map((a) => ({
      id: `exam-${a.id}`, kind: "exam",
      label: `পরীক্ষা: ${a.title} — ${a.score}/${a.totalMarks}`,
      subject: "", seconds: a.timeTakenSec,
      at: (a.submittedAt ?? a.startedAt).toISOString(),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
  const lastEvent = events[0]?.createdAt;
  const lastAttempt = ats[0]?.createdAt;
  const lastActive = [lastEvent, lastAttempt].filter(Boolean)
    .sort((a, b) => (b as Date).getTime() - (a as Date).getTime())[0];
  return {
    userId, name: user?.name ?? "ছাত্র", track: user?.track ?? "",
    todaySec, weekSec, totalSec, videoSec, questionSec, examSec, pageSec,
    attempted: ats.length,
    correctCount: ats.filter((a) => a.correct === 1).length,
    accuracy: ats.length ? Math.round((ats.filter((a) => a.correct === 1).length / ats.length) * 100) : 0,
    examCount: exams.length,
    examAvgPct: exams.length
      ? Math.round(exams.reduce((s, a) => s + (a.totalMarks ? (a.score / a.totalMarks) * 100 : 0), 0) / exams.length)
      : 0,
    streak: streak.streak, longestStreak: streak.longest,
    activeDays: streak.totalPracticeDays,
    xp, level: levelForXp(xp).level,
    leagueName: LEAGUES[leagueRow?.leagueIndex ?? 0]?.name ?? "আয়রন লীগ",
    rank: rankIdx >= 0 ? rankIdx + 1 : null,
    totalStudents: students.length,
    bySubject: [...subjMap.values()]
      .map((s) => ({ ...s, accuracy: s.total ? Math.round((s.correct / s.total) * 100) : 0 }))
      .sort((a, b) => b.seconds - a.seconds || b.total - a.total),
    timeline,
    lastActiveAt: lastActive ? lastActive.toISOString() : null,
  };
}

// Collections exposed in the admin "ডাটাবেস ও MongoDB সিঙ্ক" panel. The app
// database is the live store; each collection exports as JSON ready to import
// into MongoDB once the owner connects it through secure entry.
const COLLECTIONS: { name: string; label: string }[] = [
  { name: "users", label: "ব্যবহারকারী (ছাত্র/অ্যাডমিন)" },
  { name: "questions", label: "প্রশ্ন" },
  { name: "attempts", label: "প্র্যাকটিস উত্তর" },
  { name: "exam_attempts", label: "পরীক্ষার ফলাফল" },
  { name: "exam_mistakes", label: "পরীক্ষার ভুল" },
  { name: "saved_questions", label: "সেভ করা প্রশ্ন" },
  { name: "question_reports", label: "প্রশ্ন রিপোর্ট" },
  { name: "study_events", label: "সময় ট্র্যাকিং (পেজ/ভিডিও/প্রশ্ন)" },
  { name: "xp_events", label: "XP লেজার" },
  { name: "activity_days", label: "স্ট্রিক দিন" },
  { name: "battles", label: "1v1 ব্যাটল" },
  { name: "friendships", label: "বন্ধু" },
  { name: "revision_items", label: "স্মার্ট রিভিশন" },
  { name: "batches", label: "ব্যাচ" },
  { name: "video_channels", label: "ভিডিও চ্যানেল" },
  { name: "channel_videos", label: "ভিডিও ক্লাস" },
  { name: "channel_subscriptions", label: "সাবস্ক্রিপশন" },
  { name: "video_playlists", label: "প্লেলিস্ট" },
  { name: "class_video_comments", label: "ভিডিও কমেন্ট" },
  { name: "video_history", label: "ভিডিও হিস্ট্রি" },
  { name: "lesson_chapters", label: "লেসন অধ্যায়" },
  { name: "lesson_classes", label: "লেসন ক্লাস" },
  { name: "explanation_videos", label: "ব্যাখ্যা ভিডিও" },
  { name: "exam_sets", label: "পরীক্ষার সেট" },
  { name: "exam_templates", label: "পরীক্ষার টেমপ্লেট" },
  { name: "model_tests", label: "মডেল টেস্ট" },
  { name: "model_groups", label: "মডেল গ্রুপ" },
  { name: "admission_calendar", label: "অ্যাডমিশন ক্যালেন্ডার" },
  { name: "tags", label: "ট্যাগ/ট্যাক্সোনমি" },
  { name: "app_settings", label: "অ্যাপ সেটিংস" },
];
async function collectionRows(ctx: Ctx, name: string): Promise<Record<string, unknown>[]> {
  const db = ctx.db<typeof schema>();
  const clean = (rows: Record<string, unknown>[]) => rows.map((r) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === "passwordHash" || k === "password_hash" || k === "token") continue;
      out[k] = v instanceof Date ? v.toISOString() : v;
    }
    return out;
  });
  switch (name) {
    case "users": return clean(await db.select().from(schema.users) as Record<string, unknown>[]);
    case "questions": return clean(await db.select().from(schema.questions) as Record<string, unknown>[]);
    case "attempts": return clean(await db.select().from(schema.attempts) as Record<string, unknown>[]);
    case "exam_attempts": return clean(await db.select().from(schema.examAttempts) as Record<string, unknown>[]);
    case "exam_mistakes": return clean(await db.select().from(schema.examMistakes) as Record<string, unknown>[]);
    case "saved_questions": return clean(await db.select().from(schema.savedQuestions) as Record<string, unknown>[]);
    case "question_reports": return clean(await db.select().from(schema.questionReports) as Record<string, unknown>[]);
    case "study_events": return clean(await db.select().from(schema.studyEvents) as Record<string, unknown>[]);
    case "xp_events": return clean(await db.select().from(schema.xpEvents) as Record<string, unknown>[]);
    case "activity_days": return clean(await db.select().from(schema.activityDays) as Record<string, unknown>[]);
    case "battles": return clean(await db.select().from(schema.battles) as Record<string, unknown>[]);
    case "friendships": return clean(await db.select().from(schema.friendships) as Record<string, unknown>[]);
    case "revision_items": return clean(await db.select().from(schema.revisionItems) as Record<string, unknown>[]);
    case "batches": return clean(await db.select().from(schema.batches) as Record<string, unknown>[]);
    case "video_channels": return clean(await db.select().from(schema.videoChannels) as Record<string, unknown>[]);
    case "channel_videos": return clean(await db.select().from(schema.channelVideos) as Record<string, unknown>[]);
    case "channel_subscriptions": return clean(await db.select().from(schema.channelSubscriptions) as Record<string, unknown>[]);
    case "video_playlists": return clean(await db.select().from(schema.videoPlaylists) as Record<string, unknown>[]);
    case "class_video_comments": return clean(await db.select().from(schema.classVideoComments) as Record<string, unknown>[]);
    case "video_history": return clean(await db.select().from(schema.videoHistory) as Record<string, unknown>[]);
    case "lesson_chapters": return clean(await db.select().from(schema.lessonChapters) as Record<string, unknown>[]);
    case "lesson_classes": return clean(await db.select().from(schema.lessonClasses) as Record<string, unknown>[]);
    case "explanation_videos": return clean(await db.select().from(schema.explanationVideos) as Record<string, unknown>[]);
    case "exam_sets": return clean(await db.select().from(schema.examSets) as Record<string, unknown>[]);
    case "exam_templates": return clean(await db.select().from(schema.examTemplates) as Record<string, unknown>[]);
    case "model_tests": return clean(await db.select().from(schema.modelTests) as Record<string, unknown>[]);
    case "model_groups": return clean(await db.select().from(schema.modelGroups) as Record<string, unknown>[]);
    case "admission_calendar": return clean(await db.select().from(schema.admissionCalendar) as Record<string, unknown>[]);
    case "tags": return clean(await db.select().from(schema.tags) as Record<string, unknown>[]);
    case "app_settings": return clean(await db.select().from(schema.appSettings) as Record<string, unknown>[]);
    default: throw new Error("এই কালেকশনটি পাওয়া যায়নি।");
  }
}


export const Actions = {
  ensureSeedData: defineAction({
    description: "Seeds the non-privileged demo student and 40 labeled sample questions if the database is empty. The first admin is created separately via one-time setup.",
    request: z.object({}),
    response: z.object({ questions: z.number(), users: z.number() }),
    async handler(ctx) {
      await ensureSeed(ctx);
      await ensureVideoSeed(ctx);
      const db = ctx.db<typeof schema>();
      const qs = await db.select().from(schema.questions);
      const us = await db.select().from(schema.users);
      return { questions: qs.length, users: us.length };
    },
  }),

  bootstrap: defineAction({
    description: "Returns the signed-in user for a session token (or null) plus platform counts for the landing page.",
    request: z.object({ token: z.string().max(200).default("") }),
    response: z.object({
      user: userSchema.nullable(),
      hasAdmin: z.boolean(),
      counts: z.object({ questions: z.number(), students: z.number(), attempts: z.number() }),
      site: siteOutSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // Resolve the signed-in user FIRST and independently: a slow/failing
      // seed, count or site lookup must never null out a valid session
      // (the client treated user:null on refresh as "logged out" and
      // dropped the token). Only a truly missing/expired token -> null.
      const userP = args.token
        ? requireUser(ctx, args.token).then(toUser).catch((e: any) => {
            if (/মেয়াদ শেষ|সাইন ইন|অ্যাকাউন্ট পাওয়া যায়নি|বন্ধ করে রেখেছেন/.test(String(e?.message ?? ""))) return null;
            throw e; // transient: let the client keep its token and retry
          })
        : Promise.resolve(null);
      const seedP = ensureSeed(ctx).catch(() => { /* seed retries next load */ });
      const [user, qCount, studentCount, sampleCount, attemptCount, site] = await Promise.all([
        userP,
        seedP.then(() => db.count(schema.questions)).catch(() => 0),
        db.count(schema.users, eq(schema.users.role, "student")).catch(() => 0),
        db.count(schema.users, and(eq(schema.users.role, "student"), eq(schema.users.isSample, 1))).catch(() => 0),
        db.count(schema.attempts).catch(() => 0),
        siteOut(ctx).catch(() => ({ ...DEFAULT_SITE, logoUrl: "" })),
      ]);
      return {
        user,
        hasAdmin: true,
        counts: { questions: qCount, students: Math.max(0, studentCount - sampleCount), attempts: attemptCount },
        site,
      };
    },
  }),

  createFirstAdmin: defineAction({
    description: "Disabled. The single seeded admin account is the only admin; sign in with its username through the normal login.",
    request: z.object({
      name: z.string().trim().min(2).max(80),
      identifier: z.string().trim().min(5).max(120),
      password: z.string().min(8).max(72),
    }),
    response: z.object({ token: z.string(), user: userSchema }),
    async handler() {
      throw new Error("অ্যাডমিন সেটআপ বন্ধ। নিজের ইউজারনেম ও পাসওয়ার্ড দিয়ে সাইন ইন করুন।");
    },
  }),

  signup: defineAction({
    description: "Creates a student account with mobile/email identifier and password, returns a session token.",
    request: z.object({
      name: z.string().trim().min(2).max(80),
      identifier: z.string().trim().min(5).max(120),
      password: z.string().min(4).max(72),
      track: z.enum(TRACKS),
      examYear: z.number().int().min(2024).max(2035).nullable().default(null),
      school: z.string().trim().max(120).default(""),
      district: z.string().trim().max(60).default(""),
    }),
    response: z.object({ token: z.string(), user: userSchema }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const identifier = args.identifier.toLowerCase();
      if (identifier === ADMIN_USERNAME) throw new Error("এই ইউজারনেমটি ব্যবহার করা যাবে না।");
      const existing = await db.select().from(schema.users).where(eq(schema.users.identifier, identifier)).limit(1);
      if (existing.length) throw new Error("এই মোবাইল/ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে। লগইন করুন।");
      const [inserted] = await db.insert(schema.users).values({
        name: args.name, identifier, passwordHash: await hashPassword(identifier, args.password),
        role: "student", track: args.track, examYear: args.examYear,
        school: args.school, district: args.district,
      }).returning();
      if (!inserted) throw new Error("অ্যাকাউন্ট তৈরি করা যায়নি।");
      ctx.invalidateQueries();
      return { token: await newSession(ctx, inserted.id), user: toUser(inserted) };
    },
  }),

  login: defineAction({
    description: "Logs in a student or admin by mobile/email and password, returns a session token.",
    request: z.object({ identifier: z.string().trim().min(3).max(120), password: z.string().min(1).max(72) }),
    response: z.object({ token: z.string(), user: userSchema }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const identifier = args.identifier.toLowerCase();
      const rows = await db.select().from(schema.users).where(eq(schema.users.identifier, identifier)).limit(1);
      const user = rows[0];
      if (!user || user.passwordHash !== (await hashPassword(identifier, args.password))) {
        throw new Error("মোবাইল/ইমেইল বা পাসওয়ার্ড মেলেনি।");
      }
      if (user.role === "student" && user.active === 0) {
        throw new Error("আপনার অ্যাকাউন্টটি অ্যাডমিন বন্ধ করে রেখেছেন। অ্যাডমিনের সঙ্গে যোগাযোগ করুন।");
      }
      return { token: await newSession(ctx, user.id), user: toUser(user) };
    },
  }),

  logout: defineAction({
    description: "Ends the session for the given token.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.sessions).where(eq(schema.sessions.token, args.token));
      return { ok: true };
    },
  }),

  updateProfile: defineAction({
    description: "Updates the signed-in student's name, track, exam year, school/college, and district.",
    request: z.object({
      token: z.string().max(200), name: z.string().trim().min(2).max(80),
      track: z.enum(TRACKS), examYear: z.number().int().min(2024).max(2035).nullable(),
      school: z.string().trim().max(120).default(""),
      district: z.string().trim().max(60).default(""),
    }),
    response: z.object({ user: userSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.users).set({ name: args.name, track: args.track, examYear: args.examYear, school: args.school, district: args.district })
        .where(eq(schema.users.id, user.id));
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, user.id)).limit(1);
      const updated = rows[0];
      if (!updated) throw new Error("প্রোফাইল পাওয়া যায়নি।");
      ctx.invalidateQueries();
      return { user: toUser(updated) };
    },
  }),

  changePassword: defineAction({
    description: "Changes the signed-in user's password after verifying the current one.",
    request: z.object({ token: z.string().max(200), current: z.string().min(1).max(72), next: z.string().min(4).max(72) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (user.passwordHash !== (await hashPassword(user.identifier, args.current))) {
        throw new Error("বর্তমান পাসওয়ার্ড মেলেনি।");
      }
      await ctx.db<typeof schema>().update(schema.users)
        .set({ passwordHash: await hashPassword(user.identifier, args.next) })
        .where(eq(schema.users.id, user.id));
      return { ok: true };
    },
  }),

  listQuestions: defineAction({
    description: "Lists questions with context-aware filters (track, subject, chapter, topic, subtopic, source, exercise type, author, year, difficulty, search). Facets and taxonomy counts are scoped to the current context, so e.g. a Medical context never offers BUET/RUET sources.",
    request: z.object({
      token: z.string().max(200).default(""),
      track: z.string().max(40).default(""), subject: z.string().max(80).default(""),
      chapter: z.string().max(120).default(""), topic: z.string().max(120).default(""),
      subtopic: z.string().max(120).default(""),
      source: z.string().max(80).default(""),
      exerciseType: z.string().max(20).default(""), author: z.string().max(120).default(""),
      year: z.number().int().nullable().default(null), difficulty: z.string().max(20).default(""),
      search: z.string().max(200).default(""), kind: z.string().max(10).default("mcq"),
      limit: z.number().int().min(1).max(500).default(200),
      offset: z.number().int().min(0).max(100000).default(0),
    }),
    response: z.object({
      questions: z.array(questionSchema), total: z.number(), savedIds: z.array(z.number()),
      facets: z.object({
        subjects: z.array(z.string()), chapters: z.array(z.string()), authors: z.array(z.string()),
        sources: z.array(z.string()), years: z.array(z.number()), tracks: z.array(z.string()),
        topics: z.array(z.string()), subtopics: z.array(z.string()),
        subjectCounts: z.array(z.object({ value: z.string(), count: z.number() })),
        sourceCounts: z.array(z.object({ value: z.string(), count: z.number() })),
        yearCounts: z.array(z.object({ value: z.number(), count: z.number() })),
        trackCounts: z.array(z.object({ value: z.string(), count: z.number() })),
        taxonomy: z.array(z.object({
          subject: z.string(), chapter: z.string(), topic: z.string(),
          subtopic: z.string(), count: z.number(),
        })),
      }),
    }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const all = (await db.select().from(schema.questions).orderBy(asc(schema.questions.id))).map(toQuestion);
      const q = args.search.trim().toLowerCase();
      const matches = (item: QuestionOut, skip: string[] = []) =>
        (skip.includes("kind") || !args.kind || args.kind === "all" || item.qtype === args.kind) &&
        (skip.includes("track") || !args.track || item.track === args.track) &&
        (skip.includes("subject") || !args.subject || item.subject === args.subject) &&
        (skip.includes("chapter") || !args.chapter || item.chapter === args.chapter) &&
        (skip.includes("topic") || !args.topic || item.topic === args.topic) &&
        (skip.includes("subtopic") || !args.subtopic || item.subtopic === args.subtopic) &&
        (skip.includes("source") || !args.source || sourceHit(item.sources, args.source)) &&
        (skip.includes("exerciseType") || !args.exerciseType || item.exerciseType === args.exerciseType) &&
        (skip.includes("author") || !args.author || item.author === args.author) &&
        (skip.includes("year") || args.year == null || item.year === args.year) &&
        (skip.includes("difficulty") || !args.difficulty || item.difficulty === args.difficulty) &&
        (skip.includes("search") || !q || item.text.toLowerCase().includes(q) ||
          item.options.some((o) => o.toLowerCase().includes(q)) ||
          item.chapter.toLowerCase().includes(q) || item.topic.toLowerCase().includes(q) ||
          item.subtopic.toLowerCase().includes(q));
      // Context rows: everything except the facet's own dimension, so the
      // options offered always belong to the selected context.
      const contextFor = (dim: string) => all.filter((item) => matches(item, [dim, "search"]));
      const uniq = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
      const counts = (vals: string[]) => {
        const m = new Map<string, number>();
        for (const v of vals.filter(Boolean)) m.set(v, (m.get(v) ?? 0) + 1);
        return [...m.entries()].map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "bn"));
      };
      const taxMap = new Map<string, { subject: string; chapter: string; topic: string; subtopic: string; count: number }>();
      for (const item of all.filter((item) => matches(item, ["chapter", "topic", "subtopic", "search"]))) {
        if (item.qtype !== "mcq") continue;
        const key = `${item.subject}|${item.chapter}|${item.topic}|${item.subtopic}`;
        const cur = taxMap.get(key) ?? {
          subject: item.subject, chapter: item.chapter,
          topic: item.topic || item.chapter, subtopic: item.subtopic, count: 0,
        };
        cur.count += 1;
        taxMap.set(key, cur);
      }
      const facets = {
        subjects: uniq(contextFor("subject").map((x) => x.subject)),
        chapters: uniq(contextFor("chapter").map((x) => x.chapter)),
        topics: uniq(contextFor("topic").map((x) => x.topic)),
        subtopics: uniq(contextFor("subtopic").map((x) => x.subtopic)),
        authors: uniq(contextFor("author").map((x) => x.author)),
        // Source options are fully scoped to the current context: with
        // Medical selected, only medical sources are offered (never BUET).
        sources: uniq(all.filter((x) => matches(x, ["search"])).flatMap((x) => x.sources)),
        years: [...new Set(contextFor("year").map((x) => x.year).filter((y): y is number => y != null))].sort((a, b) => b - a),
        tracks: uniq(contextFor("track").map((x) => x.track)),
        subjectCounts: counts(contextFor("subject").map((x) => x.subject)),
        sourceCounts: counts(all.filter((x) => matches(x, ["search"])).flatMap((x) => x.sources)),
        yearCounts: (() => {
          const m = new Map<number, number>();
          for (const x of contextFor("year")) if (x.year != null) m.set(x.year, (m.get(x.year) ?? 0) + 1);
          return [...m.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.value - a.value);
        })(),
        trackCounts: counts(contextFor("track").map((x) => x.track)),
        taxonomy: [...taxMap.values()].sort((a, b) =>
          a.subject.localeCompare(b.subject, "bn") || a.chapter.localeCompare(b.chapter, "bn") ||
          a.topic.localeCompare(b.topic, "bn") || a.subtopic.localeCompare(b.subtopic, "bn")),
      };
      const filtered = all.filter((item) => matches(item));
      let savedIds: number[] = [];
      if (args.token) {
        try {
          const user = await requireUser(ctx, args.token);
          const saved = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, user.id));
          savedIds = saved.map((s) => s.questionId);
        } catch { savedIds = []; }
      }
      return {
        questions: filtered.slice(args.offset, args.offset + args.limit),
        total: filtered.length, savedIds, facets,
      };
    },
  }),

  poolQuestions: defineAction({
    description: "Returns the exact questions of an exam pool/set/model test (প্রশ্ন দেখো): fixed set questions in order, or the template/model pool questions, with scoped subject/topic/subtopic/source/year counts.",
    request: z.object({
      token: z.string().max(200).default(""),
      kind: z.enum(["model", "template", "set", "custom"]).default("custom"),
      refId: z.number().int().positive().nullable().default(null),
      sources: z.array(z.string().max(80)).max(12).default([]),
      subjects: z.array(z.string().max(80)).max(12).default([]),
      chapters: z.array(z.string().max(120)).max(20).default([]),
      topics: z.array(z.string().max(120)).max(20).default([]),
      subtopics: z.array(z.string().max(120)).max(20).default([]),
      exerciseType: z.string().max(20).default(""),
      author: z.string().max(120).default(""),
      track: z.string().max(40).default(""),
      year: z.number().int().nullable().default(null),
      difficulty: z.string().max(20).default(""),
      subject: z.string().max(80).default(""),
      limit: z.number().int().min(1).max(600).default(300),
    }),
    response: z.object({
      title: z.string(), total: z.number(), examQuestionCount: z.number(),
      questions: z.array(questionSchema), savedIds: z.array(z.number()),
      subjectCounts: z.array(z.object({ value: z.string(), count: z.number() })),
      topicCounts: z.array(z.object({ subject: z.string(), chapter: z.string(), topic: z.string(), subtopic: z.string(), count: z.number() })),
      sourceCounts: z.array(z.object({ value: z.string(), count: z.number() })),
      yearCounts: z.array(z.object({ value: z.number(), count: z.number() })),
    }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      await ensureExamSeed(ctx);
      const db = ctx.db<typeof schema>();
      const all = await db.select().from(schema.questions).orderBy(asc(schema.questions.id));
      let title = "প্রশ্নের পুল";
      let examQuestionCount = 0;
      let pool: QuestionRow[] = [];
      if (args.kind === "set" && args.refId) {
        const set = (await db.select().from(schema.examSets).where(eq(schema.examSets.id, args.refId)).limit(1))[0];
        if (!set) throw new Error("সেটটি পাওয়া যায়নি।");
        title = set.name;
        const byId = new Map(all.map((q) => [q.id, q]));
        pool = parseIds(set.questionIds).map((id) => byId.get(id)).filter((q): q is QuestionRow => Boolean(q));
        examQuestionCount = pool.length;
      } else {
        let rules: PoolRules = {
          sources: args.sources, subjects: args.subjects, chapters: args.chapters,
          topics: args.topics, subtopics: args.subtopics,
          exerciseType: args.exerciseType, author: args.author, track: args.track,
          year: args.year, difficulty: args.difficulty,
        };
        if (args.kind === "template" && args.refId) {
          const t = (await db.select().from(schema.examTemplates).where(eq(schema.examTemplates.id, args.refId)).limit(1))[0];
          if (!t) throw new Error("টেমপ্লেটটি পাওয়া যায়নি।");
          title = t.name;
          examQuestionCount = t.questionCount;
          rules = templateRules(t);
        } else if (args.kind === "model" && args.refId) {
          const m = (await db.select().from(schema.modelTests).where(eq(schema.modelTests.id, args.refId)).limit(1))[0];
          if (!m) throw new Error("মডেল টেস্টটি পাওয়া যায়নি।");
          title = m.name;
          if (m.setId) {
            const set = (await db.select().from(schema.examSets).where(eq(schema.examSets.id, m.setId)).limit(1))[0];
            if (set) {
              const byId = new Map(all.map((q) => [q.id, q]));
              pool = parseIds(set.questionIds).map((id) => byId.get(id)).filter((q): q is QuestionRow => Boolean(q));
              examQuestionCount = pool.length;
            }
          } else if (m.templateId) {
            const t = (await db.select().from(schema.examTemplates).where(eq(schema.examTemplates.id, m.templateId)).limit(1))[0];
            if (t) { rules = templateRules(t); examQuestionCount = t.questionCount; }
          }
        }
        if (pool.length === 0) {
          if (args.subject && rules.subjects.length === 0) rules.subjects = [args.subject];
          pool = poolQuestions(all, rules);
        }
      }
      const countBy = (vals: string[]) => {
        const m = new Map<string, number>();
        for (const v of vals.filter(Boolean)) m.set(v, (m.get(v) ?? 0) + 1);
        return [...m.entries()].map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "bn"));
      };
      const taxMap = new Map<string, { subject: string; chapter: string; topic: string; subtopic: string; count: number }>();
      for (const q of pool) {
        const key = `${q.subject}|${q.chapter}|${q.topic}|${q.subtopic}`;
        const cur = taxMap.get(key) ?? {
          subject: q.subject, chapter: q.chapter,
          topic: q.topic || q.chapter, subtopic: q.subtopic, count: 0,
        };
        cur.count += 1;
        taxMap.set(key, cur);
      }
      const yearMap = new Map<number, number>();
      for (const q of pool) if (q.year != null) yearMap.set(q.year, (yearMap.get(q.year) ?? 0) + 1);
      let savedIds: number[] = [];
      if (args.token) {
        try {
          const user = await requireUser(ctx, args.token);
          const saved = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, user.id));
          savedIds = saved.map((s) => s.questionId);
        } catch { savedIds = []; }
      }
      return {
        title, total: pool.length,
        examQuestionCount: examQuestionCount || Math.min(pool.length, args.limit),
        questions: pool.slice(0, args.limit).map(toQuestion),
        savedIds,
        subjectCounts: countBy(pool.map((q) => q.subject)),
        topicCounts: [...taxMap.values()].sort((a, b) =>
          a.subject.localeCompare(b.subject, "bn") || a.topic.localeCompare(b.topic, "bn")),
        sourceCounts: countBy(pool.flatMap((q) => parseArr(q.sources))),
        yearCounts: [...yearMap.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.value - a.value),
      };
    },
  }),

  recordAttempt: defineAction({
    description: "Records a practice attempt, awards XP (anti-farming + daily cap), marks streak activity, queues mistakes for smart revision, and returns correctness with XP earned.",
    request: z.object({
      token: z.string().max(200), questionId: z.number().int().positive(),
      chosenIndex: z.number().int().min(0).max(3), timeMs: z.number().int().min(0).max(3600000).default(0),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      correct: z.boolean(), correctIndex: z.number(), explanation: z.string(),
      videoId: z.string().nullable(), xpEarned: z.number(), xpCapped: z.boolean(),
      leveledUp: z.boolean(), newLevel: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.questions).where(eq(schema.questions.id, args.questionId)).limit(1);
      const question = rows[0];
      if (!question) throw new Error("প্রশ্নটি পাওয়া যায়নি।");
      const correct = args.chosenIndex === question.correctIndex;
      const dayKey = validDayKey(args.dayKey);
      await db.insert(schema.attempts).values({
        userId: user.id, questionId: question.id, chosenIndex: args.chosenIndex,
        correct: correct ? 1 : 0, mode: "practice", timeMs: args.timeMs, dayKey,
      });
      const settings = await getSettings(ctx);
      const xpRes = await awardXp(
        ctx, user.id,
        correct ? settings.practiceCorrectXp : settings.practiceWrongXp,
        "practice", `practice:q${question.id}`, dayKey, { oncePerDay: true },
      );
      await markActivity(ctx, user.id, dayKey, "practice");
      await syncRevision(ctx, user.id, dayKey);
      if (correct) {
        // Correct re-practice marks the exam mistake resolved (history kept).
        await db.update(schema.examMistakes)
          .set({ resolved: 1, resolvedAt: new Date() })
          .where(and(
            eq(schema.examMistakes.userId, user.id),
            eq(schema.examMistakes.questionId, question.id),
            eq(schema.examMistakes.resolved, 0),
          ));
      }
      ctx.invalidateQueries();
      return {
        correct, correctIndex: question.correctIndex, explanation: question.explanation,
        videoId: question.videoId, xpEarned: xpRes.granted, xpCapped: xpRes.capped,
        leveledUp: xpRes.leveledUp, newLevel: xpRes.newLevel,
      };
    },
  }),

  toggleSave: defineAction({
    description: "Saves or unsaves a question in the signed-in student's personal account.",
    request: z.object({ token: z.string().max(200), questionId: z.number().int().positive() }),
    response: z.object({ saved: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.savedQuestions)
        .where(and(eq(schema.savedQuestions.userId, user.id), eq(schema.savedQuestions.questionId, args.questionId))).limit(1);
      if (existing.length) {
        await db.delete(schema.savedQuestions)
          .where(and(eq(schema.savedQuestions.userId, user.id), eq(schema.savedQuestions.questionId, args.questionId)));
        ctx.invalidateQueries();
        return { saved: false };
      }
      await db.insert(schema.savedQuestions).values({ userId: user.id, questionId: args.questionId });
      await syncRevision(ctx, user.id, dateKeyOf(new Date()));
      ctx.invalidateQueries();
      return { saved: true };
    },
  }),

  myData: defineAction({
    description: "Returns the student's practice stats, streak/XP, subject and chapter accuracy, practice mistakes, saved questions, and recent history.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      stats: z.object({
        attempted: z.number(), correctCount: z.number(), accuracy: z.number(),
        xp: z.number(), level: z.number(), streak: z.number(),
        todayCount: z.number(), todayCorrect: z.number(), savedCount: z.number(), mistakeCount: z.number(),
      }),
      bySubject: z.array(z.object({ subject: z.string(), total: z.number(), correct: z.number() })),
      byChapter: z.array(z.object({ subject: z.string(), chapter: z.string(), total: z.number(), correct: z.number() })),
      dailyPoints: z.array(z.object({ dayKey: z.string(), points: z.number(), count: z.number() })),
      weekActivity: z.array(z.boolean()),
      weakest: z.object({ subject: z.string(), chapter: z.string(), total: z.number(), correct: z.number() }).nullable(),
      mistakes: z.array(questionSchema),
      examMistakes: z.array(questionSchema),
      saved: z.array(questionSchema),
      savedIds: z.array(z.number()),
      recent: z.array(z.object({
        id: z.number(), questionId: z.number(), text: z.string(), subject: z.string(), chapter: z.string(),
        topic: z.string(), subtopic: z.string(),
        chosenIndex: z.number(), correctIndex: z.number(), correct: z.boolean(), createdAt: z.string(),
        chosenText: z.string(), correctText: z.string(), timeMs: z.number(),
      })),
      recentExams: z.array(examAttemptSummarySchema),
      examCount: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const myAttempts = await db.select().from(schema.attempts)
        .where(eq(schema.attempts.userId, user.id)).orderBy(desc(schema.attempts.id));
      const savedRows = await db.select().from(schema.savedQuestions)
        .where(eq(schema.savedQuestions.userId, user.id)).orderBy(desc(schema.savedQuestions.createdAt));
      const attempted = myAttempts.length;
      const correctCount = myAttempts.filter((a) => a.correct === 1).length;
      await ensureBatch2(ctx);
      const settings = await getSettings(ctx);
      const xp = (await xpTotals(ctx)).get(user.id) ?? 0;
      const streak = (await streakInfo(ctx, user.id, args.todayKey, settings)).streak;
      const today = myAttempts.filter((a) => a.dayKey === args.todayKey);
      const subjMap = new Map<string, { subject: string; total: number; correct: number }>();
      const chapMap = new Map<string, { subject: string; chapter: string; total: number; correct: number }>();
      for (const a of myAttempts) {
        const q = qMap.get(a.questionId);
        if (!q) continue;
        const s = subjMap.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0 };
        s.total += 1; s.correct += a.correct; subjMap.set(q.subject, s);
        const key = `${q.subject}|${q.chapter}`;
        const c = chapMap.get(key) ?? { subject: q.subject, chapter: q.chapter, total: 0, correct: 0 };
        c.total += 1; c.correct += a.correct; chapMap.set(key, c);
      }
      const weakest = [...chapMap.values()].filter((c) => c.total >= 1 && c.correct < c.total)
        .sort((a, b) => (a.correct / a.total) - (b.correct / b.total) || b.total - a.total)[0] ?? null;
      // mistakes: latest attempt per question (per mode) is wrong.
      // Practice mistakes and exam mistakes are separate sections.
      const latestByMode = (mode: string) => {
        const latest = new Map<number, (typeof myAttempts)[number]>();
        for (const a of myAttempts) {
          if (a.mode !== mode) continue;
          if (!latest.has(a.questionId)) latest.set(a.questionId, a);
        }
        return [...latest.values()].filter((a) => a.correct === 0)
          .map((a) => qMap.get(a.questionId)).filter((q): q is QuestionRow => Boolean(q)).map(toQuestion);
      };
      const mistakes = latestByMode("practice");
      const examMistakeRows = await db.select().from(schema.examMistakes)
        .where(and(eq(schema.examMistakes.userId, user.id), eq(schema.examMistakes.resolved, 0)))
        .orderBy(desc(schema.examMistakes.id));
      const examMistakes = examMistakeRows
        .map((r) => qMap.get(r.questionId))
        .filter((q): q is QuestionRow => Boolean(q)).map(toQuestion);
      const myExamAttempts = (await db.select().from(schema.examAttempts)
        .where(eq(schema.examAttempts.userId, user.id)).orderBy(desc(schema.examAttempts.id)))
        .filter((a) => a.status === "submitted");
      // daily points for the last 7 days ending todayKey, and Sat–Fri week activity
      const fmtDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const dailyPoints: { dayKey: string; points: number; count: number }[] = [];
      const weekActivity: boolean[] = [false, false, false, false, false, false, false];
      if (args.todayKey) {
        const today = new Date(`${args.todayKey}T00:00:00`);
        const myXpRows = await db.select().from(schema.xpEvents).where(eq(schema.xpEvents.userId, user.id));
        for (let i = 6; i >= 0; i--) {
          const d = new Date(today); d.setDate(d.getDate() - i);
          const key = fmtDay(d);
          const dayAttempts = myAttempts.filter((a) => a.dayKey === key);
          dailyPoints.push({
            dayKey: key, count: dayAttempts.length,
            points: myXpRows.filter((r) => r.dayKey === key).reduce((sum, r) => sum + r.amount, 0),
          });
        }
        const actRows = await db.select().from(schema.activityDays).where(eq(schema.activityDays.userId, user.id));
        const daySet = new Set(actRows.map((a) => a.dayKey));
        const saturday = new Date(today);
        saturday.setDate(saturday.getDate() - ((today.getDay() + 1) % 7));
        for (let i = 0; i < 7; i++) {
          const d = new Date(saturday); d.setDate(d.getDate() + i);
          weekActivity[i] = daySet.has(fmtDay(d));
        }
      }
      const saved = savedRows.map((s) => qMap.get(s.questionId)).filter((q): q is QuestionRow => Boolean(q)).map(toQuestion);
      return {
        stats: {
          attempted, correctCount,
          accuracy: attempted ? Math.round((correctCount / attempted) * 100) : 0,
          xp, level: levelForXp(xp).level, streak,
          todayCount: today.length, todayCorrect: today.filter((a) => a.correct === 1).length,
          savedCount: saved.length, mistakeCount: mistakes.length,
        },
        bySubject: [...subjMap.values()].sort((a, b) => b.total - a.total),
        byChapter: [...chapMap.values()].sort((a, b) => b.total - a.total),
        dailyPoints, weekActivity,
        weakest,
        mistakes, examMistakes, saved,
        savedIds: savedRows.map((s) => s.questionId),
        recentExams: myExamAttempts.slice(0, 10).map(toAttemptSummary),
        examCount: myExamAttempts.length,
        recent: myAttempts.slice(0, 30).map((a) => {
          const q = qMap.get(a.questionId);
          const opts = q ? parseArr(q.options) : [];
          return {
            id: a.id, questionId: a.questionId, text: q?.text ?? "(মুছে ফেলা প্রশ্ন)",
            subject: q?.subject ?? "", chapter: q?.chapter ?? "",
            topic: q?.topic ?? "", subtopic: q?.subtopic ?? "",
            chosenIndex: a.chosenIndex, correctIndex: q?.correctIndex ?? -1,
            correct: a.correct === 1, createdAt: a.createdAt.toISOString(),
            chosenText: opts[a.chosenIndex] ?? "",
            correctText: q ? (opts[q.correctIndex] ?? "") : "",
            timeMs: a.timeMs,
          };
        }),
      };
    },
  }),

  leaderboard: defineAction({
    description: "Returns students ranked by total XP from the XP ledger (sample students excluded), with league, level, weekly XP, and the signed-in student's rank.",
    request: z.object({ token: z.string().max(200).default("") }),
    response: z.object({
      entries: z.array(z.object({
        rank: z.number(), userId: z.number(), name: z.string(), track: z.string(),
        xp: z.number(), weeklyXp: z.number(), level: z.number(),
        leagueIndex: z.number(), leagueName: z.string(),
        attempted: z.number(), accuracy: z.number(), isMe: z.boolean(),
      })),
      myRank: z.number().nullable(), myXp: z.number(),
    }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const us = (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0);
      const ats = await db.select().from(schema.attempts);
      const totals = await xpTotals(ctx);
      const xpRows = await db.select().from(schema.xpEvents);
      const weekStart = weekStartKey(dateKeyOf(new Date()));
      const weekEnd = addDaysKey(weekStart, 6);
      const leagueRows = await db.select().from(schema.leagueState);
      const leagueMap = new Map(leagueRows.map((r) => [r.userId, r.leagueIndex]));
      let meId: number | null = null;
      if (args.token) {
        try { meId = (await requireUser(ctx, args.token)).id; } catch { meId = null; }
      }
      const scored = us.map((u) => {
        const mine = ats.filter((a) => a.userId === u.id);
        const correct = mine.filter((a) => a.correct === 1).length;
        const xp = totals.get(u.id) ?? 0;
        const leagueIndex = leagueMap.get(u.id) ?? leagueIndexForXp(xp);
        return {
          userId: u.id, name: u.name, track: u.track, xp,
          weeklyXp: xpRows.filter((r) => r.userId === u.id && r.dayKey >= weekStart && r.dayKey <= weekEnd)
            .reduce((sum, r) => sum + r.amount, 0),
          level: levelForXp(xp).level, leagueIndex,
          leagueName: LEAGUES[leagueIndex]?.name ?? "আয়রন লীগ",
          attempted: mine.length,
          accuracy: mine.length ? Math.round((correct / mine.length) * 100) : 0,
          isMe: u.id === meId,
        };
      }).sort((a, b) => b.xp - a.xp || b.accuracy - a.accuracy);
      const entries = scored.map((s, i) => ({ rank: i + 1, ...s }));
      const mine = entries.find((e) => e.isMe);
      return { entries: entries.slice(0, 50), myRank: mine?.rank ?? null, myXp: mine?.xp ?? 0 };
    },
  }),

  reportQuestion: defineAction({
    description: "Reports a question with a preset reason category plus the student's own note; stored under that question in the admin reports inbox with pending/resolved status.",
    request: z.object({
      token: z.string().max(200), questionId: z.number().int().positive(),
      reason: z.string().trim().min(1).max(120).default("অন্যান্য"),
      note: z.string().max(1000).default(""),
    }),
    response: z.object({ ok: z.boolean(), alreadyReported: z.boolean(), status: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.questionReports)
        .where(and(eq(schema.questionReports.userId, user.id), eq(schema.questionReports.questionId, args.questionId)))
        .orderBy(desc(schema.questionReports.id)).limit(1))[0];
      if (existing && existing.status === "pending") {
        await db.update(schema.questionReports)
          .set({ reason: args.reason, note: args.note })
          .where(eq(schema.questionReports.id, existing.id));
        ctx.invalidateQueries();
        return { ok: true, alreadyReported: true, status: "pending" };
      }
      await db.insert(schema.questionReports).values({
        userId: user.id, questionId: args.questionId,
        reason: args.reason, note: args.note, status: "pending",
      });
      ctx.invalidateQueries();
      return { ok: true, alreadyReported: false, status: "pending" };
    },
  }),

  adminOverview: defineAction({
    description: "Admin only: platform stats, student list with attempts/accuracy, tag lists, and all questions for management.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      stats: z.object({ questions: z.number(), students: z.number(), attempts: z.number(), sampleQuestions: z.number() }),
      students: z.array(z.object({
        id: z.number(), name: z.string(), identifier: z.string(), track: z.string(),
        examYear: z.number().nullable(), attempts: z.number(), accuracy: z.number(), createdAt: z.string(),
        active: z.boolean(), batchId: z.number().nullable(), school: z.string(), district: z.string(),
      })),
      tags: z.array(z.object({ id: z.number(), kind: z.string(), value: z.string() })),
      questions: z.array(questionSchema),
      reports: z.array(z.object({
        id: z.number(), questionId: z.number(), questionText: z.string(),
        reporterName: z.string(), reporterId: z.number(), reason: z.string(),
        note: z.string(), status: z.string(), adminReply: z.string(), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [qs, us, ats, tagRows, reportRows] = await Promise.all([
        db.select().from(schema.questions).orderBy(desc(schema.questions.id)),
        db.select().from(schema.users).orderBy(asc(schema.users.id)),
        db.select().from(schema.attempts),
        db.select().from(schema.tags).orderBy(asc(schema.tags.kind), asc(schema.tags.value)),
        db.select().from(schema.questionReports).orderBy(desc(schema.questionReports.id)),
      ]);
      const qText = new Map(qs.map((q) => [q.id, q.text]));
      const uName = new Map(us.map((u) => [u.id, u.name]));
      return {
        stats: {
          questions: qs.length, students: us.filter((u) => u.role === "student").length,
          attempts: ats.length, sampleQuestions: qs.filter((q) => q.isSample === 1).length,
        },
        students: us.filter((u) => u.role === "student").map((u) => {
          const mine = ats.filter((a) => a.userId === u.id);
          return {
            id: u.id, name: u.name, identifier: u.identifier, track: u.track, examYear: u.examYear,
            attempts: mine.length,
            accuracy: mine.length ? Math.round((mine.filter((a) => a.correct === 1).length / mine.length) * 100) : 0,
            createdAt: u.createdAt.toISOString(),
            active: u.active !== 0, batchId: u.batchId, school: u.school, district: u.district,
          };
        }),
        tags: tagRows,
        questions: qs.map(toQuestion),
        reports: reportRows.map((r) => ({
          id: r.id, questionId: r.questionId, questionText: qText.get(r.questionId) ?? "(মুছে ফেলা প্রশ্ন)",
          reporterName: uName.get(r.userId) ?? "অজানা", reporterId: r.userId, reason: r.reason,
          note: r.note, status: r.status, adminReply: r.adminReply,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  upsertQuestion: defineAction({
    description: "Admin only: adds a new question or edits an existing one with all tags and optional explanation video.",
    request: z.object({ token: z.string().max(200), question: questionInput }),
    response: z.object({ question: questionSchema }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const q = args.question;
      const values = {
        text: q.text, options: JSON.stringify(q.options), correctIndex: q.correctIndex,
        explanation: q.explanation, videoId: extractVideoId(q.video),
        sources: JSON.stringify(q.sources), exerciseType: q.exerciseType, author: q.author.trim(),
        subject: q.subject, chapter: q.chapter.trim(), topic: q.topic.trim(),
        subtopic: q.subtopic.trim(), tags: JSON.stringify(q.tags), paper: q.paper, year: q.year,
        difficulty: q.difficulty, track: q.track, isSample: 0,
        stimulus: q.stimulus, qtype: q.qtype, parts: JSON.stringify(q.parts),
        bookId: q.bookId ?? 0, bookPage: q.bookPage ?? 0, bookQuote: (q.bookQuote ?? "").trim(),
      };
      let row: QuestionRow | undefined;
      if (q.id) {
        await db.update(schema.questions).set(values).where(eq(schema.questions.id, q.id));
        row = (await db.select().from(schema.questions).where(eq(schema.questions.id, q.id)).limit(1))[0];
      } else {
        row = (await db.insert(schema.questions).values(values).returning())[0];
      }
      if (!row) throw new Error("প্রশ্ন সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { question: toQuestion(row) };
    },
  }),

  deleteQuestion: defineAction({
    description: "Admin only: deletes a question and its saved marks.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.savedQuestions).where(eq(schema.savedQuestions.questionId, args.id));
      await db.delete(schema.questions).where(eq(schema.questions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  bulkImport: defineAction({
    description: "Admin only: bulk-imports questions from pasted JSON array or tab/pipe separated lines; returns imported count and per-line errors.",
    request: z.object({ token: z.string().max(200), text: z.string().min(1).max(200000) }),
    response: z.object({ imported: z.number(), errors: z.array(z.string()) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const errors: string[] = [];
      type Row = typeof schema.questions.$inferInsert;
      const rows: Row[] = [];
      const pushRow = (r: {
        text?: unknown; options?: unknown; correctIndex?: unknown; correct?: unknown;
        explanation?: unknown; video?: unknown; sources?: unknown; exerciseType?: unknown;
        author?: unknown; subject?: unknown; chapter?: unknown; year?: unknown;
        difficulty?: unknown; track?: unknown;
        topic?: unknown; subtopic?: unknown;
        bookId?: unknown; bookPage?: unknown; bookQuote?: unknown;
        book_id?: unknown; book_page?: unknown; book_quote?: unknown;
      }, label: string) => {
        const text = String(r.text ?? "").trim();
        const options = Array.isArray(r.options) ? r.options.map((o) => String(o).trim()) : [];
        let correctIndex = typeof r.correctIndex === "number" ? r.correctIndex : -1;
        if (correctIndex < 0 && r.correct != null) {
          const c = String(r.correct).trim();
          if (/^[1-4]$/.test(c)) correctIndex = Number(c) - 1;
          else if (/^[কখগঘ]$/.test(c)) correctIndex = "কখগঘ".indexOf(c);
          else if (/^[a-dA-D]$/.test(c)) correctIndex = c.toLowerCase().charCodeAt(0) - 97;
        }
        const subject = String(r.subject ?? "").trim();
        if (!text || options.length !== 4 || options.some((o) => !o) || correctIndex < 0 || correctIndex > 3 || !subject) {
          errors.push(`${label}: প্রশ্ন, ৪টি অপশন, সঠিক উত্তর (1-4) ও বিষয় আবশ্যক`);
          return;
        }
        const sources = Array.isArray(r.sources) ? r.sources.map(String) : String(r.sources ?? "").split(",").map((s) => s.trim()).filter(Boolean);
        const exerciseType = ["book", "author", "direct"].includes(String(r.exerciseType)) ? String(r.exerciseType) : "direct";
        const difficulty = ["easy", "medium", "hard"].includes(String(r.difficulty)) ? String(r.difficulty) : "medium";
        const track = (TRACKS as readonly string[]).includes(String(r.track)) ? String(r.track) : "HSC";
        const yearNum = Number(r.year);
        const bookIdNum = Number(r.bookId ?? r.book_id);
        const bookPageNum = Number(r.bookPage ?? r.book_page);
        rows.push({
          text, options: JSON.stringify(options), correctIndex,
          explanation: String(r.explanation ?? ""), videoId: extractVideoId(String(r.video ?? "")),
          sources: JSON.stringify(sources), exerciseType, author: String(r.author ?? "").trim(),
          subject, chapter: String(r.chapter ?? "").trim(),
          topic: String(r.topic ?? "").trim(), subtopic: String(r.subtopic ?? "").trim(),
          year: Number.isFinite(yearNum) && yearNum >= 1990 && yearNum <= 2100 ? Math.trunc(yearNum) : null,
          difficulty, track, isSample: 0,
          bookId: Number.isFinite(bookIdNum) && bookIdNum > 0 ? Math.trunc(bookIdNum) : 0,
          bookPage: Number.isFinite(bookPageNum) && bookPageNum > 0 ? Math.trunc(bookPageNum) : 0,
          bookQuote: String(r.bookQuote ?? r.book_quote ?? "").trim().slice(0, 2000),
        });
      };
      const trimmed = args.text.trim();
      if (trimmed.startsWith("[")) {
        try {
          const parsed = JSON.parse(trimmed) as unknown;
          if (!Array.isArray(parsed)) throw new Error("not array");
          parsed.forEach((item, i) => pushRow((item ?? {}) as Record<string, unknown>, `JSON ${i + 1} নম্বর`));
        } catch {
          errors.push("JSON পড়া যায়নি। ফরম্যাট ঠিক আছে কিনা দেখুন।");
        }
      } else {
        const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
        lines.forEach((line, i) => {
          const delim = line.includes("\t") ? "\t" : "|";
          const p = line.split(delim).map((s) => s.trim());
          pushRow({
            text: p[0], options: [p[1], p[2], p[3], p[4]], correct: p[5],
            explanation: p[6] ?? "", subject: p[7] ?? "", chapter: p[8] ?? "", track: p[9] ?? "HSC",
            sources: p[10] ?? "", exerciseType: p[11] ?? "direct", author: p[12] ?? "",
            year: p[13] ?? "", difficulty: p[14] ?? "medium", video: p[15] ?? "",
          }, `${i + 1} নম্বর লাইন`);
        });
      }
      if (rows.length) await db.insert(schema.questions).values(rows);
      ctx.invalidateQueries();
      return { imported: rows.length, errors: errors.slice(0, 20) };
    },
  }),

  addTag: defineAction({
    description: "Admin only: adds a tag value (source, author, subject, or chapter) for use in question forms and filters.",
    request: z.object({ token: z.string().max(200), kind: z.enum(["source", "author", "subject", "chapter"]), value: z.string().trim().min(1).max(120) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.tags)
        .where(and(eq(schema.tags.kind, args.kind), eq(schema.tags.value, args.value))).limit(1);
      if (!existing.length) await db.insert(schema.tags).values({ kind: args.kind, value: args.value });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteTag: defineAction({
    description: "Admin only: removes a tag value from the managed lists (existing questions keep their tags).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.tags).where(eq(schema.tags.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- Phase 2: exam engine actions ----
  examCatalog: defineAction({
    description: "Returns exam templates, fixed sets, model tests (with pool sizes and real participant counts), the student's in-progress attempt, recent exam history, and facets for the custom exam builder.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      templates: z.array(examTemplateSchema),
      sets: z.array(examSetSchema),
      modelTests: z.array(modelTestSchema),
      inProgress: examAttemptSummarySchema.nullable(),
      myAttempts: z.array(examAttemptSummarySchema),
      facets: z.object({
        subjects: z.array(z.string()), chapters: z.array(z.string()),
        sources: z.array(z.string()), authors: z.array(z.string()), tracks: z.array(z.string()),
      }),
    }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      await ensureExamSeed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const allQ = await db.select().from(schema.questions);
      const attempts = await db.select().from(schema.examAttempts);
      const allUsers = await db.select().from(schema.users);
      const templateRows = (await db.select().from(schema.examTemplates).orderBy(asc(schema.examTemplates.id)))
        .filter((t) => t.active === 1 || user.role === "admin");
      const setRows = (await db.select().from(schema.examSets).orderBy(asc(schema.examSets.id)))
        .filter((s) => s.active === 1 || user.role === "admin");
      const modelRows = (await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id)))
        .filter((m) => m.active === 1 || user.role === "admin");
      const uniq = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
      const mine = attempts.filter((a) => a.userId === user.id).sort((a, b) => b.id - a.id);
      const inProgress = mine.find((a) => a.status === "in_progress") ?? null;
      return {
        templates: templateRows.map((t) => ({
          id: t.id, name: t.name, description: t.description,
          poolSources: parseArr(t.poolSources), poolSubjects: parseArr(t.poolSubjects),
          poolChapters: parseArr(t.poolChapters), exerciseType: t.exerciseType,
          author: t.author, track: t.track, questionCount: t.questionCount,
          poolSize: poolQuestions(allQ, templateRules(t)).length,
          minutes: t.minutes, marksPerQuestion: t.marksPerQuestion, negativeMark: t.negativeMark,
          isSample: t.isSample === 1, active: t.active === 1,
          participants: participantsOf(attempts, "template", t.id),
        })),
        sets: setRows.map((s) => ({
          id: s.id, name: s.name, kind: s.kind, subject: s.subject, board: s.board, year: s.year,
          questionIds: parseIds(s.questionIds), questionCount: parseIds(s.questionIds).length,
          minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark,
          isSample: s.isSample === 1, active: s.active === 1,
          participants: participantsOf(attempts, "set", s.id),
        })),
        modelTests: modelRows.map((m) => {
          const tpl = m.templateId != null ? templateRows.find((t) => t.id === m.templateId) : undefined;
          const set = m.setId != null ? setRows.find((s) => s.id === m.setId) : undefined;
          const myBest = mine.filter((a) => a.kind === "model" && a.refId === m.id && a.status === "submitted")
            .reduce<number | null>((best, a) => (best == null || a.score > best ? a.score : best), null);
          return {
            id: m.id, name: m.name, cadence: m.cadence, templateId: m.templateId, setId: m.setId,
            scheduleLabel: m.scheduleLabel, live: m.live === 1, isSample: m.isSample === 1, active: m.active === 1,
            groupId: m.groupId, unitId: m.unitId, startsAt: m.startsAt, endsAt: m.endsAt,
            questionCount: tpl?.questionCount ?? (set ? parseIds(set.questionIds).length : 0),
            poolSize: tpl ? poolQuestions(allQ, templateRules(tpl)).length : (set ? parseIds(set.questionIds).length : 0),
            minutes: tpl?.minutes ?? set?.minutes ?? 0,
            marksPerQuestion: tpl?.marksPerQuestion ?? set?.marksPerQuestion ?? 1,
            negativeMark: tpl?.negativeMark ?? set?.negativeMark ?? 0,
            participants: participantsOf(attempts, "model", m.id),
            ...modelExtras(attempts, allUsers, m.id),
            myBestScore: myBest,
          };
        }),
        inProgress: inProgress ? toAttemptSummary(inProgress) : null,
        myAttempts: mine.filter((a) => a.status === "submitted").slice(0, 30).map(toAttemptSummary),
        facets: {
          subjects: uniq(allQ.map((q) => q.subject)),
          chapters: uniq(allQ.map((q) => q.chapter)),
          sources: uniq(allQ.flatMap((q) => parseArr(q.sources))),
          authors: uniq(allQ.map((q) => q.author)),
          tracks: uniq(allQ.map((q) => q.track)),
        },
      };
    },
  }),

  poolPreview: defineAction({
    description: "Counts how many MCQ questions match custom-exam pool rules (sources, subjects, chapters, exercise type, author, track).",
    request: z.object({
      token: z.string().max(200),
      sources: z.array(z.string().max(80)).max(20).default([]),
      subjects: z.array(z.string().max(80)).max(20).default([]),
      chapters: z.array(z.string().max(120)).max(20).default([]),
      topics: z.array(z.string().max(120)).max(20).default([]),
      subtopics: z.array(z.string().max(120)).max(20).default([]),
      exerciseType: z.string().max(20).default(""),
      author: z.string().max(120).default(""),
      track: z.string().max(40).default(""),
      year: z.number().int().nullable().default(null),
      difficulty: z.string().max(20).default(""),
    }),
    response: z.object({ poolSize: z.number() }),
    async handler(ctx, args) {
      await requireUser(ctx, args.token);
      const allQ = await ctx.db<typeof schema>().select().from(schema.questions);
      return {
        poolSize: poolQuestions(allQ, {
          sources: args.sources, subjects: args.subjects, chapters: args.chapters,
          topics: args.topics, subtopics: args.subtopics,
          exerciseType: args.exerciseType, author: args.author, track: args.track,
          year: args.year, difficulty: args.difficulty,
        }).length,
      };
    },
  }),

  startExam: defineAction({
    description: "Starts a persisted exam attempt: fixed order for sets, random pool draw for templates/model tests/custom/quick/board sets. Returns the attempt and questions without correct answers.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["set", "template", "model", "custom", "quick", "boardSet"]),
      refId: z.number().int().positive().nullable().default(null),
      title: z.string().max(200).default(""),
      subject: z.string().max(80).default(""),
      questionCount: z.number().int().min(1).max(200).default(20),
      minutes: z.number().int().min(1).max(600).default(20),
      marksPerQuestion: z.number().min(0.25).max(10).default(1),
      negativeMark: z.number().min(0).max(5).default(0),
      feedback: z.enum(["end", "instant"]).default("end"),
      sources: z.array(z.string().max(80)).max(20).default([]),
      subjects: z.array(z.string().max(80)).max(20).default([]),
      chapters: z.array(z.string().max(120)).max(20).default([]),
      topics: z.array(z.string().max(120)).max(20).default([]),
      subtopics: z.array(z.string().max(120)).max(20).default([]),
      exerciseType: z.string().max(20).default(""),
      author: z.string().max(120).default(""),
      track: z.string().max(40).default(""),
      year: z.number().int().nullable().default(null),
      difficulty: z.string().max(20).default(""),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      attempt: examAttemptSummarySchema,
      questions: z.array(z.object({
        id: z.number(), text: z.string(), options: z.array(z.string()),
        stimulus: z.string(), subject: z.string(), chapter: z.string(),
        qtype: z.string(),
        parts: z.array(z.object({ label: z.string(), text: z.string(), answer: z.string() })),
        correctText: z.string(), explanation: z.string(),
        bookId: z.number(), bookPage: z.number(), bookQuote: z.string(),
      })),
      answers: z.array(z.number().nullable()),
      flags: z.array(z.boolean()),
      poolSize: z.number(),
      note: z.string(),
    }),
    async handler(ctx, args) {
      await ensureSeed(ctx);
      await ensureExamSeed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const allQ = await db.select().from(schema.questions).orderBy(asc(schema.questions.id));
      let title = args.title.trim();
      let minutes = args.minutes;
      let marksPerQuestion = args.marksPerQuestion;
      let negativeMark = args.negativeMark;
      let picked: QuestionRow[] = [];
      let poolSize = 0;
      let note = "";

      const drawFrom = (rules: PoolRules, count: number) => {
        const pool = poolQuestions(allQ, rules);
        poolSize = pool.length;
        picked = drawQuestions(pool, count);
        if (pool.length > 0 && picked.length < count) {
          note = `পুলে এখন ${pool.length}টি প্রশ্ন আছে, তাই এই পরীক্ষায় ${picked.length}টি প্রশ্ন এসেছে। অ্যাডমিন প্রশ্ন যোগ করলে পুল বড় হবে।`;
        }
      };

      if (args.kind === "set") {
        if (args.refId == null) throw new Error("সেট বেছে নিন।");
        const set = (await db.select().from(schema.examSets).where(eq(schema.examSets.id, args.refId)).limit(1))[0];
        if (!set || set.active !== 1) throw new Error("এই সেটটি পাওয়া যায়নি বা বন্ধ আছে।");
        const qMap = new Map(allQ.map((q) => [q.id, q]));
        picked = parseIds(set.questionIds).map((id) => qMap.get(id)).filter((q): q is QuestionRow => q != null && q.qtype === "mcq");
        poolSize = picked.length;
        title = set.name; minutes = set.minutes;
        marksPerQuestion = set.marksPerQuestion; negativeMark = set.negativeMark;
      } else if (args.kind === "template") {
        if (args.refId == null) throw new Error("টেমপ্লেট বেছে নিন।");
        const tpl = (await db.select().from(schema.examTemplates).where(eq(schema.examTemplates.id, args.refId)).limit(1))[0];
        if (!tpl || tpl.active !== 1) throw new Error("এই টেমপ্লেটটি পাওয়া যায়নি বা বন্ধ আছে।");
        drawFrom(templateRules(tpl), tpl.questionCount);
        title = tpl.name; minutes = tpl.minutes;
        marksPerQuestion = tpl.marksPerQuestion; negativeMark = tpl.negativeMark;
      } else if (args.kind === "model") {
        if (args.refId == null) throw new Error("মডেল টেস্ট বেছে নিন।");
        const model = (await db.select().from(schema.modelTests).where(eq(schema.modelTests.id, args.refId)).limit(1))[0];
        if (!model || model.active !== 1) throw new Error("এই মডেল টেস্টটি পাওয়া যায়নি বা বন্ধ আছে।");
        if (model.setId != null) {
          const set = (await db.select().from(schema.examSets).where(eq(schema.examSets.id, model.setId)).limit(1))[0];
          if (!set) throw new Error("মডেল টেস্টের সেট পাওয়া যায়নি।");
          const qMap = new Map(allQ.map((q) => [q.id, q]));
          picked = parseIds(set.questionIds).map((id) => qMap.get(id)).filter((q): q is QuestionRow => q != null && q.qtype === "mcq");
          poolSize = picked.length;
          minutes = set.minutes; marksPerQuestion = set.marksPerQuestion; negativeMark = set.negativeMark;
        } else if (model.templateId != null) {
          const tpl = (await db.select().from(schema.examTemplates).where(eq(schema.examTemplates.id, model.templateId)).limit(1))[0];
          if (!tpl) throw new Error("মডেল টেস্টের টেমপ্লেট পাওয়া যায়নি।");
          drawFrom(templateRules(tpl), tpl.questionCount);
          minutes = tpl.minutes; marksPerQuestion = tpl.marksPerQuestion; negativeMark = tpl.negativeMark;
        } else {
          throw new Error("এই মডেল টেস্টে এখনো প্রশ্ন যুক্ত হয়নি।");
        }
        title = model.name;
      } else if (args.kind === "boardSet") {
        // Phase 1 board-set structure card: draw from the subject pool,
        // preferring board-tagged questions.
        const subjectPool = poolQuestions(allQ, { ...EMPTY_POOL, subjects: args.subject ? [args.subject] : [] });
        const boardPool = subjectPool.filter((q) => sourceHit(parseArr(q.sources), "বোর্ড"));
        poolSize = subjectPool.length;
        picked = drawQuestions(boardPool.length >= 3 ? boardPool : subjectPool, args.questionCount);
        if (picked.length < args.questionCount) {
          note = `এই বিষয়ে এখন ${poolSize}টি নমুনা প্রশ্ন আছে, তাই পরীক্ষায় ${picked.length}টি প্রশ্ন এসেছে। আসল বোর্ড প্রশ্ন অ্যাডমিন যোগ করলে সেট পূর্ণ হবে।`;
        }
        if (!title) title = "বোর্ড সেট পরীক্ষা";
      } else {
        // custom / quick
        drawFrom({
          sources: args.sources, subjects: args.subjects, chapters: args.chapters,
          topics: args.topics, subtopics: args.subtopics,
          exerciseType: args.exerciseType, author: args.author, track: args.track,
          year: args.year, difficulty: args.difficulty,
        }, args.questionCount);
        if (!title) title = args.kind === "quick" ? "Quick Practice" : "কাস্টম পরীক্ষা";
      }

      if (picked.length === 0) {
        throw new Error("এই পুলে এখনো কোনো প্রশ্ন নেই। অন্য বিষয়/উৎস বেছে নিন, অথবা অ্যাডমিনকে প্রশ্ন যোগ করতে বলুন।");
      }
      const answers: (number | null)[] = picked.map(() => null);
      const flags: boolean[] = picked.map(() => false);
      const [inserted] = await db.insert(schema.examAttempts).values({
        userId: user.id, kind: args.kind, refId: args.refId, title,
        questionIds: JSON.stringify(picked.map((q) => q.id)),
        answers: JSON.stringify(answers), flags: JSON.stringify(flags),
        minutes, marksPerQuestion, negativeMark,
        feedback: args.kind === "quick" ? args.feedback : "end",
        status: "in_progress", dayKey: args.dayKey,
      }).returning();
      if (!inserted) throw new Error("পরীক্ষা শুরু করা যায়নি।");
      ctx.invalidateQueries();
      return {
        attempt: toAttemptSummary(inserted),
        questions: picked.map((q) => ({
          id: q.id, text: q.text, options: parseArr(q.options),
          stimulus: q.stimulus, subject: q.subject, chapter: q.chapter,
          qtype: q.qtype, parts: parseParts(q.parts),
          correctText: parseArr(q.options)[q.correctIndex] ?? "", explanation: q.explanation,
          bookId: typeof q.bookId === "number" ? q.bookId : 0,
          bookPage: typeof q.bookPage === "number" ? q.bookPage : 0,
          bookQuote: typeof q.bookQuote === "string" ? q.bookQuote : "",
        })),
        answers, flags, poolSize, note,
      };
    },
  }),

  getExamAttempt: defineAction({
    description: "Returns an own exam attempt for taking/resuming (questions without answers) or, if submitted, the full result with review and rank.",
    request: z.object({ token: z.string().max(200), attemptId: z.number().int().positive() }),
    response: z.object({
      attempt: examAttemptSummarySchema,
      questions: z.array(z.object({
        id: z.number(), text: z.string(), options: z.array(z.string()),
        stimulus: z.string(), subject: z.string(), chapter: z.string(),
        qtype: z.string(),
        parts: z.array(z.object({ label: z.string(), text: z.string(), answer: z.string() })),
        correctText: z.string(), explanation: z.string(),
        bookId: z.number(), bookPage: z.number(), bookQuote: z.string(),
      })),
      answers: z.array(z.number().nullable()),
      flags: z.array(z.boolean()),
      result: examResultSchema.nullable(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempt = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.id, args.attemptId)).limit(1))[0];
      if (!attempt || (attempt.userId !== user.id && user.role !== "admin")) throw new Error("পরীক্ষাটি পাওয়া যায়নি।");
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const questions = parseIds(attempt.questionIds)
        .map((id) => qMap.get(id)).filter((q): q is QuestionRow => Boolean(q))
        .map((q) => {
          const opts = parseArr(q.options);
          let parts: { label: string; text: string; answer: string }[] = [];
          try {
            const raw = JSON.parse(q.parts) as { label?: string; text?: string; answer?: string }[];
            if (Array.isArray(raw)) parts = raw.map((x) => ({
              label: String(x.label ?? ""), text: String(x.text ?? ""), answer: String(x.answer ?? ""),
            }));
          } catch { parts = []; }
          return {
            id: q.id, text: q.text, options: opts,
            stimulus: q.stimulus, subject: q.subject, chapter: q.chapter,
            qtype: q.qtype, parts,
            correctText: opts[q.correctIndex] ?? "", explanation: q.explanation,
            bookId: typeof q.bookId === "number" ? q.bookId : 0,
            bookPage: typeof q.bookPage === "number" ? q.bookPage : 0,
            bookQuote: typeof q.bookQuote === "string" ? q.bookQuote : "",
          };
        });
      return {
        attempt: toAttemptSummary(attempt),
        questions,
        answers: parseAnswers(attempt.answers),
        flags: parseFlags(attempt.flags),
        result: attempt.status === "submitted" ? await examResultPayload(ctx, attempt) : null,
      };
    },
  }),

  saveExamProgress: defineAction({
    description: "Saves answers and flags of an in-progress exam attempt so it can be resumed after reload.",
    request: z.object({
      token: z.string().max(200), attemptId: z.number().int().positive(),
      answers: z.array(z.number().int().min(0).max(3).nullable()).max(200),
      flags: z.array(z.boolean()).max(200),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempt = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.id, args.attemptId)).limit(1))[0];
      if (!attempt || attempt.userId !== user.id) throw new Error("পরীক্ষাটি পাওয়া যায়নি।");
      if (attempt.status !== "in_progress") return { ok: true };
      await db.update(schema.examAttempts).set({
        answers: JSON.stringify(args.answers), flags: JSON.stringify(args.flags),
      }).where(eq(schema.examAttempts.id, attempt.id));
      return { ok: true };
    },
  }),

  checkExamAnswer: defineAction({
    description: "Quick Practice instant feedback only: checks one answer in an own in-progress quick attempt and returns the correct option and explanation without recording anything.",
    request: z.object({
      token: z.string().max(200), attemptId: z.number().int().positive(),
      questionId: z.number().int().positive(), chosenIndex: z.number().int().min(0).max(3),
    }),
    response: z.object({ correct: z.boolean(), correctIndex: z.number(), explanation: z.string(), videoId: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempt = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.id, args.attemptId)).limit(1))[0];
      if (!attempt || attempt.userId !== user.id || attempt.kind !== "quick" || attempt.feedback !== "instant" || attempt.status !== "in_progress") {
        throw new Error("এই পরীক্ষায় তাৎক্ষণিক ফলাফল চালু নেই।");
      }
      if (!parseIds(attempt.questionIds).includes(args.questionId)) throw new Error("প্রশ্নটি এই পরীক্ষায় নেই।");
      const q = (await db.select().from(schema.questions).where(eq(schema.questions.id, args.questionId)).limit(1))[0];
      if (!q) throw new Error("প্রশ্নটি পাওয়া যায়নি।");
      return {
        correct: args.chosenIndex === q.correctIndex, correctIndex: q.correctIndex,
        explanation: q.explanation, videoId: q.videoId,
      };
    },
  }),

  submitExam: defineAction({
    description: "Submits an exam attempt, applies marks and negative marking, records exam mistakes separately, awards XP, and returns result with review and rank.",
    request: z.object({
      token: z.string().max(200), attemptId: z.number().int().positive(),
      answers: z.array(z.number().int().min(0).max(3).nullable()).max(200),
      flags: z.array(z.boolean()).max(200),
      dayKey: z.string().max(10).default(""),
      questionTimesSec: z.array(z.number().int().min(0).max(3600)).max(200).default([]),
    }),
    response: examResultSchema,
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempt = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.id, args.attemptId)).limit(1))[0];
      if (!attempt || attempt.userId !== user.id) throw new Error("পরীক্ষাটি পাওয়া যায়নি।");
      const done = await submitExamAttempt(ctx, attempt, args.answers, args.flags, args.dayKey);
      // Per-question time tracking for the report card / admin profile.
      const qIds = parseIds(attempt.questionIds);
      const qRows = await db.select().from(schema.questions);
      const qMap2 = new Map(qRows.map((q) => [q.id, q]));
      for (let i = 0; i < qIds.length; i++) {
        const secs = args.questionTimesSec[i] ?? 0;
        if (secs <= 0) continue;
        const q = qMap2.get(qIds[i] ?? 0);
        await db.insert(schema.studyEvents).values({
          userId: user.id, kind: "question", refId: qIds[i] ?? null,
          label: `পরীক্ষার প্রশ্ন: ${attempt.title}`,
          subject: q?.subject ?? "", seconds: Math.min(secs, 3600),
          dayKey: validDayKey(args.dayKey),
        });
      }
      return examResultPayload(ctx, done);
    },
  }),


  examLeaderboard: defineAction({
    description: "Returns the top scores (best attempt per student) for one set, template, or model test.",
    request: z.object({
      token: z.string().max(200), kind: z.string().max(20),
      refId: z.number().int().positive().nullable().default(null),
      title: z.string().max(200).default(""),
      limit: z.number().int().min(1).max(200).default(10),
    }),
    response: z.object({
      entries: z.array(z.object({
        rank: z.number(), name: z.string(), score: z.number(), totalMarks: z.number(),
        timeTakenSec: z.number(), isMe: z.boolean(),
      })),
      participants: z.number(),
      topScore: z.number().nullable(),
      topTotalMarks: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempts = await db.select().from(schema.examAttempts);
      const peers = attempts.filter((a) =>
        a.status === "submitted" && a.kind === args.kind &&
        (args.refId != null ? a.refId === args.refId : a.title === args.title));
      const bestByUser = new Map<number, ExamAttemptRow>();
      for (const a of peers) {
        const cur = bestByUser.get(a.userId);
        if (!cur || a.score > cur.score || (a.score === cur.score && a.timeTakenSec < cur.timeTakenSec)) {
          bestByUser.set(a.userId, a);
        }
      }
      const ranked = [...bestByUser.values()].sort((a, b) => b.score - a.score || a.timeTakenSec - b.timeTakenSec);
      const users = await db.select().from(schema.users);
      const uName = new Map(users.map((u) => [u.id, u.name]));
      return {
        entries: ranked.slice(0, args.limit).map((a, i) => ({
          rank: i + 1, name: uName.get(a.userId) ?? "ছাত্র", score: a.score,
          totalMarks: a.totalMarks, timeTakenSec: a.timeTakenSec, isMe: a.userId === user.id,
        })),
        participants: ranked.length,
        topScore: ranked.length ? Math.max(...ranked.map((a) => a.score)) : null,
        topTotalMarks: ranked[0]?.totalMarks ?? null,
      };
    },
  }),

  adminExamOverview: defineAction({
    description: "Admin only: all exam sets, templates, model tests, and recent exam attempts with student names and scores.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      sets: z.array(examSetSchema),
      templates: z.array(examTemplateSchema),
      modelTests: z.array(modelTestSchema),
      attempts: z.array(z.object({
        id: z.number(), studentName: z.string(), title: z.string(), kind: z.string(),
        status: z.string(), score: z.number(), totalMarks: z.number(),
        correctCount: z.number(), wrongCount: z.number(), skippedCount: z.number(),
        startedAt: z.string(), submittedAt: z.string().nullable(),
      })),
      stats: z.object({ examAttempts: z.number(), submitted: z.number(), sets: z.number(), templates: z.number(), modelTests: z.number() }),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureExamSeed(ctx);
      const db = ctx.db<typeof schema>();
      const allQ = await db.select().from(schema.questions);
      const attempts = await db.select().from(schema.examAttempts).orderBy(desc(schema.examAttempts.id));
      const users = await db.select().from(schema.users);
      const uName = new Map(users.map((u) => [u.id, u.name]));
      const templateRows = await db.select().from(schema.examTemplates).orderBy(asc(schema.examTemplates.id));
      const setRows = await db.select().from(schema.examSets).orderBy(asc(schema.examSets.id));
      const modelRows = await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id));
      return {
        sets: setRows.map((s) => ({
          id: s.id, name: s.name, kind: s.kind, subject: s.subject, board: s.board, year: s.year,
          questionIds: parseIds(s.questionIds), questionCount: parseIds(s.questionIds).length,
          minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark,
          isSample: s.isSample === 1, active: s.active === 1,
          participants: participantsOf(attempts, "set", s.id),
        })),
        templates: templateRows.map((t) => ({
          id: t.id, name: t.name, description: t.description,
          poolSources: parseArr(t.poolSources), poolSubjects: parseArr(t.poolSubjects),
          poolChapters: parseArr(t.poolChapters), exerciseType: t.exerciseType,
          author: t.author, track: t.track, questionCount: t.questionCount,
          poolSize: poolQuestions(allQ, templateRules(t)).length,
          minutes: t.minutes, marksPerQuestion: t.marksPerQuestion, negativeMark: t.negativeMark,
          isSample: t.isSample === 1, active: t.active === 1,
          participants: participantsOf(attempts, "template", t.id),
        })),
        modelTests: modelRows.map((m) => {
          const tpl = m.templateId != null ? templateRows.find((t) => t.id === m.templateId) : undefined;
          const set = m.setId != null ? setRows.find((s) => s.id === m.setId) : undefined;
          return {
            id: m.id, name: m.name, cadence: m.cadence, templateId: m.templateId, setId: m.setId,
            scheduleLabel: m.scheduleLabel, live: m.live === 1, isSample: m.isSample === 1, active: m.active === 1,
            groupId: m.groupId, unitId: m.unitId, startsAt: m.startsAt, endsAt: m.endsAt,
            questionCount: tpl?.questionCount ?? (set ? parseIds(set.questionIds).length : 0),
            poolSize: tpl ? poolQuestions(allQ, templateRules(tpl)).length : (set ? parseIds(set.questionIds).length : 0),
            minutes: tpl?.minutes ?? set?.minutes ?? 0,
            marksPerQuestion: tpl?.marksPerQuestion ?? set?.marksPerQuestion ?? 1,
            negativeMark: tpl?.negativeMark ?? set?.negativeMark ?? 0,
            participants: participantsOf(attempts, "model", m.id),
            ...modelExtras(attempts, users, m.id),
            myBestScore: null,
          };
        }),
        attempts: attempts.slice(0, 100).map((a) => ({
          id: a.id, studentName: uName.get(a.userId) ?? "ছাত্র", title: a.title, kind: a.kind,
          status: a.status, score: a.score, totalMarks: a.totalMarks,
          correctCount: a.correctCount, wrongCount: a.wrongCount, skippedCount: a.skippedCount,
          startedAt: a.startedAt.toISOString(),
          submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
        })),
        stats: {
          examAttempts: attempts.length,
          submitted: attempts.filter((a) => a.status === "submitted").length,
          sets: setRows.length, templates: templateRows.length, modelTests: modelRows.length,
        },
      };
    },
  }),

  upsertExamSet: defineAction({
    description: "Admin only: creates or edits a fixed exam set with chosen question ids, time, marks, and negative marking.",
    request: z.object({
      token: z.string().max(200),
      set: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(2).max(200),
        kind: z.enum(["board", "madrasa", "college", "institution"]).default("board"),
        subject: z.string().max(80).default(""),
        board: z.string().max(80).default(""),
        year: z.number().int().min(1990).max(2100).nullable().default(null),
        questionIds: z.array(z.number().int().positive()).min(1).max(300),
        minutes: z.number().int().min(1).max(600).default(30),
        marksPerQuestion: z.number().min(0.25).max(10).default(1),
        negativeMark: z.number().min(0).max(5).default(0),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const s = args.set;
      const values = {
        name: s.name, kind: s.kind, subject: s.subject.trim(), board: s.board.trim(), year: s.year,
        questionIds: JSON.stringify([...new Set(s.questionIds)]),
        minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark,
        isSample: 0, active: s.active ? 1 : 0,
      };
      if (s.id) {
        await db.update(schema.examSets).set(values).where(eq(schema.examSets.id, s.id));
        ctx.invalidateQueries();
        return { id: s.id };
      }
      const [row] = await db.insert(schema.examSets).values(values).returning();
      if (!row) throw new Error("সেট সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteExamSet: defineAction({
    description: "Admin only: deletes an exam set (past attempts keep their snapshots).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.examSets).where(eq(schema.examSets.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertExamTemplate: defineAction({
    description: "Admin only: creates or edits an exam template with pool rules, question count, time, marks, and negative marking.",
    request: z.object({
      token: z.string().max(200),
      template: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(2).max(200),
        description: z.string().max(500).default(""),
        poolSources: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
        poolSubjects: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
        poolChapters: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
        exerciseType: z.enum(["", "book", "author", "direct"]).default(""),
        author: z.string().max(120).default(""),
        track: z.string().max(40).default(""),
        questionCount: z.number().int().min(1).max(200).default(20),
        minutes: z.number().int().min(1).max(600).default(20),
        marksPerQuestion: z.number().min(0.25).max(10).default(1),
        negativeMark: z.number().min(0).max(5).default(0.25),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const t = args.template;
      const values = {
        name: t.name, description: t.description,
        poolSources: JSON.stringify(t.poolSources), poolSubjects: JSON.stringify(t.poolSubjects),
        poolChapters: JSON.stringify(t.poolChapters), exerciseType: t.exerciseType,
        author: t.author.trim(), track: t.track,
        questionCount: t.questionCount, minutes: t.minutes,
        marksPerQuestion: t.marksPerQuestion, negativeMark: t.negativeMark,
        isSample: 0, active: t.active ? 1 : 0,
      };
      if (t.id) {
        await db.update(schema.examTemplates).set(values).where(eq(schema.examTemplates.id, t.id));
        ctx.invalidateQueries();
        return { id: t.id };
      }
      const [row] = await db.insert(schema.examTemplates).values(values).returning();
      if (!row) throw new Error("টেমপ্লেট সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteExamTemplate: defineAction({
    description: "Admin only: deletes an exam template (past attempts keep their snapshots).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.examTemplates).where(eq(schema.examTemplates.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertModelTest: defineAction({
    description: "Admin only: creates or edits a daily/weekly model test linked to a template or set, with schedule label and live on/off.",
    request: z.object({
      token: z.string().max(200),
      modelTest: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(2).max(200),
        cadence: z.enum(["daily", "weekly"]).default("daily"),
        templateId: z.number().int().positive().nullable().default(null),
        setId: z.number().int().positive().nullable().default(null),
        scheduleLabel: z.string().max(200).default(""),
        live: z.boolean().default(true),
        active: z.boolean().default(true),
        groupId: z.number().int().positive().nullable().optional(),
        unitId: z.number().int().positive().nullable().optional(),
        startsAt: z.string().max(20).optional(),
        endsAt: z.string().max(20).optional(),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const m = args.modelTest;
      if (m.templateId == null && m.setId == null) throw new Error("টেমপ্লেট অথবা সেট — যেকোনো একটি বেছে নিন।");
      const db = ctx.db<typeof schema>();
      const existing = m.id
        ? (await db.select().from(schema.modelTests).where(eq(schema.modelTests.id, m.id)).limit(1))[0]
        : undefined;
      const values = {
        name: m.name, cadence: m.cadence, templateId: m.templateId, setId: m.setId,
        scheduleLabel: m.scheduleLabel, live: m.live ? 1 : 0,
        groupId: m.groupId !== undefined ? m.groupId : (existing?.groupId ?? null),
        unitId: m.unitId !== undefined ? m.unitId : (existing?.unitId ?? null),
        startsAt: m.startsAt !== undefined ? m.startsAt : (existing?.startsAt ?? ""),
        endsAt: m.endsAt !== undefined ? m.endsAt : (existing?.endsAt ?? ""),
        isSample: existing?.isSample ?? 0, active: m.active ? 1 : 0,
      };
      if (m.id) {
        await db.update(schema.modelTests).set(values).where(eq(schema.modelTests.id, m.id));
        ctx.invalidateQueries();
        return { id: m.id };
      }
      const [row] = await db.insert(schema.modelTests).values(values).returning();
      if (!row) throw new Error("মডেল টেস্ট সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteModelTest: defineAction({
    description: "Admin only: deletes a model test (past attempts keep their snapshots).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.modelTests).where(eq(schema.modelTests.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  lessonsCatalog: defineAction({
    description: "Returns lesson chapters and classes with the student's progress, likes, today's class, continue-watching, routine exams, and watch-time stats.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      chapters: z.array(lessonChapterSchema),
      classes: z.array(lessonClassSchema),
      todayClassId: z.number().nullable(),
      continueIds: z.array(z.number()),
      routineExams: z.array(z.object({
        id: z.number(), name: z.string(), startsAt: z.string(), endsAt: z.string(),
        live: z.boolean(), scheduleLabel: z.string(),
      })),
      dailyWatch: z.array(z.object({ dayKey: z.string(), minutes: z.number() })),
      subjectWatch: z.array(z.object({
        subject: z.string(), minutes: z.number(), completed: z.number(), total: z.number(),
      })),
      totalWatchMinutes: z.number(),
    }),
    async handler(ctx, args) {
      await ensureBatch1Seed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const chapterRows = (await db.select().from(schema.lessonChapters)
        .orderBy(asc(schema.lessonChapters.sortOrder), asc(schema.lessonChapters.id)))
        .filter((c) => c.active === 1 || user.role === "admin");
      const classRows = (await db.select().from(schema.lessonClasses)
        .orderBy(asc(schema.lessonClasses.sortOrder), asc(schema.lessonClasses.id)))
        .filter((c) => c.active === 1 || user.role === "admin");
      const progressRows = await db.select().from(schema.lessonProgress)
        .where(eq(schema.lessonProgress.userId, user.id));
      const progressOf = new Map(progressRows.map((p) => [p.classId, p]));
      const stats = await videoStats(ctx, user.id);
      const classes = classRows.map((c) => toLessonClass(c, stats, progressOf.get(c.id)));
      const chapters = chapterRows.map((ch) => {
        const mine = classes.filter((c) => c.chapterId === ch.id);
        return {
          id: ch.id, subject: ch.subject, title: ch.title, track: ch.track,
          sortOrder: ch.sortOrder, isSample: ch.isSample === 1, active: ch.active === 1,
          classCount: mine.length,
          totalDurationMin: mine.reduce((sum, c) => sum + c.durationMin, 0),
          completedCount: mine.filter((c) => c.completed).length,
          hasNew: mine.some((c) => c.isNew),
        };
      });
      const scheduled = classes.filter((c) => c.scheduledAt).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
      const today = args.todayKey || dateKeyOf(new Date());
      const todayClass = scheduled.find((c) => c.scheduledAt.startsWith(today))
        ?? scheduled.find((c) => c.scheduledAt.slice(0, 10) > today)
        ?? classes.find((c) => c.isFree && !c.completed)
        ?? classes[0];
      const continueIds = progressRows
        .filter((p) => p.watchedSec > 0 && p.completed === 0)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map((p) => p.classId)
        .filter((id) => classes.some((c) => c.id === id));
      const modelRows = (await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id)))
        .filter((m) => m.active === 1 && m.startsAt);
      const watchLog = await db.select().from(schema.lessonWatchLog)
        .where(eq(schema.lessonWatchLog.userId, user.id));
      const byDay = new Map<string, number>();
      for (const w of watchLog) byDay.set(w.dayKey, (byDay.get(w.dayKey) ?? 0) + w.seconds);
      const dailyWatch = [...byDay.entries()]
        .map(([dayKey, seconds]) => ({ dayKey, minutes: Math.round(seconds / 60) }))
        .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
      const classSubject = new Map(classRows.map((c) => [c.id, c.subject]));
      const subjectMinutes = new Map<string, number>();
      for (const w of watchLog) {
        const subject = classSubject.get(w.classId) ?? "";
        if (subject) subjectMinutes.set(subject, (subjectMinutes.get(subject) ?? 0) + w.seconds);
      }
      const subjects = [...new Set(classes.map((c) => c.subject))];
      const subjectWatch = subjects.map((subject) => ({
        subject,
        minutes: Math.round((subjectMinutes.get(subject) ?? 0) / 60),
        completed: classes.filter((c) => c.subject === subject && c.completed).length,
        total: classes.filter((c) => c.subject === subject).length,
      }));
      return {
        chapters, classes,
        todayClassId: todayClass?.id ?? null,
        continueIds,
        routineExams: modelRows.map((m) => ({
          id: m.id, name: m.name, startsAt: m.startsAt, endsAt: m.endsAt,
          live: m.live === 1, scheduleLabel: m.scheduleLabel,
        })),
        dailyWatch, subjectWatch,
        totalWatchMinutes: Math.round(watchLog.reduce((sum, w) => sum + w.seconds, 0) / 60),
      };
    },
  }),

  lessonClassDetail: defineAction({
    description: "Returns one lesson class with its chapter playlist, comments, like state, and the student's watch progress.",
    request: z.object({ token: z.string().max(200), classId: z.number().int().positive() }),
    response: z.object({
      lessonClass: lessonClassSchema,
      playlist: z.array(lessonClassSchema),
      comments: z.array(videoCommentSchema),
    }),
    async handler(ctx, args) {
      await ensureBatch1Seed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const row = (await db.select().from(schema.lessonClasses)
        .where(eq(schema.lessonClasses.id, args.classId)).limit(1))[0];
      if (!row || (row.active !== 1 && user.role !== "admin")) throw new Error("ক্লাসটি পাওয়া যায়নি।");
      const stats = await videoStats(ctx, user.id);
      const progressRows = await db.select().from(schema.lessonProgress)
        .where(eq(schema.lessonProgress.userId, user.id));
      const progressOf = new Map(progressRows.map((p) => [p.classId, p]));
      const playlistRows = (await db.select().from(schema.lessonClasses)
        .where(eq(schema.lessonClasses.chapterId, row.chapterId))
        .orderBy(asc(schema.lessonClasses.sortOrder), asc(schema.lessonClasses.id)))
        .filter((c) => c.active === 1 || user.role === "admin");
      const commentRows = await db.select().from(schema.videoComments)
        .where(and(eq(schema.videoComments.targetKind, "lesson"), eq(schema.videoComments.targetId, row.id)))
        .orderBy(desc(schema.videoComments.id));
      const users = await db.select().from(schema.users);
      const nameOf = new Map(users.map((u) => [u.id, u.name]));
      return {
        lessonClass: toLessonClass(row, stats, progressOf.get(row.id)),
        playlist: playlistRows.map((c) => toLessonClass(c, stats, progressOf.get(c.id))),
        comments: commentRows.map((c) => ({
          id: c.id, authorName: nameOf.get(c.userId) ?? "ছাত্র", body: c.body,
          createdAt: c.createdAt.toISOString(), isMine: c.userId === user.id,
        })),
      };
    },
  }),

  saveLessonProgress: defineAction({
    description: "Saves watched seconds and completion for a lesson class and logs the new watch time for progress charts.",
    request: z.object({
      token: z.string().max(200), classId: z.number().int().positive(),
      watchedSec: z.number().int().min(0).max(86400),
      completed: z.boolean().default(false),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({ watchedSec: z.number(), completed: z.boolean(), xpEarned: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const row = (await db.select().from(schema.lessonClasses)
        .where(eq(schema.lessonClasses.id, args.classId)).limit(1))[0];
      if (!row) throw new Error("ক্লাসটি পাওয়া যায়নি।");
      const totalSec = row.durationMin * 60;
      const watchedSec = Math.min(args.watchedSec, totalSec);
      const completed = args.completed || watchedSec >= totalSec;
      const existing = (await db.select().from(schema.lessonProgress)
        .where(and(eq(schema.lessonProgress.userId, user.id), eq(schema.lessonProgress.classId, row.id)))
        .limit(1))[0];
      const delta = Math.max(0, watchedSec - (existing?.watchedSec ?? 0));
      if (existing) {
        await db.update(schema.lessonProgress).set({
          watchedSec: Math.max(existing.watchedSec, watchedSec),
          completed: completed || existing.completed === 1 ? 1 : 0,
          updatedAt: new Date(),
        }).where(eq(schema.lessonProgress.id, existing.id));
      } else {
        await db.insert(schema.lessonProgress).values({
          userId: user.id, classId: row.id, watchedSec, completed: completed ? 1 : 0,
        });
      }
      if (delta > 0) {
        await db.insert(schema.lessonWatchLog).values({
          userId: user.id, classId: row.id, seconds: delta,
          dayKey: args.dayKey || dateKeyOf(new Date()),
        });
      }
      let xpEarned = 0;
      const dayKey = validDayKey(args.dayKey);
      if (delta > 0 || completed) await markActivity(ctx, user.id, dayKey, "lesson");
      if (completed && !(existing && existing.completed === 1)) {
        const settings = await getSettings(ctx);
        const xpRes = await awardXp(ctx, user.id, settings.lessonCompleteXp, "lesson", `lesson:${row.id}`, dayKey, { onceEver: true });
        xpEarned = xpRes.granted;
        await logActivity(ctx, user.id, "lesson", `ক্লাস শেষ: ${row.title}`, `+${xpEarned} XP`);
      }
      ctx.invalidateQueries();
      return { watchedSec: Math.max(existing?.watchedSec ?? 0, watchedSec), completed, xpEarned };
    },
  }),

  toggleVideoLike: defineAction({
    description: "Toggles the student's like on a lesson class or explanation video and returns the new count.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["lesson", "exp", "expq"]),
      targetId: z.number().int().positive(),
    }),
    response: z.object({ liked: z.boolean(), likeCount: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.videoLikes)
        .where(and(
          eq(schema.videoLikes.userId, user.id),
          eq(schema.videoLikes.targetKind, args.kind),
          eq(schema.videoLikes.targetId, args.targetId),
        )).limit(1);
      if (existing.length) {
        await db.delete(schema.videoLikes).where(and(
          eq(schema.videoLikes.userId, user.id),
          eq(schema.videoLikes.targetKind, args.kind),
          eq(schema.videoLikes.targetId, args.targetId),
        ));
      } else {
        await db.insert(schema.videoLikes).values({
          userId: user.id, targetKind: args.kind, targetId: args.targetId,
        });
      }
      const all = await db.select().from(schema.videoLikes)
        .where(and(eq(schema.videoLikes.targetKind, args.kind), eq(schema.videoLikes.targetId, args.targetId)));
      ctx.invalidateQueries();
      return { liked: existing.length === 0, likeCount: all.length };
    },
  }),

  addVideoComment: defineAction({
    description: "Posts a comment on a lesson class or explanation video.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["lesson", "exp", "expq"]),
      targetId: z.number().int().positive(),
      body: z.string().trim().min(1).max(1000),
    }),
    response: z.object({ comment: videoCommentSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.videoComments).values({
        userId: user.id, targetKind: args.kind, targetId: args.targetId, body: args.body,
      }).returning();
      if (!row) throw new Error("মন্তব্য পাঠানো যায়নি।");
      ctx.invalidateQueries();
      return {
        comment: {
          id: row.id, authorName: user.name, body: row.body,
          createdAt: row.createdAt.toISOString(), isMine: true,
        },
      };
    },
  }),

  videoComments: defineAction({
    description: "Lists comments for a lesson class or explanation video, newest first.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["lesson", "exp", "expq"]),
      targetId: z.number().int().positive(),
    }),
    response: z.object({ comments: z.array(videoCommentSchema) }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.videoComments)
        .where(and(eq(schema.videoComments.targetKind, args.kind), eq(schema.videoComments.targetId, args.targetId)))
        .orderBy(desc(schema.videoComments.id));
      const users = await db.select().from(schema.users);
      const nameOf = new Map(users.map((u) => [u.id, u.name]));
      return {
        comments: rows.map((c) => ({
          id: c.id, authorName: nameOf.get(c.userId) ?? "ছাত্র", body: c.body,
          createdAt: c.createdAt.toISOString(), isMine: c.userId === user.id,
        })),
      };
    },
  }),

  recordVideoView: defineAction({
    description: "Increments and returns the view count of a lesson class or explanation video.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["lesson", "exp", "expq"]),
      targetId: z.number().int().positive(),
    }),
    response: z.object({ views: z.number() }),
    async handler(ctx, args) {
      await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.videoViews)
        .where(and(eq(schema.videoViews.targetKind, args.kind), eq(schema.videoViews.targetId, args.targetId)))
        .limit(1))[0];
      if (existing) {
        await db.update(schema.videoViews).set({ views: existing.views + 1 })
          .where(eq(schema.videoViews.id, existing.id));
        return { views: existing.views + 1 };
      }
      await db.insert(schema.videoViews).values({ targetKind: args.kind, targetId: args.targetId, views: 1 });
      return { views: 1 };
    },
  }),

  explanationVideos: defineAction({
    description: "Lists explanation videos: standalone admin videos plus questions with attached explanation videos, with likes/views/comments.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ videos: z.array(explanationVideoSchema) }),
    async handler(ctx, args) {
      await ensureBatch1Seed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const stats = await videoStats(ctx, user.id);
      const standalone = (await db.select().from(schema.explanationVideos)
        .orderBy(desc(schema.explanationVideos.id)))
        .filter((v) => v.active === 1 || user.role === "admin");
      const questions = await db.select().from(schema.questions).orderBy(desc(schema.questions.id));
      const qMap = new Map(questions.map((q) => [q.id, q]));
      const videos: z.infer<typeof explanationVideoSchema>[] = standalone.map((v) => {
        const linked = v.questionId != null ? qMap.get(v.questionId) : undefined;
        return {
        key: `exp-${v.id}`, kind: "exp", targetId: v.id, title: v.title,
        subject: v.subject,
        chapter: v.chapter || linked?.chapter || "",
        topic: v.topic || linked?.topic || "",
        subtopic: v.subtopic || linked?.subtopic || "",
        questionId: v.questionId,
        videoId: v.videoId, sources: parseArr(v.sources),
        questionText: v.questionId != null ? (qMap.get(v.questionId)?.text ?? "") : "",
        isSample: v.isSample === 1,
        likeCount: stats.likeCount("exp", v.id), likedByMe: stats.likedByMe("exp", v.id),
        viewCount: stats.viewCount("exp", v.id), commentCount: stats.commentCount("exp", v.id),
        };
      });
      for (const q of questions) {
        if (!q.videoId) continue;
        videos.push({
          key: `expq-${q.id}`, kind: "expq", targetId: q.id, title: q.text,
          subject: q.subject, chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
          questionId: q.id,
          videoId: q.videoId, sources: parseArr(q.sources),
          questionText: q.text, isSample: q.isSample === 1,
          likeCount: stats.likeCount("expq", q.id), likedByMe: stats.likedByMe("expq", q.id),
          viewCount: stats.viewCount("expq", q.id), commentCount: stats.commentCount("expq", q.id),
        });
      }
      return { videos };
    },
  }),

  admissionCatalog: defineAction({
    description: "Returns admission calendar entries, notices, the student's targets and GPA profile, today's model tests, recent attempts, and programs.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      calendar: z.array(calendarEntrySchema),
      notices: z.array(noticeSchema),
      targets: z.array(z.object({ key: z.string(), enabled: z.boolean() })),
      profile: z.object({ sscGpa: z.number().nullable(), hscGpa: z.number().nullable() }),
      todayExams: z.array(z.object({
        id: z.number(), name: z.string(), startsAt: z.string(), live: z.boolean(), scheduleLabel: z.string(),
      })),
      recentAttempts: z.array(examAttemptSummarySchema),
      programs: z.array(z.object({
        id: z.number(), name: z.string(), description: z.string(), category: z.string(),
      })),
      modelPrograms: z.array(z.object({
        id: z.number(), name: z.string(), category: z.string(), live: z.boolean(),
        scheduleLabel: z.string(), startsAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      await ensureBatch1Seed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const calendar = (await db.select().from(schema.admissionCalendar)
        .orderBy(asc(schema.admissionCalendar.dateKey), asc(schema.admissionCalendar.id)))
        .filter((c) => c.active === 1 || user.role === "admin");
      const notices = (await db.select().from(schema.admissionNotices)
        .orderBy(desc(schema.admissionNotices.id)))
        .filter((n) => n.active === 1 || user.role === "admin");
      const targetRows = await db.select().from(schema.userTargets)
        .where(eq(schema.userTargets.userId, user.id));
      const profile = (await db.select().from(schema.admissionProfile)
        .where(eq(schema.admissionProfile.userId, user.id)).limit(1))[0];
      const today = args.todayKey || dateKeyOf(new Date());
      const modelRows = (await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id)))
        .filter((m) => m.active === 1);
      const todayExams = modelRows.filter((m) =>
        m.startsAt.startsWith(today) || (m.live === 1 && m.cadence === "daily"));
      const myAttempts = (await db.select().from(schema.examAttempts)
        .where(eq(schema.examAttempts.userId, user.id)).orderBy(desc(schema.examAttempts.id)))
        .filter((a) => a.status === "submitted");
      const templates = (await db.select().from(schema.examTemplates).orderBy(asc(schema.examTemplates.id)))
        .filter((t) => t.active === 1);
      return {
        calendar: calendar.map((c) => ({
          id: c.id, institution: c.institution, category: c.category, dateKey: c.dateKey,
          timeLabel: c.timeLabel, venue: c.venue, notice: c.notice,
          isSample: c.isSample === 1, active: c.active === 1,
        })),
        notices: notices.map((n) => ({
          id: n.id, title: n.title, body: n.body, isSample: n.isSample === 1,
          active: n.active === 1, createdAt: n.createdAt.toISOString(),
        })),
        targets: targetRows.map((t) => ({ key: t.targetKey, enabled: t.enabled === 1 })),
        profile: { sscGpa: profile?.sscGpa ?? null, hscGpa: profile?.hscGpa ?? null },
        todayExams: todayExams.map((m) => ({
          id: m.id, name: m.name, startsAt: m.startsAt, live: m.live === 1, scheduleLabel: m.scheduleLabel,
        })),
        recentAttempts: myAttempts.slice(0, 6).map(toAttemptSummary),
        programs: templates.map((t) => ({
          id: t.id, name: t.name, description: t.description, category: inferCategory(t.name),
        })),
        modelPrograms: modelRows.map((m) => ({
          id: m.id, name: m.name, category: inferCategory(m.name), live: m.live === 1,
          scheduleLabel: m.scheduleLabel, startsAt: m.startsAt,
        })),
      };
    },
  }),

  saveAdmissionTarget: defineAction({
    description: "Persists one admission target or program on/off switch for the signed-in student.",
    request: z.object({
      token: z.string().max(200),
      key: z.string().trim().min(1).max(80),
      enabled: z.boolean(),
    }),
    response: z.object({ key: z.string(), enabled: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.userTargets)
        .where(and(eq(schema.userTargets.userId, user.id), eq(schema.userTargets.targetKey, args.key)))
        .limit(1))[0];
      if (existing) {
        await db.update(schema.userTargets).set({ enabled: args.enabled ? 1 : 0 })
          .where(eq(schema.userTargets.id, existing.id));
      } else {
        await db.insert(schema.userTargets).values({
          userId: user.id, targetKey: args.key, enabled: args.enabled ? 1 : 0,
        });
      }
      ctx.invalidateQueries();
      return { key: args.key, enabled: args.enabled };
    },
  }),

  saveAdmissionProfile: defineAction({
    description: "Persists the student's SSC and HSC GPA for the admission eligibility check.",
    request: z.object({
      token: z.string().max(200),
      sscGpa: z.number().min(0).max(5).nullable(),
      hscGpa: z.number().min(0).max(5).nullable(),
    }),
    response: z.object({ sscGpa: z.number().nullable(), hscGpa: z.number().nullable() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.admissionProfile)
        .where(eq(schema.admissionProfile.userId, user.id)).limit(1))[0];
      if (existing) {
        await db.update(schema.admissionProfile)
          .set({ sscGpa: args.sscGpa, hscGpa: args.hscGpa })
          .where(eq(schema.admissionProfile.userId, user.id));
      } else {
        await db.insert(schema.admissionProfile).values({
          userId: user.id, sscGpa: args.sscGpa, hscGpa: args.hscGpa,
        });
      }
      ctx.invalidateQueries();
      return { sscGpa: args.sscGpa, hscGpa: args.hscGpa };
    },
  }),

  modelGroupCatalog: defineAction({
    description: "Returns model-test groups, sub-groups and units with live/exam counts, plus all model tests with placement, participants, and top scores.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      groups: z.array(modelGroupSchema),
      modelTests: z.array(modelTestSchema),
    }),
    async handler(ctx, args) {
      await ensureBatch1Seed(ctx);
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const groupRows = (await db.select().from(schema.modelGroups)
        .orderBy(asc(schema.modelGroups.sortOrder), asc(schema.modelGroups.id)))
        .filter((g) => g.active === 1 || user.role === "admin");
      const allQ = await db.select().from(schema.questions);
      const attempts = await db.select().from(schema.examAttempts);
      const allUsers = await db.select().from(schema.users);
      const templateRows = await db.select().from(schema.examTemplates);
      const setRows = await db.select().from(schema.examSets);
      const modelRows = (await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id)))
        .filter((m) => m.active === 1 || user.role === "admin");
      const mine = attempts.filter((a) => a.userId === user.id);
      const modelTests = modelRows.map((m) => {
        const tpl = m.templateId != null ? templateRows.find((t) => t.id === m.templateId) : undefined;
        const set = m.setId != null ? setRows.find((s) => s.id === m.setId) : undefined;
        const myBest = mine.filter((a) => a.kind === "model" && a.refId === m.id && a.status === "submitted")
          .reduce<number | null>((best, a) => (best == null || a.score > best ? a.score : best), null);
        return {
          id: m.id, name: m.name, cadence: m.cadence, templateId: m.templateId, setId: m.setId,
          scheduleLabel: m.scheduleLabel, live: m.live === 1, isSample: m.isSample === 1, active: m.active === 1,
          groupId: m.groupId, unitId: m.unitId, startsAt: m.startsAt, endsAt: m.endsAt,
          questionCount: tpl?.questionCount ?? (set ? parseIds(set.questionIds).length : 0),
          poolSize: tpl ? poolQuestions(allQ, templateRules(tpl)).length : (set ? parseIds(set.questionIds).length : 0),
          minutes: tpl?.minutes ?? set?.minutes ?? 0,
          marksPerQuestion: tpl?.marksPerQuestion ?? set?.marksPerQuestion ?? 1,
          negativeMark: tpl?.negativeMark ?? set?.negativeMark ?? 0,
          participants: participantsOf(attempts, "model", m.id),
          ...modelExtras(attempts, allUsers, m.id),
          myBestScore: myBest,
        };
      });
      const groups = groupRows.map((g) => {
        const inGroup = modelTests.filter((m) =>
          g.kind === "unit" ? m.unitId === g.id
            : g.kind === "subgroup" ? m.groupId === g.id
            : modelTests.some((x) => x.groupId != null) && groupRows.some((sub) => sub.parentId === g.id && m.groupId === sub.id));
        return {
          id: g.id, name: g.name, kind: g.kind, parentId: g.parentId, category: g.category,
          sortOrder: g.sortOrder, isSample: g.isSample === 1, active: g.active === 1,
          liveCount: inGroup.filter((m) => m.live).length, examCount: inGroup.length,
        };
      });
      return { groups, modelTests };
    },
  }),

  adminBatch1Overview: defineAction({
    description: "Admin only: lesson chapters/classes, explanation videos, admission calendar/notices, model groups, and model-test placements for management.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      chapters: z.array(lessonChapterSchema),
      classes: z.array(lessonClassSchema),
      explanationVideos: z.array(z.object({
        id: z.number(), title: z.string(), subject: z.string(), videoId: z.string().nullable(),
        chapter: z.string(), topic: z.string(), subtopic: z.string(),
        sources: z.array(z.string()), questionId: z.number().nullable(),
        isSample: z.boolean(), active: z.boolean(),
      })),
      calendar: z.array(calendarEntrySchema),
      notices: z.array(noticeSchema),
      groups: z.array(modelGroupSchema),
      modelTests: z.array(z.object({
        id: z.number(), name: z.string(), groupId: z.number().nullable(),
        unitId: z.number().nullable(), startsAt: z.string(), endsAt: z.string(),
        live: z.boolean(), scheduleLabel: z.string(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureBatch1Seed(ctx);
      const db = ctx.db<typeof schema>();
      const chapterRows = await db.select().from(schema.lessonChapters)
        .orderBy(asc(schema.lessonChapters.sortOrder), asc(schema.lessonChapters.id));
      const classRows = await db.select().from(schema.lessonClasses)
        .orderBy(asc(schema.lessonClasses.sortOrder), asc(schema.lessonClasses.id));
      const stats = await videoStats(ctx, 0);
      const classes = classRows.map((c) => toLessonClass(c, stats, undefined));
      const chapters = chapterRows.map((ch) => {
        const mine = classes.filter((c) => c.chapterId === ch.id);
        return {
          id: ch.id, subject: ch.subject, title: ch.title, track: ch.track,
          sortOrder: ch.sortOrder, isSample: ch.isSample === 1, active: ch.active === 1,
          classCount: mine.length, totalDurationMin: mine.reduce((sum, c) => sum + c.durationMin, 0),
          completedCount: 0, hasNew: mine.some((c) => c.isNew),
        };
      });
      const expRows = await db.select().from(schema.explanationVideos).orderBy(desc(schema.explanationVideos.id));
      const calRows = await db.select().from(schema.admissionCalendar)
        .orderBy(asc(schema.admissionCalendar.dateKey), asc(schema.admissionCalendar.id));
      const noticeRows = await db.select().from(schema.admissionNotices).orderBy(desc(schema.admissionNotices.id));
      const groupRows = await db.select().from(schema.modelGroups)
        .orderBy(asc(schema.modelGroups.sortOrder), asc(schema.modelGroups.id));
      const modelRows = await db.select().from(schema.modelTests).orderBy(asc(schema.modelTests.id));
      return {
        chapters, classes,
        explanationVideos: expRows.map((v) => ({
          id: v.id, title: v.title, subject: v.subject, videoId: v.videoId,
          chapter: v.chapter, topic: v.topic, subtopic: v.subtopic,
          sources: parseArr(v.sources), questionId: v.questionId,
          isSample: v.isSample === 1, active: v.active === 1,
        })),
        calendar: calRows.map((c) => ({
          id: c.id, institution: c.institution, category: c.category, dateKey: c.dateKey,
          timeLabel: c.timeLabel, venue: c.venue, notice: c.notice,
          isSample: c.isSample === 1, active: c.active === 1,
        })),
        notices: noticeRows.map((n) => ({
          id: n.id, title: n.title, body: n.body, isSample: n.isSample === 1,
          active: n.active === 1, createdAt: n.createdAt.toISOString(),
        })),
        groups: groupRows.map((g) => ({
          id: g.id, name: g.name, kind: g.kind, parentId: g.parentId, category: g.category,
          sortOrder: g.sortOrder, isSample: g.isSample === 1, active: g.active === 1,
          liveCount: modelRows.filter((m) => m.live === 1 && (m.groupId === g.id || m.unitId === g.id)).length,
          examCount: modelRows.filter((m) => m.groupId === g.id || m.unitId === g.id).length,
        })),
        modelTests: modelRows.map((m) => ({
          id: m.id, name: m.name, groupId: m.groupId, unitId: m.unitId,
          startsAt: m.startsAt, endsAt: m.endsAt, live: m.live === 1, scheduleLabel: m.scheduleLabel,
        })),
      };
    },
  }),

  upsertLessonChapter: defineAction({
    description: "Admin only: creates or edits a lesson chapter (subject, title, track, order, active).",
    request: z.object({
      token: z.string().max(200),
      chapter: z.object({
        id: z.number().int().positive().optional(),
        subject: z.string().trim().min(1).max(80),
        title: z.string().trim().min(1).max(160),
        track: z.string().max(40).default("HSC"),
        sortOrder: z.number().int().min(0).max(999).default(0),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const c = args.chapter;
      const values = {
        subject: c.subject, title: c.title, track: c.track,
        sortOrder: c.sortOrder, active: c.active ? 1 : 0,
      };
      if (c.id) {
        await db.update(schema.lessonChapters).set(values).where(eq(schema.lessonChapters.id, c.id));
        await db.update(schema.lessonClasses)
          .set({ subject: c.subject, chapterTitle: c.title })
          .where(eq(schema.lessonClasses.chapterId, c.id));
        ctx.invalidateQueries();
        return { id: c.id };
      }
      const [row] = await db.insert(schema.lessonChapters).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("অধ্যায় সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteLessonChapter: defineAction({
    description: "Admin only: deletes a lesson chapter and its classes.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.lessonClasses).where(eq(schema.lessonClasses.chapterId, args.id));
      await db.delete(schema.lessonChapters).where(eq(schema.lessonChapters.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertLessonClass: defineAction({
    description: "Admin only: creates or edits a lesson class with YouTube URL, duration, teacher, free/premium, schedule, and clips.",
    request: z.object({
      token: z.string().max(200),
      lessonClass: z.object({
        id: z.number().int().positive().optional(),
        chapterId: z.number().int().positive(),
        title: z.string().trim().min(1).max(240),
        video: z.string().max(500).default(""),
        durationMin: z.number().int().min(1).max(600).default(30),
        teacher: z.string().max(120).default(""),
        isFree: z.boolean().default(true),
        isNew: z.boolean().default(false),
        scheduledAt: z.string().max(20).default(""),
        sortOrder: z.number().int().min(0).max(999).default(0),
        clips: z.array(z.object({
          label: z.string().trim().min(1).max(120),
          seconds: z.number().int().min(0).max(86400),
        })).max(30).default([]),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const c = args.lessonClass;
      const chapter = (await db.select().from(schema.lessonChapters)
        .where(eq(schema.lessonChapters.id, c.chapterId)).limit(1))[0];
      if (!chapter) throw new Error("অধ্যায়টি পাওয়া যায়নি। আগে অধ্যায় তৈরি করুন।");
      let videoId: string | null = null;
      if (c.video.trim()) {
        videoId = extractVideoId(c.video);
        if (!videoId) throw new Error("YouTube লিংকটি ঠিক মনে হচ্ছে না। watch/shorts/embed লিংক বা ভিডিও ID দিন।");
      }
      const existing = c.id
        ? (await db.select().from(schema.lessonClasses).where(eq(schema.lessonClasses.id, c.id)).limit(1))[0]
        : undefined;
      const values = {
        chapterId: c.chapterId, title: c.title, subject: chapter.subject, chapterTitle: chapter.title,
        videoId, durationMin: c.durationMin, teacher: c.teacher.trim(),
        isFree: c.isFree ? 1 : 0, isNew: c.isNew ? 1 : 0,
        scheduledAt: c.scheduledAt, sortOrder: c.sortOrder,
        clips: JSON.stringify(c.clips), active: c.active ? 1 : 0,
      };
      if (c.id) {
        await db.update(schema.lessonClasses)
          .set({ ...values, isSample: existing?.isSample ?? 0 })
          .where(eq(schema.lessonClasses.id, c.id));
        ctx.invalidateQueries();
        return { id: c.id };
      }
      const [row] = await db.insert(schema.lessonClasses).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("ক্লাস সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteLessonClass: defineAction({
    description: "Admin only: deletes a lesson class.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.lessonClasses)
        .where(eq(schema.lessonClasses.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertExplanationVideo: defineAction({
    description: "Admin only: creates or edits a standalone explanation video with subject, YouTube URL, source tags, and optional linked question.",
    request: z.object({
      token: z.string().max(200),
      video: z.object({
        id: z.number().int().positive().optional(),
        title: z.string().trim().min(1).max(300),
        subject: z.string().trim().min(1).max(80),
        chapter: z.string().max(120).default(""),
        topic: z.string().max(120).default(""),
        subtopic: z.string().max(120).default(""),
        video: z.string().trim().min(1).max(500),
        sources: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
        questionId: z.number().int().positive().nullable().default(null),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const v = args.video;
      const videoId = extractVideoId(v.video);
      if (!videoId) throw new Error("YouTube লিংকটি ঠিক মনে হচ্ছে না। watch/shorts/embed লিংক বা ভিডিও ID দিন।");
      const existing = v.id
        ? (await db.select().from(schema.explanationVideos).where(eq(schema.explanationVideos.id, v.id)).limit(1))[0]
        : undefined;
      const values = {
        title: v.title, subject: v.subject,
        chapter: v.chapter.trim(), topic: v.topic.trim(), subtopic: v.subtopic.trim(),
        videoId,
        sources: JSON.stringify(v.sources), questionId: v.questionId,
        active: v.active ? 1 : 0,
      };
      if (v.id) {
        await db.update(schema.explanationVideos)
          .set({ ...values, isSample: existing?.isSample ?? 0 })
          .where(eq(schema.explanationVideos.id, v.id));
        ctx.invalidateQueries();
        return { id: v.id };
      }
      const [row] = await db.insert(schema.explanationVideos).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("ভিডিও সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteExplanationVideo: defineAction({
    description: "Admin only: deletes a standalone explanation video.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.explanationVideos)
        .where(eq(schema.explanationVideos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertCalendarEntry: defineAction({
    description: "Admin only: creates or edits an admission calendar entry (institution, category, date, time, venue, notice).",
    request: z.object({
      token: z.string().max(200),
      entry: z.object({
        id: z.number().int().positive().optional(),
        institution: z.string().trim().min(1).max(200),
        category: z.enum(["Engineering", "Varsity", "Unit change", "Medical"]).default("Varsity"),
        dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        timeLabel: z.string().max(80).default(""),
        venue: z.string().max(200).default(""),
        notice: z.string().max(1000).default(""),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const e = args.entry;
      const existing = e.id
        ? (await db.select().from(schema.admissionCalendar).where(eq(schema.admissionCalendar.id, e.id)).limit(1))[0]
        : undefined;
      const values = {
        institution: e.institution, category: e.category, dateKey: e.dateKey,
        timeLabel: e.timeLabel, venue: e.venue, notice: e.notice, active: e.active ? 1 : 0,
      };
      if (e.id) {
        await db.update(schema.admissionCalendar)
          .set({ ...values, isSample: existing?.isSample ?? 0 })
          .where(eq(schema.admissionCalendar.id, e.id));
        ctx.invalidateQueries();
        return { id: e.id };
      }
      const [row] = await db.insert(schema.admissionCalendar).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("ক্যালেন্ডার এন্ট্রি সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteCalendarEntry: defineAction({
    description: "Admin only: deletes an admission calendar entry.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.admissionCalendar)
        .where(eq(schema.admissionCalendar.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertNotice: defineAction({
    description: "Admin only: creates or edits an admission notice shown behind the calendar bell.",
    request: z.object({
      token: z.string().max(200),
      notice: z.object({
        id: z.number().int().positive().optional(),
        title: z.string().trim().min(1).max(240),
        body: z.string().max(2000).default(""),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const n = args.notice;
      const existing = n.id
        ? (await db.select().from(schema.admissionNotices).where(eq(schema.admissionNotices.id, n.id)).limit(1))[0]
        : undefined;
      const values = { title: n.title, body: n.body, active: n.active ? 1 : 0 };
      if (n.id) {
        await db.update(schema.admissionNotices)
          .set({ ...values, isSample: existing?.isSample ?? 0 })
          .where(eq(schema.admissionNotices.id, n.id));
        ctx.invalidateQueries();
        return { id: n.id };
      }
      const [row] = await db.insert(schema.admissionNotices).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("নোটিশ সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteNotice: defineAction({
    description: "Admin only: deletes an admission notice.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.admissionNotices)
        .where(eq(schema.admissionNotices.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertModelGroup: defineAction({
    description: "Admin only: creates or edits a model-test group, sub-group, or unit.",
    request: z.object({
      token: z.string().max(200),
      group: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(200),
        kind: z.enum(["group", "subgroup", "unit"]).default("group"),
        parentId: z.number().int().positive().nullable().default(null),
        category: z.string().max(40).default(""),
        sortOrder: z.number().int().min(0).max(999).default(0),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const g = args.group;
      const existing = g.id
        ? (await db.select().from(schema.modelGroups).where(eq(schema.modelGroups.id, g.id)).limit(1))[0]
        : undefined;
      const values = {
        name: g.name, kind: g.kind, parentId: g.parentId, category: g.category,
        sortOrder: g.sortOrder, active: g.active ? 1 : 0,
      };
      if (g.id) {
        await db.update(schema.modelGroups)
          .set({ ...values, isSample: existing?.isSample ?? 0 })
          .where(eq(schema.modelGroups.id, g.id));
        ctx.invalidateQueries();
        return { id: g.id };
      }
      const [row] = await db.insert(schema.modelGroups).values({ ...values, isSample: 0 }).returning();
      if (!row) throw new Error("গ্রুপ সংরক্ষণ করা যায়নি।");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteModelGroup: defineAction({
    description: "Admin only: deletes a model-test group/sub-group/unit and unlinks its model tests.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.modelTests).set({ groupId: null })
        .where(eq(schema.modelTests.groupId, args.id));
      await db.update(schema.modelTests).set({ unitId: null })
        .where(eq(schema.modelTests.unitId, args.id));
      await db.delete(schema.modelGroups).where(eq(schema.modelGroups.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setModelTestPlacement: defineAction({
    description: "Admin only: links a model test to a sub-group/unit and sets its start/end window for Recent/Upcoming/Past and routine views.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive(),
      groupId: z.number().int().positive().nullable().default(null),
      unitId: z.number().int().positive().nullable().default(null),
      startsAt: z.string().max(20).default(""),
      endsAt: z.string().max(20).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ctx.db<typeof schema>().update(schema.modelTests).set({
        groupId: args.groupId, unitId: args.unitId,
        startsAt: args.startsAt, endsAt: args.endsAt,
      }).where(eq(schema.modelTests.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  gamificationData: defineAction({
    description: "Student gamification hub: XP/level progress, streak with freezes, daily+weekly challenges, badges, league, notifications, unseen reward popups, and personal recommendations. Evaluates challenges/badges/leagues/freezes on read.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      xp: z.number(), level: z.number(), levelStartXp: z.number(), nextLevelXp: z.number(), levelProgressPct: z.number(),
      todayXp: z.number(), dailyXpCap: z.number(),
      streak: z.number(), longestStreak: z.number(), practicedToday: z.boolean(),
      activeDays: z.array(z.string()), freezeDays: z.array(z.string()),
      freezesUsedThisMonth: z.number(), freezesLeft: z.number(), freezesPerMonth: z.number(),
      freezeJustApplied: z.string(), totalPracticeDays: z.number(),
      dailyChallenge: z.object({ target: z.number(), progress: z.number(), rewardXp: z.number(), claimed: z.boolean() }),
      weeklyChallenge: z.object({ target: z.number(), progress: z.number(), rewardXp: z.number(), claimed: z.boolean() }),
      badges: z.array(z.object({
        key: z.string(), title: z.string(), desc: z.string(), icon: z.string(),
        unlocked: z.boolean(), earnedAt: z.string().nullable(),
      })),
      leagueIndex: z.number(), leagueName: z.string(), weeklyXp: z.number(), leagueLastResult: z.string(),
      notifications: z.object({ friendRequests: z.number(), battleInvites: z.number(), dueRevision: z.number() }),
      popups: z.object({
        badges: z.array(z.object({ key: z.string(), title: z.string(), desc: z.string(), icon: z.string() })),
        challenges: z.array(z.object({ kind: z.string(), xp: z.number() })),
      }),
      recommendations: z.object({
        weakest: z.object({ subject: z.string(), chapter: z.string(), total: z.number(), correct: z.number() }).nullable(),
        dueRevision: z.number(),
        suggestedLesson: z.object({ classId: z.number(), title: z.string(), subject: z.string() }).nullable(),
        suggestedExam: z.string(),
      }),
      customChallenges: z.array(z.object({
        id: z.string(), title: z.string(), desc: z.string(), period: z.string(),
        target: z.number(), progress: z.number(), rewardXp: z.number(), claimed: z.boolean(),
      })),
      xpRules: z.object({
        practiceCorrectXp: z.number(), examBaseXp: z.number(), battleWinXp: z.number(),
        lessonCompleteXp: z.number(), dailyChallengeXp: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      const settings = await getSettings(ctx);
      await evaluateLeagues(ctx, today);
      const streak = await streakInfo(ctx, user.id, today, settings, true);
      await evaluateChallenges(ctx, user, today, settings);
      await evaluateBadges(ctx, user, today, settings);
      await syncRevision(ctx, user.id, today);
      const totals = await xpTotals(ctx);
      const xp = totals.get(user.id) ?? 0;
      const lvl = levelForXp(xp);
      const xpRows = await db.select().from(schema.xpEvents).where(eq(schema.xpEvents.userId, user.id));
      const todayXp = xpRows.filter((r) => r.dayKey === today).reduce((s, r) => s + r.amount, 0);
      const weekStart = weekStartKey(today);
      const weekEnd = addDaysKey(weekStart, 6);
      const weeklyXp = xpRows.filter((r) => r.dayKey >= weekStart && r.dayKey <= weekEnd).reduce((s, r) => s + r.amount, 0);
      const claims = await db.select().from(schema.challengeClaims).where(eq(schema.challengeClaims.userId, user.id));
      const todaysAttempts = await db.select().from(schema.attempts)
        .where(and(eq(schema.attempts.userId, user.id), eq(schema.attempts.dayKey, today)));
      const badgeRows = await db.select().from(schema.userBadges).where(eq(schema.userBadges.userId, user.id));
      const badgeMap = new Map(badgeRows.map((b) => [b.badgeKey, b]));
      const disabled = new Set(settings.disabledBadges);
      const customRewards = await getCustomRewards(ctx);
      const badges = [
        ...BADGES.filter((b) => !disabled.has(b.key)).map((b) => ({
          key: b.key, title: b.title, desc: b.desc, icon: b.icon,
          unlocked: badgeMap.has(b.key),
          earnedAt: badgeMap.get(b.key)?.earnedAt.toISOString() ?? null,
        })),
        ...customRewards.badges.filter((b) => b.active).map((b) => ({
          key: `custom-${b.id}`, title: b.title, desc: b.desc, icon: b.icon || "star",
          unlocked: xp >= b.xpAtLeast, earnedAt: null as string | null,
        })),
      ];
      // Custom challenges: progress = answered questions in the period;
      // XP is granted once per period when the target is reached.
      const allMyAttempts = await db.select().from(schema.attempts)
        .where(eq(schema.attempts.userId, user.id));
      const customChallenges = [];
      for (const c of customRewards.challenges.filter((x) => x.active)) {
        const periodKey = c.period === "daily" ? today : c.period === "weekly" ? weekStart : "once";
        const progress = c.period === "daily"
          ? allMyAttempts.filter((a) => a.dayKey === today).length
          : c.period === "weekly"
            ? allMyAttempts.filter((a) => a.dayKey >= weekStart && a.dayKey <= weekEnd).length
            : allMyAttempts.length;
        const refKey = `custom-challenge:${c.id}:${periodKey}`;
        let claimed = xpRows.some((r) => r.refKey === refKey);
        if (!claimed && progress >= c.target && c.xp > 0) {
          const granted = await awardXp(ctx, user.id, c.xp, "challenge", refKey, today,
            { onceEver: true, ignoreCap: true });
          claimed = granted.granted > 0;
        }
        customChallenges.push({
          id: c.id, title: c.title, desc: c.desc, period: c.period,
          target: c.target, progress: Math.min(progress, c.target),
          rewardXp: c.xp, claimed,
        });
      }
      const unseenBadges = badgeRows.filter((b) => b.seen === 0);
      for (const b of unseenBadges) {
        await db.update(schema.userBadges).set({ seen: 1 }).where(eq(schema.userBadges.id, b.id));
      }
      const unseenClaims = claims.filter((c) => c.seen === 0);
      for (const c of unseenClaims) {
        await db.update(schema.challengeClaims).set({ seen: 1 }).where(eq(schema.challengeClaims.id, c.id));
      }
      const leagueRow = (await db.select().from(schema.leagueState).where(eq(schema.leagueState.userId, user.id)).limit(1))[0];
      const leagueIndex = leagueRow?.leagueIndex ?? leagueIndexForXp(xp);
      const incoming = (await db.select().from(schema.friendships).where(eq(schema.friendships.status, "pending")))
        .filter((f) => f.addresseeId === user.id).length;
      const allBattles = await db.select().from(schema.battles);
      const battleInvites = allBattles.filter((b) =>
        b.status === "open" && b.opponentId === user.id && b.opponentFinishedAt == null).length;
      const revisionRows = await db.select().from(schema.revisionItems).where(eq(schema.revisionItems.userId, user.id));
      const dueRevision = revisionRows.filter((r) => r.dueDayKey <= today).length;
      // Recommendations from real data
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const myAttempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id));
      const chapMap = new Map<string, { subject: string; chapter: string; total: number; correct: number }>();
      for (const a of myAttempts) {
        const q = qMap.get(a.questionId);
        if (!q || !q.chapter) continue;
        const key = `${q.subject}|${q.chapter}`;
        const c = chapMap.get(key) ?? { subject: q.subject, chapter: q.chapter, total: 0, correct: 0 };
        c.total += 1; c.correct += a.correct; chapMap.set(key, c);
      }
      const weakest = [...chapMap.values()].filter((c) => c.correct < c.total)
        .sort((a, b) => (a.correct / a.total) - (b.correct / b.total) || b.total - a.total)[0] ?? null;
      const progressRows = await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, user.id));
      const completedIds = new Set(progressRows.filter((p) => p.completed === 1).map((p) => p.classId));
      const classes = (await db.select().from(schema.lessonClasses).where(eq(schema.lessonClasses.active, 1)))
        .filter((c) => c.isFree === 1 && !completedIds.has(c.id))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
      const suggestedLesson = classes[0]
        ? { classId: classes[0].id, title: classes[0].title, subject: classes[0].subject }
        : null;
      const modelTests = (await db.select().from(schema.modelTests).where(eq(schema.modelTests.active, 1)))
        .filter((m) => m.live === 1);
      const suggestedExam = modelTests[0]?.name ?? "";
      ctx.invalidateQueries();
      return {
        xp, level: lvl.level, levelStartXp: lvl.levelStartXp, nextLevelXp: lvl.nextLevelXp,
        levelProgressPct: lvl.progressPct, todayXp, dailyXpCap: settings.dailyXpCap,
        streak: streak.streak, longestStreak: streak.longest, practicedToday: streak.practicedToday,
        activeDays: streak.activeDays, freezeDays: streak.freezeDays,
        freezesUsedThisMonth: streak.freezesUsedThisMonth, freezesLeft: streak.freezesLeft,
        freezesPerMonth: settings.freezesPerMonth, freezeJustApplied: streak.freezeJustApplied,
        totalPracticeDays: streak.totalPracticeDays,
        dailyChallenge: {
          target: settings.dailyChallengeTarget,
          progress: Math.min(todaysAttempts.length, settings.dailyChallengeTarget),
          rewardXp: settings.dailyChallengeXp,
          claimed: claims.some((c) => c.kind === "daily" && c.periodKey === today),
        },
        weeklyChallenge: {
          target: settings.weeklyChallengeTarget,
          progress: Math.min(weeklyXp, settings.weeklyChallengeTarget),
          rewardXp: settings.weeklyChallengeXp,
          claimed: claims.some((c) => c.kind === "weekly" && c.periodKey === weekStart),
        },
        badges,
        customChallenges,
        leagueIndex, leagueName: LEAGUES[leagueIndex]?.name ?? "আয়রন লীগ",
        weeklyXp, leagueLastResult: leagueRow?.lastResult ?? "",
        notifications: { friendRequests: incoming, battleInvites, dueRevision },
        popups: {
          badges: unseenBadges.map((b) => {
            const def = BADGES.find((d) => d.key === b.badgeKey);
            return { key: b.badgeKey, title: def?.title ?? b.badgeKey, desc: def?.desc ?? "", icon: def?.icon ?? "star" };
          }),
          challenges: unseenClaims.map((c) => ({ kind: c.kind, xp: c.xp })),
        },
        recommendations: { weakest, dueRevision, suggestedLesson, suggestedExam },
        xpRules: {
          practiceCorrectXp: settings.practiceCorrectXp, examBaseXp: settings.examBaseXp,
          battleWinXp: settings.battleWinXp, lessonCompleteXp: settings.lessonCompleteXp,
          dailyChallengeXp: settings.dailyChallengeXp,
        },
      };
    },
  }),

  streakData: defineAction({
    description: "Streak modal data: personal streak/calendar/freeze info plus the global longest-streak ranking from real activity days.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      streak: z.number(), longest: z.number(), practicedToday: z.boolean(),
      activeDays: z.array(z.string()), freezeDays: z.array(z.string()),
      freezesUsedThisMonth: z.number(), freezesLeft: z.number(), freezesPerMonth: z.number(),
      totalPracticeDays: z.number(),
      global: z.array(z.object({
        rank: z.number(), userId: z.number(), name: z.string(), track: z.string(),
        streak: z.number(), longest: z.number(), isMe: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      const settings = await getSettings(ctx);
      const mine = await streakInfo(ctx, user.id, today, settings, true);
      const students = (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0);
      const rows: { userId: number; name: string; track: string; streak: number; longest: number; isMe: boolean }[] = [];
      for (const u of students) {
        const info = u.id === user.id ? mine : await streakInfo(ctx, u.id, today, settings, false);
        rows.push({ userId: u.id, name: u.name, track: u.track, streak: info.streak, longest: info.longest, isMe: u.id === user.id });
      }
      rows.sort((a, b) => b.longest - a.longest || b.streak - a.streak);
      return {
        streak: mine.streak, longest: mine.longest, practicedToday: mine.practicedToday,
        activeDays: mine.activeDays, freezeDays: mine.freezeDays,
        freezesUsedThisMonth: mine.freezesUsedThisMonth, freezesLeft: mine.freezesLeft,
        freezesPerMonth: settings.freezesPerMonth, totalPracticeDays: mine.totalPracticeDays,
        global: rows.slice(0, 30).map((r, i) => ({ rank: i + 1, ...r })),
      };
    },
  }),

  leagueData: defineAction({
    description: "Weekly league standings with promotion/demotion zones, plus all-time, friends-only, and track leaderboards. Weekly reset/promotion evaluated on read.",
    request: z.object({
      token: z.string().max(200), todayKey: z.string().max(10).default(""),
      tab: z.enum(["league", "all", "friends", "track"]).default("league"),
    }),
    response: z.object({
      leagues: z.array(z.object({ index: z.number(), name: z.string(), short: z.string(), color: z.string() })),
      myLeagueIndex: z.number(), myWeeklyXp: z.number(), myRank: z.number().nullable(),
      myZone: z.string(), xpToPromotion: z.number(), weekStart: z.string(), weekEnd: z.string(),
      entries: z.array(z.object({
        rank: z.number(), userId: z.number(), name: z.string(), track: z.string(),
        xp: z.number(), totalXp: z.number(), weeklyXp: z.number(), level: z.number(),
        leagueIndex: z.number(), leagueName: z.string(), zone: z.string(),
        isMe: z.boolean(), isFriend: z.boolean(), activeToday: z.boolean(), isSample: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      const settings = await getSettings(ctx);
      await evaluateLeagues(ctx, today);
      const cards = (await studentCards(ctx, user, today, settings)).filter((c) => !c.isSample);
      const xpRows = await db.select().from(schema.xpEvents);
      const weekStart = weekStartKey(today);
      const weekEnd = addDaysKey(weekStart, 6);
      const weeklyOf = (userId: number) => xpRows
        .filter((r) => r.userId === userId && r.dayKey >= weekStart && r.dayKey <= weekEnd)
        .reduce((s, r) => s + r.amount, 0);
      const me = cards.find((c) => c.isMe);
      const myLeagueIndex = me?.leagueIndex ?? 0;
      const myWeeklyXp = weeklyOf(user.id);
      const friendIds = new Set(await friendIdsOf(ctx, user.id));
      let pool = cards;
      if (args.tab === "league") pool = cards.filter((c) => c.leagueIndex === myLeagueIndex);
      else if (args.tab === "friends") pool = cards.filter((c) => c.isMe || friendIds.has(c.userId));
      else if (args.tab === "track") pool = cards.filter((c) => c.track === user.track);
      const scored = pool.map((c) => ({
        userId: c.userId, name: c.name, track: c.track,
        totalXp: c.xp, weeklyXp: weeklyOf(c.userId),
        xp: args.tab === "all" ? c.xp : weeklyOf(c.userId),
        level: c.level, leagueIndex: c.leagueIndex, leagueName: c.leagueName,
        isMe: c.isMe, isFriend: friendIds.has(c.userId), activeToday: c.activeToday, isSample: c.isSample,
      })).sort((a, b) => b.xp - a.xp || b.totalXp - a.totalXp);
      const n = scored.length;
      const zoneOf = (i: number, weeklyXp: number): string => {
        if (args.tab !== "league") return "none";
        if (n >= 5) {
          const zone = Math.max(1, Math.floor(n * 0.3));
          if (i < zone) return "promotion";
          if (i >= n - zone) return "demotion";
          return "safe";
        }
        if (weeklyXp >= 150) return "promotion";
        if (weeklyXp === 0) return "demotion";
        return "safe";
      };
      const entries = scored.map((e, i) => ({ rank: i + 1, ...e, zone: zoneOf(i, e.weeklyXp) }));
      const mine = entries.find((e) => e.isMe);
      let xpToPromotion = 0;
      if (args.tab === "league" && mine && mine.zone !== "promotion") {
        const promoEntries = entries.filter((e) => e.zone === "promotion");
        const threshold = promoEntries.length
          ? Math.min(...promoEntries.map((e) => e.weeklyXp)) + 1
          : 150;
        xpToPromotion = Math.max(0, threshold - myWeeklyXp);
      }
      return {
        leagues: LEAGUES.map((l, i) => ({ index: i, name: l.name, short: l.short, color: l.color })),
        myLeagueIndex, myWeeklyXp,
        myRank: mine?.rank ?? null, myZone: mine?.zone ?? "none",
        xpToPromotion, weekStart, weekEnd,
        entries: entries.slice(0, 100),
      };
    },
  }),

  friendsData: defineAction({
    description: "Friends page data: my friends with active status, incoming/outgoing requests, and student search by name, school, or district (sample students labeled).",
    request: z.object({
      token: z.string().max(200), todayKey: z.string().max(10).default(""),
      query: z.string().max(120).default(""),
    }),
    response: z.object({
      friends: z.array(studentCardSchema),
      incoming: z.array(studentCardSchema),
      sent: z.array(studentCardSchema),
      results: z.array(studentCardSchema),
      activeFriendCount: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const settings = await getSettings(ctx);
      const cards = await studentCards(ctx, user, args.todayKey, settings);
      const q = args.query.trim().toLowerCase();
      const results = cards.filter((c) => !c.isMe && (
        q === ""
          ? c.relation === "none"
          : c.name.toLowerCase().includes(q) || c.school.toLowerCase().includes(q) || c.district.toLowerCase().includes(q)
      )).sort((a, b) => Number(b.activeToday) - Number(a.activeToday) || b.xp - a.xp).slice(0, 30);
      const friends = cards.filter((c) => c.relation === "friends")
        .sort((a, b) => Number(b.activeToday) - Number(a.activeToday) || b.xp - a.xp);
      return {
        friends,
        incoming: cards.filter((c) => c.relation === "received"),
        sent: cards.filter((c) => c.relation === "sent"),
        results,
        activeFriendCount: friends.filter((f) => f.activeToday).length,
      };
    },
  }),

  friendAction: defineAction({
    description: "Send, accept, decline, or cancel a friend request, or unfriend a student.",
    request: z.object({
      token: z.string().max(200),
      action: z.enum(["send", "accept", "decline", "cancel", "unfriend"]),
      userId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), relation: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (args.userId === user.id) throw new Error("নিজেকে বন্ধু করা যাবে না।");
      const db = ctx.db<typeof schema>();
      const other = (await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1))[0];
      if (!other || other.role !== "student") throw new Error("ছাত্রটি পাওয়া যায়নি।");
      const rows = await db.select().from(schema.friendships);
      const existing = rows.find((r) =>
        (r.requesterId === user.id && r.addresseeId === args.userId) ||
        (r.requesterId === args.userId && r.addresseeId === user.id));
      let relation = "none";
      if (args.action === "send") {
        if (existing?.status === "accepted") relation = "friends";
        else if (existing && existing.requesterId === args.userId) {
          await db.update(schema.friendships).set({ status: "accepted", respondedAt: new Date() })
            .where(eq(schema.friendships.id, existing.id));
          relation = "friends";
          await logActivity(ctx, user.id, "friend", `${other.name}-এর সঙ্গে বন্ধু হয়েছেন`);
          await logActivity(ctx, other.id, "friend", `${user.name}-এর সঙ্গে বন্ধু হয়েছেন`);
          await notifyUser(ctx, other.id, "friend",
            `${user.name} আপনার বন্ধুত্বের অনুরোধ গ্রহণ করেছেন`, "", `profile:${user.id}`);
        } else if (!existing) {
          await db.insert(schema.friendships).values({ requesterId: user.id, addresseeId: args.userId, status: "pending" });
          relation = "sent";
          await notifyUser(ctx, other.id, "friend",
            `${user.name} আপনাকে বন্ধুত্বের অনুরোধ পাঠিয়েছেন`, "", `friend:${user.id}`);
        } else relation = "sent";
      } else if (args.action === "accept") {
        if (!existing || existing.addresseeId !== user.id || existing.status !== "pending") {
          throw new Error("গ্রহণ করার মতো অনুরোধ নেই।");
        }
        await db.update(schema.friendships).set({ status: "accepted", respondedAt: new Date() })
          .where(eq(schema.friendships.id, existing.id));
        relation = "friends";
        await logActivity(ctx, user.id, "friend", `${other.name}-এর সঙ্গে বন্ধু হয়েছেন`);
        await logActivity(ctx, other.id, "friend", `${user.name}-এর সঙ্গে বন্ধু হয়েছেন`);
        await notifyUser(ctx, other.id, "friend",
          `${user.name} আপনার বন্ধুত্বের অনুরোধ গ্রহণ করেছেন`, "", `profile:${user.id}`);
      } else {
        if (existing) await db.delete(schema.friendships).where(eq(schema.friendships.id, existing.id));
        relation = "none";
      }
      ctx.invalidateQueries();
      return { ok: true, relation };
    },
  }),

  activitiesData: defineAction({
    description: "Activity feed: friends' real activities (exams, badges, streaks, battles, lessons, challenges) or my own.",
    request: z.object({
      token: z.string().max(200), todayKey: z.string().max(10).default(""),
      tab: z.enum(["friends", "mine"]).default("friends"),
    }),
    response: z.object({
      items: z.array(z.object({
        id: z.number(), userId: z.number(), name: z.string(), isMe: z.boolean(), isSample: z.boolean(),
        kind: z.string(), title: z.string(), detail: z.string(), createdAt: z.string(),
      })),
      friendCount: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const friendIds = await friendIdsOf(ctx, user.id);
      const wanted = new Set(args.tab === "mine" ? [user.id] : friendIds);
      const users = await db.select().from(schema.users);
      const uMap = new Map(users.map((u) => [u.id, u]));
      const rows = (await db.select().from(schema.activities).orderBy(desc(schema.activities.id)))
        .filter((a) => wanted.has(a.userId)).slice(0, 50);
      return {
        friendCount: friendIds.length,
        items: rows.map((a) => ({
          id: a.id, userId: a.userId,
          name: uMap.get(a.userId)?.name ?? "ছাত্র",
          isMe: a.userId === user.id,
          isSample: uMap.get(a.userId)?.isSample === 1,
          kind: a.kind, title: a.title, detail: a.detail,
          createdAt: a.createdAt.toISOString(),
        })),
      };
    },
  }),

  battlesData: defineAction({
    description: "Battle hub: my open/finished 1v1 battles (expiry evaluated), friends available to challenge, and subjects with question counts.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      battles: z.array(z.object({
        id: z.number(), subject: z.string(), questionCount: z.number(), secondsPerQuestion: z.number(),
        status: z.string(), isSampleOpponent: z.boolean(),
        challengerId: z.number(), challengerName: z.string(),
        opponentId: z.number().nullable(), opponentName: z.string(),
        iAmChallenger: z.boolean(), myFinished: z.boolean(), opponentFinished: z.boolean(),
        myScore: z.number().nullable(), opponentScore: z.number().nullable(),
        winnerId: z.number().nullable(), sampleWon: z.boolean(), xpAwarded: z.number(),
        expiresAt: z.string(), createdAt: z.string(),
      })),
      friends: z.array(studentCardSchema),
      subjects: z.array(z.object({ subject: z.string(), count: z.number() })),
      wins: z.number(), losses: z.number(), draws: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const settings = await getSettings(ctx);
      const users = await db.select().from(schema.users);
      const uName = new Map(users.map((u) => [u.id, u.name]));
      const mine = (await db.select().from(schema.battles).orderBy(desc(schema.battles.id)))
        .filter((b) => b.challengerId === user.id || b.opponentId === user.id);
      const finalized: BattleRow[] = [];
      for (const b of mine) finalized.push(await finalizeBattle(ctx, b, settings));
      const cards = await studentCards(ctx, user, args.todayKey, settings);
      const questions = (await db.select().from(schema.questions)).filter((q) => q.qtype === "mcq");
      const subjMap = new Map<string, number>();
      for (const q of questions) subjMap.set(q.subject, (subjMap.get(q.subject) ?? 0) + 1);
      let wins = 0, losses = 0, draws = 0;
      for (const b of finalized) {
        if (b.status !== "finished" && b.status !== "expired") continue;
        if (b.winnerId === user.id) wins += 1;
        else if (b.winnerId != null || b.sampleWon === 1) losses += 1;
        else draws += 1;
      }
      return {
        battles: finalized.slice(0, 30).map((b) => {
          const iAmChallenger = b.challengerId === user.id;
          return {
            id: b.id, subject: b.subject, questionCount: parseIds(b.questionIds).length,
            secondsPerQuestion: b.secondsPerQuestion, status: b.status,
            isSampleOpponent: b.isSampleOpponent === 1,
            challengerId: b.challengerId, challengerName: uName.get(b.challengerId) ?? "ছাত্র",
            opponentId: b.opponentId,
            opponentName: b.isSampleOpponent === 1 ? "নমুনা প্রতিপক্ষ" : (uName.get(b.opponentId ?? -1) ?? "ছাত্র"),
            iAmChallenger,
            myFinished: iAmChallenger ? b.challengerFinishedAt != null : b.opponentFinishedAt != null,
            opponentFinished: iAmChallenger
              ? (b.isSampleOpponent === 1 ? b.challengerFinishedAt != null : b.opponentFinishedAt != null)
              : b.challengerFinishedAt != null,
            myScore: iAmChallenger ? b.challengerScore : b.opponentScore,
            opponentScore: (b.status === "finished" || b.status === "expired")
              ? (iAmChallenger ? b.opponentScore : b.challengerScore) : null,
            winnerId: b.winnerId, sampleWon: b.sampleWon === 1, xpAwarded: b.xpAwarded,
            expiresAt: b.expiresAt, createdAt: b.createdAt.toISOString(),
          };
        }),
        friends: cards.filter((c) => c.relation === "friends"),
        subjects: [...subjMap.entries()].map(([subject, count]) => ({ subject, count }))
          .sort((a, b) => b.count - a.count),
        wins, losses, draws,
      };
    },
  }),

  createBattle: defineAction({
    description: "Creates an asynchronous 1v1 battle against a friend, a random student, or a clearly labeled sample opponent; same question set for both, 24h expiry.",
    request: z.object({
      token: z.string().max(200),
      opponentId: z.number().int().positive().nullable().default(null),
      sampleOpponent: z.boolean().default(false),
      randomOpponent: z.boolean().default(false),
      subject: z.string().max(80).default(""),
      questionCount: z.number().int().min(3).max(30).default(10),
      secondsPerQuestion: z.number().int().min(10).max(120).default(30),
    }),
    response: z.object({ battleId: z.number(), opponentName: z.string(), questionCount: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      let opponentId: number | null = null;
      let opponentName = "নমুনা প্রতিপক্ষ";
      if (!args.sampleOpponent) {
        if (args.randomOpponent) {
          const others = (await db.select().from(schema.users))
            .filter((u) => u.role === "student" && u.isSample === 0 && u.id !== user.id);
          if (others.length === 0) {
            throw new Error("এখন অন্য কোনো ছাত্র পাওয়া যাচ্ছে না। নমুনা প্রতিপক্ষের সঙ্গে খেলুন বা বন্ধু যোগ করে চ্যালেঞ্জ করুন।");
          }
          const pick = others[Math.floor(Math.random() * others.length)];
          if (!pick) throw new Error("প্রতিপক্ষ পাওয়া যায়নি।");
          opponentId = pick.id; opponentName = pick.name;
        } else if (args.opponentId != null) {
          if (args.opponentId === user.id) throw new Error("নিজের সঙ্গে ব্যাটল করা যাবে না।");
          const other = (await db.select().from(schema.users).where(eq(schema.users.id, args.opponentId)).limit(1))[0];
          if (!other || other.role !== "student") throw new Error("প্রতিপক্ষ পাওয়া যায়নি।");
          if (other.isSample === 1) {
            opponentId = null; opponentName = "নমুনা প্রতিপক্ষ";
          } else {
            opponentId = other.id; opponentName = other.name;
          }
        } else {
          throw new Error("প্রতিপক্ষ বেছে নিন।");
        }
      }
      const pool = (await db.select().from(schema.questions))
        .filter((q) => q.qtype === "mcq" && (!args.subject || q.subject === args.subject));
      if (pool.length < 3) throw new Error("এই বিষয়ে যথেষ্ট প্রশ্ন নেই। অন্য বিষয় বেছে নিন।");
      const drawn = drawQuestions(pool, Math.min(args.questionCount, pool.length));
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const [inserted] = await db.insert(schema.battles).values({
        challengerId: user.id, opponentId,
        isSampleOpponent: opponentId == null ? 1 : 0,
        subject: args.subject,
        questionIds: JSON.stringify(drawn.map((q) => q.id)),
        secondsPerQuestion: args.secondsPerQuestion,
        status: "open", expiresAt,
      }).returning();
      if (!inserted) throw new Error("ব্যাটল তৈরি করা যায়নি।");
      if (opponentId != null) {
        await notifyUser(ctx, opponentId, "battle",
          `${user.name} আপনাকে ব্যাটলে চ্যালেঞ্জ করেছেন`,
          `${args.subject || "সাধারণ"} · ${drawn.length}টি প্রশ্ন · ২৪ ঘণ্টার মধ্যে খেলুন`,
          `battle:${inserted.id}`);
      }
      ctx.invalidateQueries();
      return { battleId: inserted.id, opponentName, questionCount: drawn.length };
    },
  }),

  battleDetail: defineAction({
    description: "Battle state for a participant. Answers and explanations are never sent until the battle is finished/expired; the opponent's score stays hidden until both finish.",
    request: z.object({ token: z.string().max(200), battleId: z.number().int().positive() }),
    response: z.object({
      id: z.number(), subject: z.string(), secondsPerQuestion: z.number(), status: z.string(),
      isSampleOpponent: z.boolean(), iAmChallenger: z.boolean(),
      myUserId: z.number(), challengerId: z.number(), opponentId: z.number().nullable(),
      challengerName: z.string(), opponentName: z.string(),
      myFinished: z.boolean(), opponentFinished: z.boolean(),
      myScore: z.number().nullable(), opponentScore: z.number().nullable(),
      myTimeSec: z.number().nullable(), opponentTimeSec: z.number().nullable(),
      winnerId: z.number().nullable(), sampleWon: z.boolean(), xpAwarded: z.number(),
      expiresAt: z.string(),
      questions: z.array(z.object({
        id: z.number(), text: z.string(), options: z.array(z.string()),
        subject: z.string(), chapter: z.string(), stimulus: z.string(),
        bookId: z.number(), bookPage: z.number(), bookQuote: z.string(),
      })),
      review: z.array(z.object({
        question: questionSchema, myChosen: z.number().nullable(), opponentChosen: z.number().nullable(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const settings = await getSettings(ctx);
      let battle = (await db.select().from(schema.battles).where(eq(schema.battles.id, args.battleId)).limit(1))[0];
      if (!battle) throw new Error("ব্যাটলটি পাওয়া যায়নি।");
      if (battle.challengerId !== user.id && battle.opponentId !== user.id) {
        throw new Error("এই ব্যাটলে আপনি অংশগ্রহণকারী নন।");
      }
      battle = await finalizeBattle(ctx, battle, settings);
      const users = await db.select().from(schema.users);
      const uName = new Map(users.map((u) => [u.id, u.name]));
      const iAmChallenger = battle.challengerId === user.id;
      const ids = parseIds(battle.questionIds);
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const decided = battle.status === "finished" || battle.status === "expired" || battle.status === "cancelled";
      const myAnswers = parseAnswers(iAmChallenger ? battle.challengerAnswers : battle.opponentAnswers);
      const oppAnswers = parseAnswers(iAmChallenger ? battle.opponentAnswers : battle.challengerAnswers);
      return {
        id: battle.id, subject: battle.subject, secondsPerQuestion: battle.secondsPerQuestion,
        status: battle.status, isSampleOpponent: battle.isSampleOpponent === 1, iAmChallenger,
        myUserId: user.id, challengerId: battle.challengerId, opponentId: battle.opponentId,
        challengerName: uName.get(battle.challengerId) ?? "ছাত্র",
        opponentName: battle.isSampleOpponent === 1 ? "নমুনা প্রতিপক্ষ" : (uName.get(battle.opponentId ?? -1) ?? "ছাত্র"),
        myFinished: iAmChallenger ? battle.challengerFinishedAt != null : battle.opponentFinishedAt != null,
        opponentFinished: iAmChallenger
          ? (battle.isSampleOpponent === 1 ? battle.challengerFinishedAt != null : battle.opponentFinishedAt != null)
          : battle.challengerFinishedAt != null,
        myScore: iAmChallenger ? battle.challengerScore : battle.opponentScore,
        opponentScore: decided ? (iAmChallenger ? battle.opponentScore : battle.challengerScore) : null,
        myTimeSec: iAmChallenger ? battle.challengerTimeSec : battle.opponentTimeSec,
        opponentTimeSec: decided ? (iAmChallenger ? battle.opponentTimeSec : battle.challengerTimeSec) : null,
        winnerId: battle.winnerId, sampleWon: battle.sampleWon === 1, xpAwarded: battle.xpAwarded,
        expiresAt: battle.expiresAt,
        questions: ids.map((qid) => qMap.get(qid)).filter((q): q is QuestionRow => Boolean(q)).map((q) => ({
          id: q.id, text: q.text, options: parseArr(q.options),
          subject: q.subject, chapter: q.chapter, stimulus: q.stimulus,
          bookId: typeof q.bookId === "number" ? q.bookId : 0,
          bookPage: typeof q.bookPage === "number" ? q.bookPage : 0,
          bookQuote: typeof q.bookQuote === "string" ? q.bookQuote : "",
        })),
        review: decided
          ? ids.map((qid, i) => {
              const q = qMap.get(qid);
              return q ? { question: toQuestion(q), myChosen: myAnswers[i] ?? null, opponentChosen: oppAnswers[i] ?? null } : null;
            }).filter((r): r is { question: QuestionOut; myChosen: number | null; opponentChosen: number | null } => r != null)
          : [],
      };
    },
  }),

  submitBattle: defineAction({
    description: "Submits my battle answers; the server scores them (answers never leave the server early), generates the labeled sample opponent's result when needed, and finalizes winner + XP.",
    request: z.object({
      token: z.string().max(200), battleId: z.number().int().positive(),
      answers: z.array(z.number().int().min(0).max(3).nullable()).max(30),
      timeSec: z.number().int().min(0).max(7200),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      myScore: z.number(), questionCount: z.number(), status: z.string(),
      opponentScore: z.number().nullable(), winnerId: z.number().nullable(),
      sampleWon: z.boolean(), xpAwarded: z.number(), iWon: z.boolean(), isDraw: z.boolean(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const settings = await getSettings(ctx);
      let battle = (await db.select().from(schema.battles).where(eq(schema.battles.id, args.battleId)).limit(1))[0];
      if (!battle) throw new Error("ব্যাটলটি পাওয়া যায়নি।");
      if (battle.challengerId !== user.id && battle.opponentId !== user.id) {
        throw new Error("এই ব্যাটলে আপনি অংশগ্রহণকারী নন।");
      }
      battle = await finalizeBattle(ctx, battle, settings);
      if (battle.status !== "open") throw new Error("এই ব্যাটলের সময় শেষ হয়ে গেছে।");
      const iAmChallenger = battle.challengerId === user.id;
      if (iAmChallenger ? battle.challengerFinishedAt != null : battle.opponentFinishedAt != null) {
        throw new Error("আপনি আগেই এই ব্যাটল খেলেছেন।");
      }
      const ids = parseIds(battle.questionIds);
      if (args.answers.length !== ids.length) throw new Error("সব প্রশ্নের উত্তর পাঠানো হয়নি।");
      const maxTime = ids.length * battle.secondsPerQuestion + 60;
      const timeSec = Math.min(args.timeSec, maxTime);
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      let score = 0;
      const attemptRows: (typeof schema.attempts.$inferInsert)[] = [];
      const dayKey = validDayKey(args.dayKey);
      ids.forEach((qid, i) => {
        const q = qMap.get(qid);
        const chosen = args.answers[i] ?? null;
        if (!q || chosen == null) return;
        const correct = chosen === q.correctIndex;
        if (correct) score += 1;
        attemptRows.push({
          userId: user.id, questionId: qid, chosenIndex: chosen,
          correct: correct ? 1 : 0, mode: "battle", timeMs: 0, dayKey,
        });
      });
      if (attemptRows.length) await db.insert(schema.attempts).values(attemptRows);
      await markActivity(ctx, user.id, dayKey, "battle");
      const now = new Date();
      if (iAmChallenger) {
        await db.update(schema.battles).set({
          challengerAnswers: JSON.stringify(args.answers), challengerScore: score,
          challengerTimeSec: timeSec, challengerFinishedAt: now,
        }).where(eq(schema.battles.id, battle.id));
      } else {
        await db.update(schema.battles).set({
          opponentAnswers: JSON.stringify(args.answers), opponentScore: score,
          opponentTimeSec: timeSec, opponentFinishedAt: now,
        }).where(eq(schema.battles.id, battle.id));
      }
      // Labeled sample opponent plays instantly with a deterministic result.
      if (battle.isSampleOpponent === 1 && iAmChallenger) {
        let seed = (battle.id * 2654435761) % 2147483647;
        const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
        const sampleCorrect = Math.max(0, Math.min(ids.length, Math.round(ids.length * (0.45 + 0.35 * rand()))));
        const sampleTime = Math.round(ids.length * battle.secondsPerQuestion * (0.5 + 0.4 * rand()));
        const order = ids.map((_, i) => i).sort(() => rand() - 0.5);
        const correctSet = new Set(order.slice(0, sampleCorrect));
        const sampleAnswers = ids.map((qid, i) => {
          const q = qMap.get(qid);
          if (!q) return null;
          return correctSet.has(i) ? q.correctIndex : (q.correctIndex + 1) % 4;
        });
        await db.update(schema.battles).set({
          opponentAnswers: JSON.stringify(sampleAnswers), opponentScore: sampleCorrect,
          opponentTimeSec: sampleTime, opponentFinishedAt: now,
        }).where(eq(schema.battles.id, battle.id));
      }
      const refreshed = (await db.select().from(schema.battles).where(eq(schema.battles.id, battle.id)).limit(1))[0] ?? battle;
      const done = await finalizeBattle(ctx, refreshed, settings);
      await syncRevision(ctx, user.id, dayKey);
      ctx.invalidateQueries();
      const decided = done.status === "finished" || done.status === "expired";
      return {
        myScore: score, questionCount: ids.length, status: done.status,
        opponentScore: decided ? (iAmChallenger ? done.opponentScore : done.challengerScore) : null,
        winnerId: done.winnerId, sampleWon: done.sampleWon === 1,
        xpAwarded: done.winnerId === user.id ? done.xpAwarded : 0,
        iWon: done.winnerId === user.id,
        isDraw: decided && done.winnerId == null && done.sampleWon === 0,
      };
    },
  }),

  revisionData: defineAction({
    description: "Smart revision queue (spaced repetition 1-3-7-15-30 days): due-today questions, upcoming schedule, and revision stats. Mistakes and saved questions enter automatically.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      due: z.array(z.object({
        itemId: z.number(), question: questionSchema, source: z.string(),
        stage: z.number(), dueDayKey: z.string(), reviews: z.number(),
      })),
      upcoming: z.array(z.object({ dayKey: z.string(), count: z.number() })),
      stats: z.object({
        total: z.number(), dueCount: z.number(), mastered: z.number(),
        totalReviews: z.number(), totalCorrect: z.number(), revisionStreak: z.number(),
      }),
      savedIds: z.array(z.number()),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      await syncRevision(ctx, user.id, today);
      const items = await db.select().from(schema.revisionItems).where(eq(schema.revisionItems.userId, user.id));
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const due = items.filter((i) => i.dueDayKey <= today && qMap.has(i.questionId))
        .sort((a, b) => a.dueDayKey.localeCompare(b.dueDayKey) || a.stage - b.stage)
        .slice(0, 50)
        .map((i) => ({
          itemId: i.id, question: toQuestion(qMap.get(i.questionId) as QuestionRow),
          source: i.source, stage: i.stage, dueDayKey: i.dueDayKey, reviews: i.reviews,
        }));
      const upcomingMap = new Map<string, number>();
      for (const i of items) {
        if (i.dueDayKey > today) upcomingMap.set(i.dueDayKey, (upcomingMap.get(i.dueDayKey) ?? 0) + 1);
      }
      const actRows = (await db.select().from(schema.activityDays).where(eq(schema.activityDays.userId, user.id)))
        .filter((a) => a.kind === "revision").map((a) => a.dayKey);
      const actSet = new Set(actRows);
      let revisionStreak = 0;
      let cursor = actSet.has(today) ? today : addDaysKey(today, -1);
      while (actSet.has(cursor)) { revisionStreak += 1; cursor = addDaysKey(cursor, -1); }
      const savedRows = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, user.id));
      return {
        due,
        upcoming: [...upcomingMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))
          .slice(0, 14).map(([dayKey, count]) => ({ dayKey, count })),
        stats: {
          total: items.length, dueCount: items.filter((i) => i.dueDayKey <= today).length,
          mastered: items.filter((i) => i.stage >= 3).length,
          totalReviews: items.reduce((s, i) => s + i.reviews, 0),
          totalCorrect: items.reduce((s, i) => s + i.correctCount, 0),
          revisionStreak,
        },
        savedIds: savedRows.map((s) => s.questionId),
      };
    },
  }),

  answerRevision: defineAction({
    description: "Answers one smart-revision question: correct advances the interval (1-3-7-15-30 days), wrong resets to 1 day; awards revision XP and records the attempt.",
    request: z.object({
      token: z.string().max(200), questionId: z.number().int().positive(),
      chosenIndex: z.number().int().min(0).max(3),
      timeMs: z.number().int().min(0).max(3600000).default(0),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      correct: z.boolean(), correctIndex: z.number(), explanation: z.string(),
      videoId: z.string().nullable(), xpEarned: z.number(),
      stage: z.number(), nextDueDayKey: z.string(), intervalDays: z.number(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.dayKey);
      const question = (await db.select().from(schema.questions).where(eq(schema.questions.id, args.questionId)).limit(1))[0];
      if (!question) throw new Error("প্রশ্নটি পাওয়া যায়নি।");
      await syncRevision(ctx, user.id, today);
      let item = (await db.select().from(schema.revisionItems)
        .where(and(eq(schema.revisionItems.userId, user.id), eq(schema.revisionItems.questionId, question.id))).limit(1))[0];
      if (!item) {
        const [inserted] = await db.insert(schema.revisionItems).values({
          userId: user.id, questionId: question.id, source: "mistake", stage: 0, dueDayKey: today,
        }).returning();
        item = inserted;
      }
      if (!item) throw new Error("রিভিশন আইটেম তৈরি করা যায়নি।");
      const correct = args.chosenIndex === question.correctIndex;
      await db.insert(schema.attempts).values({
        userId: user.id, questionId: question.id, chosenIndex: args.chosenIndex,
        correct: correct ? 1 : 0, mode: "revision", timeMs: args.timeMs, dayKey: today,
      });
      const nextStage = correct ? Math.min(item.stage + 1, REVISION_INTERVALS.length - 1) : 0;
      const intervalDays = REVISION_INTERVALS[nextStage] ?? 1;
      const nextDueDayKey = addDaysKey(today, intervalDays);
      await db.update(schema.revisionItems).set({
        stage: nextStage, dueDayKey: nextDueDayKey,
        lastResult: correct ? "correct" : "wrong",
        reviews: item.reviews + 1,
        correctCount: item.correctCount + (correct ? 1 : 0),
        updatedAt: new Date(),
      }).where(eq(schema.revisionItems.id, item.id));
      if (correct) {
        await db.update(schema.examMistakes).set({ resolved: 1, resolvedAt: new Date() })
          .where(and(
            eq(schema.examMistakes.userId, user.id),
            eq(schema.examMistakes.questionId, question.id),
            eq(schema.examMistakes.resolved, 0),
          ));
      }
      const settings = await getSettings(ctx);
      const xpRes = correct
        ? await awardXp(ctx, user.id, settings.revisionCorrectXp, "revision", `revision:q${question.id}`, today, { oncePerDay: true })
        : { granted: 0 };
      await markActivity(ctx, user.id, today, "revision");
      ctx.invalidateQueries();
      return {
        correct, correctIndex: question.correctIndex, explanation: question.explanation,
        videoId: question.videoId, xpEarned: xpRes.granted,
        stage: nextStage, nextDueDayKey, intervalDays,
      };
    },
  }),

  analyticsData: defineAction({
    description: "Student analytics: weak subjects/chapters, accuracy over the last 14 days, average time per question, and exam score history — all from real attempts.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      weakSubjects: z.array(z.object({ subject: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      weakChapters: z.array(z.object({ subject: z.string(), chapter: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      accuracySeries: z.array(z.object({ dayKey: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      avgTimeSec: z.number(), timedCount: z.number(),
      examSeries: z.array(z.object({
        id: z.number(), title: z.string(), kind: z.string(), scorePct: z.number(),
        score: z.number(), totalMarks: z.number(), submittedAt: z.string().nullable(),
      })),
      subjects: z.array(z.object({ subject: z.string(), total: z.number(), correct: z.number(), accuracy: z.number(), available: z.number() })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const attempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id));
      const subjMap = new Map<string, { subject: string; total: number; correct: number }>();
      const chapMap = new Map<string, { subject: string; chapter: string; total: number; correct: number }>();
      for (const a of attempts) {
        const q = qMap.get(a.questionId);
        if (!q) continue;
        const s = subjMap.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0 };
        s.total += 1; s.correct += a.correct; subjMap.set(q.subject, s);
        if (q.chapter) {
          const key = `${q.subject}|${q.chapter}`;
          const c = chapMap.get(key) ?? { subject: q.subject, chapter: q.chapter, total: 0, correct: 0 };
          c.total += 1; c.correct += a.correct; chapMap.set(key, c);
        }
      }
      const withAcc = <T extends { total: number; correct: number }>(rows: T[]) =>
        rows.map((r) => ({ ...r, accuracy: r.total ? Math.round((r.correct / r.total) * 100) : 0 }));
      const availableMap = new Map<string, number>();
      for (const q of allQ) if (q.qtype === "mcq") availableMap.set(q.subject, (availableMap.get(q.subject) ?? 0) + 1);
      const accuracySeries = [];
      for (let i = 13; i >= 0; i--) {
        const dayKey = addDaysKey(today, -i);
        const dayAttempts = attempts.filter((a) => a.dayKey === dayKey);
        const correct = dayAttempts.filter((a) => a.correct === 1).length;
        accuracySeries.push({
          dayKey, total: dayAttempts.length, correct,
          accuracy: dayAttempts.length ? Math.round((correct / dayAttempts.length) * 100) : 0,
        });
      }
      const timed = attempts.filter((a) => a.timeMs > 0);
      const exams = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, user.id)))
        .filter((a) => a.status === "submitted")
        .sort((a, b) => (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0));
      return {
        weakSubjects: withAcc([...subjMap.values()]).sort((a, b) => a.accuracy - b.accuracy || b.total - a.total).slice(0, 5),
        weakChapters: withAcc([...chapMap.values()]).filter((c) => c.correct < c.total)
          .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total).slice(0, 8),
        accuracySeries,
        avgTimeSec: timed.length ? Math.round(timed.reduce((s, a) => s + a.timeMs, 0) / timed.length / 100) / 10 : 0,
        timedCount: timed.length,
        examSeries: exams.slice(-20).map((a) => ({
          id: a.id, title: a.title, kind: a.kind,
          scorePct: a.totalMarks > 0 ? Math.max(0, Math.round((a.score / a.totalMarks) * 100)) : 0,
          score: a.score, totalMarks: a.totalMarks,
          submittedAt: a.submittedAt?.toISOString() ?? null,
        })),
        subjects: withAcc([...subjMap.values()])
          .map((s) => ({ ...s, available: availableMap.get(s.subject) ?? 0 }))
          .sort((a, b) => b.total - a.total),
      };
    },
  }),

  subjectProgress: defineAction({
    description: "Subject progress detail: correct/wrong/skipped donut data, attempted vs available progress, chapter accuracy bars, and wrong questions with paper chips.",
    request: z.object({ token: z.string().max(200), subject: z.string().min(1).max(80) }),
    response: z.object({
      subject: z.string(), correct: z.number(), wrong: z.number(), skipped: z.number(),
      attempted: z.number(), uniqueAttempted: z.number(), available: z.number(), accuracy: z.number(),
      chapters: z.array(z.object({ chapter: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      wrongQuestions: z.array(questionSchema),
      savedIds: z.array(z.number()),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const allQ = await db.select().from(schema.questions);
      const subjectQs = allQ.filter((q) => q.subject === args.subject && q.qtype === "mcq");
      const qMap = new Map(subjectQs.map((q) => [q.id, q]));
      const attempts = (await db.select().from(schema.attempts).where(eq(schema.attempts.userId, user.id)))
        .filter((a) => qMap.has(a.questionId));
      const correct = attempts.filter((a) => a.correct === 1).length;
      const wrong = attempts.length - correct;
      // Skipped: unanswered questions of this subject inside submitted exams.
      let skipped = 0;
      const exams = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, user.id)))
        .filter((a) => a.status === "submitted");
      for (const exam of exams) {
        const ids = parseIds(exam.questionIds);
        const answers = parseAnswers(exam.answers);
        ids.forEach((qid, i) => {
          if (qMap.has(qid) && (answers[i] ?? null) == null) skipped += 1;
        });
      }
      const chapMap = new Map<string, { chapter: string; total: number; correct: number }>();
      for (const a of attempts) {
        const q = qMap.get(a.questionId);
        if (!q) continue;
        const chapter = q.chapter || "সাধারণ";
        const c = chapMap.get(chapter) ?? { chapter, total: 0, correct: 0 };
        c.total += 1; c.correct += a.correct; chapMap.set(chapter, c);
      }
      const latest = new Map<number, number>();
      for (const a of [...attempts].sort((x, y) => y.id - x.id)) {
        if (!latest.has(a.questionId)) latest.set(a.questionId, a.correct);
      }
      const wrongQuestions = [...latest.entries()]
        .filter(([, c]) => c === 0)
        .map(([qid]) => qMap.get(qid))
        .filter((q): q is QuestionRow => Boolean(q))
        .slice(0, 30).map(toQuestion);
      const savedRows = await db.select().from(schema.savedQuestions).where(eq(schema.savedQuestions.userId, user.id));
      return {
        subject: args.subject, correct, wrong, skipped,
        attempted: attempts.length,
        uniqueAttempted: new Set(attempts.map((a) => a.questionId)).size,
        available: subjectQs.length,
        accuracy: attempts.length ? Math.round((correct / attempts.length) * 100) : 0,
        chapters: [...chapMap.values()]
          .map((c) => ({ ...c, accuracy: c.total ? Math.round((c.correct / c.total) * 100) : 0 }))
          .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total),
        wrongQuestions,
        savedIds: savedRows.map((s) => s.questionId),
      };
    },
  }),

  publicProfile: defineAction({
    description: "Another student's public study profile: card, stats, badges, subject summary, recent exams with scores, mistake topics, discussion posts, and recent activity, with friend relation for the add-friend button.",
    request: z.object({
      token: z.string().max(200), userId: z.number().int().positive(),
      todayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      card: studentCardSchema,
      stats: z.object({
        attempted: z.number(), correctCount: z.number(), accuracy: z.number(),
        examCount: z.number(), longestStreak: z.number(), friendCount: z.number(),
      }),
      badges: z.array(z.object({ key: z.string(), title: z.string(), desc: z.string(), icon: z.string(), unlocked: z.boolean() })),
      subjects: z.array(z.object({ subject: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      recentActivity: z.array(z.object({ id: z.number(), kind: z.string(), title: z.string(), detail: z.string(), createdAt: z.string() })),
      recentExams: z.array(z.object({
        title: z.string(), score: z.number(), totalMarks: z.number(),
        correctCount: z.number(), wrongCount: z.number(), submittedAt: z.string(),
      })),
      mistakeTopics: z.array(z.object({ subject: z.string(), chapter: z.string(), topic: z.string(), count: z.number() })),
      recentMistakes: z.array(z.object({ question: z.string(), subject: z.string(), chapter: z.string(), topic: z.string() })),
      discussion: z.object({
        postCount: z.number(), commentCount: z.number(),
        recentPosts: z.array(z.object({ body: z.string(), subject: z.string(), createdAt: z.string() })),
      }),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const settings = await getSettings(ctx);
      const cards = await studentCards(ctx, user, args.todayKey, settings);
      const card = cards.find((c) => c.userId === args.userId);
      if (!card) throw new Error("ছাত্রটি পাওয়া যায়নি।");
      const attempts = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, args.userId));
      const correctCount = attempts.filter((a) => a.correct === 1).length;
      const examCount = (await db.select().from(schema.examAttempts).where(eq(schema.examAttempts.userId, args.userId)))
        .filter((a) => a.status === "submitted").length;
      const info = await streakInfo(ctx, args.userId, args.todayKey, settings, false);
      const badgeRows = await db.select().from(schema.userBadges).where(eq(schema.userBadges.userId, args.userId));
      const owned = new Set(badgeRows.map((b) => b.badgeKey));
      const disabled = new Set(settings.disabledBadges);
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const subjMap = new Map<string, { subject: string; total: number; correct: number }>();
      for (const a of attempts) {
        const q = qMap.get(a.questionId);
        if (!q) continue;
        const s = subjMap.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0 };
        s.total += 1; s.correct += a.correct; subjMap.set(q.subject, s);
      }
      const recentActivity = (await db.select().from(schema.activities)
        .where(eq(schema.activities.userId, args.userId)).orderBy(desc(schema.activities.id))).slice(0, 10);
      const submittedExams = (await db.select().from(schema.examAttempts)
        .where(eq(schema.examAttempts.userId, args.userId)))
        .filter((a) => a.status === "submitted")
        .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
      // Mistakes: latest attempt per question is wrong (practice) + exam mistakes.
      const latestByQ = new Map<number, (typeof attempts)[number]>();
      for (const a of [...attempts].sort((x, y) => x.id - y.id)) latestByQ.set(a.questionId, a);
      const mistakeQIds = new Set<number>();
      for (const a of latestByQ.values()) if (a.correct === 0) mistakeQIds.add(a.questionId);
      const examMistakeRows = (await db.select().from(schema.examMistakes)
        .where(eq(schema.examMistakes.userId, args.userId))).filter((m) => m.resolved === 0);
      for (const m of examMistakeRows) mistakeQIds.add(m.questionId);
      const topicMap = new Map<string, { subject: string; chapter: string; topic: string; count: number }>();
      for (const qid of mistakeQIds) {
        const q = qMap.get(qid);
        if (!q) continue;
        const key = `${q.subject}|${q.chapter}|${q.topic}`;
        const e = topicMap.get(key) ?? { subject: q.subject, chapter: q.chapter, topic: q.topic, count: 0 };
        e.count += 1; topicMap.set(key, e);
      }
      const myPosts = (await db.select().from(schema.discussionPosts)
        .where(eq(schema.discussionPosts.userId, args.userId)))
        .filter((post) => post.hidden === 0)
        .sort((a, b) => b.id - a.id);
      const myComments = await db.select().from(schema.discussionComments)
        .where(eq(schema.discussionComments.userId, args.userId));
      return {
        card,
        stats: {
          attempted: attempts.length, correctCount,
          accuracy: attempts.length ? Math.round((correctCount / attempts.length) * 100) : 0,
          examCount, longestStreak: info.longest,
          friendCount: (await friendIdsOf(ctx, args.userId)).length,
        },
        badges: BADGES.filter((b) => !disabled.has(b.key)).map((b) => ({
          key: b.key, title: b.title, desc: b.desc, icon: b.icon, unlocked: owned.has(b.key),
        })),
        subjects: [...subjMap.values()]
          .map((s) => ({ ...s, accuracy: s.total ? Math.round((s.correct / s.total) * 100) : 0 }))
          .sort((a, b) => b.total - a.total),
        recentActivity: recentActivity.map((a) => ({
          id: a.id, kind: a.kind, title: a.title, detail: a.detail, createdAt: a.createdAt.toISOString(),
        })),
        recentExams: submittedExams.slice(0, 10).map((a) => ({
          title: a.title, score: a.score, totalMarks: a.totalMarks,
          correctCount: a.correctCount, wrongCount: a.wrongCount,
          submittedAt: (a.submittedAt ?? a.startedAt).toISOString(),
        })),
        mistakeTopics: [...topicMap.values()].sort((a, b) => b.count - a.count).slice(0, 12),
        recentMistakes: [...mistakeQIds].slice(-10).reverse()
          .map((qid) => qMap.get(qid))
          .filter((q): q is NonNullable<typeof q> => Boolean(q))
          .map((q) => ({ question: q.text.slice(0, 140), subject: q.subject, chapter: q.chapter, topic: q.topic })),
        discussion: {
          postCount: myPosts.length,
          commentCount: myComments.filter((c) => c.hidden === 0).length,
          recentPosts: myPosts.slice(0, 5).map((post) => ({
            body: post.body.slice(0, 200), subject: post.subject,
            createdAt: post.createdAt.toISOString(),
          })),
        },
      };
    },
  }),

  adminGamification: defineAction({
    description: "Admin only: gamification analytics (most-missed questions, weak subjects, active students, daily practice/exam counts, league distribution, battle counts) plus current game settings and badge definitions.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({
      settings: settingsSchema,
      badgeDefs: z.array(z.object({ key: z.string(), title: z.string(), desc: z.string() })),
      mostMissed: z.array(z.object({
        questionId: z.number(), text: z.string(), subject: z.string(), chapter: z.string(),
        wrong: z.number(), total: z.number(),
      })),
      weakSubjects: z.array(z.object({ subject: z.string(), total: z.number(), correct: z.number(), accuracy: z.number() })),
      activeToday: z.number(), activeWeek: z.number(), totalStudents: z.number(),
      dailyCounts: z.array(z.object({ dayKey: z.string(), practice: z.number(), exam: z.number() })),
      leagueDistribution: z.array(z.object({ index: z.number(), name: z.string(), count: z.number() })),
      battleCounts: z.object({ total: z.number(), open: z.number(), finished: z.number() }),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const today = validDayKey(args.todayKey);
      const settings = await getSettings(ctx);
      const allQ = await db.select().from(schema.questions);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const attempts = await db.select().from(schema.attempts);
      const perQ = new Map<number, { wrong: number; total: number }>();
      const subjMap = new Map<string, { subject: string; total: number; correct: number }>();
      for (const a of attempts) {
        const entry = perQ.get(a.questionId) ?? { wrong: 0, total: 0 };
        entry.total += 1;
        if (a.correct === 0) entry.wrong += 1;
        perQ.set(a.questionId, entry);
        const q = qMap.get(a.questionId);
        if (q) {
          const s = subjMap.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0 };
          s.total += 1; s.correct += a.correct; subjMap.set(q.subject, s);
        }
      }
      const students = (await db.select().from(schema.users)).filter((u) => u.role === "student" && u.isSample === 0);
      const actRows = await db.select().from(schema.activityDays);
      const weekStart = weekStartKey(today);
      const activeToday = new Set(actRows.filter((a) => a.dayKey === today).map((a) => a.userId)).size;
      const activeWeek = new Set(actRows.filter((a) => a.dayKey >= weekStart && a.dayKey <= today).map((a) => a.userId)).size;
      const dailyCounts = [];
      for (let i = 13; i >= 0; i--) {
        const dayKey = addDaysKey(today, -i);
        const dayAttempts = attempts.filter((a) => a.dayKey === dayKey);
        dailyCounts.push({
          dayKey,
          practice: dayAttempts.filter((a) => a.mode !== "exam").length,
          exam: dayAttempts.filter((a) => a.mode === "exam").length,
        });
      }
      const leagueRows = await db.select().from(schema.leagueState);
      const totals = await xpTotals(ctx);
      const leagueDistribution = LEAGUES.map((l, index) => ({
        index, name: l.name,
        count: students.filter((u) => {
          const row = leagueRows.find((r) => r.userId === u.id);
          return (row?.leagueIndex ?? leagueIndexForXp(totals.get(u.id) ?? 0)) === index;
        }).length,
      }));
      const allBattles = await db.select().from(schema.battles);
      return {
        settings,
        badgeDefs: BADGES.map((b) => ({ key: b.key, title: b.title, desc: b.desc })),
        mostMissed: [...perQ.entries()]
          .filter(([, v]) => v.wrong > 0)
          .sort((a, b) => b[1].wrong - a[1].wrong)
          .slice(0, 10)
          .map(([questionId, v]) => {
            const q = qMap.get(questionId);
            return {
              questionId, text: q?.text ?? "(মুছে ফেলা প্রশ্ন)",
              subject: q?.subject ?? "", chapter: q?.chapter ?? "",
              wrong: v.wrong, total: v.total,
            };
          }),
        weakSubjects: [...subjMap.values()]
          .map((s) => ({ ...s, accuracy: s.total ? Math.round((s.correct / s.total) * 100) : 0 }))
          .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total).slice(0, 8),
        activeToday, activeWeek, totalStudents: students.length,
        dailyCounts, leagueDistribution,
        battleCounts: {
          total: allBattles.length,
          open: allBattles.filter((b) => b.status === "open").length,
          finished: allBattles.filter((b) => b.status === "finished" || b.status === "expired").length,
        },
      };
    },
  }),

  updateGameSettings: defineAction({
    description: "Admin only: updates XP values, daily XP cap, streak freezes per month, challenge targets/rewards, and disabled badges.",
    request: z.object({ token: z.string().max(200), settings: settingsSchema }),
    response: z.object({ ok: z.boolean(), settings: settingsSchema }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await saveSettings(ctx, args.settings);
      ctx.invalidateQueries();
      return { ok: true, settings: args.settings };
    },
  }),

  videoCatalog: defineAction({
    description: "Video class sector catalog: subject channels, synced videos, playlists, and the signed-in student's subscriptions, reactions, watch-later, history, notifications. Empty token returns the public guest home feed.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      channels: z.array(channelOutSchema),
      videos: z.array(channelVideoOutSchema),
      playlists: z.array(playlistOutSchema),
      my: z.object({
        userId: z.number(),
        subscriptions: z.array(z.object({ channelId: z.number(), bell: z.string() })),
        reactions: z.array(z.object({ videoId: z.number(), value: z.number() })),
        watchLaterIds: z.array(z.number()),
        notInterestedIds: z.array(z.number()),
        history: z.array(z.object({
          videoId: z.number(), positionSec: z.number(), durationSec: z.number(), updatedAt: z.number(),
        })),
        historyPaused: z.boolean(),
        notifications: z.array(z.object({
          videoId: z.number(), channelId: z.number(), title: z.string(),
          channelName: z.string(), createdAt: z.number(), seen: z.boolean(),
        })),
      }),
    }),
    async handler(ctx, args) {
      await ensureVideoSeed(ctx);
      // Guest home: no/invalid token still gets the public feed (YouTube-like
      // home before login); personal lists come back empty.
      let user: UserRow | null = null;
      if (args.token) { try { user = await requireUser(ctx, args.token); } catch { user = null; } }
      const uid = user?.id ?? -1;
      const db = ctx.db<typeof schema>();
      const [channelRows, allVideos, subs, reactions, commentRows, playlistRows, items, prefs, historyRows, watchLaterRows, notInterestedRows] = await Promise.all([
        db.select().from(schema.videoChannels).orderBy(asc(schema.videoChannels.sortOrder)),
        db.select().from(schema.channelVideos).orderBy(desc(schema.channelVideos.createdAt)),
        db.select().from(schema.channelSubscriptions),
        db.select().from(schema.videoReactions),
        db.select().from(schema.classVideoComments),
        db.select().from(schema.videoPlaylists).orderBy(desc(schema.videoPlaylists.id)),
        db.select().from(schema.playlistItems).orderBy(asc(schema.playlistItems.sortOrder)),
        user ? db.select().from(schema.userVideoPrefs).where(eq(schema.userVideoPrefs.userId, uid)).limit(1) : Promise.resolve([]),
        user ? db.select().from(schema.videoHistory).where(eq(schema.videoHistory.userId, uid)) : Promise.resolve([]),
        user ? db.select().from(schema.watchLater).where(eq(schema.watchLater.userId, uid)) : Promise.resolve([]),
        user ? db.select().from(schema.notInterestedVideos).where(eq(schema.notInterestedVideos.userId, uid)) : Promise.resolve([]),
      ]);
      const channels = channelRows.filter((c) => c.active === 1 || user?.role === "admin");
      const videos = allVideos.filter((v) => videoVisibleTo(v, user));
      const comments = commentRows.filter((c) => c.hidden === 0);
      const subCount = new Map<number, number>();
      for (const s of subs) subCount.set(s.channelId, (subCount.get(s.channelId) ?? 0) + 1);
      const vidCount = new Map<number, number>();
      for (const v of videos) vidCount.set(v.channelId, (vidCount.get(v.channelId) ?? 0) + 1);
      const likeMap = new Map<number, { likes: number; dislikes: number }>();
      for (const r of reactions) {
        const e = likeMap.get(r.videoId) ?? { likes: 0, dislikes: 0 };
        if (r.value > 0) e.likes += 1; else e.dislikes += 1;
        likeMap.set(r.videoId, e);
      }
      const commentMap = new Map<number, number>();
      for (const c of comments) commentMap.set(c.videoId, (commentMap.get(c.videoId) ?? 0) + 1);
      const visibleIds = new Set(videos.map((v) => v.id));
      const playlists = playlistRows
        .filter((p) => p.ownerId === null || p.ownerId === uid || p.visibility === "public");
      const itemsByPlaylist = new Map<number, number[]>();
      for (const it of items) {
        if (!visibleIds.has(it.videoId)) continue;
        const arr = itemsByPlaylist.get(it.playlistId) ?? [];
        arr.push(it.videoId);
        itemsByPlaylist.set(it.playlistId, arr);
      }
      const mySubs = subs.filter((s) => s.userId === uid);
      const pref = prefs[0];
      const seenAt = pref?.notifSeenAt?.getTime() ?? 0;
      const subSince = new Map(mySubs.map((s) => [s.channelId, s.createdAt.getTime()]));
      const channelName = new Map(channels.map((c) => [c.id, c.name]));
      const notifications = videos
        .filter((v) => {
          const since = subSince.get(v.channelId);
          return since !== undefined && v.createdAt.getTime() > since - 1000;
        })
        .slice(0, 30)
        .map((v) => ({
          videoId: v.id, channelId: v.channelId, title: v.title,
          channelName: channelName.get(v.channelId) ?? "",
          createdAt: v.createdAt.getTime(), seen: v.createdAt.getTime() <= seenAt,
        }));
      const history = [...historyRows]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      return {
        channels: channels.map((c) => toChannelOut(c, subCount.get(c.id) ?? 0, vidCount.get(c.id) ?? 0)),
        videos: await Promise.all(videos.map((v) => toVideoOut(
          ctx, v, likeMap.get(v.id)?.likes ?? 0, likeMap.get(v.id)?.dislikes ?? 0, commentMap.get(v.id) ?? 0,
        ))),
        playlists: playlists.map((p) => toPlaylistOut(p, itemsByPlaylist.get(p.id) ?? [])),
        my: {
          userId: uid,
          subscriptions: mySubs.map((s) => ({ channelId: s.channelId, bell: s.bell })),
          reactions: reactions.filter((r) => r.userId === uid)
            .map((r) => ({ videoId: r.videoId, value: r.value })),
          watchLaterIds: watchLaterRows.map((w) => w.videoId),
          notInterestedIds: notInterestedRows.map((w) => w.videoId),
          history: history.map((h) => ({
            videoId: h.videoId, positionSec: h.positionSec,
            durationSec: h.durationSec, updatedAt: h.updatedAt.getTime(),
          })),
          historyPaused: pref?.historyPaused === 1,
          notifications,
        },
      };
    },
  }),

  toggleSubscribe: defineAction({
    description: "Subscribes or unsubscribes the student to a subject channel; returns the new state and subscriber count.",
    request: z.object({ token: z.string().max(200), channelId: z.number().int().positive() }),
    response: z.object({ subscribed: z.boolean(), bell: z.string(), subscribers: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.channelSubscriptions)
        .where(and(eq(schema.channelSubscriptions.userId, user.id), eq(schema.channelSubscriptions.channelId, args.channelId)))
        .limit(1))[0];
      let subscribed = false;
      let bell = "all";
      if (existing) {
        await db.delete(schema.channelSubscriptions).where(eq(schema.channelSubscriptions.id, existing.id));
      } else {
        await db.insert(schema.channelSubscriptions).values({ userId: user.id, channelId: args.channelId, bell: "all" });
        subscribed = true;
      }
      const all = await db.select().from(schema.channelSubscriptions)
        .where(eq(schema.channelSubscriptions.channelId, args.channelId));
      ctx.invalidateQueries();
      return { subscribed, bell, subscribers: all.length };
    },
  }),

  setChannelBell: defineAction({
    description: "Sets the notification bell preference (all/none) for a subscribed channel.",
    request: z.object({ token: z.string().max(200), channelId: z.number().int().positive(), bell: z.enum(["all", "none"]) }),
    response: z.object({ ok: z.boolean(), bell: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.channelSubscriptions).set({ bell: args.bell })
        .where(and(eq(schema.channelSubscriptions.userId, user.id), eq(schema.channelSubscriptions.channelId, args.channelId)));
      ctx.invalidateQueries();
      return { ok: true, bell: args.bell };
    },
  }),

  reactVideo: defineAction({
    description: "Like/dislike toggle for a class video; returns counts and the student's current reaction.",
    request: z.object({ token: z.string().max(200), videoId: z.number().int().positive(), value: z.number().int() }),
    response: z.object({ likes: z.number(), dislikes: z.number(), myReaction: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const value = args.value > 0 ? 1 : -1;
      const existing = (await db.select().from(schema.videoReactions)
        .where(and(eq(schema.videoReactions.userId, user.id), eq(schema.videoReactions.videoId, args.videoId)))
        .limit(1))[0];
      let myReaction = 0;
      if (existing && existing.value === value) {
        await db.delete(schema.videoReactions).where(eq(schema.videoReactions.id, existing.id));
      } else if (existing) {
        await db.update(schema.videoReactions).set({ value }).where(eq(schema.videoReactions.id, existing.id));
        myReaction = value;
      } else {
        await db.insert(schema.videoReactions).values({ userId: user.id, videoId: args.videoId, value });
        myReaction = value;
      }
      const all = await db.select().from(schema.videoReactions)
        .where(eq(schema.videoReactions.videoId, args.videoId));
      ctx.invalidateQueries();
      return {
        likes: all.filter((r) => r.value > 0).length,
        dislikes: all.filter((r) => r.value < 0).length,
        myReaction,
      };
    },
  }),

  recordWatch: defineAction({
    description: "Records a video view (once per student per 6 hours) and watch history; returns view count and resume position.",
    request: z.object({ token: z.string().max(200), videoId: z.number().int().positive() }),
    response: z.object({ views: z.number(), positionSec: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const video = (await db.select().from(schema.channelVideos)
        .where(eq(schema.channelVideos.id, args.videoId)).limit(1))[0];
      if (!video) throw new Error("ভিডিও পাওয়া যায়নি।");
      const prefs = (await db.select().from(schema.userVideoPrefs)
        .where(eq(schema.userVideoPrefs.userId, user.id)).limit(1))[0];
      const hist = (await db.select().from(schema.videoHistory)
        .where(and(eq(schema.videoHistory.userId, user.id), eq(schema.videoHistory.videoId, args.videoId)))
        .limit(1))[0];
      const now = new Date();
      const lastView = hist?.lastViewAt?.getTime() ?? 0;
      let views = video.views;
      if (now.getTime() - lastView > 6 * 3600_000) {
        views = video.views + 1;
        await db.update(schema.channelVideos).set({ views }).where(eq(schema.channelVideos.id, video.id));
      }
      if (prefs?.historyPaused !== 1) {
        if (hist) {
          await db.update(schema.videoHistory).set({ lastViewAt: now, updatedAt: now })
            .where(eq(schema.videoHistory.id, hist.id));
        } else {
          await db.insert(schema.videoHistory).values({
            userId: user.id, videoId: args.videoId, positionSec: 0,
            durationSec: video.durationSec, lastViewAt: now, updatedAt: now,
          });
        }
      }
      return { views, positionSec: hist?.positionSec ?? 0 };
    },
  }),

  saveWatchProgress: defineAction({
    description: "Saves the student's resume position in a class video.",
    request: z.object({
      token: z.string().max(200), videoId: z.number().int().positive(),
      positionSec: z.number().min(0).max(86400), durationSec: z.number().min(0).max(86400).default(0),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const prefs = (await db.select().from(schema.userVideoPrefs)
        .where(eq(schema.userVideoPrefs.userId, user.id)).limit(1))[0];
      if (prefs?.historyPaused === 1) return { ok: true };
      const hist = (await db.select().from(schema.videoHistory)
        .where(and(eq(schema.videoHistory.userId, user.id), eq(schema.videoHistory.videoId, args.videoId)))
        .limit(1))[0];
      const pos = Math.floor(args.positionSec);
      const dur = Math.floor(args.durationSec);
      if (hist) {
        await db.update(schema.videoHistory)
          .set({ positionSec: pos, durationSec: dur || hist.durationSec, updatedAt: new Date() })
          .where(eq(schema.videoHistory.id, hist.id));
      } else {
        await db.insert(schema.videoHistory).values({
          userId: user.id, videoId: args.videoId, positionSec: pos, durationSec: dur,
          lastViewAt: new Date(), updatedAt: new Date(),
        });
      }
      return { ok: true };
    },
  }),

  toggleWatchLater: defineAction({
    description: "Adds or removes a video from the student's Watch Later list.",
    request: z.object({ token: z.string().max(200), videoId: z.number().int().positive() }),
    response: z.object({ saved: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.watchLater)
        .where(and(eq(schema.watchLater.userId, user.id), eq(schema.watchLater.videoId, args.videoId)))
        .limit(1))[0];
      if (existing) {
        await db.delete(schema.watchLater).where(eq(schema.watchLater.id, existing.id));
        ctx.invalidateQueries();
        return { saved: false };
      }
      await db.insert(schema.watchLater).values({ userId: user.id, videoId: args.videoId });
      ctx.invalidateQueries();
      return { saved: true };
    },
  }),

  setNotInterested: defineAction({
    description: "Hides (or unhides) a video from the student's feed as not interested.",
    request: z.object({ token: z.string().max(200), videoId: z.number().int().positive(), hidden: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.notInterestedVideos)
        .where(and(eq(schema.notInterestedVideos.userId, user.id), eq(schema.notInterestedVideos.videoId, args.videoId)))
        .limit(1))[0];
      if (args.hidden && !existing) {
        await db.insert(schema.notInterestedVideos).values({ userId: user.id, videoId: args.videoId });
      }
      if (!args.hidden && existing) {
        await db.delete(schema.notInterestedVideos).where(eq(schema.notInterestedVideos.id, existing.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertMyPlaylist: defineAction({
    description: "Creates or edits the student's own playlist.",
    request: z.object({
      token: z.string().max(200), id: z.number().int().positive().optional(),
      title: z.string().trim().min(1).max(120), description: z.string().max(1000).default(""),
      visibility: z.enum(["public", "private"]).default("private"),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.id) {
        const existing = (await db.select().from(schema.videoPlaylists)
          .where(eq(schema.videoPlaylists.id, args.id)).limit(1))[0];
        if (!existing || (existing.ownerId !== user.id && user.role !== "admin")) {
          throw new Error("এই প্লেলিস্ট এডিট করার অনুমতি নেই।");
        }
        await db.update(schema.videoPlaylists)
          .set({ title: args.title, description: args.description, visibility: args.visibility })
          .where(eq(schema.videoPlaylists.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.videoPlaylists).values({
        ownerId: user.id, channelId: null, title: args.title,
        description: args.description, visibility: args.visibility, isSample: 0,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteMyPlaylist: defineAction({
    description: "Deletes the student's own playlist (admin may delete official ones via Studio).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.videoPlaylists)
        .where(eq(schema.videoPlaylists.id, args.id)).limit(1))[0];
      if (!existing || (existing.ownerId !== user.id && user.role !== "admin")) {
        throw new Error("এই প্লেলিস্ট মোছার অনুমতি নেই।");
      }
      await db.delete(schema.playlistItems).where(eq(schema.playlistItems.playlistId, args.id));
      await db.delete(schema.videoPlaylists).where(eq(schema.videoPlaylists.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setPlaylistItem: defineAction({
    description: "Adds or removes a video in a playlist the student owns (admin: any playlist).",
    request: z.object({
      token: z.string().max(200), playlistId: z.number().int().positive(),
      videoId: z.number().int().positive(), add: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), inPlaylist: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const playlist = (await db.select().from(schema.videoPlaylists)
        .where(eq(schema.videoPlaylists.id, args.playlistId)).limit(1))[0];
      if (!playlist || (playlist.ownerId !== user.id && user.role !== "admin")) {
        throw new Error("এই প্লেলিস্টে যোগ করার অনুমতি নেই।");
      }
      const existing = (await db.select().from(schema.playlistItems)
        .where(and(eq(schema.playlistItems.playlistId, args.playlistId), eq(schema.playlistItems.videoId, args.videoId)))
        .limit(1))[0];
      if (args.add && !existing) {
        const items = await db.select().from(schema.playlistItems)
          .where(eq(schema.playlistItems.playlistId, args.playlistId));
        await db.insert(schema.playlistItems).values({
          playlistId: args.playlistId, videoId: args.videoId, sortOrder: items.length + 1,
        });
      }
      if (!args.add && existing) {
        await db.delete(schema.playlistItems).where(eq(schema.playlistItems.id, existing.id));
      }
      ctx.invalidateQueries();
      return { ok: true, inPlaylist: args.add };
    },
  }),

  reorderPlaylist: defineAction({
    description: "Reorders videos inside a playlist the student owns (admin: any playlist).",
    request: z.object({
      token: z.string().max(200), playlistId: z.number().int().positive(),
      videoIds: z.array(z.number().int().positive()).max(500),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const playlist = (await db.select().from(schema.videoPlaylists)
        .where(eq(schema.videoPlaylists.id, args.playlistId)).limit(1))[0];
      if (!playlist || (playlist.ownerId !== user.id && user.role !== "admin")) {
        throw new Error("এই প্লেলিস্ট সাজানোর অনুমতি নেই।");
      }
      for (let i = 0; i < args.videoIds.length; i++) {
        const videoId = args.videoIds[i];
        if (!videoId) continue;
        await db.update(schema.playlistItems).set({ sortOrder: i + 1 })
          .where(and(eq(schema.playlistItems.playlistId, args.playlistId), eq(schema.playlistItems.videoId, videoId)));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  videoCommentsList: defineAction({
    description: "Comments and replies for a class video, with like counts and the student's reactions; pinned first.",
    request: z.object({
      token: z.string().max(200), videoId: z.number().int().positive(),
      sort: z.enum(["top", "new"]).default("top"),
    }),
    response: z.object({
      comments: z.array(z.object({
        id: z.number(), parentId: z.number().nullable(), body: z.string(),
        authorName: z.string(), authorId: z.number(), isMine: z.boolean(), isAdmin: z.boolean(),
        pinned: z.boolean(), likes: z.number(), dislikes: z.number(), myReaction: z.number(),
        createdAt: z.number(),
      })),
    }),
    async handler(ctx, args) {
      let user: UserRow | null = null;
      if (args.token) { try { user = await requireUser(ctx, args.token); } catch { user = null; } }
      const uid = user?.id ?? -1;
      const db = ctx.db<typeof schema>();
      const rows = (await db.select().from(schema.classVideoComments)
        .where(eq(schema.classVideoComments.videoId, args.videoId)))
        .filter((c) => c.hidden === 0 || user?.role === "admin");
      const users = await db.select().from(schema.users);
      const userMap = new Map(users.map((u) => [u.id, u]));
      const reactions = await db.select().from(schema.classCommentReactions);
      const counts = new Map<number, { likes: number; dislikes: number; mine: number }>();
      for (const r of reactions) {
        const e = counts.get(r.commentId) ?? { likes: 0, dislikes: 0, mine: 0 };
        if (r.value > 0) e.likes += 1; else e.dislikes += 1;
        if (r.userId === uid) e.mine = r.value;
        counts.set(r.commentId, e);
      }
      const out = rows.map((c) => ({
        id: c.id, parentId: c.parentId, body: c.body,
        authorName: userMap.get(c.userId)?.name ?? "ছাত্র", authorId: c.userId,
        isMine: c.userId === uid, isAdmin: userMap.get(c.userId)?.role === "admin",
        pinned: c.pinned === 1,
        likes: counts.get(c.id)?.likes ?? 0, dislikes: counts.get(c.id)?.dislikes ?? 0,
        myReaction: counts.get(c.id)?.mine ?? 0, createdAt: c.createdAt.getTime(),
      }));
      out.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (args.sort === "new") return b.createdAt - a.createdAt;
        return (b.likes - b.dislikes) - (a.likes - a.dislikes) || b.createdAt - a.createdAt;
      });
      return { comments: out };
    },
  }),

  addClassVideoComment: defineAction({
    description: "Adds a comment or reply under a class video.",
    request: z.object({
      token: z.string().max(200), videoId: z.number().int().positive(),
      parentId: z.number().int().positive().nullable().default(null),
      body: z.string().trim().min(1).max(2000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.classVideoComments).values({
        videoId: args.videoId, userId: user.id, parentId: args.parentId, body: args.body,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  editVideoComment: defineAction({
    description: "Edits the student's own video comment.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive(), body: z.string().trim().min(1).max(2000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.classVideoComments)
        .where(eq(schema.classVideoComments.id, args.id)).limit(1))[0];
      if (!existing || existing.userId !== user.id) throw new Error("শুধু নিজের মন্তব্য এডিট করা যায়।");
      await db.update(schema.classVideoComments).set({ body: args.body })
        .where(eq(schema.classVideoComments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteVideoComment: defineAction({
    description: "Deletes a video comment (own comment, or any comment for admin).",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.classVideoComments)
        .where(eq(schema.classVideoComments.id, args.id)).limit(1))[0];
      if (!existing || (existing.userId !== user.id && user.role !== "admin")) {
        throw new Error("এই মন্তব্য মোছার অনুমতি নেই।");
      }
      await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.parentId, args.id));
      await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  reactVideoComment: defineAction({
    description: "Like/dislike toggle on a video comment.",
    request: z.object({ token: z.string().max(200), commentId: z.number().int().positive(), value: z.number().int() }),
    response: z.object({ likes: z.number(), dislikes: z.number(), myReaction: z.number() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const value = args.value > 0 ? 1 : -1;
      const existing = (await db.select().from(schema.classCommentReactions)
        .where(and(eq(schema.classCommentReactions.userId, user.id), eq(schema.classCommentReactions.commentId, args.commentId)))
        .limit(1))[0];
      let myReaction = 0;
      if (existing && existing.value === value) {
        await db.delete(schema.classCommentReactions).where(eq(schema.classCommentReactions.id, existing.id));
      } else if (existing) {
        await db.update(schema.classCommentReactions).set({ value }).where(eq(schema.classCommentReactions.id, existing.id));
        myReaction = value;
      } else {
        await db.insert(schema.classCommentReactions).values({ userId: user.id, commentId: args.commentId, value });
        myReaction = value;
      }
      const all = await db.select().from(schema.classCommentReactions)
        .where(eq(schema.classCommentReactions.commentId, args.commentId));
      ctx.invalidateQueries();
      return {
        likes: all.filter((r) => r.value > 0).length,
        dislikes: all.filter((r) => r.value < 0).length,
        myReaction,
      };
    },
  }),

  clearVideoHistory: defineAction({
    description: "Clears the student's video watch history, or removes one entry.",
    request: z.object({ token: z.string().max(200), videoId: z.number().int().positive().nullable().default(null) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.videoId) {
        await db.delete(schema.videoHistory)
          .where(and(eq(schema.videoHistory.userId, user.id), eq(schema.videoHistory.videoId, args.videoId)));
      } else {
        await db.delete(schema.videoHistory).where(eq(schema.videoHistory.userId, user.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setHistoryPaused: defineAction({
    description: "Pauses or resumes watch-history recording for the student.",
    request: z.object({ token: z.string().max(200), paused: z.boolean() }),
    response: z.object({ ok: z.boolean(), paused: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.userVideoPrefs)
        .where(eq(schema.userVideoPrefs.userId, user.id)).limit(1))[0];
      if (existing) {
        await db.update(schema.userVideoPrefs).set({ historyPaused: args.paused ? 1 : 0 })
          .where(eq(schema.userVideoPrefs.userId, user.id));
      } else {
        await db.insert(schema.userVideoPrefs).values({ userId: user.id, historyPaused: args.paused ? 1 : 0 });
      }
      ctx.invalidateQueries();
      return { ok: true, paused: args.paused };
    },
  }),

  markVideoNotifsSeen: defineAction({
    description: "Marks new-video notifications from subscribed channels as seen.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const existing = (await db.select().from(schema.userVideoPrefs)
        .where(eq(schema.userVideoPrefs.userId, user.id)).limit(1))[0];
      if (existing) {
        await db.update(schema.userVideoPrefs).set({ notifSeenAt: new Date() })
          .where(eq(schema.userVideoPrefs.userId, user.id));
      } else {
        await db.insert(schema.userVideoPrefs).values({ userId: user.id, historyPaused: 0, notifSeenAt: new Date() });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  studioOverview: defineAction({
    description: "Admin only (Noor Studio): video stats, all channels/videos/playlists including unlisted and scheduled, recent comments for moderation, questions for explanation attach.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      stats: z.object({
        videos: z.number(), views: z.number(), likes: z.number(),
        comments: z.number(), subscribers: z.number(), channels: z.number(), playlists: z.number(),
      }),
      channels: z.array(channelOutSchema),
      videos: z.array(channelVideoOutSchema),
      playlists: z.array(playlistOutSchema),
      comments: z.array(z.object({
        id: z.number(), videoId: z.number(), videoTitle: z.string(), body: z.string(),
        authorName: z.string(), pinned: z.boolean(), hidden: z.boolean(), createdAt: z.number(),
      })),
      questions: z.array(z.object({
        id: z.number(), text: z.string(), subject: z.string(), chapter: z.string(),
        videoId: z.string().nullable(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureVideoSeed(ctx);
      const db = ctx.db<typeof schema>();
      const channels = await db.select().from(schema.videoChannels).orderBy(asc(schema.videoChannels.sortOrder));
      const videos = await db.select().from(schema.channelVideos).orderBy(desc(schema.channelVideos.createdAt));
      const subs = await db.select().from(schema.channelSubscriptions);
      const reactions = await db.select().from(schema.videoReactions);
      const comments = await db.select().from(schema.classVideoComments).orderBy(desc(schema.classVideoComments.id));
      const users = await db.select().from(schema.users);
      const userMap = new Map(users.map((u) => [u.id, u]));
      const videoTitle = new Map(videos.map((v) => [v.id, v.title]));
      const subCount = new Map<number, number>();
      for (const s of subs) subCount.set(s.channelId, (subCount.get(s.channelId) ?? 0) + 1);
      const vidCount = new Map<number, number>();
      for (const v of videos) vidCount.set(v.channelId, (vidCount.get(v.channelId) ?? 0) + 1);
      const likeMap = new Map<number, { likes: number; dislikes: number }>();
      for (const r of reactions) {
        const e = likeMap.get(r.videoId) ?? { likes: 0, dislikes: 0 };
        if (r.value > 0) e.likes += 1; else e.dislikes += 1;
        likeMap.set(r.videoId, e);
      }
      const commentMap = new Map<number, number>();
      for (const c of comments) commentMap.set(c.videoId, (commentMap.get(c.videoId) ?? 0) + 1);
      const playlists = await db.select().from(schema.videoPlaylists).orderBy(desc(schema.videoPlaylists.id));
      const items = await db.select().from(schema.playlistItems).orderBy(asc(schema.playlistItems.sortOrder));
      const itemsByPlaylist = new Map<number, number[]>();
      for (const it of items) {
        const arr = itemsByPlaylist.get(it.playlistId) ?? [];
        arr.push(it.videoId);
        itemsByPlaylist.set(it.playlistId, arr);
      }
      const questions = await db.select().from(schema.questions).orderBy(desc(schema.questions.id));
      return {
        stats: {
          videos: videos.length,
          views: videos.reduce((a, v) => a + v.views, 0),
          likes: reactions.filter((r) => r.value > 0).length,
          comments: comments.length,
          subscribers: subs.length,
          channels: channels.length,
          playlists: playlists.length,
        },
        channels: channels.map((c) => toChannelOut(c, subCount.get(c.id) ?? 0, vidCount.get(c.id) ?? 0)),
        videos: await Promise.all(videos.map((v) => toVideoOut(
          ctx, v, likeMap.get(v.id)?.likes ?? 0, likeMap.get(v.id)?.dislikes ?? 0, commentMap.get(v.id) ?? 0,
        ))),
        playlists: playlists.map((p) => toPlaylistOut(p, itemsByPlaylist.get(p.id) ?? [])),
        comments: comments.slice(0, 100).map((c) => ({
          id: c.id, videoId: c.videoId, videoTitle: videoTitle.get(c.videoId) ?? "",
          body: c.body, authorName: userMap.get(c.userId)?.name ?? "ছাত্র",
          pinned: c.pinned === 1, hidden: c.hidden === 1, createdAt: c.createdAt.getTime(),
        })),
        questions: questions.slice(0, 300).map((q) => ({
          id: q.id, text: q.text, subject: q.subject, chapter: q.chapter, videoId: q.videoId,
        })),
      };
    },
  }),

  fetchYouTubeMeta: defineAction({
    description: "Admin only: fetches title/author/thumbnail for a YouTube URL via oEmbed to prefill the Studio sync form.",
    request: z.object({ token: z.string().max(200), url: z.string().trim().min(1).max(500) }),
    response: z.object({
      youtubeId: z.string(), title: z.string(), author: z.string(), thumbnailUrl: z.string(),
      found: z.boolean(), embeddable: z.boolean(), warning: z.string(), startSec: z.number(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const youtubeId = extractVideoId(args.url);
      if (!youtubeId) throw new Error("সঠিক YouTube ভিডিও লিংক বা ID দিন।");
      const meta = await fetchOEmbed(youtubeId);
      const found = Boolean(meta?.title);
      return {
        youtubeId, title: meta?.title ?? "", author: meta?.author ?? "",
        thumbnailUrl: meta?.thumbnailUrl ?? "", found,
        embeddable: found,
        warning: found ? "" : "এই ভিডিওটি oEmbed-এ পাওয়া যায়নি — ভিডিওটি প্রাইভেট, মুছে ফেলা, বা এমবেড বন্ধ করা থাকতে পারে। YouTube-এ ভিডিওটি Public করে ‘Allow embedding’ চালু করুন, অথবা নিজের চ্যানেলের ভিডিও লিংক বসান।",
        startSec: extractTimestampSec(args.url),
      };
    },
  }),

  uploadThumbnail: defineAction({
    description: "Admin only: uploads a custom video thumbnail image and stores it as an owned blob.",
    request: z.object({
      token: z.string().max(200), dataBase64: z.string().min(1).max(4_000_000),
      mimeType: z.string().max(60),
    }),
    response: z.object({ blobKey: z.string(), url: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      if (!["image/jpeg", "image/png", "image/webp"].includes(args.mimeType)) {
        throw new Error("থাম্বনেইল JPG, PNG বা WebP ছবি হতে হবে।");
      }
      const binary = atob(args.dataBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      if (bytes.byteLength > 3_000_000) throw new Error("থাম্বনেইল ৩ MB-এর বেশি হতে পারবে না।");
      const ext = args.mimeType === "image/png" ? "png" : args.mimeType === "image/webp" ? "webp" : "jpg";
      const key = `thumb-upload-${Date.now()}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      return { blobKey: key, url: await ctx.blobs.getUrl(key) };
    },
  }),

  upsertChannel: defineAction({
    description: "Admin only: creates or edits a subject channel (name, handle, banner, avatar, description).",
    request: z.object({
      token: z.string().max(200),
      channel: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(80), handle: z.string().max(40).default(""),
        subject: z.string().max(80).default(""), paper: z.string().max(20).default(""),
        description: z.string().max(2000).default(""), avatarText: z.string().max(6).default("নূ"),
        color: z.string().max(200).default(""), bannerColor: z.string().max(200).default(""),
        sortOrder: z.number().int().min(0).max(999).default(0), active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const c = args.channel;
      const values = {
        name: c.name, handle: c.handle, subject: c.subject, paper: c.paper,
        description: c.description, avatarText: c.avatarText || "নূ",
        color: c.color || "linear-gradient(135deg,#14532d,#22c55e)",
        bannerColor: c.bannerColor || "linear-gradient(120deg,#0a1628,#14532d)",
        sortOrder: c.sortOrder, active: c.active ? 1 : 0, isSample: 0,
      };
      if (c.id) {
        await db.update(schema.videoChannels).set(values).where(eq(schema.videoChannels.id, c.id));
        ctx.invalidateQueries();
        return { id: c.id };
      }
      const [row] = await db.insert(schema.videoChannels).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteChannel: defineAction({
    description: "Admin only: deletes a channel and its videos, subscriptions and playlist links.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const videos = await db.select().from(schema.channelVideos)
        .where(eq(schema.channelVideos.channelId, args.id));
      for (const v of videos) {
        await db.delete(schema.playlistItems).where(eq(schema.playlistItems.videoId, v.id));
        await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.videoId, v.id));
        await db.delete(schema.videoReactions).where(eq(schema.videoReactions.videoId, v.id));
        await db.delete(schema.watchLater).where(eq(schema.watchLater.videoId, v.id));
        await db.delete(schema.videoHistory).where(eq(schema.videoHistory.videoId, v.id));
      }
      await db.delete(schema.channelVideos).where(eq(schema.channelVideos.channelId, args.id));
      await db.delete(schema.channelSubscriptions).where(eq(schema.channelSubscriptions.channelId, args.id));
      await db.delete(schema.videoChannels).where(eq(schema.videoChannels.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertVideo: defineAction({
    description: "Admin only: syncs/edits a YouTube video into a channel with chapter, tags, thumbnail, visibility and schedule.",
    request: z.object({
      token: z.string().max(200),
      video: z.object({
        id: z.number().int().positive().optional(),
        channelId: z.number().int().positive(),
        url: z.string().trim().min(1).max(500),
        title: z.string().trim().max(200).default(""),
        description: z.string().max(5000).default(""),
        subject: z.string().max(80).default(""), chapter: z.string().max(120).default(""),
        tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
        durationMin: z.number().min(0).max(600).default(0),
        thumbnailUrl: z.string().max(1000).default(""),
        thumbnailBlobKey: z.string().max(200).default(""),
        visibility: z.enum(["public", "premium", "unlisted"]).default("public"),
        publishAt: z.string().max(30).default(""),
        playlistIds: z.array(z.number().int().positive()).max(20).default([]),
      }),
    }),
    response: z.object({ id: z.number(), title: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const v = args.video;
      const youtubeId = extractVideoId(v.url);
      if (!youtubeId) throw new Error("সঠিক YouTube ভিডিও লিংক বা ID দিন।");
      const channel = (await db.select().from(schema.videoChannels)
        .where(eq(schema.videoChannels.id, v.channelId)).limit(1))[0];
      if (!channel) throw new Error("চ্যানেল পাওয়া যায়নি।");
      let title = v.title.trim();
      let thumbnailUrl = v.thumbnailUrl.trim();
      if (!title || !thumbnailUrl) {
        const meta = await fetchOEmbed(youtubeId);
        if (!title) title = meta?.title ?? "";
        if (!thumbnailUrl) thumbnailUrl = meta?.thumbnailUrl ?? "";
      }
      if (!title) throw new Error("ভিডিওর শিরোনাম দিন (oEmbed থেকে পাওয়া যায়নি)।");
      let blobKey = v.thumbnailBlobKey;
      if (!blobKey && thumbnailUrl) blobKey = await storeThumbnail(ctx, thumbnailUrl, youtubeId);
      const values = {
        channelId: v.channelId, youtubeId, title, description: v.description,
        subject: v.subject || channel.subject, chapter: v.chapter,
        tags: JSON.stringify(v.tags), durationSec: Math.round(v.durationMin * 60),
        thumbnailUrl: blobKey ? "" : thumbnailUrl, thumbnailBlobKey: blobKey,
        visibility: v.visibility, publishAt: v.publishAt, isSample: 0, updatedAt: new Date(),
      };
      let videoId = v.id ?? 0;
      if (v.id) {
        await db.update(schema.channelVideos).set(values).where(eq(schema.channelVideos.id, v.id));
      } else {
        const [row] = await db.insert(schema.channelVideos).values(values).returning();
        videoId = row?.id ?? 0;
      }
      if (!v.id && v.visibility === "public" && videoId) {
        await notifyChannelSubscribers(ctx, v.channelId,
          `${channel.name}-এ নতুন ভিডিও`, title, `video:${videoId}`);
      }
      for (const playlistId of v.playlistIds) {
        const existing = (await db.select().from(schema.playlistItems)
          .where(and(eq(schema.playlistItems.playlistId, playlistId), eq(schema.playlistItems.videoId, videoId)))
          .limit(1))[0];
        if (!existing) {
          const items = await db.select().from(schema.playlistItems)
            .where(eq(schema.playlistItems.playlistId, playlistId));
          await db.insert(schema.playlistItems).values({ playlistId, videoId, sortOrder: items.length + 1 });
        }
      }
      ctx.invalidateQueries();
      return { id: videoId, title };
    },
  }),

  deleteVideos: defineAction({
    description: "Admin only: deletes one or more videos with their comments, reactions and playlist links.",
    request: z.object({ token: z.string().max(200), ids: z.array(z.number().int().positive()).min(1).max(200) }),
    response: z.object({ ok: z.boolean(), deleted: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      for (const id of args.ids) {
        await db.delete(schema.playlistItems).where(eq(schema.playlistItems.videoId, id));
        await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.videoId, id));
        await db.delete(schema.videoReactions).where(eq(schema.videoReactions.videoId, id));
        await db.delete(schema.watchLater).where(eq(schema.watchLater.videoId, id));
        await db.delete(schema.videoHistory).where(eq(schema.videoHistory.videoId, id));
        await db.delete(schema.channelVideos).where(eq(schema.channelVideos.id, id));
      }
      ctx.invalidateQueries();
      return { ok: true, deleted: args.ids.length };
    },
  }),

  bulkImportVideos: defineAction({
    description: "Admin only: bulk-syncs YouTube videos from pasted URLs (one per line); a playlist URL line is expanded best-effort without an API key.",
    request: z.object({
      token: z.string().max(200), text: z.string().min(1).max(20000),
      channelId: z.number().int().positive(), chapter: z.string().max(120).default(""),
      visibility: z.enum(["public", "premium", "unlisted"]).default("public"),
      playlistId: z.number().int().positive().nullable().default(null),
    }),
    response: z.object({ imported: z.number(), errors: z.array(z.string()) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const channel = (await db.select().from(schema.videoChannels)
        .where(eq(schema.videoChannels.id, args.channelId)).limit(1))[0];
      if (!channel) throw new Error("চ্যানেল পাওয়া যায়নি।");
      const lines = args.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 60);
      const errors: string[] = [];
      const youtubeIds: string[] = [];
      for (const line of lines) {
        const playlistId = extractPlaylistId(line);
        const single = extractVideoId(line);
        if (playlistId && !single) {
          // Best-effort playlist expansion from the public playlist page (no API key).
          try {
            const res = await fetch(`https://www.youtube.com/playlist?list=${playlistId}`, {
              headers: { "accept-language": "en" },
            });
            const html = res.ok ? await res.text() : "";
            const found = [...new Set([...html.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g)].map((m) => m[1] ?? ""))]
              .filter(Boolean).slice(0, 50);
            if (found.length === 0) errors.push(`প্লেলিস্ট থেকে ভিডিও পাওয়া যায়নি: ${line.slice(0, 80)} — ভিডিও লিংকগুলো আলাদা লাইনে দিন।`);
            youtubeIds.push(...found);
          } catch {
            errors.push(`প্লেলিস্ট পড়া যায়নি: ${line.slice(0, 80)} — ভিডিও লিংকগুলো আলাদা লাইনে দিন।`);
          }
        } else if (single) {
          youtubeIds.push(single);
        } else {
          errors.push(`বুঝতে পারিনি: ${line.slice(0, 80)}`);
        }
      }
      const existing = new Set(
        (await db.select().from(schema.channelVideos)
          .where(eq(schema.channelVideos.channelId, args.channelId))).map((v) => v.youtubeId),
      );
      let imported = 0;
      for (const youtubeId of [...new Set(youtubeIds)].slice(0, 50)) {
        if (existing.has(youtubeId)) { errors.push(`আগেই আছে, বাদ: ${youtubeId}`); continue; }
        const meta = await fetchOEmbed(youtubeId);
        const title = meta?.title || `ভিডিও ক্লাস (${youtubeId})`;
        const blobKey = meta?.thumbnailUrl ? await storeThumbnail(ctx, meta.thumbnailUrl, youtubeId) : "";
        const [row] = await db.insert(schema.channelVideos).values({
          channelId: args.channelId, youtubeId, title,
          description: meta?.author ? `মূল চ্যানেল: ${meta.author}` : "",
          subject: channel.subject, chapter: args.chapter, tags: "[]", durationSec: 0,
          thumbnailUrl: blobKey ? "" : (meta?.thumbnailUrl ?? ""), thumbnailBlobKey: blobKey,
          visibility: args.visibility, isSample: 0,
        }).returning();
        if (row && args.playlistId) {
          const items = await db.select().from(schema.playlistItems)
            .where(eq(schema.playlistItems.playlistId, args.playlistId));
          await db.insert(schema.playlistItems).values({
            playlistId: args.playlistId, videoId: row.id, sortOrder: items.length + 1,
          });
        }
        imported += 1;
      }
      if (imported > 0 && args.visibility === "public") {
        await notifyChannelSubscribers(ctx, args.channelId,
          `${channel.name}-এ ${imported}টি নতুন ভিডিও যোগ হয়েছে`, "", `channel:${args.channelId}`);
      }
      ctx.invalidateQueries();
      return { imported, errors };
    },
  }),


  syncYouTubeChannel: defineAction({
    description: "Admin only: syncs latest videos from a YouTube channel (URL/@handle/channel ID) via its public RSS feed, or from a playlist URL, into a Noor subject channel. No API key needed; duplicates are skipped.",
    request: z.object({
      token: z.string().max(200),
      input: z.string().trim().min(2).max(500),
      channelId: z.number().int().positive(),
      chapter: z.string().max(120).default(""),
      visibility: z.enum(["public", "premium", "unlisted"]).default("public"),
      limit: z.number().int().min(1).max(50).default(15),
    }),
    response: z.object({
      imported: z.number(), skipped: z.number(), errors: z.array(z.string()),
      resolvedChannelId: z.string(), channelTitle: z.string(), feedCount: z.number(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const channel = (await db.select().from(schema.videoChannels)
        .where(eq(schema.videoChannels.id, args.channelId)).limit(1))[0];
      if (!channel) throw new Error("কোন Noor চ্যানেলে ভিডিও যাবে তা বেছে নিন।");
      const errors: string[] = [];
      let resolvedChannelId = "";
      let channelTitle = "";
      let feed: RssVideo[] = [];

      const playlistId = extractPlaylistId(args.input);
      const singleVideo = extractVideoId(args.input);
      if (playlistId && !singleVideo && !/\/channel\/|@/.test(args.input)) {
        // Playlist URL: expand best-effort from the public playlist page.
        try {
          const res = await fetch(`https://www.youtube.com/playlist?list=${playlistId}`, {
            headers: { "accept-language": "en" },
          });
          const html = res.ok ? await res.text() : "";
          const ids = [...new Set([...html.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g)].map((m) => m[1] ?? ""))]
            .filter(Boolean).slice(0, args.limit);
          channelTitle = decodeXmlEntities(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "")
            .replace(/\s*-\s*YouTube$/, "");
          feed = ids.map((youtubeId) => ({ youtubeId, title: "", description: "", published: "", thumbnailUrl: "" }));
          if (feed.length === 0) {
            errors.push("প্লেলিস্ট থেকে ভিডিও পাওয়া যায়নি। প্লেলিস্টটি Public কিনা দেখুন, অথবা ভিডিও লিংকগুলো বাল্ক সিঙ্কে আলাদা লাইনে দিন।");
          }
        } catch {
          errors.push("প্লেলিস্ট পড়া যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
        }
      } else {
        resolvedChannelId = await resolveChannelId(args.input);
        if (!resolvedChannelId) {
          throw new Error("চ্যানেলটি চেনা যায়নি। চ্যানেলের লিংক (youtube.com/@handle), @handle, অথবা UC দিয়ে শুরু চ্যানেল ID দিন। চ্যানেল ID পেতে: YouTube Studio → Settings → Channel → Advanced settings।");
        }
        try {
          const res = await fetch(
            `https://www.youtube.com/feeds/videos.xml?channel_id=${resolvedChannelId}`,
            { headers: { accept: "application/atom+xml" } },
          );
          if (!res.ok) throw new Error(`RSS ${res.status}`);
          const parsed = parseChannelRss(await res.text());
          channelTitle = parsed.channelTitle;
          feed = parsed.videos.slice(0, args.limit);
          if (feed.length === 0) {
            errors.push("চ্যানেলের ফিডে কোনো ভিডিও পাওয়া যায়নি। চ্যানেলে Public ভিডিও আছে কিনা দেখুন।");
          }
        } catch {
          errors.push("চ্যানেলের RSS ফিড পড়া যায়নি। চ্যানেল ID ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।");
        }
      }

      const existing = new Set(
        (await db.select().from(schema.channelVideos)
          .where(eq(schema.channelVideos.channelId, args.channelId))).map((v) => v.youtubeId),
      );
      let imported = 0;
      let skipped = 0;
      for (const item of feed) {
        if (existing.has(item.youtubeId)) { skipped += 1; continue; }
        let title = item.title;
        let thumbnailUrl = item.thumbnailUrl;
        let description = item.description;
        if (!title || !thumbnailUrl) {
          const meta = await fetchOEmbed(item.youtubeId);
          if (!title) title = meta?.title ?? "";
          if (!thumbnailUrl) thumbnailUrl = meta?.thumbnailUrl ?? "";
          if (!description && meta?.author) description = `মূল চ্যানেল: ${meta.author}`;
        }
        if (!title) { errors.push(`শিরোনাম পাওয়া যায়নি, বাদ: ${item.youtubeId}`); continue; }
        const blobKey = thumbnailUrl ? await storeThumbnail(ctx, thumbnailUrl, item.youtubeId) : "";
        const publishedAt = item.published ? new Date(item.published) : null;
        await db.insert(schema.channelVideos).values({
          channelId: args.channelId, youtubeId: item.youtubeId, title,
          description, subject: channel.subject, chapter: args.chapter,
          tags: "[]", durationSec: 0,
          thumbnailUrl: blobKey ? "" : thumbnailUrl, thumbnailBlobKey: blobKey,
          visibility: args.visibility, isSample: 0,
          ...(publishedAt && !Number.isNaN(publishedAt.getTime())
            ? { createdAt: publishedAt, updatedAt: publishedAt } : {}),
        });
        imported += 1;
      }
      // Remember the synced channel in branding settings for next time.
      if (resolvedChannelId) {
        const site = await getSiteSettings(ctx);
        await saveAppSetting(ctx, "site", {
          ...site,
          channelId: resolvedChannelId,
          channelUrl: args.input.startsWith("http") ? args.input : site.channelUrl,
          channelName: channelTitle || site.channelName,
        });
      }
      if (imported > 0 && args.visibility === "public") {
        await notifyChannelSubscribers(ctx, args.channelId,
          `${channel.name}-এ ${imported}টি নতুন ভিডিও যোগ হয়েছে`, "", `channel:${args.channelId}`);
      }
      ctx.invalidateQueries();
      return { imported, skipped, errors, resolvedChannelId, channelTitle, feedCount: feed.length };
    },
  }),

  studioUpsertPlaylist: defineAction({
    description: "Admin only: creates or edits an official playlist, optionally setting its full ordered video list.",
    request: z.object({
      token: z.string().max(200), id: z.number().int().positive().optional(),
      title: z.string().trim().min(1).max(120), description: z.string().max(1000).default(""),
      channelId: z.number().int().positive().nullable().default(null),
      visibility: z.enum(["public", "private"]).default("public"),
      videoIds: z.array(z.number().int().positive()).max(500).nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      let playlistId = args.id ?? 0;
      if (args.id) {
        await db.update(schema.videoPlaylists).set({
          title: args.title, description: args.description,
          channelId: args.channelId, visibility: args.visibility, isSample: 0,
        }).where(eq(schema.videoPlaylists.id, args.id));
      } else {
        const [row] = await db.insert(schema.videoPlaylists).values({
          ownerId: null, channelId: args.channelId, title: args.title,
          description: args.description, visibility: args.visibility, isSample: 0,
        }).returning();
        playlistId = row?.id ?? 0;
      }
      if (args.videoIds) {
        await db.delete(schema.playlistItems).where(eq(schema.playlistItems.playlistId, playlistId));
        if (args.videoIds.length) {
          await db.insert(schema.playlistItems).values(
            args.videoIds.map((videoId, i) => ({ playlistId, videoId, sortOrder: i + 1 })),
          );
        }
      }
      ctx.invalidateQueries();
      return { id: playlistId };
    },
  }),

  moderateComment: defineAction({
    description: "Admin only: pin/unpin/hide/show/delete a video comment from Noor Studio.",
    request: z.object({
      token: z.string().max(200), id: z.number().int().positive(),
      action: z.enum(["pin", "unpin", "hide", "show", "delete"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.action === "delete") {
        await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.parentId, args.id));
        await db.delete(schema.classVideoComments).where(eq(schema.classVideoComments.id, args.id));
      } else {
        const set = args.action === "pin" ? { pinned: 1 }
          : args.action === "unpin" ? { pinned: 0 }
          : args.action === "hide" ? { hidden: 1 } : { hidden: 0 };
        await db.update(schema.classVideoComments).set(set).where(eq(schema.classVideoComments.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  attachVideoToQuestion: defineAction({
    description: "Admin only: attaches a synced class video as the explanation video of a question-bank question.",
    request: z.object({
      token: z.string().max(200), questionId: z.number().int().positive(),
      videoRowId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const video = (await db.select().from(schema.channelVideos)
        .where(eq(schema.channelVideos.id, args.videoRowId)).limit(1))[0];
      if (!video) throw new Error("ভিডিও পাওয়া যায়নি।");
      await db.update(schema.questions).set({ videoId: video.youtubeId })
        .where(eq(schema.questions.id, args.questionId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- Admin: question database (import/export/taxonomy/status) ----
  questionDbOverview: defineAction({
    description: "Admin only: question database status — totals by track/subject/source/type and row counts of every main table.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      total: z.number(), mcq: z.number(), cq: z.number(),
      byTrack: z.array(z.object({ value: z.string(), count: z.number() })),
      bySubject: z.array(z.object({ value: z.string(), count: z.number() })),
      bySource: z.array(z.object({ value: z.string(), count: z.number() })),
      tables: z.array(z.object({ name: z.string(), rows: z.number() })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const qs = await db.select().from(schema.questions);
      const countBy = (vals: string[]) => {
        const m = new Map<string, number>();
        for (const v of vals.filter(Boolean)) m.set(v, (m.get(v) ?? 0) + 1);
        return [...m.entries()].map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "bn"));
      };
      const tableRows: [string, { length: number }][] = [
        ["প্রশ্ন (questions)", qs],
        ["ছাত্র/অ্যাডমিন (users)", await db.select().from(schema.users)],
        ["প্র্যাকটিস উত্তর (attempts)", await db.select().from(schema.attempts)],
        ["পরীক্ষার চেষ্টা (exam_attempts)", await db.select().from(schema.examAttempts)],
        ["পরীক্ষার টেমপ্লেট (exam_templates)", await db.select().from(schema.examTemplates)],
        ["পরীক্ষার সেট (exam_sets)", await db.select().from(schema.examSets)],
        ["মডেল টেস্ট (model_tests)", await db.select().from(schema.modelTests)],
        ["ভিডিও চ্যানেল (video_channels)", await db.select().from(schema.videoChannels)],
        ["ভিডিও ক্লাস (channel_videos)", await db.select().from(schema.channelVideos)],
        ["লেসন ক্লাস (lesson_classes)", await db.select().from(schema.lessonClasses)],
        ["ট্যাগ/ট্যাক্সোনমি (tags)", await db.select().from(schema.tags)],
      ];
      return {
        total: qs.length,
        mcq: qs.filter((q) => q.qtype === "mcq").length,
        cq: qs.filter((q) => q.qtype === "cq").length,
        byTrack: countBy(qs.map((q) => q.track)),
        bySubject: countBy(qs.map((q) => q.subject)),
        bySource: countBy(qs.flatMap((q) => parseArr(q.sources))),
        tables: tableRows.map(([name, rows]) => ({ name, rows: rows.length })),
      };
    },
  }),

  importQuestionsDb: defineAction({
    description: "Admin only: imports questions from CSV or JSON text (PDF->AI->JSON pipeline) with the প্রশ্ন ডাটাবেস template columns. Admin defaults fill blank subject/paper/chapter/topic/source/track/year. dryRun=true validates and previews (duplicates + new taxonomy) without writing; modes: add, update (by id), skipDuplicates. New subject/chapter/topic/subtopic values auto-create taxonomy.",
    request: z.object({
      token: z.string().max(200),
      text: z.string().min(1).max(3000000),
      format: z.enum(["csv", "json"]).default("csv"),
      mode: z.enum(["add", "update", "skipDuplicates"]).default("skipDuplicates"),
      dryRun: z.boolean().default(false),
      defaults: z.object({
        track: z.string().max(40).default(""), subject: z.string().max(80).default(""),
        paper: z.string().max(40).default(""), chapter: z.string().max(120).default(""),
        topic: z.string().max(120).default(""), subtopic: z.string().max(120).default(""),
        source: z.string().max(120).default(""),
        year: z.number().int().nullable().default(null),
      }).default({ track: "", subject: "", paper: "", chapter: "", topic: "", subtopic: "", source: "", year: null }),
    }),
    response: z.object({
      totalRows: z.number(), validRows: z.number(),
      imported: z.number(), updated: z.number(), skipped: z.number(),
      duplicates: z.number(),
      taxonomyNew: z.array(z.string()),
      questionIds: z.array(z.number()),
      errors: z.array(z.object({ line: z.number(), message: z.string() })),
      preview: z.array(z.object({
        line: z.number(), track: z.string(), subject: z.string(),
        chapter: z.string(), topic: z.string(), subtopic: z.string(),
        question: z.string(), duplicate: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureSeed(ctx);
      const db = ctx.db<typeof schema>();
      const parsed = parseQuestionImport(args.text, args.format, args.defaults);
      const errors = [...parsed.errors];
      const existing = await db.select().from(schema.questions);
      const existingTexts = new Set(existing.map((q) => q.text.trim().toLowerCase()));
      const existingIds = new Set(existing.map((q) => q.id));
      let imported = 0, updated = 0, skipped = 0, duplicates = 0;
      const seenInFile = new Set<string>();
      const existingTaxonomy = new Set<string>();
      for (const q of existing) {
        existingTaxonomy.add(`বিষয়: ${q.subject}`);
        if (q.chapter) existingTaxonomy.add(`অধ্যায়: ${q.chapter}`);
        if (q.topic) existingTaxonomy.add(`টপিক: ${q.topic}`);
        if (q.subtopic) existingTaxonomy.add(`সাবটপিক: ${q.subtopic}`);
      }
      const taxonomyNew = new Set<string>();
      const toInsert: (typeof schema.questions.$inferInsert)[] = [];
      const existingIdByText = new Map(existing.map((q) => [q.text.trim().toLowerCase(), q.id]));
      const rowIdSlots: (number | null)[] = [];
      for (const row of parsed.rows) {
        const key = row.values.text.trim().toLowerCase();
        const dupText = existingTexts.has(key) || seenInFile.has(key);
        if (dupText) duplicates += 1;
        seenInFile.add(key);
        for (const label of [
          `বিষয়: ${row.values.subject}`,
          row.values.chapter ? `অধ্যায়: ${row.values.chapter}` : "",
          row.values.topic ? `টপিক: ${row.values.topic}` : "",
          row.values.subtopic ? `সাবটপিক: ${row.values.subtopic}` : "",
        ]) {
          if (label && !existingTaxonomy.has(label)) taxonomyNew.add(label);
        }
        if (args.mode === "skipDuplicates" && dupText) {
          skipped += 1;
          rowIdSlots.push(existingIdByText.get(key) ?? null);
          continue;
        }
        if (args.mode === "update" && row.id && existingIds.has(row.id)) {
          if (!args.dryRun) {
            await db.update(schema.questions).set(row.values).where(eq(schema.questions.id, row.id));
          }
          updated += 1;
          rowIdSlots.push(row.id);
          continue;
        }
        if (args.mode === "update" && dupText) {
          skipped += 1;
          rowIdSlots.push(existingIdByText.get(key) ?? null);
          continue;
        }
        toInsert.push(row.values);
        rowIdSlots.push(null); // filled with the new id after insert
        existingTexts.add(row.values.text.trim().toLowerCase());
        imported += 1;
      }
      if (!args.dryRun && toInsert.length) {
        const newIds: number[] = [];
        for (let i = 0; i < toInsert.length; i += 150) {
          const inserted = await db.insert(schema.questions)
            .values(toInsert.slice(i, i + 150)).returning({ id: schema.questions.id });
          newIds.push(...inserted.map((r) => r.id));
        }
        let nextNew = 0;
        for (let i = 0; i < rowIdSlots.length; i += 1) {
          if (rowIdSlots[i] == null) { rowIdSlots[i] = newIds[nextNew] ?? null; nextNew += 1; }
        }
        ctx.invalidateQueries();
      }
      const existingTextSet = new Set(existing.map((q) => q.text.trim().toLowerCase()));
      return {
        totalRows: parsed.rows.length + parsed.errors.length,
        validRows: parsed.rows.length,
        imported: args.dryRun ? 0 : imported,
        updated: args.dryRun ? 0 : updated,
        skipped,
        duplicates,
        taxonomyNew: [...taxonomyNew].slice(0, 60),
        questionIds: rowIdSlots.filter((id): id is number => id != null),
        errors: errors.slice(0, 50),
        preview: parsed.rows.slice(0, 12).map((r) => ({
          line: r.line, track: r.values.track ?? "", subject: r.values.subject,
          chapter: r.values.chapter ?? "", topic: r.values.topic ?? "",
          subtopic: r.values.subtopic ?? "",
          question: r.values.text.slice(0, 90),
          duplicate: existingTextSet.has(r.values.text.trim().toLowerCase()),
        })),
      };
    },
  }),

  exportQuestionsDb: defineAction({
    description: "Admin only: exports the full question database as CSV or JSON text in the template column format (for backup or moving to MongoDB later).",
    request: z.object({
      token: z.string().max(200),
      format: z.enum(["csv", "json"]).default("csv"),
    }),
    response: z.object({ text: z.string(), count: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const qs = await db.select().from(schema.questions).orderBy(asc(schema.questions.id));
      const rows = qs.map((q) => ({
        id: q.id, track: q.track, subject: q.subject, chapter: q.chapter,
        topic: q.topic, subtopic: q.subtopic, type: q.qtype, question: q.text,
        option_a: parseArr(q.options)[0] ?? "", option_b: parseArr(q.options)[1] ?? "",
        option_c: parseArr(q.options)[2] ?? "", option_d: parseArr(q.options)[3] ?? "",
        correct_option: q.correctIndex + 1, explanation: q.explanation,
        source: parseArr(q.sources).join(";"), year: q.year ?? "",
        difficulty: q.difficulty, exercise_type: q.exerciseType, author: q.author,
        video_url: q.videoId ? `https://www.youtube.com/watch?v=${q.videoId}` : "",
        tags: parseArr(q.tags).join(";"), paper: q.paper, stimulus: q.stimulus,
        book_id: typeof q.bookId === "number" ? q.bookId : 0,
        book_page: typeof q.bookPage === "number" ? q.bookPage : 0,
        book_quote: typeof q.bookQuote === "string" ? q.bookQuote : "",
      }));
      if (args.format === "json") {
        return { text: JSON.stringify(rows, null, 1), count: rows.length };
      }
      const cols = Object.keys(rows[0] ?? { id: 0 });
      const esc = (v: unknown) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [cols.join(",")];
      for (const r of rows) lines.push(cols.map((c) => esc((r as Record<string, unknown>)[c])).join(","));
      return { text: lines.join("\n"), count: rows.length };
    },
  }),

  bulkDeleteQuestions: defineAction({
    description: "Admin only: deletes questions matching a filter (track/subject/source/year). At least one filter is required.",
    request: z.object({
      token: z.string().max(200),
      track: z.string().max(40).default(""), subject: z.string().max(80).default(""),
      source: z.string().max(80).default(""),
      year: z.number().int().nullable().default(null),
      dryRun: z.boolean().default(true),
    }),
    response: z.object({ matched: z.number(), deleted: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      if (!args.track && !args.subject && !args.source && args.year == null) {
        throw new Error("অন্তত একটি ফিল্টার বেছে নিন (ট্র্যাক/বিষয়/উৎস/সাল)।");
      }
      const db = ctx.db<typeof schema>();
      const qs = await db.select().from(schema.questions);
      const matched = qs.filter((q) =>
        (!args.track || q.track === args.track) &&
        (!args.subject || q.subject === args.subject) &&
        (!args.source || sourceHit(parseArr(q.sources), args.source)) &&
        (args.year == null || q.year === args.year));
      let deleted = 0;
      if (!args.dryRun) {
        for (const q of matched) {
          await db.delete(schema.savedQuestions).where(eq(schema.savedQuestions.questionId, q.id));
          await db.delete(schema.questions).where(eq(schema.questions.id, q.id));
          deleted += 1;
        }
        ctx.invalidateQueries();
      }
      return { matched: matched.length, deleted };
    },
  }),

  taxonomyRename: defineAction({
    description: "Admin only: renames/merges a taxonomy value (subject, chapter, topic, subtopic, source, author, track) across all questions.",
    request: z.object({
      token: z.string().max(200),
      field: z.enum(["subject", "chapter", "topic", "subtopic", "source", "author", "track"]),
      from: z.string().trim().min(1).max(120),
      to: z.string().trim().min(1).max(120),
    }),
    response: z.object({ changed: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const qs = await db.select().from(schema.questions);
      let changed = 0;
      for (const q of qs) {
        if (args.field === "source") {
          const sources = parseArr(q.sources);
          if (!sources.includes(args.from)) continue;
          const next = [...new Set(sources.map((s) => (s === args.from ? args.to : s)))];
          await db.update(schema.questions).set({ sources: JSON.stringify(next) }).where(eq(schema.questions.id, q.id));
          changed += 1;
        } else if (q[args.field] === args.from) {
          await db.update(schema.questions).set({ [args.field]: args.to }).where(eq(schema.questions.id, q.id));
          changed += 1;
        }
      }
      const tagKind = args.field === "track" ? "" : args.field;
      if (tagKind) {
        const rows = await db.select().from(schema.tags)
          .where(and(eq(schema.tags.kind, tagKind), eq(schema.tags.value, args.from)));
        for (const t of rows) {
          await db.update(schema.tags).set({ value: args.to }).where(eq(schema.tags.id, t.id));
        }
      }
      ctx.invalidateQueries();
      return { changed };
    },
  }),

  ensureWatchVideo: defineAction({
    description: "Finds or creates the unified video-class row for any YouTube video (lesson class, explanation video, question explanation) so every video opens in the same YouTube-like watch page.",
    request: z.object({
      token: z.string().max(200),
      url: z.string().trim().min(1).max(500),
      title: z.string().max(200).default(""),
      subject: z.string().max(80).default(""),
      chapter: z.string().max(120).default(""),
      topic: z.string().max(120).default(""),
      subtopic: z.string().max(120).default(""),
      description: z.string().max(2000).default(""),
    }),
    response: z.object({ videoId: z.number(), youtubeId: z.string(), startSec: z.number() }),
    async handler(ctx, args) {
      // Guests too: clicking any video anywhere must open that video.
      if (args.token) { try { await requireUser(ctx, args.token); } catch { /* guest */ } }
      await ensureVideoSeed(ctx);
      const db = ctx.db<typeof schema>();
      const youtubeId = extractVideoId(args.url);
      if (!youtubeId) throw new Error("সঠিক YouTube ভিডিও লিংক পাওয়া যায়নি।");
      const startSec = extractTimestampSec(args.url);
      const existing = (await db.select().from(schema.channelVideos)
        .where(eq(schema.channelVideos.youtubeId, youtubeId)).limit(20))
        .find((v) => !args.title || v.title === args.title)
        ?? (await db.select().from(schema.channelVideos)
          .where(eq(schema.channelVideos.youtubeId, youtubeId)).limit(1))[0];
      if (existing && existing.title === (args.title || existing.title)) {
        return { videoId: existing.id, youtubeId, startSec };
      }
      if (existing && !args.title) return { videoId: existing.id, youtubeId, startSec };
      const channels = await db.select().from(schema.videoChannels).orderBy(asc(schema.videoChannels.sortOrder));
      const channel = channels.find((c) => args.subject && c.subject === args.subject) ?? channels[0];
      if (!channel) throw new Error("ভিডিও চ্যানেল পাওয়া যায়নি।");
      let title = args.title.trim();
      let thumbnailUrl = "";
      if (!title) {
        const meta = await fetchOEmbed(youtubeId);
        title = meta?.title ?? "ভিডিও ক্লাস";
        thumbnailUrl = meta?.thumbnailUrl ?? "";
      }
      const [row] = await db.insert(schema.channelVideos).values({
        channelId: channel.id, youtubeId, title,
        description: args.description || `${args.subject}${args.chapter ? ` · ${args.chapter}` : ""} — ব্যাখ্যা ভিডিও।`,
        subject: args.subject || channel.subject, chapter: args.chapter,
        topic: args.topic, subtopic: args.subtopic,
        tags: JSON.stringify([args.subject, args.chapter, args.topic, args.subtopic].filter(Boolean)),
        durationSec: 0, thumbnailUrl, visibility: "public", isSample: 0,
      }).returning();
      ctx.invalidateQueries();
      return { videoId: row?.id ?? 0, youtubeId, startSec };
    },
  }),
  trackStudy: defineAction({
    description: "Records study time for the signed-in student (page, video, question, exam, lesson) into the tracking collection; feeds the report card, streak, and admin student profile.",
    request: z.object({
      token: z.string().max(200),
      kind: z.enum(["page", "video", "question", "exam", "lesson"]),
      label: z.string().max(200).default(""),
      subject: z.string().max(80).default(""),
      refId: z.number().int().positive().nullable().default(null),
      seconds: z.number().int().min(1).max(3600),
      dayKey: z.string().max(10).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (user.role !== "student") return { ok: true };
      const db = ctx.db<typeof schema>();
      const dayKey = validDayKey(args.dayKey);
      await db.insert(schema.studyEvents).values({
        userId: user.id, kind: args.kind, refId: args.refId,
        label: args.label, subject: args.subject,
        seconds: args.seconds, dayKey,
      });
      if (args.seconds >= 20 && args.kind !== "page") {
        await markActivity(ctx, user.id, dayKey, args.kind === "video" ? "lesson" : args.kind);
      }
      return { ok: true };
    },
  }),

  reportCard: defineAction({
    description: "Returns the student's report card: today/week/total study time, video/question/exam time, accuracy, streak, XP/level/league rank, subject-wise time and accuracy, and recent activity timeline.",
    request: z.object({ token: z.string().max(200), todayKey: z.string().max(10).default("") }),
    response: z.object({ card: reportCardSchema }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await ensureBatch2(ctx);
      return { card: await buildReportCard(ctx, user.id, args.todayKey) };
    },
  }),

  myReports: defineAction({
    description: "Lists the signed-in student's own question reports with admin status and reply.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      reports: z.array(z.object({
        id: z.number(), questionId: z.number(), questionText: z.string(),
        reason: z.string(), note: z.string(), status: z.string(),
        adminReply: z.string(), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.questionReports)
        .where(eq(schema.questionReports.userId, user.id))
        .orderBy(desc(schema.questionReports.id));
      const qs = await db.select().from(schema.questions);
      const qText = new Map(qs.map((q) => [q.id, q.text]));
      return {
        reports: rows.map((r) => ({
          id: r.id, questionId: r.questionId,
          questionText: qText.get(r.questionId) ?? "(মুছে ফেলা প্রশ্ন)",
          reason: r.reason, note: r.note, status: r.status,
          adminReply: r.adminReply, createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  adminResolveReport: defineAction({
    description: "Admin only: marks a question report resolved/pending and saves an optional reply the student can see.",
    request: z.object({
      token: z.string().max(200),
      reportId: z.number().int().positive(),
      status: z.enum(["pending", "resolved"]),
      adminReply: z.string().max(1000).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.questionReports)
        .set({
          status: args.status, adminReply: args.adminReply,
          resolvedAt: args.status === "resolved" ? new Date() : null,
        })
        .where(eq(schema.questionReports.id, args.reportId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminControlData: defineAction({
    description: "Admin only: control-center data — batches, site settings, custom challenges/badges, hardest questions, full category tree with counts, database collections with row counts, and pending report count.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      batches: z.array(z.object({
        id: z.number(), name: z.string(), description: z.string(),
        track: z.string(), active: z.boolean(), studentCount: z.number(),
      })),
      site: siteOutSchema,
      customRewards: z.object({
        challenges: z.array(z.object({
          id: z.string(), title: z.string(), desc: z.string(),
          target: z.number(), xp: z.number(), period: z.string(), active: z.boolean(),
        })),
        badges: z.array(z.object({
          id: z.string(), title: z.string(), desc: z.string(),
          icon: z.string(), xpAtLeast: z.number(), active: z.boolean(),
        })),
      }),
      hardest: z.array(z.object({
        questionId: z.number(), text: z.string(), subject: z.string(),
        chapter: z.string(), topic: z.string(), subtopic: z.string(),
        wrong: z.number(), total: z.number(), wrongPct: z.number(),
      })),
      taxonomy: z.array(z.object({
        subject: z.string(), chapter: z.string(), topic: z.string(),
        subtopic: z.string(), count: z.number(),
      })),
      collections: z.array(z.object({ name: z.string(), label: z.string(), count: z.number() })),
      pendingReports: z.number(),
      mongoConnected: z.boolean(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureSampleVideosPlayable(ctx);
      const db = ctx.db<typeof schema>();
      const batchRows = await db.select().from(schema.batches).orderBy(asc(schema.batches.id));
      const users = await db.select().from(schema.users);
      const qs = await db.select().from(schema.questions);
      const ats = await db.select().from(schema.attempts);
      const perQ = new Map<number, { wrong: number; total: number }>();
      for (const a of ats) {
        const cur = perQ.get(a.questionId) ?? { wrong: 0, total: 0 };
        cur.total += 1;
        if (a.correct === 0) cur.wrong += 1;
        perQ.set(a.questionId, cur);
      }
      const qMap = new Map(qs.map((q) => [q.id, q]));
      const hardest = [...perQ.entries()]
        .filter(([, v]) => v.wrong > 0)
        .map(([questionId, v]) => {
          const q = qMap.get(questionId);
          return {
            questionId, text: q?.text ?? "(মুছে ফেলা প্রশ্ন)",
            subject: q?.subject ?? "", chapter: q?.chapter ?? "",
            topic: q?.topic ?? "", subtopic: q?.subtopic ?? "",
            wrong: v.wrong, total: v.total,
            wrongPct: v.total ? Math.round((v.wrong / v.total) * 100) : 0,
          };
        })
        .sort((a, b) => b.wrong - a.wrong || b.wrongPct - a.wrongPct)
        .slice(0, 30);
      const taxMap = new Map<string, { subject: string; chapter: string; topic: string; subtopic: string; count: number }>();
      for (const q of qs) {
        if (q.qtype !== "mcq") continue;
        const key = `${q.subject}|${q.chapter}|${q.topic}|${q.subtopic}`;
        const cur = taxMap.get(key) ?? {
          subject: q.subject, chapter: q.chapter, topic: q.topic, subtopic: q.subtopic, count: 0,
        };
        cur.count += 1;
        taxMap.set(key, cur);
      }
      const collections = [];
      for (const c of COLLECTIONS) {
        const rows = await collectionRows(ctx, c.name);
        collections.push({ name: c.name, label: c.label, count: rows.length });
      }
      const reports = await db.select().from(schema.questionReports);
      return {
        batches: batchRows.map((b) => ({
          id: b.id, name: b.name, description: b.description, track: b.track,
          active: b.active === 1,
          studentCount: users.filter((u) => u.batchId === b.id).length,
        })),
        site: await siteOut(ctx),
        customRewards: await getCustomRewards(ctx),
        hardest,
        taxonomy: [...taxMap.values()].sort((a, b) =>
          a.subject.localeCompare(b.subject, "bn") || a.chapter.localeCompare(b.chapter, "bn")
          || a.topic.localeCompare(b.topic, "bn") || a.subtopic.localeCompare(b.subtopic, "bn")),
        collections,
        pendingReports: reports.filter((r) => r.status === "pending").length,
        mongoConnected: false,
      };
    },
  }),

  adminStudentDetail: defineAction({
    description: "Admin only: one student's full profile — accuracy, time spent (video/question/exam), streak, XP, league, exams, mistakes, report card and activity timeline.",
    request: z.object({
      token: z.string().max(200),
      userId: z.number().int().positive(),
      todayKey: z.string().max(10).default(""),
    }),
    response: z.object({
      student: z.object({
        id: z.number(), name: z.string(), identifier: z.string(), track: z.string(),
        examYear: z.number().nullable(), school: z.string(), district: z.string(),
        active: z.boolean(), batchId: z.number().nullable(), createdAt: z.string(),
      }),
      card: reportCardSchema,
      mistakeCount: z.number(), examMistakeCount: z.number(), savedCount: z.number(),
      recentExams: z.array(examAttemptSummarySchema),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await ensureBatch2(ctx);
      const db = ctx.db<typeof schema>();
      const u = (await db.select().from(schema.users).where(eq(schema.users.id, args.userId)).limit(1))[0];
      if (!u) throw new Error("ছাত্রটি পাওয়া যায়নি।");
      const ats = await db.select().from(schema.attempts).where(eq(schema.attempts.userId, u.id));
      const latest = new Map<number, number>();
      for (const a of [...ats].sort((x, y) => y.id - x.id)) {
        if (!latest.has(a.questionId)) latest.set(a.questionId, a.correct);
      }
      const examMistakes = await db.select().from(schema.examMistakes)
        .where(and(eq(schema.examMistakes.userId, u.id), eq(schema.examMistakes.resolved, 0)));
      const saved = await db.select().from(schema.savedQuestions)
        .where(eq(schema.savedQuestions.userId, u.id));
      const exams = (await db.select().from(schema.examAttempts)
        .where(eq(schema.examAttempts.userId, u.id)).orderBy(desc(schema.examAttempts.id)))
        .filter((a) => a.status === "submitted").slice(0, 10);
      return {
        student: {
          id: u.id, name: u.name, identifier: u.identifier, track: u.track,
          examYear: u.examYear, school: u.school, district: u.district,
          active: u.active !== 0, batchId: u.batchId, createdAt: u.createdAt.toISOString(),
        },
        card: await buildReportCard(ctx, u.id, args.todayKey),
        mistakeCount: [...latest.values()].filter((c) => c === 0).length,
        examMistakeCount: examMistakes.length,
        savedCount: saved.length,
        recentExams: exams.map(toAttemptSummary),
      };
    },
  }),

  adminSetUserActive: defineAction({
    description: "Admin only: enables or disables a student account (disabled students cannot log in).",
    request: z.object({
      token: z.string().max(200), userId: z.number().int().positive(), active: z.boolean(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.users).set({ active: args.active ? 1 : 0 })
        .where(eq(schema.users.id, args.userId));
      if (!args.active) {
        await db.delete(schema.sessions).where(eq(schema.sessions.userId, args.userId));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminResetProgress: defineAction({
    description: "Admin only: resets one student's progress (attempts, XP, streak, exams, mistakes, revision, tracking, video history). The account itself stays.",
    request: z.object({ token: z.string().max(200), userId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const uid = args.userId;
      await db.delete(schema.attempts).where(eq(schema.attempts.userId, uid));
      await db.delete(schema.xpEvents).where(eq(schema.xpEvents.userId, uid));
      await db.delete(schema.activityDays).where(eq(schema.activityDays.userId, uid));
      await db.delete(schema.streakFreezes).where(eq(schema.streakFreezes.userId, uid));
      await db.delete(schema.challengeClaims).where(eq(schema.challengeClaims.userId, uid));
      await db.delete(schema.userBadges).where(eq(schema.userBadges.userId, uid));
      await db.delete(schema.examAttempts).where(eq(schema.examAttempts.userId, uid));
      await db.delete(schema.examMistakes).where(eq(schema.examMistakes.userId, uid));
      await db.delete(schema.revisionItems).where(eq(schema.revisionItems.userId, uid));
      await db.delete(schema.studyEvents).where(eq(schema.studyEvents.userId, uid));
      await db.delete(schema.videoHistory).where(eq(schema.videoHistory.userId, uid));
      await db.delete(schema.lessonProgress).where(eq(schema.lessonProgress.userId, uid));
      await db.delete(schema.lessonWatchLog).where(eq(schema.lessonWatchLog.userId, uid));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  upsertBatch: defineAction({
    description: "Admin only: creates or edits a student batch (name, description, track, on/off).",
    request: z.object({
      token: z.string().max(200),
      batch: z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(120),
        description: z.string().max(500).default(""),
        track: z.string().max(40).default(""),
        active: z.boolean().default(true),
      }),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const b = args.batch;
      const values = {
        name: b.name, description: b.description, track: b.track, active: b.active ? 1 : 0,
      };
      if (b.id) {
        await db.update(schema.batches).set(values).where(eq(schema.batches.id, b.id));
        ctx.invalidateQueries();
        return { id: b.id };
      }
      const [row] = await db.insert(schema.batches).values(values).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteBatch: defineAction({
    description: "Admin only: deletes a batch and unassigns its students.",
    request: z.object({ token: z.string().max(200), id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.users).set({ batchId: null }).where(eq(schema.users.batchId, args.id));
      await db.delete(schema.batches).where(eq(schema.batches.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminAssignBatch: defineAction({
    description: "Admin only: assigns a student to a batch (or removes from batch with null).",
    request: z.object({
      token: z.string().max(200),
      userId: z.number().int().positive(),
      batchId: z.number().int().positive().nullable(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.update(schema.users).set({ batchId: args.batchId })
        .where(eq(schema.users.id, args.userId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateSiteSettings: defineAction({
    description: "Admin only: site name, tracks, announcement, branding (logo, wordmark, colours) and YouTube channel info. Partial updates merge with saved settings.",
    request: z.object({
      token: z.string().max(200),
      site: z.object({
        siteName: z.string().trim().min(1).max(80).optional(),
        tracksEnabled: z.array(z.string().max(40)).min(1).max(6).optional(),
        premiumNote: z.string().max(500).optional(),
        announcement: z.string().max(500).optional(),
        brandName: z.string().trim().min(1).max(60).optional(),
        tagline: z.string().max(80).optional(),
        logoBlobKey: z.string().max(200).optional(),
        primaryColor: z.string().max(30).optional(),
        accentColor: z.string().max(30).optional(),
        channelName: z.string().max(120).optional(),
        channelHandle: z.string().max(80).optional(),
        channelUrl: z.string().max(500).optional(),
        channelId: z.string().max(60).optional(),
        channelDescription: z.string().max(2000).optional(),
        footerText: z.string().max(500).optional(),
      }),
    }),
    response: z.object({ ok: z.boolean(), site: siteOutSchema }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const current = await getSiteSettings(ctx);
      const merged: SiteSettings = { ...current };
      for (const [k, v] of Object.entries(args.site)) {
        if (v !== undefined) (merged as unknown as Record<string, unknown>)[k] = v;
      }
      await saveAppSetting(ctx, "site", merged);
      ctx.invalidateQueries();
      return { ok: true, site: await siteOut(ctx) };
    },
  }),

  uploadBrandLogo: defineAction({
    description: "Admin only: uploads a custom brand logo image and stores it as an owned blob; returns the blob key to save in branding settings.",
    request: z.object({
      token: z.string().max(200), dataBase64: z.string().min(1).max(4_000_000),
      mimeType: z.string().max(60),
    }),
    response: z.object({ blobKey: z.string(), url: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      if (!["image/jpeg", "image/png", "image/webp"].includes(args.mimeType)) {
        throw new Error("লোগো JPG, PNG বা WebP ছবি হতে হবে।");
      }
      const binary = atob(args.dataBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      if (bytes.byteLength > 3_000_000) throw new Error("লোগো ৩ MB-এর বেশি হতে পারবে না।");
      const ext = args.mimeType === "image/png" ? "png" : args.mimeType === "image/webp" ? "webp" : "jpg";
      const key = `brand-logo-${Date.now()}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      return { blobKey: key, url: await ctx.blobs.getUrl(key) };
    },
  }),

  saveCustomRewards: defineAction({
    description: "Admin only: creates/edits/toggles custom challenges and badges shown to students alongside the built-in ones.",
    request: z.object({
      token: z.string().max(200),
      challenges: z.array(z.object({
        id: z.string().min(1).max(60), title: z.string().trim().min(1).max(120),
        desc: z.string().max(300).default(""), target: z.number().int().min(1).max(10000),
        xp: z.number().int().min(0).max(2000), period: z.enum(["daily", "weekly", "once"]),
        active: z.boolean(),
      })).max(50),
      badges: z.array(z.object({
        id: z.string().min(1).max(60), title: z.string().trim().min(1).max(120),
        desc: z.string().max(300).default(""), icon: z.string().max(40).default("star"),
        xpAtLeast: z.number().int().min(0).max(100000), active: z.boolean(),
      })).max(50),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      await saveAppSetting(ctx, "custom_rewards", {
        challenges: args.challenges, badges: args.badges,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  taxonomyAction: defineAction({
    description: "Admin only: taxonomy manager — add/rename/merge/delete subject, chapter, topic, subtopic or source values across all questions (scoped by parent levels).",
    request: z.object({
      token: z.string().max(200),
      op: z.enum(["add", "rename", "merge", "delete"]),
      level: z.enum(["subject", "chapter", "topic", "subtopic", "source"]),
      from: z.string().max(120).default(""),
      to: z.string().max(120).default(""),
      subject: z.string().max(80).default(""),
      chapter: z.string().max(120).default(""),
      topic: z.string().max(120).default(""),
    }),
    response: z.object({ ok: z.boolean(), changed: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const from = args.from.trim();
      const to = args.to.trim();
      if (args.op === "add") {
        const value = to || from;
        if (!value) throw new Error("নতুন নামটি লিখুন।");
        const kind = args.level === "source" ? "source"
          : args.level === "subject" ? "subject"
          : args.level === "chapter" ? "chapter" : args.level;
        const existing = await db.select().from(schema.tags)
          .where(and(eq(schema.tags.kind, kind), eq(schema.tags.value, value))).limit(1);
        if (!existing.length) await db.insert(schema.tags).values({ kind, value });
        ctx.invalidateQueries();
        return { ok: true, changed: 1 };
      }
      if (!from) throw new Error("কোনটি বদলাবেন তা বেছে নিন।");
      if ((args.op === "rename" || args.op === "merge") && !to) {
        throw new Error("নতুন নামটি লিখুন।");
      }
      const qs = await db.select().from(schema.questions);
      let changed = 0;
      for (const q of qs) {
        if (args.subject && args.level !== "subject" && q.subject !== args.subject) continue;
        if (args.chapter && (args.level === "topic" || args.level === "subtopic") && q.chapter !== args.chapter) continue;
        if (args.topic && args.level === "subtopic" && q.topic !== args.topic) continue;
        const patch: Partial<QuestionRow> = {};
        if (args.level === "source") {
          const sources = parseArr(q.sources);
          if (!sources.includes(from)) continue;
          const next = args.op === "delete"
            ? sources.filter((s) => s !== from)
            : [...new Set(sources.map((s) => (s === from ? to : s)))];
          patch.sources = JSON.stringify(next);
        } else {
          const field = args.level;
          if (q[field] !== from) continue;
          patch[field] = args.op === "delete" ? (field === "subject" ? "অন্যান্য" : "") : to;
        }
        await db.update(schema.questions).set(patch).where(eq(schema.questions.id, q.id));
        changed += 1;
      }
      // Keep managed tag lists in sync.
      const kind = args.level === "source" ? "source"
        : args.level === "subject" ? "subject"
        : args.level === "chapter" ? "chapter" : args.level;
      const tagRows = await db.select().from(schema.tags)
        .where(and(eq(schema.tags.kind, kind), eq(schema.tags.value, from)));
      for (const t of tagRows) {
        if (args.op === "delete") {
          await db.delete(schema.tags).where(eq(schema.tags.id, t.id));
        } else {
          await db.update(schema.tags).set({ value: to }).where(eq(schema.tags.id, t.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true, changed };
    },
  }),

  createSpecialSet: defineAction({
    description: "Admin only: pins selected (e.g. most-missed/hardest) questions into a special exam set students can take.",
    request: z.object({
      token: z.string().max(200),
      name: z.string().trim().min(1).max(160),
      questionIds: z.array(z.number().int().positive()).min(1).max(200),
      minutes: z.number().int().min(1).max(600).default(30),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.examSets).values({
        name: args.name, kind: "special", subject: "", board: "",
        questionIds: JSON.stringify([...new Set(args.questionIds)]),
        minutes: args.minutes, marksPerQuestion: 1, negativeMark: 0.25,
        isSample: 0, active: 1,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  exportCollection: defineAction({
    description: "Admin only: exports one database collection as JSON (MongoDB-import ready; password hashes and session tokens excluded).",
    request: z.object({ token: z.string().max(200), name: z.string().max(60) }),
    response: z.object({ name: z.string(), count: z.number(), json: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const rows = await collectionRows(ctx, args.name);
      return {
        name: args.name, count: rows.length,
        json: JSON.stringify(rows.slice(0, 5000), null, 2),
      };
    },
  }),

  checkVideoEmbed: defineAction({
    description: "Admin only: tests whether a YouTube video exists and allows embedding (oEmbed), for Studio diagnostics.",
    request: z.object({ token: z.string().max(200), url: z.string().trim().min(1).max(500) }),
    response: z.object({
      youtubeId: z.string(), ok: z.boolean(), title: z.string(),
      author: z.string(), message: z.string(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.token);
      const youtubeId = extractVideoId(args.url);
      if (!youtubeId) {
        return {
          youtubeId: "", ok: false, title: "", author: "",
          message: "লিংক থেকে ভিডিও ID বের করা যায়নি। সঠিক YouTube লিংক দিন।",
        };
      }
      const meta = await fetchOEmbed(youtubeId);
      if (!meta) {
        return {
          youtubeId, ok: false, title: "", author: "",
          message: "ভিডিওটি পাওয়া যায়নি বা embedding বন্ধ আছে। YouTube Studio-তে ভিডিও Public করে “Allow embedding” চালু করুন।",
        };
      }
      return {
        youtubeId, ok: true, title: meta.title, author: meta.author,
        message: "ভিডিও ঠিক আছে — embedding চালু, অ্যাপে চলবে।",
      };
    },
  }),

  ...extraActions,
  ...bookActions,
  ...noteActions,
  ...admissionActions,
  ...routineActions,
} satisfies ActionsModule;
