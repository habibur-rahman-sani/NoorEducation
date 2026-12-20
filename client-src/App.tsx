import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64 } from "./shim";
import {
Activity, Archive, BarChart3, BookOpen, Bell, BellOff, BellRing, Bookmark, CalendarDays, Check, ChevronDown, ChevronLeft,
ChevronRight, ChevronUp, CircleUserRound, Clapperboard, Clock, Crown, Download, Eye, EyeOff, FileText, Flag, Flame,
GraduationCap, Heart, History, Home, LayoutGrid, List, ListVideo, Lock, LogOut, Maximize, Medal, Menu, MessageCircle,
MessagesSquare, MonitorPlay, Moon, MoreVertical, Newspaper, NotebookPen, Pause, Pencil, Pin, Play, PlaySquare, Plus, Printer, RefreshCw, Repeat, Search, Settings, Share2, Shield,
ShieldCheck, Shuffle, SlidersHorizontal, Snowflake, Sparkles, Star, Sun, Swords, Target, ThumbsDown, ThumbsUp, Timer,
Trash2, TrendingUp, Trophy, Upload, UserPlus, Users, X, Zap, type LucideIcon,
} from "lucide-react";
type Actions = any;
import { api, type ApiResponse } from "./api";
import {
AdminContent, AdminDiscussionMod, AdminSyncLaunch, AiPage, BlogPage,
LandingPage, LegalPage, PremiumPage, ProfileAvatar, SettingsPage, SupportPage, useProfile,
} from "./extra";
import { DiscussionPage, HistoryFull, MockWizard, QuickFlow } from "./extra2";
import defaultLogo from "./logo";
import { BooksPage, BookReader, AdminBooks, type Book } from "./books";
import { NotesPage, AdminNotes, type LearningNote } from "./notes";
import { AdmissionChart, GpaChecker, AdminAdmission } from "./admission";

const FIELDS: any = new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) });

type User = NonNullable<ApiResponse<typeof api, "bootstrap">["user"]>;
type Question = ApiResponse<typeof api, "listQuestions">["questions"][number];
type MyData = ApiResponse<typeof api, "myData">;
type AdminData = ApiResponse<typeof api, "adminOverview">;

const TRACKS = ["SSC", "HSC", "Admission"] as const;
type Track = (typeof TRACKS)[number];
const TRACK_BN: Record<string, string> = {
  "Class 6-8": "ক্লাস ৬–৮", SSC: "SSC", HSC: "HSC", Admission: "Admission (ভর্তি)",
  "English Medium": "English Medium", "BCS & Jobs": "BCS ও চাকরি",
};
const EXERCISE_BN: Record<string, string> = { book: "বইয়ের অনুশীলনী", author: "লেখকভিত্তিক অনুশীলনী", direct: "সরাসরি বানানো" };
const DIFF_BN: Record<string, string> = { easy: "সহজ", medium: "মাঝারি", hard: "কঠিন" };
const LETTERS = ["ক", "খ", "গ", "ঘ"];
const WEEK_DAYS = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র"];

function bn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)] ?? d);
}

function countOf(rows: { value: string; count: number }[] | undefined, value: string): number {
  return rows?.find((r) => r.value === value)?.count ?? 0;
}
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।";
}

const STUDY_TIPS = [
  "💡 টিপস: প্রতিদিন মাত্র ২০টি MCQ প্র্যাকটিস করলেই মাসে ৬০০ প্রশ্ন শেষ!",
  "🧠 ভাবুন তো: কোষের পাওয়ার হাউস কোনটি? উত্তর প্রশ্নব্যাংকে খুঁজুন!",
  "💡 টিপস: ভুল করা প্রশ্ন স্মার্ট রিভিশনে আবার আসে — ভুলই শেখার সেরা উপায়।",
  "🧠 ভাবুন তো: পানির pH কত হলে তা নিরপেক্ষ? (ইঙ্গিত: ৭)",
  "💡 টিপস: ভিডিও ক্লাসের পরপরই সেই অধ্যায়ের প্রশ্ন প্র্যাকটিস করলে মনে থাকে বেশি।",
  "🧠 ভাবুন তো: বাংলাদেশের সংবিধান কার্যকর হয় কোন সালে? (ইঙ্গিত: ১৯৭২)",
];

/** YouTube-style skeleton home + rotating study tip (never a plain spinner). */
function AppSkeleton({ label = "NoorEducation লোড হচ্ছে" }: { label?: string }) {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTip((n) => (n + 1) % STUDY_TIPS.length), 2800);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-4 text-[var(--text)] sm:px-6" aria-busy="true" aria-label={label}>
      <div className="flex items-center gap-3">
        <div className="skeleton h-10 w-10 shrink-0" />
        <div className="skeleton h-5 w-36" />
        <div className="skeleton mx-auto h-10 w-full max-w-xl rounded-full" />
        <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
      </div>
      <p role="status" className="mx-auto mt-6 max-w-xl rounded-2xl bg-[var(--surface2)] px-5 py-3.5 text-center text-[15px]">
        {STUDY_TIPS[tip]}
      </p>
      <div className="mt-8 grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} aria-hidden>
            <div className="skeleton aspect-video w-full" />
            <div className="mt-3 flex gap-3">
              <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <div className="skeleton h-4 w-11/12" />
                <div className="skeleton mt-2 h-3.5 w-1/2" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 📖 বই থেকে quote block shown above the explanation when a question is
 *  linked to a book page. "বইয়ে দেখুন" asks App to open the reader there. */
function BookQuoteBlock({ q }: { q: any }) {
  if (!q?.bookQuote) return null;
  return (
    <figure className="mt-3 rounded-xl border-l-4 border-[var(--accent)] bg-[var(--bg)] p-4">
      <figcaption className="text-sm font-bold text-[var(--accent)]">
        📖 বই থেকে{q.bookPage ? ` · পৃষ্ঠা ${bn(q.bookPage)}` : ""}
      </figcaption>
      <blockquote className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[var(--text)]/90">{q.bookQuote}</blockquote>
      {Array.isArray(q.tags) && q.tags.some((t: string) => ["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়", "ইঞ্জিনিয়ারিং"].includes(t)) ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q.tags.filter((t: string) => ["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়", "ইঞ্জিনিয়ারিং"].includes(t)).map((t: string) => (
            <span key={t} className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">{t}</span>
          ))}
        </div>
      ) : null}
      {q.bookId ? (
        <button type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("noor-open-book", {
            detail: { bookId: q.bookId, page: q.bookPage ?? 1 },
          }))}
          className="mt-3 flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--on-accent)]">
          <BookOpen size={16} /> বইয়ে দেখুন{q.bookPage ? ` (পৃষ্ঠা ${bn(q.bookPage)})` : ""}
        </button>
      ) : null}
    </figure>
  );
}

type View =
  | "landing" | "login" | "signup" | "adminLogin"
  | "dashboard" | "myDashboard" | "qbank" | "practice" | "pool" | "subject" | "subjectMcq" | "setStart" | "read" | "cq"
  | "exam" | "examStart" | "examTake" | "examResult" | "video" | "lessons" | "lessonChapter" | "lessonVideo" | "explanation"
  | "admission" | "institution" | "modelGroup" | "modelSubgroup" | "modelExamList"
  | "ai" | "history" | "leaderboard" | "progress" | "premium"
  | "friends" | "activities" | "battles" | "revision" | "subjectProgress" | "studentProfile"
  | "mistakes" | "examMistakes" | "saved" | "profile" | "admin" | "soon" | "support"
  | "discussion" | "settings" | "blog" | "legal" | "books" | "bookReader" | "notes";

type VideoPageKey = "home" | "subs" | "library" | "history" | "watchLater" | "liked" | "playlists" | "study";
interface Filters { track: string; subject: string; chapter: string; topic: string; subtopic: string; source: string; exerciseType: string; author: string; year: number | null; difficulty: string; search: string }
const EMPTY_FILTERS: Filters = { track: "", subject: "", chapter: "", topic: "", subtopic: "", source: "", exerciseType: "", author: "", year: null, difficulty: "", search: "" };

interface PoolCtx {
  title: string;
  kind: "model" | "template" | "set" | "custom";
  refId: number | null;
  sources: string[]; subjects: string[]; chapters: string[];
  topics: string[]; subtopics: string[];
  exerciseType: string; author: string; track: string; subject: string;
  year: number | null; difficulty: string;
}
const EMPTY_POOL: PoolCtx = {
  title: "", kind: "custom", refId: null, sources: [], subjects: [], chapters: [],
  topics: [], subtopics: [],
  exerciseType: "", author: "", track: "", subject: "", year: null, difficulty: "",
};

interface SubjectCard { title: string; paper: string; subject: string; glyph: string; bg: string; fg: string }
const SUBJECT_CARDS: SubjectCard[] = [
  { title: "বাংলা", paper: "১ম পত্র", subject: "বাংলা", glyph: "অ", bg: "linear-gradient(135deg,#a16207,#eab308)", fg: "#fffbeb" },
  { title: "বাংলা", paper: "২য় পত্র", subject: "বাংলা", glyph: "আ", bg: "linear-gradient(135deg,#b45309,#f59e0b)", fg: "#fffbeb" },
  { title: "ইংরেজি", paper: "১ম পত্র", subject: "English", glyph: "A", bg: "linear-gradient(135deg,#7f1d1d,#dc2626)", fg: "#fef2f2" },
  { title: "ইংরেজি", paper: "২য় পত্র", subject: "English", glyph: "a", bg: "linear-gradient(135deg,#991b1b,#ef4444)", fg: "#fef2f2" },
  { title: "তথ্য ও যোগাযোগ প্রযুক্তি", paper: "", subject: "ICT", glyph: "ICT", bg: "linear-gradient(135deg,#312e81,#6d28d9)", fg: "#eef2ff" },
  { title: "পদার্থবিজ্ঞান", paper: "১ম পত্র", subject: "পদার্থবিজ্ঞান", glyph: "⚛", bg: "linear-gradient(135deg,#1e3a8a,#2563eb)", fg: "#eff6ff" },
  { title: "পদার্থবিজ্ঞান", paper: "২য় পত্র", subject: "পদার্থবিজ্ঞান", glyph: "Ω", bg: "linear-gradient(135deg,#1d4ed8,#38bdf8)", fg: "#eff6ff" },
  { title: "রসায়ন", paper: "১ম পত্র", subject: "রসায়ন", glyph: "⚗", bg: "linear-gradient(135deg,#581c87,#a21caf)", fg: "#fdf4ff" },
  { title: "রসায়ন", paper: "২য় পত্র", subject: "রসায়ন", glyph: "🧪", bg: "linear-gradient(135deg,#7e22ce,#d946ef)", fg: "#fdf4ff" },
  { title: "উচ্চতর গণিত", paper: "১ম পত্র", subject: "উচ্চতর গণিত", glyph: "∑", bg: "linear-gradient(135deg,#92400e,#d97706)", fg: "#fffbeb" },
  { title: "উচ্চতর গণিত", paper: "২য় পত্র", subject: "উচ্চতর গণিত", glyph: "π", bg: "linear-gradient(135deg,#9a3412,#ea580c)", fg: "#fff7ed" },
  { title: "জীববিজ্ঞান", paper: "১ম পত্র", subject: "জীববিজ্ঞান", glyph: "🧬", bg: "linear-gradient(135deg,#14532d,#16a34a)", fg: "#f0fdf4" },
  { title: "জীববিজ্ঞান", paper: "২য় পত্র", subject: "জীববিজ্ঞান", glyph: "🌿", bg: "linear-gradient(135deg,#166534,#65a30d)", fg: "#f7fee7" },
  { title: "পরিসংখ্যান", paper: "১ম পত্র", subject: "পরিসংখ্যান", glyph: "◔", bg: "linear-gradient(135deg,#701a75,#c026d3)", fg: "#fdf4ff" },
  { title: "পরিসংখ্যান", paper: "২য় পত্র", subject: "পরিসংখ্যান", glyph: "↗", bg: "linear-gradient(135deg,#86198f,#e879f9)", fg: "#fdf4ff" },
  { title: "কৃষিশিক্ষা", paper: "১ম পত্র", subject: "কৃষিশিক্ষা", glyph: "🌾", bg: "linear-gradient(135deg,#a16207,#facc15)", fg: "#422006" },
  { title: "কৃষিশিক্ষা", paper: "২য় পত্র", subject: "কৃষিশিক্ষা", glyph: "🚜", bg: "linear-gradient(135deg,#854d0e,#eab308)", fg: "#422006" },
  { title: "সাধারণ জ্ঞান", paper: "", subject: "সাধারণ জ্ঞান", glyph: "বা", bg: "linear-gradient(135deg,#065f46,#10b981)", fg: "#ecfdf5" },
];

interface Institution { name: string; source: string; initial: string; bg: string; fg: string; sub?: string }
const INSTITUTIONS: Institution[] = [
  { name: "মেডিকেল", source: "মেডিকেল স্ট্যান্ডার্ড", initial: "মে", bg: "#a78bfa", fg: "#2e1065" },
  { name: "ডেন্টাল", source: "ডেন্টাল", initial: "ডে", bg: "#d99a76", fg: "#431407" },
  { name: "এএফএমসি", source: "এএফএমসি", initial: "এ", bg: "#6ee7a8", fg: "#052e16" },
  { name: "ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয়", source: "ঢাকা কেন্দ্রীয় বিশ্ববিদ্যালয়", initial: "ঢা", bg: "#b79cf5", fg: "#2e1065", sub: "সাইন্স" },
  { name: "টেক্সটাইল ইঞ্জিনিয়ারিং কলেজ", source: "টেক্সটাইল", initial: "টে", bg: "#e05252", fg: "#450a0a" },
  { name: "বিইউপি", source: "বিইউপি", initial: "বি", bg: "#e3b505", fg: "#422006" },
  { name: "মেরিটাইম", source: "মেরিটাইম", initial: "মে", bg: "#9db8c6", fg: "#1e293b" },
  { name: "বুয়েট", source: "বুয়েট স্ট্যান্ডার্ড", initial: "বু", bg: "#e56b9f", fg: "#500724" },
  { name: "গুচ্ছ ইঞ্জিনিয়ারিং", source: "গুচ্ছ ইঞ্জিনিয়ারিং", initial: "গু", bg: "#7cc4f5", fg: "#082f49" },
  { name: "রুয়েট", source: "রুয়েট", initial: "রু", bg: "#8b7cf0", fg: "#1e1b4b" },
  { name: "কুয়েট", source: "কুয়েট", initial: "কু", bg: "#f0b429", fg: "#451a03" },
  { name: "চুয়েট", source: "চুয়েট", initial: "চু", bg: "#4cc38a", fg: "#052e16" },
  { name: "IUT", source: "IUT", initial: "I", bg: "#5ec8e6", fg: "#082f49" },
  { name: "ঢাবি", source: "ঢাবি", initial: "ঢা", bg: "#f28b82", fg: "#450a0a" },
  { name: "রাবি", source: "রাবি", initial: "রা", bg: "#7ed957", fg: "#14532d" },
  { name: "চবি", source: "চবি", initial: "চ", bg: "#38b2a8", fg: "#042f2e" },
  { name: "জাবি", source: "জাবি", initial: "জা", bg: "#84cc16", fg: "#1a2e05" },
  { name: "হাবিপ্রবি", source: "হাবিপ্রবি", initial: "হা", bg: "#a8c3d1", fg: "#1e293b" },
  { name: "কুবি", source: "কুবি", initial: "কু", bg: "#14b8a6", fg: "#042f2e" },
  { name: "জাতীয় বিশ্ববিদ্যালয়", source: "জাতীয় বিশ্ববিদ্যালয়", initial: "জা", bg: "#c4b505", fg: "#422006" },
  { name: "চারুকলা অনুষদ", source: "চারুকলা", initial: "চা", bg: "#e07b39", fg: "#431407" },
  { name: "কৃষি গুচ্ছ", source: "কৃষি গুচ্ছ", initial: "কৃ", bg: "#a3e635", fg: "#1a2e05" },
];

interface ModelTest { name: string; sub: string; bg: string; fg: string }
const MODEL_TESTS: ModelTest[] = [
  { name: "এডমিশন সাইন্স মডেল টেস্ট", sub: "ডেইলি ও উইকলি · ২০২৬", bg: "linear-gradient(135deg,#0f766e,#2dd4bf)", fg: "#042f2e" },
  { name: "ভার্সিটি ক ইউনিট মডেল টেস্ট", sub: "ডেইলি ও উইকলি · ২০২৬", bg: "linear-gradient(135deg,#7c3aed,#c4b5fd)", fg: "#2e1065" },
  { name: "ইঞ্জিনিয়ারিং মডেল টেস্ট", sub: "বুয়েট · রুয়েট · কুয়েট · চুয়েট", bg: "linear-gradient(135deg,#b45309,#fbbf24)", fg: "#451a03" },
  { name: "মেডিকেল মডেল টেস্ট", sub: "ডেইলি ও উইকলি · ২০২৬", bg: "linear-gradient(135deg,#be123c,#fb7185)", fg: "#4c0519" },
  { name: "ভার্সিটি খ ইউনিট মডেল টেস্ট", sub: "ডেইলি ও উইকলি · ২০২৬", bg: "linear-gradient(135deg,#0369a1,#38bdf8)", fg: "#082f49" },
  { name: "এডমিশন আর্টস মডেল টেস্ট", sub: "ডেইলি ও উইকলি · ২০২৬", bg: "linear-gradient(135deg,#a21caf,#f0abfc)", fg: "#4a044e" },
];

interface ExamSet { id: string; name: string; type: "board" | "madrasa" | "college"; minutes: number; questions: number; marks: number }
function buildExamSets(): ExamSet[] {
  const boards = ["ঢাকা", "রাজশাহী", "চট্টগ্রাম", "কুমিল্লা", "দিনাজপুর", "সিলেট", "যশোর", "বরিশাল", "ময়মনসিংহ"];
  const sets: ExamSet[] = [
    { id: "all-2026", name: "সকল বোর্ড ২০২৬", type: "board", minutes: 30, questions: 30, marks: 24 },
    { id: "all-2026-ir", name: "সকল বোর্ড ২০২৬ (অনিয়মিত)", type: "board", minutes: 30, questions: 30, marks: 29 },
    { id: "mad-2026", name: "মাদ্রাসা বোর্ড ২০২৬", type: "madrasa", minutes: 30, questions: 30, marks: 28 },
    { id: "mad-2026-ir", name: "মাদ্রাসা বোর্ড ২০২৬ (অনিয়মিত)", type: "madrasa", minutes: 30, questions: 30, marks: 29 },
    { id: "all-2026-sup", name: "সকল বোর্ড ২০২৬ (সাপ্লিমেন্টারি পরীক্ষা)", type: "board", minutes: 30, questions: 30, marks: 30 },
  ];
  for (const year of [2025, 2024, 2023]) {
    boards.forEach((b, i) => {
      sets.push({
        id: `${b}-${year}`, name: `${b} বোর্ড ${bn(year)}`, type: "board",
        minutes: 30, questions: i % 5 === 3 ? 27 : 30, marks: [30, 30, 29, 28, 30][i % 5] ?? 30,
      });
    });
    sets.push({ id: `mad-${year}`, name: `মাদ্রাসা বোর্ড ${bn(year)}`, type: "madrasa", minutes: 30, questions: 30, marks: 29 });
  }
  sets.push(
    { id: "college-1", name: "ঢাকা কলেজ টেস্ট পরীক্ষা ২০২৬", type: "college", minutes: 30, questions: 30, marks: 30 },
    { id: "college-2", name: "রাজউক উত্তরা মডেল কলেজ ২০২৬", type: "college", minutes: 30, questions: 30, marks: 30 },
    { id: "college-3", name: "নটর ডেম কলেজ টেস্ট ২০২৫", type: "college", minutes: 25, questions: 25, marks: 25 },
  );
  return sets;
}
const EXAM_SETS = buildExamSets();

interface ReadCtx { title: string; subject: string; source: string; exerciseType: string; videoOnly: boolean; backTo: View }
interface ExplanationCtx {
  subject: string; chapter: string; topic: string; subtopic: string;
  source: string; questionId: number | null;
}
const EMPTY_EXP: ExplanationCtx = { subject: "", chapter: "", topic: "", subtopic: "", source: "", questionId: null };

const PAGE_TITLES: Partial<Record<View, string>> = {
  dashboard: "হোম", myDashboard: "আমার ড্যাশবোর্ড", qbank: "প্রশ্নব্যাংক", practice: "প্রশ্নব্যাংক", pool: "পরীক্ষার প্রশ্ন", subject: "প্রশ্নব্যাংক",
  subjectMcq: "প্রশ্নব্যাংক", setStart: "পরীক্ষা", read: "প্রশ্নব্যাংক", cq: "প্রশ্নব্যাংক",
  exam: "পরীক্ষা", examStart: "পরীক্ষা শুরু", examTake: "পরীক্ষা", examResult: "পরীক্ষার রেজাল্ট", video: "ভিডিও ক্লাস", lessons: "লেসন",
  lessonChapter: "লেসন", lessonVideo: "লেসন", explanation: "ব্যাখ্যা ভিডিও",
  admission: "অ্যাডমিশন", institution: "প্রতিষ্ঠান স্ট্যান্ডার্ড", modelGroup: "মডেল টেস্ট", modelSubgroup: "মডেল টেস্ট", modelExamList: "মডেল টেস্ট",
  ai: "Noor AI", history: "হিস্ট্রি",
  leaderboard: "লিডারবোর্ড", progress: "প্রগ্রেস", premium: "ফিচারসমূহ", mistakes: "ভুলের খাতা",
  friends: "বন্ধু", activities: "কার্যকলাপ", battles: "1v1 ব্যাটল", revision: "স্মার্ট রিভিশন",
  subjectProgress: "বিষয় রিপোর্ট", studentProfile: "ছাত্র প্রোফাইল",
  examMistakes: "ভুলের খাতা", saved: "সেভ করা প্রশ্ন", profile: "প্রোফাইল", admin: "অ্যাডমিন প্যানেল",
  support: "সাপোর্ট ও সাহায্য", discussion: "ডিসকাশন", settings: "সেটিংস", blog: "ব্লগ", legal: "তথ্য", books: "বই", bookReader: "বই পড়া", notes: "নোট",
};

export function App() {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string>(() => localStorage.getItem("noor_token") ?? "");
  const [view, setView] = useState<View>("dashboard");
  const [soonTitle] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [practiceTitle, setPracticeTitle] = useState("");
  const [signupTrack, setSignupTrack] = useState("HSC");
  const [headerSearch, setHeaderSearch] = useState("");
  const [videoSearch, setVideoSearch] = useState<{ q: string; nonce: number }>({ q: "", nonce: 0 });
  // Context search: the top bar searches the page you are on (questions on
  // question pages, exams on the exam page, posts in discussion…).
  const [pageSearch, setPageSearch] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [startSpec, setStartSpec] = useState<StartSpec | null>(null);
  const [videoPage, setVideoPage] = useState<string>("home");
  // Incremented on every Home/logo click; used as VideoSector key so the
  // feed remounts fresh (home page, no search/chip/watch state can stick).
  const [homeNonce, setHomeNonce] = useState(0);
  const [videoPageRequest, setVideoPageRequest] = useState<{ page: VideoPageKey; nonce: number }>({ page: "home", nonce: 0 });
  const [channelRequest, setChannelRequest] = useState<{ id: number; nonce: number }>({ id: 0, nonce: 0 });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  // Desktop YouTube rail: expanded 240px <-> collapsed 72px mini-rail.
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem("noor_sidebar") === "mini");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const nullBootstrapRef = useRef(0);
  const toggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((v) => {
        localStorage.setItem("noor_sidebar", v ? "full" : "mini");
        return !v;
      });
    } else {
      setDrawerOpen(true);
    }
  };
  const [theme, setTheme] = useState<string>(() => localStorage.getItem("noor_theme") ?? "dark");
  const [subjectCard, setSubjectCard] = useState<SubjectCard>(SUBJECT_CARDS[0] as SubjectCard);
  const [examSet, setExamSet] = useState<ExamSet>(EXAM_SETS[0] as ExamSet);
  const [readCtx, setReadCtx] = useState<ReadCtx>({ title: "", subject: "", source: "", exerciseType: "", videoOnly: false, backTo: "qbank" });
  const [examName, setExamName] = useState("");
  const [institution, setInstitution] = useState<Institution>(INSTITUTIONS[0] as Institution);
  const [lessonChapterId, setLessonChapterId] = useState(0);
  const [lessonClassId, setLessonClassId] = useState(0);
  const [expCtx, setExpCtx] = useState<ExplanationCtx>(EMPTY_EXP);
  const [modelSubId, setModelSubId] = useState(0);
  const [modelUnitId, setModelUnitId] = useState(0);
  const [examAttemptId, setExamAttemptId] = useState(0);
  const [examNote, setExamNote] = useState("");
  const [profileUserId, setProfileUserId] = useState(0);
  const [subjectProgressName, setSubjectProgressName] = useState("");
  const [streakOpen, setStreakOpen] = useState(false);
  const [videoTarget, setVideoTarget] = useState<{ id: number; nonce: number }>({ id: 0, nonce: 0 });
  const [poolCtx, setPoolCtx] = useState<PoolCtx>(EMPTY_POOL);
  const [navStack, setNavStack] = useState<Record<string, unknown>[]>([]);
  const [legalKey, setLegalKey] = useState("about");
  const [battleOpenId, setBattleOpenId] = useState(0);
  const [battleOpponentId, setBattleOpponentId] = useState(0);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [xpToast, setXpToast] = useState<{ amount: number; label: string; key: number } | null>(null);
  const [rewardPopups, setRewardPopups] = useState<{ title: string; desc: string; icon: string }[]>([]);
  const [levelUpPopup, setLevelUpPopup] = useState(0);
  const onExamLaunched = (attemptId: number, note: string) => {
    setExamAttemptId(attemptId);
    setExamNote(note);
    go("examTake");
  };
  const openExamResult = (attemptId: number) => {
    setExamAttemptId(attemptId);
    go("examResult");
  };

  const bootstrap = useQuery({ queryKey: ["bootstrap", token], queryFn: () => api.bootstrap({ token }) });
  const user: User | null = bootstrap.data?.user ?? null;
  const my = useQuery({
    queryKey: ["myData", token], queryFn: () => api.myData({ token, todayKey: todayKey() }),
    enabled: Boolean(user && user.role === "student"),
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("noor_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (user) {
      nullBootstrapRef.current = 0;
      if (view === "landing" || view === "login" || view === "signup" || view === "adminLogin") {
        setView(user.role === "admin" ? "admin" : "dashboard");
      }
      return;
    }
    if (!token || !bootstrap.isSuccess) return;
    // Server explicitly says the token is invalid -> clear at once.
    const data: any = bootstrap.data;
    if (data?.invalidToken || data?.authError === "invalid") {
      localStorage.removeItem("noor_token");
      setToken("");
      return;
    }
    // Transient success-with-null (cold start / race): NEVER drop the login
    // on the first one. Retry bootstrap once; only clear after 2
    // consecutive null-user bootstraps carrying this token.
    nullBootstrapRef.current += 1;
    if (nullBootstrapRef.current >= 2) {
      localStorage.removeItem("noor_token");
      setToken("");
      nullBootstrapRef.current = 0;
    } else {
      const t = window.setTimeout(() => { void bootstrap.refetch(); }, 700);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bootstrap.isSuccess, bootstrap.dataUpdatedAt, token]);
  // While a stored token is still resolving, show the skeleton home —
  // never flash the logged-out UI at a signed-in student.
  const authResolving = Boolean(token && !user
    && (bootstrap.isPending || bootstrap.isFetching || bootstrap.isError
      || (bootstrap.isSuccess && nullBootstrapRef.current < 2)));

  const onAuth = (t: string, u: User) => {
    nullBootstrapRef.current = 0;
    localStorage.setItem("noor_token", t);
    setToken(t);
    queryClient.invalidateQueries();
    setView(u.role === "admin" ? "admin" : "dashboard");
  };
  const logout = useMutation({
    mutationFn: () => api.logout({ token }),
    onSettled: () => {
      localStorage.removeItem("noor_token");
      setToken("");
      setView("dashboard");
      queryClient.invalidateQueries();
    },
  });

  const snapshot = (): Record<string, unknown> => ({
    view, filters, practiceTitle, subjectCard, examSet, readCtx, examName,
    lessonChapterId, lessonClassId, expCtx, modelSubId, modelUnitId, institution,
    examAttemptId, examNote, profileUserId, subjectProgressName, videoTarget,
    battleOpenId, battleOpponentId, poolCtx, startSpec, videoPage, scrollY: window.scrollY,
  });
  const restore = (snap: Record<string, unknown>) => {
    setView((snap.view as View) ?? "dashboard");
    setFilters((snap.filters as Filters) ?? EMPTY_FILTERS);
    setPracticeTitle((snap.practiceTitle as string) ?? "");
    if (snap.subjectCard) setSubjectCard(snap.subjectCard as SubjectCard);
    if (snap.examSet) setExamSet(snap.examSet as ExamSet);
    if (snap.readCtx) setReadCtx(snap.readCtx as ReadCtx);
    setExamName((snap.examName as string) ?? "");
    setLessonChapterId((snap.lessonChapterId as number) ?? 0);
    setLessonClassId((snap.lessonClassId as number) ?? 0);
    if (snap.expCtx) setExpCtx(snap.expCtx as ExplanationCtx);
    setModelSubId((snap.modelSubId as number) ?? 0);
    setModelUnitId((snap.modelUnitId as number) ?? 0);
    setExamAttemptId((snap.examAttemptId as number) ?? 0);
    setExamNote((snap.examNote as string) ?? "");
    setProfileUserId((snap.profileUserId as number) ?? 0);
    setSubjectProgressName((snap.subjectProgressName as string) ?? "");
    const snapVideo = snap.videoTarget as { id: number; nonce: number } | undefined;
    if (snapVideo && snapVideo.id > 0) {
      // Back must land on that same watch page, never the home feed.
      setVideoTarget({ id: snapVideo.id, nonce: Date.now() });
    } else if (snap.videoPage) {
      setVideoTarget({ id: 0, nonce: 0 });
      setVideoPageRequest({ page: snap.videoPage as VideoPageKey, nonce: Date.now() });
    }
    setBattleOpenId((snap.battleOpenId as number) ?? 0);
    setBattleOpponentId((snap.battleOpponentId as number) ?? 0);
    if (snap.poolCtx) setPoolCtx(snap.poolCtx as PoolCtx);
    if (snap.institution) setInstitution(snap.institution as Institution);
    if (snap.startSpec) setStartSpec(snap.startSpec as StartSpec);
    const y = (snap.scrollY as number) ?? 0;
    window.setTimeout(() => window.scrollTo({ top: y }), 60);
  };
  const go = (v: View) => {
    if (v !== view) {
      setNavStack((prev) => [...prev.slice(-40), snapshot()]);
      try { window.history.pushState({ noor: true }, ""); } catch { /* sandboxed */ }
    }
    setView(v); setDrawerOpen(false); setNotifOpen(false); setAccountOpen(false);
    setPageSearch(""); setHeaderSearch("");
    window.scrollTo({ top: 0 });
  };
  // Logo / Home always returns to the main home feed, clearing any search.
  const goHome = () => {
    setHomeNonce((n) => n + 1);
    setVideoPage("home");
    setHeaderSearch(""); setPageSearch("");
    setVideoSearch({ q: "", nonce: Date.now() });
    setVideoPageRequest({ page: "home", nonce: Date.now() });
    setVideoTarget({ id: 0, nonce: 0 });
    setDrawerOpen(false); setAccountOpen(false); setNotifOpen(false);
    if (view !== "dashboard") {
      setNavStack((prev) => [...prev.slice(-40), snapshot()]);
      try { window.history.pushState({ noor: true }, ""); } catch { /* sandboxed */ }
    }
    setView("dashboard");
    window.scrollTo({ top: 0 });
  };
  const openVideoPage = (page: VideoPageKey) => {
    setVideoPageRequest({ page, nonce: Date.now() });
    go("dashboard");
  };
  const openChannelPage = (channelId: number) => {
    setChannelRequest({ id: channelId, nonce: Date.now() });
    go("dashboard");
  };
  const openExamStart = (spec: StartSpec) => {
    setStartSpec(spec);
    go("examStart");
  };
  const goExtra = (v: string) => {
    if (v.startsWith("legal:")) { setLegalKey(v.slice(6) || "about"); go("legal"); return; }
    go(v as View);
  };
  const goBack = () => {
    setNavStack((prev) => {
      const last = prev[prev.length - 1];
      if (last) restore(last);
      else { setView(user?.role === "admin" ? "admin" : "dashboard"); window.scrollTo({ top: 0 }); }
      return prev.slice(0, -1);
    });
    setDrawerOpen(false); setNotifOpen(false); setAccountOpen(false);
    setPageSearch(""); setHeaderSearch("");
  };
  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;
  useEffect(() => {
    const onPop = () => goBackRef.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openPool = (ctx: PoolCtx) => { setPoolCtx(ctx); go("pool"); };
  const goPractice = (f: Partial<Filters>, title = "") => {
    setFilters({ ...EMPTY_FILTERS, ...f });
    setPracticeTitle(title);
    go("practice");
  };
  const openSubject = (card: SubjectCard) => { setSubjectCard(card); go("subject"); };
  const openInstitution = (inst: Institution) => { setInstitution(inst); go("institution"); };
  const openRead = (ctx: ReadCtx) => { setReadCtx(ctx); go("read"); };
  const openLessonChapter = (chapterId: number) => { setLessonChapterId(chapterId); go("lessonChapter"); };
  const openLessonClass = (classId: number) => {
    // One video system: lesson classes open in the YouTube-like watch page.
    void (async () => {
      try {
        const catalog = await api.lessonsCatalog({ token });
        const cls = catalog.classes.find((c) => c.id === classId);
        if (cls?.videoId) {
          const r = await api.ensureWatchVideo({
            token, url: cls.videoId, title: cls.title,
            subject: cls.subject, chapter: cls.chapterTitle,
            description: `${cls.subject} · ${cls.chapterTitle} — লেসন ক্লাস। ক্লাস শেষে এই অধ্যায়ের প্রশ্ন প্র্যাকটিস করুন।`,
          });
          openVideoClass(r.videoId);
          return;
        }
      } catch { /* fall through to legacy page */ }
      setLessonClassId(classId); go("lessonVideo");
    })();
  };
  const openExplanation = (ctx: Partial<ExplanationCtx> = {}) => {
    setExpCtx({ ...EMPTY_EXP, ...ctx });
    go("explanation");
  };
  const openProfile = (userId: number) => { setProfileUserId(userId); go("studentProfile"); };
  const openSubjectProgress = (subject: string) => { setSubjectProgressName(subject); go("subjectProgress"); };
  const challengeBattle = (userId: number) => { setBattleOpponentId(userId); setBattleOpenId(0); go("battles"); };
  const openVideoClass = (videoId: number) => {
    setVideoTarget({ id: videoId, nonce: Date.now() });
    go("video");
  };
  // Any video anywhere (question explanation, explanation list, shorts)
  // opens in the same watch page via this event.
  useEffect(() => {
    const onOpenVideo = (ev: Event) => {
      const d = (ev as CustomEvent<{ url: string; title?: string; subject?: string; chapter?: string; topic?: string; subtopic?: string; description?: string }>).detail;
      if (!d?.url) return;
      void api.ensureWatchVideo({
        token, url: d.url, title: d.title ?? "", subject: d.subject ?? "",
        chapter: d.chapter ?? "", topic: d.topic ?? "", subtopic: d.subtopic ?? "",
        description: d.description ?? "",
      }).then((r) => openVideoClass(r.videoId)).catch(() => undefined);
    };
    const onOpenExplanation = (ev: Event) => {
      const d = (ev as CustomEvent<Partial<ExplanationCtx>>).detail ?? {};
      openExplanation(d);
    };
    // "বইয়ে দেখুন" from a question explanation: remember the page for the
    // reader (books.tsx reads "noor_book_page"), pick the book, open it.
    const onOpenBook = (ev: Event) => {
      const d = (ev as CustomEvent<{ bookId: number; page?: number }>).detail;
      if (!d?.bookId) return;
      try { localStorage.setItem("noor_book_page", String(Math.max(1, d.page ?? 1))); } catch { /* ignore */ }
      void api.listBooks({ token }).then((r: any) => {
        const book = (r?.books ?? []).find((b: Book) => b.id === d.bookId);
        if (book) { setSelectedBook(book); go("bookReader"); }
        else go("books");
      }).catch(() => go("books"));
    };
    window.addEventListener("noor-open-video", onOpenVideo);
    window.addEventListener("noor-open-explanation", onOpenExplanation);
    window.addEventListener("noor-open-book", onOpenBook);
    const onOpenNotes = (ev: Event) => {
      const d = (ev as CustomEvent<{ subject?: string; chapter?: string }>).detail ?? {};
      try { localStorage.setItem("noor_notes_filter", JSON.stringify(d)); } catch { /* ignore */ }
      go("notes");
    };
    window.addEventListener("noor-open-notes", onOpenNotes);
    return () => {
      window.removeEventListener("noor-open-video", onOpenVideo);
      window.removeEventListener("noor-open-explanation", onOpenExplanation);
      window.removeEventListener("noor-open-book", onOpenBook);
      window.removeEventListener("noor-open-notes", onOpenNotes);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, view]);

  const game = useQuery({
    queryKey: ["gamification", token],
    queryFn: () => api.gamificationData({ token, todayKey: todayKey() }),
    enabled: Boolean(user && user.role === "student"),
  });
  const videoCatalogQ = useQuery({
    queryKey: ["videoCatalog", token],
    queryFn: () => api.videoCatalog({ token }),
  });
  const myProfileQ = useProfile(user ? token : "");
  const myProf = myProfileQ.data?.profile;
  const notifQ = useQuery({
    queryKey: ["notificationsList", token],
    queryFn: () => api.notificationsList({ token }),
    enabled: Boolean(user && token),
    staleTime: 30_000,
  });
  const markAllNotif = useMutation({
    mutationFn: () => api.notificationsSeen({ token }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notificationsList"] }),
  });
  const openNotification = (n: any) => {
    setNotifOpen(false); // close immediately, navigate right away
    if (n?.id) {
      void api.notificationSeenOne({ token, id: n.id })
        .catch(() => undefined)
        .finally(() => queryClient.invalidateQueries({ queryKey: ["notificationsList"] }));
    }
    const kind = String(n?.kind ?? "").toLowerCase();
    if (kind.includes("friend")) go("friends");
    else if (kind.includes("battle")) go("battles");
    else if (kind.includes("video") || kind.includes("channel") || kind.includes("class")) openVideoPage("subs");
    else if (kind.includes("discussion") || kind.includes("comment") || kind.includes("post")) go("discussion");
    else if (kind.includes("revision")) go("revision");
    else if (kind.includes("exam") || kind.includes("result")) go("exam");
    else if (kind.includes("book")) go("books");
    else go("dashboard");
  };
  // Outside click / Esc closes the notification + account panels.
  useEffect(() => {
    if (!notifOpen && !accountOpen) return;
    const onDown = (ev: MouseEvent) => {
      const t = ev.target as Node;
      if (notifOpen && notifRef.current && !notifRef.current.contains(t)) setNotifOpen(false);
      if (accountOpen && accountRef.current && !accountRef.current.contains(t)) setAccountOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") { setNotifOpen(false); setAccountOpen(false); setDrawerOpen(false); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen, accountOpen]);
  const site = bootstrap.data?.site;
  const brandName = site?.brandName || "NoorEducation";
  const brandTagline = (site?.tagline && !site.tagline.includes("সম্পূর্ণ ফ্রি")) ? site.tagline : "পড়াশোনার ভিডিও, প্রশ্নব্যাংক ও পরীক্ষা";
  const brandLogo = site?.logoUrl || defaultLogo;
  // Admin branding colour drives the accent (dark theme, or when customised).
  useEffect(() => {
    const color = site?.primaryColor ?? "";
    if (/^#[0-9a-fA-F]{6}$/.test(color) && (theme === "dark" || color.toLowerCase() !== "#22c55e")) {
      document.documentElement.style.setProperty("--accent", color);
    } else {
      document.documentElement.style.removeProperty("--accent");
    }
  }, [site?.primaryColor, theme]);

  // Automatic time tracking: every 30s on a page is saved to the database
  // (page label included) and feeds the report card + admin student profile.
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    if (!user || user.role !== "student" || !token) return;
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void api.trackStudy({
        token, kind: "page",
        label: PAGE_TITLES[viewRef.current] ?? viewRef.current,
        subject: "", refId: null, seconds: 30, dayKey: todayKey(),
      }).catch(() => undefined);
    }, 30000);
    return () => window.clearInterval(t);
  }, [user, token]);

  useEffect(() => {
    const onXp = (ev: Event) => {
      const detail = (ev as CustomEvent<{ amount: number; label: string }>).detail;
      if (detail?.amount > 0) setXpToast({ amount: detail.amount, label: detail.label ?? "", key: Date.now() });
    };
    window.addEventListener("noor-xp", onXp);
    return () => window.removeEventListener("noor-xp", onXp);
  }, []);
  useEffect(() => {
    if (!xpToast) return;
    const t = setTimeout(() => setXpToast(null), 3200);
    return () => clearTimeout(t);
  }, [xpToast]);
  useEffect(() => {
    const d = game.data;
    if (!d || !user) return;
    const popups = [
      ...d.popups.badges.map((b) => ({ title: `ব্যাজ পেয়েছেন: ${b.title}`, desc: b.desc, icon: b.icon })),
      ...d.popups.challenges.map((c) => ({
        title: c.kind === "daily" ? "ডেইলি চ্যালেঞ্জ শেষ! 🎉" : "উইকলি চ্যালেঞ্জ শেষ! 🎉",
        desc: `+${bn(c.xp)} XP যোগ হয়েছে`, icon: "zap",
      })),
    ];
    if (popups.length) setRewardPopups((prev) => [...prev, ...popups]);
    const levelKey = `noor_level_${user.id}`;
    const stored = Number(localStorage.getItem(levelKey) ?? "0");
    if (stored > 0 && d.level > stored) setLevelUpPopup(d.level);
    localStorage.setItem(levelKey, String(d.level));
    if (d.freezeJustApplied) {
      const freezeKey = `noor_freeze_seen_${user.id}_${d.freezeJustApplied}`;
      if (!localStorage.getItem(freezeKey)) {
        localStorage.setItem(freezeKey, "1");
        setRewardPopups((prev) => [...prev, {
          title: "স্ট্রিক ফ্রিজ ব্যবহার হয়েছে ❄️",
          desc: `${dateLabelBn(d.freezeJustApplied)} মিস হলেও ফ্রিজ দিয়ে স্ট্রিক রক্ষা পেয়েছে।`,
          icon: "shield",
        }]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.data]);

  // Shared YouTube-like top bar pieces (guest + signed-in).
  const logoButton = (onClick: () => void) => (
    <button type="button" aria-label={`${brandName} হোম`} onClick={onClick}
      className="flex shrink-0 items-center gap-2 rounded-full px-1 py-1 text-left">
      <img src={brandLogo} alt="" className="h-8 w-9 shrink-0 rounded-lg object-cover min-[420px]:h-9 min-[420px]:w-11" />
      <span className="leading-none">
        <span className="block whitespace-nowrap text-[13px] font-bold leading-[1.2] tracking-tight min-[420px]:text-[17px]">{brandName}</span>
        {brandTagline && (
          <span className="mt-0.5 hidden text-[10px] font-medium leading-none text-[var(--dim)] min-[420px]:block">{brandTagline}</span>
        )}
      </span>
    </button>
  );
  const brandFooter = (
    <div className="px-3 py-4">
      <div className="flex items-center gap-2">
        <img src={brandLogo} alt="" className="h-8 w-10 rounded-lg object-cover" />
        <span className="font-bold tracking-tight">{brandName}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
        {site?.footerText && !site.footerText.includes("সম্পূর্ণ ফ্রি") ? site.footerText : "পড়াশোনার ভিডিও, প্রশ্নব্যাংক, পরীক্ষা ও ডিসকাশন — সব এক জায়গায়।"}
      </p>
      <p className="mt-1 text-xs text-[var(--dim)]">© {bn(new Date().getFullYear())} {brandName}</p>
    </div>
  );
  const searchPlaceholder = ((): string => {
    if (!user) return "খুঁজুন — ক্লাস, বিষয়, চ্যানেল…";
    switch (view) {
      case "qbank": case "practice": case "pool": case "read": case "cq":
      case "subject": case "subjectMcq": case "mistakes": case "examMistakes":
      case "saved": case "revision":
        return "প্রশ্ন খুঁজুন — প্রশ্ন, টপিক, অধ্যায়…";
      case "exam": case "examStart": case "modelGroup": case "modelSubgroup":
      case "modelExamList": case "setStart":
        return "পরীক্ষা খুঁজুন — মডেল টেস্ট, সেট, টেমপ্লেট…";
      case "discussion": return "ডিসকাশনে খুঁজুন — পোস্ট, বিষয়, ছাত্র…";
      case "lessons": case "lessonChapter": case "lessonVideo":
        return "লেসন খুঁজুন — ক্লাস, অধ্যায়, বিষয়…";
      case "explanation": return "ব্যাখ্যা ভিডিও খুঁজুন…";
      case "admission": return "অ্যাডমিশন খুঁজুন — প্রতিষ্ঠান, নোটিশ…";
      case "ai": return "Noor AI-কে জিজ্ঞেস করুন…";
      case "friends": case "leaderboard": case "activities": case "battles":
        return "ছাত্র খুঁজুন — নাম, স্কুল, জেলা…";
      case "history": return "হিস্ট্রিতে খুঁজুন…";
      case "blog": return "ব্লগে খুঁজুন…";
      case "support": return "সাহায্যে খুঁজুন…";
      case "admin": return "অ্যাডমিনে প্রশ্ন খুঁজুন…";
      default: return "খুঁজুন — ক্লাস, বিষয়, চ্যানেল…";
    }
  })();
  const submitHeaderSearch = (raw: string) => {
    const q = raw.trim();
    if (!user) {
      setVideoSearch({ q, nonce: Date.now() });
      setView("dashboard");
      window.scrollTo({ top: 0 });
      return;
    }
    switch (view) {
      case "dashboard": case "video":
        setVideoSearch({ q, nonce: Date.now() });
        if (view !== "dashboard") setView("dashboard");
        window.scrollTo({ top: 0 });
        return;
      case "qbank":
        goPractice({ search: q }, q ? `“${q}” — প্রশ্ন খোঁজার ফলাফল` : "সব প্রশ্ন");
        return;
      case "practice":
        setFilters({ ...filters, search: q });
        setPracticeTitle(q ? `“${q}” — প্রশ্ন খোঁজার ফলাফল` : practiceTitle);
        window.scrollTo({ top: 0 });
        return;
      case "subjectMcq": case "pool": case "read": case "cq":
      case "mistakes": case "examMistakes": case "saved": case "revision":
      case "exam": case "modelExamList": case "discussion":
      case "lessons": case "lessonChapter": case "explanation":
      case "admission": case "friends": case "leaderboard":
      case "history": case "blog": case "support": case "admin":
      case "activities": case "battles":
        // Search in place on the current page.
        setPageSearch(q);
        window.scrollTo({ top: 0 });
        return;
      case "ai":
        setPageSearch(q);
        window.scrollTo({ top: 0 });
        return;
      default:
        setVideoSearch({ q, nonce: Date.now() });
        go("dashboard");
    }
  };
  const clearHeaderSearch = () => {
    setHeaderSearch("");
    setPageSearch("");
    if (view === "dashboard" || view === "video" || !user) {
      setVideoSearch({ q: "", nonce: Date.now() });
    }
    if (view === "practice") setFilters({ ...filters, search: "" });
  };
  const headerSearchForm = () => (
    <form className="order-last flex w-full min-w-0 basis-full items-center justify-center px-0.5 sm:order-none sm:w-auto sm:flex-1 sm:basis-auto sm:px-4"
      onSubmit={(e) => { e.preventDefault(); submitHeaderSearch(headerSearch); }}>
      <label className="sr-only" htmlFor="noor-header-search">{searchPlaceholder}</label>
      <div className="relative flex w-full max-w-xl items-center">
        <input id="noor-header-search" aria-label={searchPlaceholder} value={headerSearch}
          onChange={(e) => setHeaderSearch(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-10 w-0 min-w-0 flex-1 rounded-l-full border border-[var(--border)] bg-[var(--bg)] pl-4 pr-9 text-[15px] outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]" />
        {headerSearch && (
          <button type="button" aria-label="খোঁজা মুছুন" onClick={clearHeaderSearch}
            className="absolute right-14 flex h-7 w-7 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)] sm:right-[4.25rem]">
            <X size={15} />
          </button>
        )}
        <button type="submit" aria-label="খুঁজুন"
          className="flex h-10 w-9 shrink-0 items-center justify-center rounded-r-full border border-l-0 border-[var(--border)] bg-[var(--surface2)] hover:bg-[var(--active)] sm:w-16">
          <Search size={19} />
        </button>
      </div>
    </form>
  );
  const themeButton = (
    <button type="button" aria-label={theme === "dark" ? "হালকা থিম চালু করুন" : "গাঢ় থিম চালু করুন"}
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[var(--hover)]">
      {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );

  // ---- ONE YouTube-style sidebar for everything (video + study) ----
  const isActive = (v: View) =>
    view === v ||
    (v === "dashboard" && view === "video") ||
    (v === "qbank" && ["practice", "pool", "subject", "subjectMcq", "read", "cq", "modelGroup", "modelSubgroup", "modelExamList"].includes(view)) ||
    (v === "exam" && ["examStart", "setStart", "examTake", "examResult"].includes(view)) ||
    (v === "progress" && view === "subjectProgress") ||
    (v === "friends" && view === "studentProfile") ||
    (v === "mistakes" && view === "examMistakes");
  const streak = game.data?.streak ?? my.data?.stats.streak ?? 0;
  const xp = game.data?.xp ?? my.data?.stats.xp ?? 0;
  const level = game.data?.level ?? my.data?.stats.level ?? 1;
  const videoNotifCount = (videoCatalogQ.data?.my.notifications ?? []).filter((n) => !n.seen).length;
  const legacyNotifCount = (game.data?.notifications.friendRequests ?? 0)
    + (game.data?.notifications.battleInvites ?? 0);
  const notifCount = (notifQ.data ? notifQ.data.unseen : legacyNotifCount) + videoNotifCount;
  const isHome = view === "dashboard" || view === "video";
  const allChannels = videoCatalogQ.data?.channels ?? [];
  const subscribedChannels = (videoCatalogQ.data?.my.subscriptions ?? [])
    .map((sub) => allChannels.find((c) => c.id === sub.channelId))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  interface NavItem { label: string; icon: LucideIcon; active: boolean; action: () => void }
  const videoNav = (page: VideoPageKey, label: string, icon: LucideIcon): NavItem => ({
    label, icon,
    active: isHome && videoPage === page,
    action: () => { if (!user && page !== "home") { setDrawerOpen(false); setView("login"); return; } openVideoPage(page); },
  });
  const viewNav = (v: View, label: string, icon: LucideIcon): NavItem => ({
    label, icon, active: isActive(v),
    action: () => { if (!user) { setDrawerOpen(false); setView("login"); return; } go(v); },
  });
  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: "",
      items: [
        { label: "হোম", icon: Home, active: isHome && videoPage === "home", action: goHome },
        videoNav("subs", "সাবস্ক্রিপশন", Users),
        videoNav("library", "You", CircleUserRound),
      ],
    },
    {
      title: "পড়াশোনা",
      items: [
        viewNav("qbank", "প্রশ্নব্যাংক", Archive),
        viewNav("exam", "পরীক্ষা", FileText),
        { label: "বই", icon: BookOpen, active: view === "books" || view === "bookReader",
          action: () => go("books") },
        { label: "নোট", icon: NotebookPen, active: view === "notes",
          action: () => go("notes") },
        viewNav("admission", "অ্যাডমিশন", GraduationCap),
        viewNav("lessons", "লেসন", MonitorPlay),
        viewNav("ai", "Noor AI", Sparkles),
        viewNav("discussion", "ডিসকাশন", MessagesSquare),
      ],
    },
    {
      title: "প্রতিযোগিতা",
      items: [
        viewNav("leaderboard", "লিডারবোর্ড", Trophy),
        viewNav("leaderboard", "লিগ", Medal),
        viewNav("battles", "ব্যাটল", Swords),
        viewNav("friends", "বন্ধু", Users),
        viewNav("activities", "কার্যকলাপ", Activity),
      ],
    },
    {
      title: "আমার পড়া",
      items: [
        viewNav("myDashboard", "আমার ড্যাশবোর্ড", LayoutGrid),
        viewNav("progress", "প্রগ্রেস ও রিপোর্ট", BarChart3),
        videoNav("study", "রুটিন ও প্রগ্রেস", CalendarDays),
        viewNav("revision", "স্মার্ট রিভিশন", Repeat),
        viewNav("mistakes", "ভুলের খাতা", NotebookPen),
        viewNav("saved", "সেভ করা প্রশ্ন", Bookmark),
        viewNav("history", "হিস্ট্রি", History),
      ],
    },
  ];
  const miniItems: NavItem[] = [
    { label: "হোম", icon: Home, active: isHome && videoPage === "home", action: goHome },
    videoNav("subs", "সাবস্ক্রিপশন", Users),
    viewNav("qbank", "প্রশ্নব্যাংক", Archive),
    viewNav("exam", "পরীক্ষা", FileText),
    { label: "বই", icon: BookOpen, active: view === "books" || view === "bookReader", action: () => go("books") },
    viewNav("ai", "Noor AI", Sparkles),
    viewNav("leaderboard", "লিডারবোর্ড", Trophy),
    videoNav("library", "You", CircleUserRound),
  ];
  const channelRow = (c: any) => (
    <button key={c.id} type="button" onClick={() => openChannelPage(c.id)}
      aria-label={`চ্যানেল: ${c.name}`}
      className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left text-[14px] font-normal hover:bg-[var(--hover)]">
      <VcAvatar channel={c} size={24} />
      <span className="min-w-0 truncate">{c.name}</span>
    </button>
  );
  const groupHeader = (title: string) => {
    const collapsed = Boolean(collapsedGroups[title]);
    return (
      <button type="button" aria-expanded={!collapsed} aria-label={`${title} ${collapsed ? "খুলুন" : "বন্ধ করুন"}`}
        onClick={() => setCollapsedGroups((g) => ({ ...g, [title]: !collapsed }))}
        className="flex w-full items-center gap-1 rounded-[10px] px-3 py-1.5 text-left text-[15px] font-medium hover:bg-[var(--hover)]">
        {title}
        <ChevronDown size={16} className={`text-[var(--dim)] transition-transform ${collapsed ? "-rotate-90" : ""}`} />
      </button>
    );
  };
  const renderSidebar = () => (
    <nav aria-label="প্রধান মেনু">
      {user?.role === "admin" && (
        <button type="button" onClick={() => go("admin")} aria-current={view === "admin" ? "page" : undefined}
          className={`mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-bold ${view === "admin" ? "bg-[var(--active)]" : "bg-[var(--accent)] text-[var(--on-accent)] hover:opacity-90"}`}>
          <ShieldCheck size={20} className="shrink-0" /> অ্যাডমিন প্যানেল
        </button>
      )}
      {!user && (
        <div className="mb-2 rounded-2xl bg-[var(--surface)] p-4">
          <p className="font-medium">পড়াশোনার সবকিছু এক জায়গায়</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            ভিডিও ক্লাস, প্রশ্নব্যাংক, পরীক্ষা, ডিসকাশন আর প্রতিযোগিতা — সব এক জায়গায়।
            Gmail/ইমেইল বা ফোন নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন।
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <button type="button" onClick={() => { setDrawerOpen(false); setView("login"); }}
              className="w-full rounded-full border border-[var(--border)] py-2 font-medium text-[var(--accent)] hover:bg-[var(--hover)]">সাইন ইন</button>
            <button type="button" onClick={() => { setDrawerOpen(false); setView("signup"); }}
              className="w-full rounded-full bg-[var(--accent)] py-2 font-medium text-[var(--on-accent)]">অ্যাকাউন্ট খুলুন</button>
          </div>
        </div>
      )}
      {navGroups.map((group) => (
        <div key={group.title || "main"} className={group.title ? "mt-2 border-t border-[var(--border)] pt-2" : ""}>
          {group.title && groupHeader(group.title)}
          {!collapsedGroups[group.title] && (
            <div className="space-y-0.5">
              {group.items.map((item, i) => {
                const Icon = item.icon;
                return (
                  <button key={`${item.label}-${i}`} type="button" onClick={item.action}
                    aria-current={item.active ? "page" : undefined}
                    className={`flex w-full items-center gap-4 rounded-[10px] px-3 py-2 text-left text-[14px] hover:bg-[var(--hover)] ${item.active ? "bg-[var(--active)] font-medium" : "font-normal"}`}>
                    <Icon size={20} className="shrink-0" /> {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}
      {user && subscribedChannels.length > 0 && (
        <div className="mt-2 border-t border-[var(--border)] pt-2">
          {groupHeader("সাবস্ক্রাইব করা চ্যানেল")}
          {!collapsedGroups["সাবস্ক্রাইব করা চ্যানেল"] && subscribedChannels.map(channelRow)}
        </div>
      )}
      {allChannels.length > 0 && (
        <div className="mt-2 border-t border-[var(--border)] pt-2">
          {groupHeader("বিষয়ের চ্যানেল")}
          {!collapsedGroups["বিষয়ের চ্যানেল"] && allChannels.map(channelRow)}
        </div>
      )}
      <div className="mt-2 border-t border-[var(--border)] pt-2">
        {brandFooter}
        {!user && (
          <p className="px-3 pb-3 text-xs text-[var(--dim)]">Google দিয়ে সরাসরি লগইন ও OTP পরের ধাপে আসবে।</p>
        )}
      </div>
    </nav>
  );
  const renderMiniRail = () => (
    <nav aria-label="প্রধান মেনু" className="flex flex-col items-stretch gap-1">
      {user?.role === "admin" && (
        <button type="button" onClick={() => go("admin")} aria-label="অ্যাডমিন প্যানেল"
          aria-current={view === "admin" ? "page" : undefined}
          className={`flex flex-col items-center gap-1 rounded-[10px] px-1 py-3 hover:bg-[var(--hover)] ${view === "admin" ? "bg-[var(--active)]" : ""}`}>
          <ShieldCheck size={20} />
          <span className="text-[10px] leading-tight">অ্যাডমিন</span>
        </button>
      )}
      {miniItems.map((item, i) => {
        const Icon = item.icon;
        return (
          <button key={`${item.label}-${i}`} type="button" onClick={item.action} aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-[10px] px-1 py-3 hover:bg-[var(--hover)] ${item.active ? "bg-[var(--active)]" : ""}`}>
            <Icon size={20} />
            <span className="max-w-full truncate text-[10px] leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
  const drawerOverlay = drawerOpen ? (
    <div className="fixed inset-0 z-40 lg:hidden">
      <button type="button" aria-label="মেনু বন্ধ করুন" className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
      <aside className="sidebar-scroll absolute inset-y-0 left-0 w-72 max-w-[86vw] overflow-y-auto bg-[var(--bg)] px-3 pb-safe pt-safe shadow-2xl" aria-label="প্রধান মেনু">
        <div className="flex items-center gap-1 py-2">
          <button type="button" aria-label="মেনু বন্ধ করুন" onClick={() => setDrawerOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--hover)]">
            <Menu size={20} />
          </button>
          {logoButton(goHome)}
        </div>
        {renderSidebar()}
      </aside>
    </div>
  ) : null;
  const fullPageView = view === "bookReader" || view === "login" || view === "signup" || view === "adminLogin";
  const desktopSidebar = fullPageView ? null : (
    <aside aria-label="প্রধান মেনু"
      className={`sidebar-scroll sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 overflow-y-auto pb-6 pt-2 transition-[width] duration-200 lg:block ${sidebarCollapsed ? "w-[72px] px-1" : "w-60 px-3"}`}>
      {sidebarCollapsed ? renderMiniRail() : renderSidebar()}
    </aside>
  );


  if (authResolving) {
    return (
      <div className="bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AppSkeleton label="আপনার অ্যাকাউন্ট লোড হচ্ছে" />
        {bootstrap.isError && (
          <div className="mx-auto -mt-6 max-w-xl px-4 pb-10 text-center">
            <p className="text-sm text-[var(--dim)]">সার্ভারে পৌঁছানো যাচ্ছে না — আপনার লগইন সেভ আছে, আবার চেষ্টা করুন।</p>
            <button type="button" onClick={() => void bootstrap.refetch()}
              className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
              আবার চেষ্টা করুন
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!user) {
    // Login / signup are beautiful full pages (no sidebar/header chrome).
    if (view === "login" || view === "adminLogin" || view === "signup") {
      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
          <SafeAreaTopScrim backgroundColor="var(--bg)" />
          {view === "signup" ? (
            <SignupForm initialTrack={signupTrack} onAuth={onAuth} onSwitch={() => setView("login")}
              brandName={brandName} brandLogo={brandLogo} onBack={goHome} />
          ) : (
            <AuthForm mode="login" onAuth={onAuth} onSwitch={() => setView("signup")}
              brandName={brandName} brandLogo={brandLogo} onBack={goHome} />
          )}
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        {drawerOverlay}
        <header className="sticky top-0 z-30 bg-[var(--bg)]/97 pt-safe backdrop-blur">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1 px-2 py-1.5 sm:h-14 sm:flex-nowrap sm:py-0 sm:px-4">
            <button type="button" aria-label="মেনু খুলুন বা বন্ধ করুন" aria-expanded={!sidebarCollapsed}
              onClick={toggleSidebar}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[var(--hover)]">
              <Menu size={20} />
            </button>
            {logoButton(goHome)}
            {headerSearchForm()}
            {themeButton}
            <button type="button" onClick={() => setView("login")}
              className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full sm:ml-0 border border-[var(--border)] px-2 py-1.5 text-sm font-bold text-[var(--accent)] hover:bg-[var(--accent)]/10 sm:px-4">
              <UserPlus size={17} className="hidden min-[420px]:block" /> সাইন ইন
            </button>
          </div>
        </header>
        <div className="flex w-full items-start">
          {desktopSidebar}
          <main className="min-w-0 flex-1 px-3 pb-24 sm:px-4 md:pb-16">
          {bootstrap.isPending ? (
            <AppSkeleton />
          ) : view === "books" ? (
            <BooksPage token={token} onOpenBook={(b) => { setSelectedBook(b); go("bookReader"); }} />
          ) : view === "notes" ? (
            <NotesPage token={token} key={view}
              initialSubject={(() => { try { return JSON.parse(localStorage.getItem("noor_notes_filter") || "{}").subject || ""; } catch { return ""; } })()}
              initialChapter={(() => { try { return JSON.parse(localStorage.getItem("noor_notes_filter") || "{}").chapter || ""; } catch { return ""; } })()}
              onPractice={(n: LearningNote) => goPractice({ track: n.track, subject: n.practiceSubject || n.subject, chapter: n.practiceChapter || n.chapter, topic: n.practiceTopic || n.topic, subtopic: n.subtopic }, `${n.title} — প্র্যাকটিস`)}
              onExam={(_n: LearningNote) => go("exam")} />
          ) : view === "bookReader" && selectedBook ? (
            <BookReader token={token} book={selectedBook} onBack={goBack} onRequireLogin={() => setView("login")} />
          ) : view === "blog" ? (
            <BlogPage token={token} searchQuery={pageSearch} />
          ) : view === "legal" ? (
            <LegalPage token={token} pageKey={legalKey} go={(v) => {
              if (v.startsWith("legal:")) setLegalKey(v.slice(6) || "about");
              else setView(v as View);
            }} />
          ) : view === "support" ? (
            <SupportPage token={token} go={(v) => setView(v as View)} searchQuery={pageSearch} />
          ) : view === "landing" ? (
            <LandingPage counts={bootstrap.data?.counts} siteName={bootstrap.data?.site.siteName} tracksEnabled={bootstrap.data?.site.tracksEnabled} onLogin={() => setView("login")} onAdmin={() => setView("login")}
              onSignup={(track) => { setSignupTrack(track); setView("signup"); }}
              go={(v) => {
                if (v.startsWith("legal:")) { setLegalKey(v.slice(6) || "about"); setView("legal"); }
                else setView(v as View);
              }} />
          ) : (
            <>
              <VideoSector key={`home-${homeNonce}`} token={token} user={null} initialVideoId={videoTarget.id} initialNonce={videoTarget.nonce} goView={go}
                initialSearch={videoSearch} pageRequest={videoPageRequest}
                channelRequest={channelRequest} onPageChange={setVideoPage}
                onRequireLogin={() => setView("login")}
                goPractice={() => setView("login")} goPremium={() => setView("login")}
                openLessonChapter={() => setView("login")} openLessonClass={() => setView("login")} />
              <section aria-label={`${brandName} সম্পর্কে`} className="mt-10 rounded-3xl bg-[var(--surface)] p-5 sm:p-8">
                <h2 className="text-2xl font-bold">{brandName} — পড়াশোনার YouTube, প্রশ্নব্যাংক আর সোশ্যাল প্ল্যাটফর্ম একসঙ্গে</h2>
                <p className="mt-2 max-w-3xl leading-relaxed text-[var(--dim)]">
                  ভিডিও ক্লাস দেখুন, অধ্যায়-টপিক ধরে প্রশ্ন প্র্যাকটিস করুন, মডেল টেস্ট ও 1v1 ব্যাটলে
                  প্রতিযোগিতা করুন, ডিসকাশনে বন্ধুদের সঙ্গে পড়াশোনা ভাগ করুন।
                  {bootstrap.data?.counts
                    ? ` এখন প্রশ্নব্যাংকে ${bn(bootstrap.data.counts.questions)}টি প্রশ্ন আছে।`
                    : ""}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setView("signup")}
                    className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                    অ্যাকাউন্ট খুলুন
                  </button>
                  <button type="button" onClick={() => setView("landing")}
                    className="rounded-full bg-[var(--surface2)] px-6 py-2.5 font-bold">
                    আরও জানুন
                  </button>
                </div>
              </section>
            </>
          )}
          </main>
        </div>
        <nav aria-label="মোবাইল মেনু" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--bg)]/97 pb-safe backdrop-blur md:hidden">
          <div className="grid grid-cols-5">
            {([
              ["dashboard", "হোম", Home], ["books", "বই", BookOpen],
              ["login", "প্রশ্নব্যাংক", Archive], ["signup", "অ্যাকাউন্ট", UserPlus],
            ] as [View, string, LucideIcon][]).map(([v, label, Icon]) => (
              <button key={label} type="button" onClick={() => (v === "dashboard" ? goHome() : setView(v))} aria-label={label}
                aria-current={view === v ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${view === v ? "text-[var(--text)]" : "text-[var(--dim)]"}`}>
                <Icon size={20} />{label}
              </button>
            ))}
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="আরও মেনু"
              className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-[var(--dim)]">
              <Menu size={20} />আরও
            </button>
          </div>
        </nav>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {drawerOverlay}

      <header className="sticky top-0 z-30 bg-[var(--bg)]/97 pt-safe backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 px-2 py-1.5 sm:h-14 sm:flex-nowrap sm:py-0 sm:px-4">
          <button type="button" aria-label="মেনু খুলুন বা বন্ধ করুন" aria-expanded={!sidebarCollapsed}
            onClick={toggleSidebar}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[var(--hover)]">
            <Menu size={20} />
          </button>
          {logoButton(goHome)}
          {navStack.length > 0 && !isHome && view !== "bookReader" && (
            <button type="button" aria-label="আগের পেজে ফিরুন" onClick={goBack}
              className="ml-1 flex h-9 shrink-0 items-center gap-0.5 rounded-full bg-[var(--surface2)] pl-2 pr-3 text-sm font-bold hover:bg-[var(--active)]">
              <ChevronLeft size={17} /> ব্যাক
            </button>
          )}
          {headerSearchForm()}
          <button type="button" onClick={() => setStreakOpen(true)}
            aria-label={`স্ট্রিক ${bn(streak)} দিন — বিস্তারিত দেখুন`}
            className="hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-sm font-bold hover:bg-[var(--hover)] md:flex" title="স্ট্রিক">
            <Flame size={17} className="text-orange-400" /> {bn(streak)}
          </button>
          <button type="button" onClick={() => go("progress")}
            aria-label={`লেভেল ${bn(level)}, ${bn(xp)} XP — প্রগ্রেস দেখুন`}
            className="hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-bold hover:bg-[var(--hover)] lg:flex" title="XP ও লেভেল">
            <Star size={16} className="text-amber-400" /> {bn(xp)} XP
            <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--on-accent)]">Lv {bn(level)}</span>
          </button>
          <div className="relative ml-auto shrink-0 sm:ml-0" ref={notifRef}>
            <button type="button" aria-label={`নোটিফিকেশন${notifCount ? ` (${bn(notifCount)}টি নতুন)` : ""}`} aria-expanded={notifOpen}
              onClick={() => { setNotifOpen(!notifOpen); setAccountOpen(false); }}
              className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--hover)]">
              <Bell size={20} />
              {notifCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff0033] px-1 text-[11px] font-bold text-white" aria-hidden>
                  {notifCount > 99 ? "৯৯+" : bn(notifCount)}
                </span>
              )}
            </button>
            {notifOpen && (
              <div role="dialog" aria-label="নোটিফিকেশন"
                className="absolute right-0 top-12 z-40 w-96 max-w-[92vw] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
                <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
                  <p className="flex-1 text-[16px] font-medium">নোটিফিকেশন</p>
                  <button type="button" disabled={markAllNotif.isPending || notifCount === 0}
                    onClick={() => markAllNotif.mutate()}
                    className="rounded-full px-3 py-1.5 text-sm font-medium text-[var(--accent)] hover:bg-[var(--hover)] disabled:opacity-40">
                    সব পড়া হয়েছে
                  </button>
                </div>
                <ul className="max-h-[65vh] overflow-y-auto py-1.5 text-sm">
                  {(notifQ.data?.notifications ?? []).map((n: any) => (
                    <li key={n.id}>
                      <button type="button" onClick={() => openNotification(n)}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)] ${n.seen ? "" : "bg-[var(--accent)]/10"}`}>
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)]" aria-hidden>
                          {String(n.kind).includes("battle") ? "⚔️" : String(n.kind).includes("friend") ? "👥"
                            : String(n.kind).includes("video") ? "🎬" : String(n.kind).includes("revision") ? "🔁" : "🔔"}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium leading-snug">{n.title}
                            {!n.seen && <span className="ml-2 rounded-full bg-[#ff0033] px-1.5 py-0.5 text-[10px] font-bold text-white">নতুন</span>}
                          </span>
                          {n.body && <span className="mt-0.5 block text-[var(--dim)]">{n.body}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                  {(game.data?.notifications.battleInvites ?? 0) > 0 && (
                    <li><button type="button" onClick={() => { setNotifOpen(false); go("battles"); }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)]">
                      <span aria-hidden>⚔️</span><span><strong>{bn(game.data?.notifications.battleInvites ?? 0)}টি ব্যাটল চ্যালেঞ্জ</strong> আপনার অপেক্ষায় — এখনই খেলুন!</span>
                    </button></li>
                  )}
                  {(game.data?.notifications.friendRequests ?? 0) > 0 && (
                    <li><button type="button" onClick={() => { setNotifOpen(false); go("friends"); }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)]">
                      <span aria-hidden>👥</span><span><strong>{bn(game.data?.notifications.friendRequests ?? 0)}টি বন্ধু অনুরোধ</strong> এসেছে — গ্রহণ করুন।</span>
                    </button></li>
                  )}
                  {(game.data?.notifications.dueRevision ?? 0) > 0 && (
                    <li><button type="button" onClick={() => { setNotifOpen(false); go("revision"); }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)]">
                      <span aria-hidden>🔁</span><span>আজ <strong>{bn(game.data?.notifications.dueRevision ?? 0)}টি প্রশ্ন</strong> স্মার্ট রিভিশনের জন্য তৈরি।</span>
                    </button></li>
                  )}
                  {videoNotifCount > 0 && (
                    <li><button type="button" onClick={() => { setNotifOpen(false); openVideoPage("subs"); }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)]">
                      <span aria-hidden>🎬</span><span>সাবস্ক্রাইব করা চ্যানেলে <strong>{bn(videoNotifCount)}টি নতুন ক্লাস</strong> এসেছে — দেখুন!</span>
                    </button></li>
                  )}
                  {game.data && !game.data.practicedToday && (
                    <li><button type="button" onClick={() => { setNotifOpen(false); setStreakOpen(true); }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--hover)]">
                      <span aria-hidden>🔥</span><span>আজকের প্র্যাকটিস বাকি — {bn(streak)} দিনের স্ট্রিক ধরে রাখুন।</span>
                    </button></li>
                  )}
                  {notifQ.isPending && <li className="px-4 py-3 text-[var(--dim)]">নোটিফিকেশন লোড হচ্ছে…</li>}
                  {!notifQ.isPending && (notifQ.data?.notifications ?? []).length === 0
                    && notifCount === 0 && (game.data?.notifications.dueRevision ?? 0) === 0 && (
                    <li className="px-4 py-6 text-center text-[var(--dim)]">নতুন কোনো নোটিফিকেশন নেই। 🎉</li>
                  )}
                </ul>
              </div>
            )}
          </div>
          {themeButton}
          <div className="relative shrink-0" ref={accountRef}>
            <button type="button" onClick={() => { setAccountOpen(!accountOpen); setNotifOpen(false); }}
              aria-label={`অ্যাকাউন্ট মেনু: ${user.name}`} aria-expanded={accountOpen} aria-haspopup="menu"
              className="ml-0.5 shrink-0 rounded-full">
              <ProfileAvatar name={user.name} photoUrl={myProf?.photoUrl ?? ""} avatar={myProf?.avatar} size={34} />
            </button>
            {accountOpen && (
              <div role="menu" aria-label="অ্যাকাউন্ট মেনু"
                className="absolute right-0 top-12 z-40 w-72 max-w-[88vw] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
                <button type="button" onClick={() => go("profile")} aria-label="আমার প্রোফাইল দেখুন"
                  className="flex w-full items-center gap-3 border-b border-[var(--border)] p-4 text-left hover:bg-[var(--hover)]">
                  <ProfileAvatar name={user.name} photoUrl={myProf?.photoUrl ?? ""} avatar={myProf?.avatar} size={44} />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate font-bold">{user.name}</span>
                    <span className="block truncate text-xs text-[var(--dim)]">
                      {user.role === "admin" ? "অ্যাডমিন" : `${TRACK_BN[user.track] ?? user.track}${user.examYear ? ` ${bn(user.examYear)}` : ""} · Lv ${bn(level)} · 🔥 ${bn(streak)} · ${bn(xp)} XP`}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-[var(--accent)]">আমার প্রোফাইল দেখুন</span>
                  </span>
                </button>
                <div className="max-h-[60vh] overflow-y-auto py-1.5">
                  {user.role === "admin" && (
                    <button type="button" role="menuitem" onClick={() => go("admin")}
                      className="mx-2 mb-1.5 flex w-[calc(100%-1rem)] items-center gap-3 rounded-xl bg-[var(--accent)] px-4 py-3 text-left text-[15px] font-bold text-[var(--on-accent)] hover:opacity-90">
                      <ShieldCheck size={19} className="shrink-0" /> অ্যাডমিন প্যানেল
                    </button>
                  )}
                  {([
                    ["সব হিস্ট্রি", History, () => go("history")],
                    ["সেটিংস", Settings, () => go("settings")],
                    [theme === "dark" ? "হালকা থিম" : "গাঢ় থিম", theme === "dark" ? Sun : Moon,
                      () => { setTheme(theme === "dark" ? "light" : "dark"); setAccountOpen(false); }],
                    ["ব্লগ", Newspaper, () => go("blog")],
                    ["সাপোর্ট ও সাহায্য", MessageCircle, () => go("support")],
                    ["আমাদের সম্পর্কে", GraduationCap, () => { setLegalKey("about"); go("legal"); }],
                    ["ব্যবহারের শর্ত", FileText, () => { setLegalKey("terms"); go("legal"); }],
                    ["গোপনীয়তা", Shield, () => { setLegalKey("privacy"); go("legal"); }],
                    ["ফিচারসমূহ", Crown, () => go("premium")],
                  ] as [string, LucideIcon, () => void][]).map(([label, Icon, action]) => (
                    <button key={label} type="button" role="menuitem" onClick={action}
                      className="flex w-full items-center gap-3.5 px-4 py-2.5 text-left text-[15px] font-medium hover:bg-[var(--hover)]">
                      <Icon size={19} className="shrink-0" /> {label}
                    </button>
                  ))}
                  <button type="button" role="menuitem" onClick={() => logout.mutate()} aria-label="লগআউট"
                    className="flex w-full items-center gap-3.5 border-t border-[var(--border)] px-4 py-2.5 text-left text-[15px] font-medium hover:bg-[var(--hover)]">
                    <LogOut size={19} className="shrink-0" /> লগআউট
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

        <div className="flex w-full items-start">
          {desktopSidebar}
          <main className={isHome ? "min-w-0 flex-1 px-3 pb-24 sm:px-4 md:pb-16" : "mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pb-24 md:pb-16"}>
          {bootstrap.data?.site.announcement && (
            <p role="status" className="mt-4 rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 px-4 py-3 font-semibold">
              📣 {bootstrap.data.site.announcement}
            </p>
          )}
          {view === "dashboard" || view === "video" ? (
            <VideoSector key={`home-${homeNonce}`} token={token} user={user} initialVideoId={videoTarget.id} initialNonce={videoTarget.nonce}
              initialSearch={videoSearch} pageRequest={videoPageRequest}
              channelRequest={channelRequest} onPageChange={setVideoPage}
              goPractice={goPractice} goPremium={() => go("premium")} goView={go}
              openLessonChapter={openLessonChapter} openLessonClass={openLessonClass} />
          ) : view === "myDashboard" ? (
            <Dashboard token={token} user={user} go={go} goPractice={goPractice} openResult={openExamResult} openLessonClass={openLessonClass}
              openStreak={() => setStreakOpen(true)} openProfile={openProfile} openVideoClass={openVideoClass} />
          ) : view === "books" ? (
            <BooksPage token={token} onOpenBook={(b) => { setSelectedBook(b); go("bookReader"); }} />
          ) : view === "notes" ? (
            <NotesPage token={token} key={view}
              initialSubject={(() => { try { return JSON.parse(localStorage.getItem("noor_notes_filter") || "{}").subject || ""; } catch { return ""; } })()}
              initialChapter={(() => { try { return JSON.parse(localStorage.getItem("noor_notes_filter") || "{}").chapter || ""; } catch { return ""; } })()}
              onPractice={(n: LearningNote) => goPractice({ track: n.track, subject: n.practiceSubject || n.subject, chapter: n.practiceChapter || n.chapter, topic: n.practiceTopic || n.topic, subtopic: n.subtopic }, `${n.title} — প্র্যাকটিস`)}
              onExam={(_n: LearningNote) => go("exam")} />
          ) : view === "bookReader" && selectedBook ? (
            <BookReader token={token} book={selectedBook} onBack={goBack} onRequireLogin={() => setView("login")} />
          ) : view === "qbank" ? (
            <QuestionBankHome token={token} goPractice={goPractice} openSubject={openSubject} openInstitution={openInstitution}
              onModelTest={(name) => { setExamName(name); go("exam"); }}
              onModelGroups={() => go("modelGroup")} />
          ) : view === "practice" ? (
            <PracticeList token={token} user={user} filters={filters} setFilters={setFilters} title={practiceTitle} onBack={goBack}
              onExplanation={() => openExplanation({
                subject: filters.subject, chapter: filters.chapter,
                topic: filters.topic, subtopic: filters.subtopic, source: filters.source,
              })} />
          ) : view === "pool" ? (
            <PoolPage token={token} user={user} ctx={poolCtx} onBack={goBack} goPractice={goPractice} searchQuery={pageSearch} />
          ) : view === "subject" ? (
            <SubjectDetail card={subjectCard} onBack={goBack} go={go} openRead={openRead} />
          ) : view === "subjectMcq" ? (
            <SubjectMcq token={token} card={subjectCard} onBack={goBack} goPractice={goPractice} openRead={openRead} searchQuery={pageSearch}
              onExplanation={() => openExplanation({ subject: subjectCard.subject })}
              onSet={(s) => { setExamSet(s); go("setStart"); }} />
          ) : view === "setStart" ? (
            <SetStart token={token} user={user} card={subjectCard} set={examSet} onBack={goBack} openRead={openRead} onLaunched={onExamLaunched} openPool={openPool} />
          ) : view === "read" ? (
            <ReadList token={token} user={user} ctx={readCtx} onBack={goBack} onPremium={() => go("premium")} goPractice={goPractice} searchQuery={pageSearch}
              onExplanation={(ctx) => openExplanation(ctx)} />
          ) : view === "cq" ? (
            <CqList token={token} card={subjectCard} onBack={goBack} onPremium={() => go("premium")} searchQuery={pageSearch} />
          ) : view === "exam" ? (
            <ExamSection token={token} initialName={examName} go={go} goPractice={goPractice} onLaunched={onExamLaunched} openResult={openExamResult} openPool={openPool}
              searchQuery={pageSearch} onSelectExam={openExamStart} />
          ) : view === "examStart" && startSpec ? (
            <ExamStartPage token={token} user={user} spec={startSpec} onBack={goBack}
              onLaunched={onExamLaunched} goPractice={goPractice} openPool={openPool} />
          ) : view === "examTake" ? (
            <ExamTake token={token} attemptId={examAttemptId} note={examNote}
              onSubmitted={openExamResult} onExit={() => go("exam")} />
          ) : view === "examResult" ? (
            <ExamResult token={token} attemptId={examAttemptId} go={go} />
          ) : view === "lessons" ? (
            <LessonsHome token={token} openChapter={openLessonChapter} openClass={openLessonClass} goExam={() => go("exam")} searchQuery={pageSearch} />
          ) : view === "lessonChapter" ? (
            <LessonChapterPage token={token} chapterId={lessonChapterId} onBack={goBack} openClass={openLessonClass} searchQuery={pageSearch} />
          ) : view === "lessonVideo" ? (
            <LessonVideoPage token={token} classId={lessonClassId} onBack={goBack}
              openClass={openLessonClass} go={go} goPremium={() => go("premium")} />
          ) : view === "explanation" ? (
            <ExplanationPage token={token} ctx={expCtx} onBack={goBack} goPractice={goPractice} searchQuery={pageSearch} />
          ) : view === "admission" ? (
            <AdmissionPage token={token} user={user} goPractice={goPractice} openInstitution={openInstitution} searchQuery={pageSearch}
              onExamName={(name) => { setExamName(name); go("exam"); }}
              openModelGroup={() => go("modelGroup")} openResult={openExamResult} />
          ) : view === "institution" ? (
            <InstitutionPage token={token} user={user} inst={institution} onBack={goBack}
              goPractice={goPractice} openPool={openPool} onSelectExam={openExamStart} />
          ) : view === "modelGroup" ? (
            <ModelGroupPage token={token} onBack={goBack}
              openSubgroup={(subId) => { setModelSubId(subId); go("modelSubgroup"); }} />
          ) : view === "modelSubgroup" ? (
            <ModelSubgroupPage token={token} subId={modelSubId} onBack={goBack}
              openUnit={(unitId, subId) => { setModelUnitId(unitId); setModelSubId(subId); go("modelExamList"); }} />
          ) : view === "modelExamList" ? (
            <ModelExamListPage token={token} unitId={modelUnitId} onBack={goBack}
              onLaunched={onExamLaunched} goPractice={goPractice} openPool={openPool}
              searchQuery={pageSearch} onSelectExam={openExamStart} />
          ) : view === "ai" ? (
            <AiPage token={token} goPractice={goPractice} go={goExtra} onLaunched={onExamLaunched} searchQuery={pageSearch} />
          ) : view === "history" ? (
            <HistoryFull token={token} go={goExtra} openResult={openExamResult} onLaunched={onExamLaunched} searchQuery={pageSearch} />
          ) : view === "leaderboard" ? (
            <LeaderboardSection token={token} go={go} openProfile={openProfile} challengeBattle={challengeBattle} searchQuery={pageSearch} />
          ) : view === "friends" ? (
            <FriendsPage token={token} go={go} openProfile={openProfile} searchQuery={pageSearch} />
          ) : view === "activities" ? (
            <ActivitiesPage token={token} go={go} openProfile={openProfile} searchQuery={pageSearch} />
          ) : view === "battles" ? (
            <BattlesPage key={`${battleOpenId}-${battleOpponentId}`} token={token} go={go}
              initialBattleId={battleOpenId} initialOpponentId={battleOpponentId} searchQuery={pageSearch} />
          ) : view === "revision" ? (
            <RevisionPage token={token} go={go} searchQuery={pageSearch} />
          ) : view === "subjectProgress" ? (
            <SubjectProgressPage token={token} subject={subjectProgressName}
              onBack={goBack} goPractice={goPractice} />
          ) : view === "studentProfile" ? (
            <StudentProfilePage token={token} userId={profileUserId}
              onBack={goBack} go={go} challengeBattle={challengeBattle} />
          ) : view === "progress" ? (
            <ProgressSection token={token} user={user} goPractice={goPractice} go={go} openSubjectProgress={openSubjectProgress} />
          ) : view === "premium" ? (
            <PremiumPage token={token} go={goExtra} />
          ) : view === "support" ? (
            <SupportPage token={token} go={goExtra} searchQuery={pageSearch} />
          ) : view === "discussion" ? (
            <DiscussionPage token={token} user={user} go={goExtra} openProfile={openProfile} goPractice={goPractice} searchQuery={pageSearch} />
          ) : view === "settings" ? (
            <SettingsPage token={token} user={user} go={goExtra}
              onLogout={() => logout.mutate()} theme={theme} setTheme={setTheme}
              openLegal={(key) => { setLegalKey(key); go("legal"); }} />
          ) : view === "blog" ? (
            <BlogPage token={token} searchQuery={pageSearch} />
          ) : view === "legal" ? (
            <LegalPage token={token} pageKey={legalKey} go={goExtra} />
          ) : view === "mistakes" ? (
            <PersonalSection token={token} kind="mistakes" goPractice={() => goPractice({}, "সব প্রশ্ন প্র্যাকটিস")} go={go} searchQuery={pageSearch} />
          ) : view === "examMistakes" ? (
            <PersonalSection token={token} kind="examMistakes" goPractice={() => goPractice({}, "সব প্রশ্ন প্র্যাকটিস")} go={go} searchQuery={pageSearch} />
          ) : view === "saved" ? (
            <PersonalSection token={token} kind="saved" goPractice={() => goPractice({}, "সব প্রশ্ন প্র্যাকটিস")} go={go} searchQuery={pageSearch} />
          ) : view === "profile" ? (
            <Profile token={token} user={user} go={go} goPractice={goPractice} openSubjectProgress={openSubjectProgress} />
          ) : view === "admin" && user.role === "admin" ? (
            <AdminPanel token={token} searchQuery={pageSearch} />
          ) : view === "soon" ? (
            <Soon title={soonTitle} onBack={goBack} />
          ) : (
            <VideoSector key={`home-${homeNonce}`} token={token} user={user} initialVideoId={0} initialNonce={0}
              pageRequest={videoPageRequest} channelRequest={channelRequest} onPageChange={setVideoPage}
              goPractice={goPractice} goPremium={() => go("premium")} goView={go}
              openLessonChapter={openLessonChapter} openLessonClass={openLessonClass} />
          )}
          </main>
        </div>

      {streakOpen && user.role === "student" && (
        <StreakModal token={token} onClose={() => setStreakOpen(false)} />
      )}
      {xpToast && (
        <div key={xpToast.key} role="status" aria-live="polite"
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-10">
          <div className="flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 font-bold text-black shadow-2xl">
            <Star size={18} /> +{bn(xpToast.amount)} XP{xpToast.label ? ` · ${xpToast.label}` : ""}
          </div>
        </div>
      )}
      {(levelUpPopup > 0 || rewardPopups.length > 0) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="অর্জনের খবর">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface)] p-6 text-center">
            {levelUpPopup > 0 ? (
              <>
                <p className="text-6xl" aria-hidden>🎉</p>
                <h2 className="mt-2 text-2xl font-bold">লেভেল আপ!</h2>
                <p className="mt-1 text-[var(--dim)]">আপনি এখন <strong className="text-[var(--text)]">লেভেল {bn(levelUpPopup)}</strong>-এ পৌঁছেছেন। এভাবেই এগিয়ে যান!</p>
                <button type="button" onClick={() => setLevelUpPopup(0)}
                  className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">দারুণ!</button>
              </>
            ) : rewardPopups[0] && (
              <>
                {(() => { const Icon = badgeIcon(rewardPopups[0].icon); return (
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-black">
                    <Icon size={32} />
                  </span>
                ); })()}
                <h2 className="mt-3 text-xl font-bold">{rewardPopups[0].title}</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">{rewardPopups[0].desc}</p>
                {rewardPopups.length > 1 && <p className="mt-1 text-xs text-[var(--dim)]">আরও {bn(rewardPopups.length - 1)}টি খবর আছে</p>}
                <button type="button" onClick={() => setRewardPopups(rewardPopups.slice(1))}
                  className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">
                  {rewardPopups.length > 1 ? "পরেরটি দেখুন" : "ধন্যবাদ!"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <nav aria-label="মোবাইল মেনু" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--bg)]/97 pb-safe backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {([
            ["dashboard", "হোম", Home], ["qbank", "প্রশ্নব্যাংক", Archive],
            ["books", "বই", BookOpen], ["exam", "পরীক্ষা", FileText],
          ] as [View, string, LucideIcon][]).map(([v, label, Icon]) => (
            <button key={v} type="button" onClick={() => (v === "dashboard" ? goHome() : go(v))} aria-label={label} aria-current={isActive(v) ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive(v) ? "text-[var(--text)]" : "text-[var(--dim)]"}`}>
              <Icon size={20} />{label}
            </button>
          ))}
          <button type="button" aria-label="You"
            aria-current={isHome && ["library", "history", "watchLater", "liked", "playlists"].includes(videoPage) ? "page" : undefined}
            onClick={() => { if (!user) { setView("login"); return; } openVideoPage("library"); }}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isHome && ["library", "history", "watchLater", "liked", "playlists"].includes(videoPage) ? "text-[var(--text)]" : "text-[var(--dim)]"}`}>
            <CircleUserRound size={20} />You
          </button>
        </div>
      </nav>
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 ${className}`}>{children}</section>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <p className="text-sm text-[var(--dim)]">{label}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}

function useMyData(token: string) {
  return useQuery({ queryKey: ["myData", token], queryFn: () => api.myData({ token, todayKey: todayKey() }) });
}

function Soon({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="text-5xl" aria-hidden>🚧</p>
      <h2 className="mt-4 text-2xl font-bold">{title} — শীঘ্রই আসছে</h2>
      <p className="mt-3 text-[var(--dim)]">এই সেক্টর পরের ধাপে যোগ হবে। এখন প্রশ্নব্যাংক, প্র্যাকটিস আর ভুলের খাতা ব্যবহার করুন।</p>
      <button type="button" onClick={onBack} className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">ড্যাশবোর্ডে ফিরুন</button>
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-[15px] font-normal text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "mb-1.5 block text-sm font-medium text-[var(--dim)]";

// ---- Shared: big search box (icon segment exactly as tall as the input) ----
function SearchBox({ value, onChange, placeholder, label, className = "", onSubmit }: {
  value: string; onChange: (v: string) => void; placeholder: string;
  label: string; className?: string; onSubmit?: () => void;
}) {
  const inner = (
    <div className={`flex h-[52px] w-full items-stretch overflow-hidden rounded-full border-2 border-[var(--border)] bg-[var(--surface)] transition-colors focus-within:border-[var(--accent)] ${className}`}>
      <span className="flex w-[52px] shrink-0 items-center justify-center bg-[var(--surface2)] text-[var(--text)]" aria-hidden>
        <Search size={26} strokeWidth={2.4} />
      </span>
      <input aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value.slice(0, 200))}
        className="min-w-0 flex-1 bg-transparent px-3 text-lg font-medium text-[var(--text)] outline-none" />
      {value && (
        <button type="button" aria-label="খোঁজা মুছুন" onClick={() => onChange("")}
          className="flex w-11 shrink-0 items-center justify-center text-[var(--dim)] hover:text-[var(--text)]">
          <X size={20} />
        </button>
      )}
      {onSubmit && (
        <button type="submit" aria-label="খুঁজুন"
          className="flex shrink-0 items-center bg-[var(--accent)] px-5 text-lg font-bold text-[var(--on-accent)]">
          খুঁজুন
        </button>
      )}
    </div>
  );
  if (!onSubmit) return inner;
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); onSubmit(); }} className="w-full">
      {inner}
    </form>
  );
}

// ---- Shared: arrow (chevron) chip row for chapter > topic > subtopic ----
// Chips are arrow-shaped; the row scrolls with left/right arrow buttons.
// Selecting a topic reveals its subtopics in the row underneath (parent
// renders that row), and questions below filter instantly.
interface ArrowItem { name: string; count: number }
// Fixed eye/book-mode button: stays in the bottom corner while scrolling
// any question list, so answers can be opened/closed from anywhere.
function BookModeFab({ bookMode, onToggle }: { bookMode: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-pressed={bookMode}
      aria-label={bookMode ? "বই মোড বন্ধ করুন (উত্তর লুকান)" : "বই মোড চালু করুন (সব উত্তর খোলা)"}
      className={`fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full px-5 py-3.5 font-bold shadow-2xl ring-1 ring-black/30 md:bottom-8 md:right-8 ${
        bookMode ? "bg-[var(--amber)] text-black" : "bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--hover)]"}`}>
      {bookMode ? <EyeOff size={20} /> : <Eye size={20} />}
      {bookMode ? "বই মোড চালু" : "বই মোড"}
    </button>
  );
}
function matchesQuestionSearch(q: Question, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (q.text + " " + q.options.join(" ") + " " + q.subject + " " + q.chapter
    + " " + q.topic + " " + q.subtopic + " " + q.sources.join(" ") + " " + q.stimulus)
    .toLowerCase().includes(needle);
}
function SearchBanner({ query, count }: { query: string; count: number }) {
  if (!query.trim()) return null;
  return (
    <p role="status" className="mt-3 rounded-xl bg-[var(--accent)]/10 px-4 py-2.5 text-sm font-semibold">
      “{query}” খোঁজায় এই পেজে {bn(count)}টি ফলাফল — উপরের সার্চ বারে ✕ চাপলে সব আবার দেখাবে।
    </p>
  );
}

function ArrowChips({ label, items, value, onChange, allLabel, allCount }: {
  label: string; items: ArrowItem[]; value: string;
  onChange: (v: string) => void; allLabel: string; allCount?: number;
}) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const scrollBy = (dir: number) => rowRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  const chip = (active: boolean, first: boolean) =>
    `relative flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold leading-none transition-colors ${
      first ? "pl-3.5 pr-5" : "pl-5 pr-5"
    } ${active
      ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
      : "bg-[var(--surface2)] text-[var(--text)] hover:bg-[var(--active)]"}`;
  const clip = (first: boolean) => ({
    clipPath: first
      ? "polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)"
      : "polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%, 10px 50%)",
  });
  if (items.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5">
      <p className="w-14 shrink-0 truncate text-xs font-bold text-[var(--dim)]" title={label}>{label}</p>
      <button type="button" aria-label={`${label} তালিকা বামে সরান`} onClick={() => scrollBy(-1)}
        className="flex h-8 w-6 shrink-0 items-center justify-center rounded-l-lg bg-[var(--surface2)] text-[var(--dim)] hover:text-[var(--text)]">
        <ChevronLeft size={15} />
      </button>
      <div ref={rowRef} className="no-scrollbar flex min-w-0 flex-1 gap-0.5 overflow-x-auto scroll-smooth"
        role="tablist" aria-label={label}>
        <button type="button" role="tab" aria-selected={value === ""}
          onClick={() => onChange("")} className={chip(value === "", true)} style={clip(true)}>
          {allLabel}{allCount != null ? ` (${bn(allCount)}টি)` : ""}
        </button>
        {items.map((item) => (
          <button key={item.name} type="button" role="tab" aria-selected={value === item.name}
            aria-label={`${label}: ${item.name}, ${bn(item.count)}টি প্রশ্ন`}
            onClick={() => onChange(value === item.name ? "" : item.name)}
            className={chip(value === item.name, false)} style={clip(false)}>
            {item.name}
            <span className={`rounded-full px-1.5 py-px text-[11px] font-bold leading-tight ${
              value === item.name ? "bg-black/25 text-[var(--on-accent)]" : "bg-[var(--bg)] text-[var(--accent)]"}`}>
              {bn(item.count)}
            </span>
          </button>
        ))}
      </div>
      <button type="button" aria-label={`${label} তালিকা ডানে সরান`} onClick={() => scrollBy(1)}
        className="flex h-8 w-6 shrink-0 items-center justify-center rounded-r-lg bg-[var(--surface2)] text-[var(--dim)] hover:text-[var(--text)]">
        <ChevronRight size={15} />
      </button>
    </div>
  );
}

function SelectionBreadcrumb({ parts }: { parts: string[] }) {
  const shown = parts.filter(Boolean);
  if (shown.length === 0) return null;
  return (
    <nav aria-label="নির্বাচিত ক্যাটাগরি" className="flex flex-wrap items-center gap-1 text-[13px]">
      {shown.map((part, i) => (
        <span key={`${part}-${i}`} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={14} className="text-[var(--accent)]" aria-hidden />}
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${
            i === shown.length - 1
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "bg-[var(--surface2)]"}`}>{part}</span>
        </span>
      ))}
    </nav>
  );
}

// ---- Shared: flag report dialog (preset reasons + own words) ----
const REPORT_REASONS = [
  "ভুল উত্তর দেওয়া আছে",
  "প্রশ্নে ভুল আছে",
  "অপশনে ভুল আছে",
  "ব্যাখ্যা ভুল / অস্পষ্ট",
  "ব্যাখ্যার ভিডিওতে সমস্যা",
  "অন্যান্য",
] as const;
function ReportDialog({ token, questionId, questionText, onClose, onDone }: {
  token: string; questionId: number; questionText: string;
  onClose: () => void; onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const submit = useMutation({
    mutationFn: () => api.reportQuestion({ token, questionId, reason, note: note.trim() }),
    onSuccess: () => {
      setSent(true);
      queryClient.invalidateQueries({ queryKey: ["myReports"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center"
      role="dialog" aria-modal="true" aria-label="প্রশ্ন রিপোর্ট করুন">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-safe">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-300">
            <Flag size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold">এই প্রশ্নে সমস্যা রিপোর্ট করুন</h3>
            <p className="mt-1 line-clamp-2 text-[var(--dim)]">{questionText}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
            <X size={19} />
          </button>
        </div>
        {sent ? (
          <div className="mt-5 rounded-2xl bg-green-500/10 p-4">
            <p className="font-bold text-green-300">✅ রিপোর্ট অ্যাডমিনের কাছে পৌঁছেছে।</p>
            <p className="mt-1 text-[var(--dim)]">
              এই প্রশ্নের নিচেই আপনার রিপোর্ট জমা হয়েছে। অবস্থা ও অ্যাডমিনের উত্তর
              প্রোফাইল → আমার রিপোর্ট অংশে দেখতে পারবেন।
            </p>
            <button type="button" onClick={onClose}
              className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">
              ঠিক আছে
            </button>
          </div>
        ) : (
          <form className="mt-5" onSubmit={(ev) => { ev.preventDefault(); setError(""); submit.mutate(); }}>
            <fieldset>
              <legend className="font-bold">সমস্যাটা কী ধরনের?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {REPORT_REASONS.map((r) => (
                  <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r}
                    className={`rounded-2xl border-2 px-4 py-3 text-left font-semibold ${
                      reason === r
                        ? "border-[var(--accent)] bg-[var(--accent)]/15"
                        : "border-[var(--border)] bg-[var(--bg)]"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </fieldset>
            <label htmlFor="report-note" className="mt-4 block font-bold">
              নিজের ভাষায় লিখুন — আসলে সমস্যাটা কী? {reason === "অন্যান্য" ? "*" : "(ঐচ্ছিক)"}
            </label>
            <textarea {...FIELDS.reportQuestion.note} id="report-note" aria-label="সমস্যার বিবরণ" rows={3} className={`${inputCls} mt-2`} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: সঠিক উত্তর খ হবে, কারণ…" />
            {error && <p role="alert" className="mt-3 text-red-300">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button type="submit" disabled={submit.isPending || (reason === "অন্যান্য" && !note.trim())}
                className="flex-1 rounded-full bg-red-600 py-3 font-bold text-white disabled:opacity-50">
                {submit.isPending ? "পাঠানো হচ্ছে…" : "রিপোর্ট পাঠান"}
              </button>
              <button type="button" onClick={onClose}
                className="rounded-full border border-[var(--border)] px-6 py-3 font-semibold">
                বাতিল
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ---- Shared: category tree subject > chapter > topic > subtopic ----
interface TaxonomyRow { subject: string; chapter: string; topic: string; subtopic: string; count: number }
function CategoryTree({ taxonomy, onPick }: {
  taxonomy: TaxonomyRow[];
  onPick: (f: Partial<Filters>, title: string) => void;
}) {
  const [openSubject, setOpenSubject] = useState("");
  const [openChapter, setOpenChapter] = useState("");
  const [openTopic, setOpenTopic] = useState("");
  const sum = (rows: TaxonomyRow[], key: keyof TaxonomyRow) => {
    const map = new Map<string, number>();
    for (const r of rows) {
      const name = String(r[key] ?? "");
      if (name) map.set(name, (map.get(name) ?? 0) + r.count);
    }
    return [...map.entries()].map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "bn"));
  };
  const subjects = sum(taxonomy, "subject");
  const total = taxonomy.reduce((s, r) => s + r.count, 0);
  if (subjects.length === 0) return null;
  const rowBtn = "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left font-semibold hover:bg-[var(--hover)]";
  const countPill = (count: number) => (
    <span className="ml-auto shrink-0 rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-sm font-bold text-[var(--accent)]">
      {bn(count)}টি
    </span>
  );
  return (
    <div>
      <p className="text-[var(--dim)]">
        বিষয় → অধ্যায় → টপিক → সাবটপিক — প্রতিটিতে প্রশ্নের সংখ্যা। যেকোনো স্তরে ক্লিক করে খুলুন,
        “প্র্যাকটিস” চাপলেই ঠিক সেই অংশের প্রশ্ন আসবে। মোট {bn(total)}টি প্রশ্ন।
      </p>
      <div className="mt-3 space-y-1.5">
        {subjects.map((s) => {
          const sRows = taxonomy.filter((r) => r.subject === s.name);
          const chapters = sum(sRows, "chapter");
          const sOpen = openSubject === s.name;
          return (
            <div key={s.name} className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/40">
              <div className="flex items-center gap-1 pr-2">
                <button type="button" className={`${rowBtn} text-lg`} aria-expanded={sOpen}
                  aria-label={`${s.name} বিষয় ${sOpen ? "বন্ধ" : "খুলুন"}, ${bn(s.count)}টি প্রশ্ন`}
                  onClick={() => { setOpenSubject(sOpen ? "" : s.name); setOpenChapter(""); setOpenTopic(""); }}>
                  {sOpen ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                  {s.name}{countPill(s.count)}
                </button>
                <button type="button" onClick={() => onPick({ subject: s.name }, `${s.name} — সব প্রশ্ন`)}
                  aria-label={`${s.name} প্র্যাকটিস করুন`}
                  className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--on-accent)]">
                  প্র্যাকটিস
                </button>
              </div>
              {sOpen && (
                <div className="space-y-1 px-3 pb-3 pl-6">
                  {chapters.map((c) => {
                    const cRows = sRows.filter((r) => r.chapter === c.name);
                    const topics = sum(cRows, "topic");
                    const cKey = `${s.name}|${c.name}`;
                    const cOpen = openChapter === cKey;
                    return (
                      <div key={c.name} className="rounded-xl border border-[var(--border)]/70">
                        <div className="flex items-center gap-1 pr-2">
                          <button type="button" className={rowBtn} aria-expanded={cOpen}
                            aria-label={`${c.name} অধ্যায় ${cOpen ? "বন্ধ" : "খুলুন"}, ${bn(c.count)}টি প্রশ্ন`}
                            onClick={() => { setOpenChapter(cOpen ? "" : cKey); setOpenTopic(""); }}>
                            {cOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                            অধ্যায়: {c.name}{countPill(c.count)}
                          </button>
                          <button type="button"
                            onClick={() => onPick({ subject: s.name, chapter: c.name }, `${s.name} · ${c.name}`)}
                            aria-label={`${c.name} প্র্যাকটিস করুন`}
                            className="shrink-0 rounded-full border border-[var(--accent)] px-3.5 py-1 font-bold text-[var(--accent)]">
                            প্র্যাকটিস
                          </button>
                        </div>
                        {cOpen && (
                          <div className="space-y-1 px-3 pb-3 pl-6">
                            {topics.map((t) => {
                              const tRows = cRows.filter((r) => r.topic === t.name);
                              const subtopics = sum(tRows, "subtopic");
                              const tKey = `${cKey}|${t.name}`;
                              const tOpen = openTopic === tKey;
                              return (
                                <div key={t.name} className="rounded-xl bg-[var(--surface)]/60">
                                  <div className="flex items-center gap-1 pr-2">
                                    <button type="button" className={rowBtn} aria-expanded={tOpen}
                                      aria-label={`${t.name} টপিক ${tOpen ? "বন্ধ" : "খুলুন"}, ${bn(t.count)}টি প্রশ্ন`}
                                      onClick={() => setOpenTopic(tOpen ? "" : tKey)}>
                                      {tOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                      টপিক: {t.name}{countPill(t.count)}
                                    </button>
                                    <button type="button"
                                      onClick={() => onPick(
                                        { subject: s.name, chapter: c.name, topic: t.name },
                                        `${s.name} · ${c.name} · ${t.name}`)}
                                      aria-label={`${t.name} প্র্যাকটিস করুন`}
                                      className="shrink-0 rounded-full border border-[var(--accent)] px-3.5 py-1 font-bold text-[var(--accent)]">
                                      প্র্যাকটিস
                                    </button>
                                  </div>
                                  {tOpen && (
                                    <div className="flex flex-wrap gap-2 px-3 pb-3 pl-8">
                                      {subtopics.map((st) => (
                                        <button key={st.name} type="button"
                                          onClick={() => onPick(
                                            { subject: s.name, chapter: c.name, topic: t.name, subtopic: st.name },
                                            `${s.name} · ${t.name} · ${st.name}`)}
                                          aria-label={`সাবটপিক ${st.name}, ${bn(st.count)}টি প্রশ্ন, প্র্যাকটিস করুন`}
                                          className="rounded-full bg-[var(--surface2)] px-4 py-2 font-semibold hover:ring-2 hover:ring-[var(--accent)]">
                                          সাবটপিক: {st.name} · {bn(st.count)}টি →
                                        </button>
                                      ))}
                                      {subtopics.length === 0 && (
                                        <p className="text-[var(--dim)]">এই টপিকে আলাদা সাবটপিক নেই।</p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function fmtStudyTime(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${bn(sec)} সেকেন্ড`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${bn(min)} মিনিট`;
  const hr = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${bn(hr)} ঘণ্টা ${bn(rest)} মিনিট` : `${bn(hr)} ঘণ্টা`;
}


function AuthForm({ onAuth, onSwitch, brandName = "NoorEducation", brandLogo = "", onBack }: {
  mode?: string; hasAdmin?: boolean; onAuth: (t: string, u: User) => void; onSwitch: () => void; onAdmin?: () => void;
  brandName?: string; brandLogo?: string; onBack?: () => void;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const login = useMutation({
    mutationFn: () => api.login({ identifier: identifier.trim(), password }),
    onSuccess: (r) => onAuth(r.token, r.user),
    onError: (e) => setError(errMsg(e)),
  });
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!identifier.trim() || !password) { setError("ইউজারনেম/মোবাইল/ইমেইল ও পাসওয়ার্ড দুটোই দিন।"); return; }
    setError("");
    login.mutate();
  };
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-10">
      <div className="w-full max-w-[420px] rounded-[28px] border border-[var(--border)] bg-[var(--surface)] px-6 py-10 shadow-2xl sm:px-10">
        <div className="text-center">
          {brandLogo
            ? <img src={brandLogo} alt="" className="mx-auto h-14 w-16 rounded-2xl object-cover" />
            : <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)] text-2xl" aria-hidden>📚</span>}
          <h1 className="mt-4 text-[26px] font-medium leading-tight">সাইন ইন করুন</h1>
          <p className="mt-1.5 text-[15px] text-[var(--dim)]">
            <span className="font-medium text-[var(--text)]">{brandName}</span>-এ এগিয়ে যেতে সাইন ইন করুন
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">ভিডিও ক্লাস · প্রশ্নব্যাংক · পরীক্ষা · ডিসকাশন</p>
        </div>
        <form onSubmit={submit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="identifier" className={labelCls}>Gmail/ইমেইল, ফোন নম্বর বা ইউজারনেম</label>
            <input {...FIELDS.login.identifier} id="identifier" aria-label="Gmail বা ইমেইল অথবা ফোন নম্বর"
              className="w-full rounded-xl border border-[var(--border)] bg-transparent px-4 py-3.5 text-[16px] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/30"
              value={identifier} onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@gmail.com / 017xxxxxxxx / ইউজারনেম" autoComplete="username" autoFocus />
          </div>
          <div>
            <label htmlFor="password" className={labelCls}>পাসওয়ার্ড / PIN</label>
            <div className="relative">
              <input {...FIELDS.login.password} id="password" aria-label="পাসওয়ার্ড" type={showPass ? "text" : "password"}
                className="w-full rounded-xl border border-[var(--border)] bg-transparent px-4 py-3.5 pr-12 text-[16px] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/30"
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete="current-password" />
              <button type="button" onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)]">
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 text-sm text-red-300">{error}</p>}
          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={onSwitch} className="rounded-full px-3 py-2 text-sm font-medium text-[var(--accent)] hover:bg-[var(--hover)]">
              অ্যাকাউন্ট তৈরি করুন
            </button>
            <button type="submit" disabled={login.isPending}
              className="rounded-full bg-[var(--accent)] px-8 py-2.5 font-medium text-[var(--on-accent)] disabled:opacity-60">
              {login.isPending ? "অপেক্ষা করুন…" : "পরবর্তী"}
            </button>
          </div>
        </form>
        <p className="mt-6 border-t border-[var(--border)] pt-4 text-center text-xs leading-relaxed text-[var(--dim)]">
          Gmail/ইমেইল বা ফোন নম্বর ও পাসওয়ার্ড দিয়েই ঢুকুন। Google দিয়ে সরাসরি লগইন ও OTP পরের ধাপে আসবে।
        </p>
      </div>
      {onBack && (
        <button type="button" onClick={onBack} className="mt-5 flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
          <ChevronLeft size={16} /> হোমে ফিরুন
        </button>
      )}
    </div>
  );
}

function SignupForm({ initialTrack, onAuth, onSwitch, brandName = "NoorEducation", brandLogo = "", onBack }: {
  initialTrack: string; onAuth: (t: string, u: User) => void; onSwitch: () => void;
  brandName?: string; brandLogo?: string; onBack?: () => void;
}) {
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [track, setTrack] = useState(initialTrack);
  const [examYear, setExamYear] = useState("2026");
  const [school, setSchool] = useState("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState("");
  const signup = useMutation({
    mutationFn: () => api.signup({
      name, identifier, password, track: track as Track,
      examYear: examYear ? Number(examYear) : null,
      school: school.trim(), district: district.trim(),
    }),
    onSuccess: (r) => onAuth(r.token, r.user),
    onError: (e) => setError(errMsg(e)),
  });
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (name.trim().length < 2) { setError("আপনার নাম লিখুন।"); return; }
    if (identifier.trim().length < 5) { setError("সঠিক Gmail/ইমেইল বা ফোন নম্বর দিন।"); return; }
    if (password.length < 4) { setError("পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।"); return; }
    setError("");
    signup.mutate();
  };
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[460px] rounded-[28px] border border-[var(--border)] bg-[var(--surface)] px-6 py-9 shadow-2xl sm:px-10">
        <div className="text-center">
          {brandLogo
            ? <img src={brandLogo} alt="" className="mx-auto h-14 w-16 rounded-2xl object-cover" />
            : <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)] text-2xl" aria-hidden>📚</span>}
          <h1 className="mt-4 text-[26px] font-medium leading-tight">অ্যাকাউন্ট খুলুন</h1>
          <p className="mt-1 text-[15px] text-[var(--dim)]"><span className="font-medium text-[var(--text)]">{brandName}</span>-এ পড়াশোনা শুরু করুন</p>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">Gmail/ইমেইল অথবা ফোন নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন। Google দিয়ে সরাসরি লগইন ও OTP পরের ধাপে আসবে। আপনার ভুল, সেভ করা প্রশ্ন আর অগ্রগতি এই অ্যাকাউন্টেই জমা থাকবে।</p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="su-name" className={labelCls}>নাম</label>
            <input {...FIELDS.signup.name} id="su-name" aria-label="নাম" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="আপনার নাম" autoComplete="name" />
          </div>
          <div>
            <label htmlFor="su-id" className={labelCls}>Gmail/ইমেইল বা ফোন নম্বর</label>
            <input {...FIELDS.signup.identifier} id="su-id" aria-label="Gmail বা ইমেইল অথবা ফোন নম্বর" className={inputCls} value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@gmail.com অথবা 017xxxxxxxx" autoComplete="username" />
          </div>
          <div>
            <label htmlFor="su-pass" className={labelCls}>পাসওয়ার্ড / PIN (কমপক্ষে ৪ অক্ষর)</label>
            <input {...FIELDS.signup.password} id="su-pass" aria-label="পাসওয়ার্ড" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="su-track" className={labelCls}>ট্র্যাক</label>
              <select id="su-track" aria-label="ট্র্যাক" className={inputCls} value={track} onChange={(e) => setTrack(e.target.value)}>
                {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="su-year" className={labelCls}>পরীক্ষার সাল</label>
              <input {...FIELDS.signup.examYear} id="su-year" aria-label="পরীক্ষার সাল" type="number" className={inputCls} value={examYear} onChange={(e) => setExamYear(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="su-school" className={labelCls}>স্কুল / কলেজ (ঐচ্ছিক)</label>
              <input {...FIELDS.signup.school} id="su-school" aria-label="স্কুল বা কলেজের নাম" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} placeholder="যেমন: ঢাকা কলেজ" />
            </div>
            <div>
              <label htmlFor="su-district" className={labelCls}>জেলা (ঐচ্ছিক)</label>
              <input {...FIELDS.signup.district} id="su-district" aria-label="জেলা" className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="যেমন: ঢাকা" />
            </div>
          </div>
          <p className="-mt-2 text-xs text-[var(--dim)]">স্কুল ও জেলা দিলে একই এলাকার বন্ধু খুঁজে পাওয়া সহজ হবে। পরে প্রোফাইল থেকে বদলানো যাবে।</p>
          {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
          <button type="submit" disabled={signup.isPending} className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-60">
            {signup.isPending ? "তৈরি হচ্ছে…" : "অ্যাকাউন্ট তৈরি করুন"}
          </button>
        </form>
        <button type="button" onClick={onSwitch} className="mt-4 text-sm font-medium text-[var(--accent)]">আগেই অ্যাকাউন্ট আছে? লগইন করুন</button>
      </div>
      {onBack && (
        <button type="button" onClick={onBack} className="mt-5 flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
          <ChevronLeft size={16} /> হোমে ফিরুন
        </button>
      )}
    </div>
  );
}

function SubjectReport({ d, goPractice, openSubjectProgress }: {
  d: MyData; goPractice: (f: Partial<Filters>, title?: string) => void;
  openSubjectProgress?: (subject: string) => void;
}) {
  const [open, setOpen] = useState<string>("");
  if (d.bySubject.length === 0) {
    return <p className="mt-2 text-sm text-[var(--dim)]">এখনো প্র্যাকটিস শুরু হয়নি। প্রথম প্রশ্নটির উত্তর দিন!</p>;
  }
  return (
    <ul className="mt-3 space-y-2">
      {d.bySubject.map((s) => {
        const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
        const chapters = d.byChapter.filter((c) => c.subject === s.subject);
        const expanded = open === s.subject;
        return (
          <li key={s.subject} className="rounded-xl bg-[var(--surface2)]">
            <button type="button" onClick={() => setOpen(expanded ? "" : s.subject)} aria-expanded={expanded}
              aria-label={`${s.subject} রিপোর্ট ${expanded ? "বন্ধ" : "খুলুন"}`}
              className="flex w-full items-center gap-3 p-3 text-left">
              <span className="flex-1 font-medium">{s.subject}</span>
              <span className="text-sm text-[var(--dim)]">{bn(s.correct)}/{bn(s.total)}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${pct >= 70 ? "bg-green-500/15 text-green-300" : pct >= 40 ? "bg-amber-500/15 text-amber-300" : "bg-red-500/15 text-red-300"}`}>{bn(pct)}%</span>
              <ChevronDown size={16} className={`text-[var(--dim)] transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>
            <div className="px-3 pb-3">
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
              </div>
              {expanded && (
                <>
                {openSubjectProgress && (
                  <button type="button" onClick={() => openSubjectProgress(s.subject)}
                    className="mt-3 rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">
                    📊 বিস্তারিত রিপোর্ট দেখুন
                  </button>
                )}
                <ul className="mt-3 space-y-1.5">
                  {chapters.map((c) => (
                    <li key={`${c.subject}-${c.chapter}`} className="flex items-center gap-2 text-sm">
                      <span className="flex-1 text-[var(--dim)]">{c.chapter || "সাধারণ"}</span>
                      <span>{bn(c.correct)}/{bn(c.total)} · {bn(c.total ? Math.round((c.correct / c.total) * 100) : 0)}%</span>
                      <button type="button" onClick={() => goPractice({ subject: c.subject, chapter: c.chapter }, `${c.subject} — ${c.chapter}`)}
                        className="rounded-full border border-[var(--accent)] px-3 py-0.5 text-xs font-bold text-[var(--accent)]">
                        প্র্যাকটিস
                      </button>
                    </li>
                  ))}
                </ul>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function DailyPointsChart({ d }: { d: MyData }) {
  const max = Math.max(10, ...d.dailyPoints.map((p) => p.points));
  return (
    <div>
      <div className="flex h-24 items-end gap-2" role="img" aria-label="গত ৭ দিনের দৈনিক পয়েন্টের চার্ট">
        {d.dailyPoints.map((p) => (
          <div key={p.dayKey} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[11px] font-bold text-[var(--dim)]">{bn(p.points)}</span>
            <div className="w-full rounded-t-md bg-[var(--accent)]" style={{ height: `${Math.max(4, (p.points / max) * 64)}px` }} />
            <span className="text-[11px] text-[var(--dim)]">{bn(p.dayKey.slice(8))}/{bn(p.dayKey.slice(5, 7))}</span>
          </div>
        ))}
      </div>
      {d.dailyPoints.every((p) => p.points === 0) && (
        <p className="mt-2 text-xs text-[var(--dim)]">প্র্যাকটিস করলেই এখানে প্রতিদিনের পয়েন্ট দেখা যাবে।</p>
      )}
    </div>
  );
}

function Dashboard({ token, user, go, goPractice, openResult, openLessonClass, openStreak, openProfile, openVideoClass }: {
  token: string; user: User; go: (v: View) => void; goPractice: (f: Partial<Filters>, title?: string) => void;
  openResult: (attemptId: number) => void; openLessonClass: (classId: number) => void;
  openStreak: () => void; openProfile: (userId: number) => void;
  openVideoClass: (videoId: number) => void;
}) {
  const my = useMyData(token);
  const videoCatalogQ = useQuery({
    queryKey: ["videoCatalog", token],
    queryFn: () => api.videoCatalog({ token }),
  });
  const game = useGamification(token);
  const g = game.data;
  const friendsQ = useQuery({
    queryKey: ["friends", token, ""],
    queryFn: () => api.friendsData({ token, todayKey: todayKey(), query: "" }),
  });
  const lessons = useLessons(token);
  const lessonClasses = lessons.data?.classes ?? [];
  const continueClasses = (lessons.data?.continueIds ?? [])
    .map((id) => lessonClasses.find((c) => c.id === id))
    .filter((c): c is LessonClassItem => Boolean(c));
  const suggestedClasses = sortedClasses(lessonClasses).filter((c) => c.isFree && !c.completed && !continueClasses.some((x) => x.id === c.id));
  const watchNext = [...continueClasses, ...suggestedClasses].slice(0, 4);
  const todayLesson = lessonClasses.find((c) => c.id === lessons.data?.todayClassId);
  const board = useQuery({ queryKey: ["leaderboard", token], queryFn: () => api.leaderboard({ token }) });
  const d: MyData | undefined = my.data;
  const tiles: { label: string; view: View; icon: LucideIcon; bg: string }[] = [
    { label: "ভিডিও ক্লাস", view: "video", icon: MonitorPlay, bg: "#dc2626" },
    { label: "প্রশ্নব্যাংক", view: "qbank", icon: Archive, bg: "#f59e0b" },
    { label: "পরীক্ষা", view: "exam", icon: FileText, bg: "#ef4444" },
    { label: "লেসন", view: "lessons", icon: PlaySquare, bg: "#3b82f6" },
    { label: "অ্যাডমিশন", view: "admission", icon: GraduationCap, bg: "#a855f7" },
    { label: "1v1 ব্যাটল", view: "battles", icon: Swords, bg: "#ec4899" },
    { label: "স্মার্ট রিভিশন", view: "revision", icon: Repeat, bg: "#06b6d4" },
    { label: "Noor AI", view: "ai", icon: Sparkles, bg: "#10b981" },
  ];
  const entries = board.data?.entries ?? [];
  const myIdx = entries.findIndex((e) => e.isMe);
  const around = myIdx >= 0
    ? entries.slice(Math.max(0, myIdx - 2), myIdx + 3)
    : entries.slice(0, 5);

  return (
    <div className="py-6">
      <h2 className="text-2xl font-bold">আসসালামু আলাইকুম, {user.name} 👋</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">{TRACK_BN[user.track] ?? user.track}{user.examYear ? ` · পরীক্ষা ${bn(user.examYear)}` : ""} — আজকের প্র্যাকটিস শুরু করুন।</p>

      <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.view} type="button" onClick={() => go(t.view)} aria-label={t.label}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-1 py-4 font-semibold hover:border-[var(--accent)]">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: t.bg }}>
                <Icon size={22} />
              </span>
              <span className="text-xs sm:text-sm">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          {(() => {
            const vc = videoCatalogQ.data;
            if (!vc || vc.videos.length === 0) return null;
            const historyIds = vc.my.history.map((h) => h.videoId);
            const continueVideos = historyIds
              .map((id) => vc.videos.find((v) => v.id === id))
              .filter((v): v is VcVideo => Boolean(v));
            const shown = (continueVideos.length > 0 ? continueVideos : vc.videos).slice(0, 4);
            return (
              <section aria-label="ভিডিও ক্লাস">
                <div className="flex items-center gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-bold">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white">
                      <Play size={14} className="ml-0.5 fill-white" />
                    </span>
                    ভিডিও ক্লাস{continueVideos.length > 0 ? " — দেখা শেষ করুন" : " — নতুন ক্লাস"}
                  </h3>
                  <button type="button" onClick={() => go("video")} className="ml-auto text-sm font-medium text-[var(--accent)]">সব ভিডিও ক্লাস →</button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {shown.map((v) => {
                    const ch = vc.channels.find((c) => c.id === v.channelId);
                    const h = vc.my.history.find((x) => x.videoId === v.id);
                    const pct = h && h.durationSec > 0 ? (h.positionSec / h.durationSec) * 100 : 0;
                    return (
                      <button key={v.id} type="button" onClick={() => openVideoClass(v.id)}
                        aria-label={`ভিডিও ক্লাস দেখুন: ${v.title}`}
                        className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-left hover:border-[var(--accent)]">
                        <VcThumb video={v} channel={ch} progressPct={pct} />
                        <span className="block p-3">
                          <span className="line-clamp-2 block text-sm font-semibold leading-snug">{v.title}</span>
                          <span className="mt-1 block text-xs text-[var(--dim)]">
                            {ch?.name ?? ""} · {vcViews(v.views)}{v.isSample ? " · নমুনা" : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })()}
          <section aria-label="দেখা শেষ করো">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold">দেখা শেষ করো</h3>
              {continueClasses.length === 0 && <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-medium text-[var(--dim)]">শুরু করার জন্য সাজানো</span>}
              <button type="button" onClick={() => go("video")} className="ml-auto text-sm font-medium text-[var(--accent)]">সব ভিডিও ক্লাস →</button>
            </div>
            {lessons.isPending ? (
              <p className="mt-3 text-sm text-[var(--dim)]">ক্লাস লোড হচ্ছে…</p>
            ) : watchNext.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center">
                <p className="font-bold">এখনো কোনো ক্লাস নেই</p>
                <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন লেসন যোগ করলে এখানে দেখা যাবে।</p>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {watchNext.map((cls) => {
                  const pct = cls.durationMin > 0 ? Math.min(100, Math.round((cls.watchedSec / (cls.durationMin * 60)) * 100)) : 0;
                  return (
                    <button key={cls.id} type="button" onClick={() => openLessonClass(cls.id)} aria-label={`ভিডিও ক্লাস: ${cls.title}`}
                      className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-left hover:border-[var(--accent)]">
                      <ClassThumb cls={cls} className="aspect-video w-full" />
                      <span className="block p-3">
                        <span className="block text-sm font-semibold leading-snug">{cls.title}</span>
                        <span className="mt-1 block text-xs text-[var(--dim)]">
                          {cls.subject} · {cls.chapterTitle}{cls.isSample ? " · নমুনা" : ""}
                          {pct > 0 ? ` · ${bn(pct)}% দেখা` : " · ক্লাস"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {todayLesson && (
            <Card className="!border-[var(--accent)]/50">
              <div className="flex flex-wrap items-center gap-3">
                <ClassThumb cls={todayLesson} className="aspect-video w-36 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">আজকের ক্লাস {todayLesson.isSample && <SampleBadge />}</h3>
                  <p className="mt-0.5 font-semibold leading-snug">{todayLesson.title}</p>
                  <p className="text-sm text-[var(--dim)]">
                    {todayLesson.subject} | {todayLesson.chapterTitle}
                    {todayLesson.scheduledAt ? ` · ${dateLabelBn(todayLesson.scheduledAt.slice(0, 10))} ${timeLabelBn(todayLesson.scheduledAt)}` : ""}
                    {" "}· {bn(todayLesson.durationMin)} মিনিট
                  </p>
                </div>
                <button type="button" onClick={() => openLessonClass(todayLesson.id)}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                  {todayLesson.isFree ? "ক্লাস দেখো" : "ক্লাসে যান"}
                </button>
              </div>
            </Card>
          )}

          {my.isPending ? <p className="py-8 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : d && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="🔥 স্ট্রিক" value={`${bn(d.stats.streak)} দিন`} />
                <Stat label="⭐ XP · লেভেল" value={`${bn(d.stats.xp)} XP · Lv ${bn(d.stats.level)}`} />
                <Stat label="আজকের প্র্যাকটিস" value={`${bn(d.stats.todayCount)}টি (${bn(d.stats.todayCorrect)} সঠিক)`} />
                <Stat label="সার্বিক সঠিক হার" value={`${bn(d.stats.accuracy)}% · ${bn(d.stats.attempted)}টি প্রশ্ন`} />
              </div>

              {g && (
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <Star size={18} className="text-amber-400" />
                    <h3 className="font-bold">লেভেল {bn(g.level)}</h3>
                    <span className="text-sm text-[var(--dim)]">{bn(g.xp)} XP · পরের লেভেলে আরও {bn(Math.max(0, g.nextLevelXp - g.xp))} XP</span>
                    <span className="ml-auto rounded-full px-3 py-0.5 text-xs font-bold text-black" style={{ background: LEAGUE_COLORS[g.leagueIndex] }}>
                      {g.leagueName}
                    </span>
                  </div>
                  <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
                    aria-valuenow={g.levelProgressPct} aria-valuemin={0} aria-valuemax={100} aria-label="লেভেল অগ্রগতি">
                    <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${g.levelProgressPct}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-[var(--dim)]">
                    আজ পেয়েছেন {bn(g.todayXp)} XP (দৈনিক সীমা {bn(g.dailyXpCap)}) ·
                    সঠিক উত্তরে +{bn(g.xpRules.practiceCorrectXp)} XP · পরীক্ষা শেষে +{bn(g.xpRules.examBaseXp)} XP ও স্কোর বোনাস ·
                    ব্যাটল জয়ে +{bn(g.xpRules.battleWinXp)} XP
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-[var(--surface2)] p-4">
                      <p className="flex items-center gap-2 font-bold">
                        <Zap size={17} className="text-amber-400" /> ডেইলি চ্যালেঞ্জ
                        {g.dailyChallenge.claimed && <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-bold text-green-300">✓ শেষ · +{bn(g.dailyChallenge.rewardXp)} XP</span>}
                      </p>
                      <p className="mt-1 text-sm text-[var(--dim)]">আজ {bn(g.dailyChallenge.target)}টি প্রশ্ন সমাধান করুন — পুরস্কার {bn(g.dailyChallenge.rewardXp)} XP</p>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (g.dailyChallenge.progress / Math.max(1, g.dailyChallenge.target)) * 100)}%` }} />
                      </div>
                      <p className="mt-1 text-sm font-semibold">{bn(g.dailyChallenge.progress)}/{bn(g.dailyChallenge.target)}টি হয়ে গেছে</p>
                    </div>
                    <div className="rounded-2xl bg-[var(--surface2)] p-4">
                      <p className="flex items-center gap-2 font-bold">
                        <Trophy size={17} className="text-amber-400" /> উইকলি চ্যালেঞ্জ
                        {g.weeklyChallenge.claimed && <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-bold text-green-300">✓ শেষ · +{bn(g.weeklyChallenge.rewardXp)} XP</span>}
                      </p>
                      <p className="mt-1 text-sm text-[var(--dim)]">এই সপ্তাহে {bn(g.weeklyChallenge.target)} XP অর্জন করুন — পুরস্কার {bn(g.weeklyChallenge.rewardXp)} XP</p>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (g.weeklyChallenge.progress / Math.max(1, g.weeklyChallenge.target)) * 100)}%` }} />
                      </div>
                      <p className="mt-1 text-sm font-semibold">{bn(g.weeklyChallenge.progress)}/{bn(g.weeklyChallenge.target)} XP হয়ে গেছে</p>
                    </div>
                  </div>
                </Card>
              )}

              {g && (g.recommendations.dueRevision > 0 || g.recommendations.suggestedLesson || g.recommendations.suggestedExam) && (
                <Card>
                  <h3 className="flex items-center gap-2 font-bold"><Sparkles size={18} className="text-[var(--accent)]" /> আপনার জন্য সুপারিশ</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {g.recommendations.dueRevision > 0 && (
                      <button type="button" onClick={() => go("revision")}
                        className="rounded-2xl bg-[var(--surface2)] p-4 text-left hover:ring-1 hover:ring-[var(--accent)]">
                        <Repeat size={20} className="text-cyan-400" />
                        <p className="mt-2 font-bold">স্মার্ট রিভিশন বাকি {bn(g.recommendations.dueRevision)}টি</p>
                        <p className="text-sm text-[var(--dim)]">ভুল ও সেভ করা প্রশ্ন আজ আবার ঝালিয়ে নিন।</p>
                      </button>
                    )}
                    {g.recommendations.suggestedLesson && (
                      <button type="button" onClick={() => openLessonClass(g.recommendations.suggestedLesson?.classId ?? 0)}
                        className="rounded-2xl bg-[var(--surface2)] p-4 text-left hover:ring-1 hover:ring-[var(--accent)]">
                        <PlaySquare size={20} className="text-sky-400" />
                        <p className="mt-2 font-bold">পরের ক্লাস: {g.recommendations.suggestedLesson.title}</p>
                        <p className="text-sm text-[var(--dim)]">{g.recommendations.suggestedLesson.subject} · শেষ করলে +{bn(g.xpRules.lessonCompleteXp)} XP</p>
                      </button>
                    )}
                    {g.recommendations.suggestedExam && (
                      <button type="button" onClick={() => go("exam")}
                        className="rounded-2xl bg-[var(--surface2)] p-4 text-left hover:ring-1 hover:ring-[var(--accent)]">
                        <FileText size={20} className="text-red-400" />
                        <p className="mt-2 font-bold">{g.recommendations.suggestedExam}</p>
                        <p className="text-sm text-[var(--dim)]">লাইভ মডেল টেস্ট — পরীক্ষা দিয়ে র‍্যাংক দেখুন।</p>
                      </button>
                    )}
                  </div>
                </Card>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Card>
                  <h3 className="font-bold">প্র্যাকটিস চালিয়ে যান</h3>
                  <p className="mt-1 text-sm text-[var(--dim)]">আপনার ট্র্যাকের প্রশ্ন দিয়ে শুরু করুন। উত্তর ঢাকা থাকবে, ক্লিকেই ফলাফল।</p>
                  <button type="button" onClick={() => goPractice({ track: user.track }, `${TRACK_BN[user.track] ?? user.track} প্র্যাকটিস`)}
                    className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                    {TRACK_BN[user.track] ?? user.track} প্র্যাকটিস শুরু করুন
                  </button>
                </Card>
                {d.weakest ? (
                  <Card>
                    <h3 className="font-bold">🎯 আপনার দুর্বল অধ্যায়</h3>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {d.weakest.subject} — {d.weakest.chapter}: {bn(d.weakest.total)}টির মধ্যে {bn(d.weakest.correct)}টি সঠিক।
                    </p>
                    <button type="button" onClick={() => goPractice({ subject: d.weakest?.subject ?? "", chapter: d.weakest?.chapter ?? "" }, "দুর্বল অধ্যায় প্র্যাকটিস")}
                      className="mt-4 rounded-full border border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)]">
                      দুর্বল অধ্যায় প্র্যাকটিস করুন
                    </button>
                  </Card>
                ) : (
                  <Card>
                    <h3 className="font-bold">🎯 ব্যক্তিগত সুপারিশ</h3>
                    <p className="mt-1 text-sm text-[var(--dim)]">কিছু প্রশ্ন প্র্যাকটিস করলেই আপনার দুর্বল অধ্যায় ধরে সুপারিশ দেওয়া হবে।</p>
                    <button type="button" onClick={() => go("qbank")} className="mt-4 rounded-full border border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)]">
                      প্রশ্নব্যাংকে যান
                    </button>
                  </Card>
                )}
              </div>

              <Card>
                <h3 className="font-bold">বিষয়ভিত্তিক রিপোর্ট</h3>
                <SubjectReport d={d} goPractice={goPractice} />
              </Card>

              <section aria-label="সাম্প্রতিক পরীক্ষাসমূহ">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold">সাম্প্রতিক পরীক্ষাসমূহ</h3>
                  <button type="button" onClick={() => go("exam")} className="ml-auto text-sm font-medium text-[var(--accent)]">পরীক্ষা সেকশন →</button>
                </div>
                {d.recentExams.length === 0 ? (
                  <div className="mt-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center">
                    <p className="font-bold">এখনো কোনো পরীক্ষা দেননি</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">মডেল টেস্ট বা টেমপ্লেট পরীক্ষা দিয়ে শুরু করুন — রেজাল্ট ও রিভিউ এখানে আসবে।</p>
                    <button type="button" onClick={() => go("exam")} className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">পরীক্ষা দিন</button>
                  </div>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {d.recentExams.slice(0, 3).map((a) => (
                      <button key={a.id} type="button" onClick={() => openResult(a.id)}
                        aria-label={`সাম্প্রতিক পরীক্ষা: ${a.title}`}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                        <span className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate font-bold">{a.title}</span>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">{EXAM_KIND_BN[a.kind] ?? a.kind}</span>
                        </span>
                        <span className="mt-1 block text-sm text-[var(--dim)]">✓{bn(a.correctCount)} ✗{bn(a.wrongCount)} বাদ {bn(a.skippedCount)}</span>
                        <span className="mt-2 block text-sm">মার্কস <strong>{fmtNum(a.score)}/{fmtNum(a.totalMarks)}</strong>{a.submittedAt ? ` · ${new Date(a.submittedAt).toLocaleDateString("bn-BD")}` : ""}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <Card>
                <h3 className="font-bold">আপনার খাতা</h3>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  <button type="button" onClick={() => go("mistakes")} className="rounded-2xl bg-[var(--surface2)] p-4 text-left">
                    <span className="block text-2xl font-bold text-red-300">{bn(d.stats.mistakeCount)}</span>
                    <span className="text-sm text-[var(--dim)]">প্র্যাকটিসে ভুল</span>
                  </button>
                  <button type="button" onClick={() => go("examMistakes")} className="rounded-2xl bg-[var(--surface2)] p-4 text-left">
                    <span className="block text-2xl font-bold text-orange-300">{bn(d.examMistakes.length)}</span>
                    <span className="text-sm text-[var(--dim)]">পরীক্ষায় ভুল</span>
                  </button>
                  <button type="button" onClick={() => go("saved")} className="rounded-2xl bg-[var(--surface2)] p-4 text-left">
                    <span className="block text-2xl font-bold text-[var(--amber)]">{bn(d.stats.savedCount)}</span>
                    <span className="text-sm text-[var(--dim)]">সেভ করা প্রশ্ন</span>
                  </button>
                </div>
              </Card>
            </>
          )}
        </div>

        <aside className="space-y-4" aria-label="ডান পাশের প্যানেল">
          <Card>
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-amber-400" />
              <h3 className="font-bold">লিডারবোর্ড</h3>
              <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-black" style={{ background: LEAGUE_COLORS[g?.leagueIndex ?? 0] }}>
                {g?.leagueName ?? "আয়রন লীগ"}
              </span>
              <button type="button" onClick={() => go("leaderboard")} className="ml-auto text-sm font-medium text-[var(--accent)]">সব দেখুন</button>
            </div>
            {board.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">লোড হচ্ছে…</p> : around.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--dim)]">এখনো কেউ পয়েন্ট পায়নি। প্র্যাকটিস শুরু করলেই র‍্যাংক তৈরি হবে।</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {around.map((e) => (
                  <li key={e.userId} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${e.isMe ? "bg-[var(--accent)]/15 font-bold" : "bg-[var(--surface2)]"}`}>
                    <span className="w-7 text-center font-bold">{bn(e.rank)}</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg)] text-sm font-bold">{e.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1 truncate">{e.name}{e.isMe ? " (আপনি)" : ""}</span>
                    <span className="text-sm text-[var(--dim)]">{bn(e.xp)} XP</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-[var(--dim)]">
              এই সপ্তাহে আপনার XP {bn(g?.weeklyXp ?? 0)} · সপ্তাহ শেষে ভালো করলে উপরের লিগে প্রমোশন।
            </p>
            <button type="button" onClick={() => go("battles")}
              className="mt-3 w-full rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
              <Swords size={15} className="mr-1 inline" />1v1 ব্যাটলে চ্যালেঞ্জ করুন
            </button>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <Flame size={18} className="text-orange-400" />
              <h3 className="font-bold">স্ট্রিক</h3>
              <span className="ml-auto text-2xl font-bold">{bn(d?.stats.streak ?? 0)} <span className="text-sm font-medium text-[var(--dim)]">দিন</span></span>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center">
              {WEEK_DAYS.map((day, i) => (
                <div key={day}>
                  <div className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full ${d?.weekActivity[i] ? "bg-orange-500/20 text-orange-400" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                    <Flame size={16} />
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--dim)]">{day}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-sky-500/10 p-3 text-sm">
              <Snowflake size={17} className="mt-0.5 shrink-0 text-sky-300" />
              <span>
                স্ট্রিক ফ্রিজ: এই মাসে <strong>{bn(g?.freezesLeft ?? 0)}টি বাকি</strong>
                {g ? ` (ব্যবহার হয়েছে ${bn(g.freezesUsedThisMonth)}/${bn(g.freezesPerMonth)})` : ""}।
                একদিন মিস হলে ফ্রিজ নিজে থেকেই স্ট্রিক রক্ষা করবে।
              </span>
            </p>
            <button type="button" onClick={openStreak}
              className="mt-3 w-full rounded-full border border-orange-500/60 px-4 py-2 text-sm font-bold text-orange-300">
              🔥 স্ট্রিক ক্যালেন্ডার দেখুন
            </button>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <h3 className="font-bold">অ্যাকটিভ বন্ধু</h3>
              {friendsQ.data && (
                <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-bold text-green-300">
                  {bn(friendsQ.data.activeFriendCount)} আজ সক্রিয়
                </span>
              )}
              <button type="button" onClick={() => go("friends")} className="ml-auto text-sm font-medium text-[var(--accent)]">সব বন্ধু</button>
            </div>
            {friendsQ.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">লোড হচ্ছে…</p>
              : !friendsQ.data || friendsQ.data.friends.length === 0 ? (
                <div className="mt-3 text-sm text-[var(--dim)]">
                  <p>এখনো কোনো বন্ধু নেই। বন্ধু যোগ করলে তাদের কার্যকলাপ এখানে দেখা যাবে, ব্যাটলও করা যাবে।</p>
                  <button type="button" onClick={() => go("friends")}
                    className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
                    <UserPlus size={15} className="mr-1 inline" />বন্ধু খুঁজুন
                  </button>
                </div>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {friendsQ.data.friends.slice(0, 5).map((f) => (
                    <li key={f.userId}>
                      <button type="button" onClick={() => openProfile(f.userId)}
                        aria-label={`${f.name}-এর প্রোফাইল দেখুন`}
                        className="flex w-full items-center gap-3 text-left">
                        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">
                          {f.name.slice(0, 1)}
                          <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] ${f.activeToday ? "bg-green-500" : "bg-gray-500"}`} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{f.name}</span>
                          <span className="block truncate text-xs text-[var(--dim)]">
                            {f.activeToday ? "আজ সক্রিয়" : "আজ এখনো আসেনি"} · Lv {bn(f.level)} · 🔥 {bn(f.streak)} · {bn(f.xp)} XP
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            <button type="button" onClick={() => go("activities")} className="mt-3 text-sm font-medium text-[var(--accent)]">
              বন্ধুদের কার্যকলাপ দেখুন →
            </button>
          </Card>

          <Card>
            <h3 className="font-bold">দৈনিক পয়েন্ট <span className="text-sm font-medium text-[var(--dim)]">(গত ৭ দিন)</span></h3>
            <div className="mt-3">{d ? <DailyPointsChart d={d} /> : <p className="text-sm text-[var(--dim)]">লোড হচ্ছে…</p>}</div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function QuestionCard({ q, token, canRecord, saved, bookMode, indexLabel, showStimulus = true }: {
  q: Question; token: string; canRecord: boolean; saved: boolean; bookMode: boolean;
  indexLabel?: string; showStimulus?: boolean;
}) {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<number | null>(null);
  const [isSaved, setIsSaved] = useState(saved);
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState("");
  const startRef = useRef(Date.now());
  useEffect(() => { setIsSaved(saved); }, [saved]);
  useEffect(() => { setChosen(null); setXpResult(null); startRef.current = Date.now(); }, [q.id]);

  const [xpResult, setXpResult] = useState<{ xpEarned: number; xpCapped: boolean } | null>(null);
  const attempt = useMutation({
    mutationFn: (idx: number) => api.recordAttempt({
      token, questionId: q.id, chosenIndex: idx,
      timeMs: Math.min(Date.now() - startRef.current, 3600000), dayKey: todayKey(),
    }),
    onSuccess: (r) => {
      setXpResult({ xpEarned: r.xpEarned, xpCapped: r.xpCapped });
      dispatchXp(r.xpEarned, r.correct ? "সঠিক উত্তর" : "");
      queryClient.invalidateQueries({ queryKey: ["myData"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
      queryClient.invalidateQueries({ queryKey: ["revision"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const toggleSave = useMutation({
    mutationFn: () => api.toggleSave({ token, questionId: q.id }),
    onSuccess: (r) => {
      setIsSaved(r.saved);
      queryClient.invalidateQueries({ queryKey: ["myData"] });
      queryClient.invalidateQueries({ queryKey: ["questions"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const revealed = bookMode || chosen !== null;
  // ব্যাখ্যায় কোনো সীমা বা লক নেই।
  const pick = (idx: number) => {
    if (revealed) return;
    setChosen(idx);
    if (canRecord) attempt.mutate(idx);
  };

  return (
    <Card>
      {showStimulus && q.stimulus && (
        <div className="mb-4 rounded-xl bg-[var(--surface2)] p-4 leading-relaxed">
          <p className="mb-1 text-sm font-bold text-[var(--accent)]">উদ্দীপক</p>
          <p>{q.stimulus}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">{q.subject}</span>
        {q.paper && <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 font-medium text-violet-300">{q.paper}</span>}
        {q.chapter && <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5">{q.chapter}</span>}
        {q.topic && <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-cyan-300">টপিক: {q.topic}</span>}
        {q.subtopic && <span className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 text-cyan-200">সাবটপিক: {q.subtopic}</span>}
        <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5">{TRACK_BN[q.track] ?? q.track}</span>
        {q.sources.map((s) => (
          <span key={s} className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-300">{s}{q.year ? ` ${bn(q.year)}` : ""}</span>
        ))}
        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-300">
          {EXERCISE_BN[q.exerciseType] ?? q.exerciseType}{q.author ? ` · ${q.author}` : ""}
        </span>
        <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-[var(--dim)]">{DIFF_BN[q.difficulty] ?? q.difficulty}</span>
        {q.isSample && <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-300">নমুনা প্রশ্ন</span>}
        <span className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setReportOpen(true)}
            aria-label={reported ? "রিপোর্ট করা হয়েছে, আবার দেখুন" : "প্রশ্নে সমস্যা থাকলে রিপোর্ট করুন"} title="ভুল রিপোর্ট করুন"
            className={`flex h-10 items-center gap-1.5 rounded-full px-3 font-bold ${reported ? "bg-red-500/20 text-red-300" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Flag size={18} /> রিপোর্ট
          </button>
          <button type="button" onClick={() => toggleSave.mutate()} disabled={toggleSave.isPending}
            aria-label={isSaved ? "সেভ সরিয়ে ফেলুন" : "প্রশ্নটি সেভ করুন"} aria-pressed={isSaved} title="সেভ করুন"
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-sm font-semibold ${isSaved ? "bg-[var(--amber)] text-black" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Bookmark size={16} />{isSaved ? "সেভ করা" : "সেভ"}
          </button>
        </span>
      </div>
      {reported && <p role="status" className="mt-2 font-semibold text-red-300">রিপোর্ট অ্যাডমিনের কাছে পাঠানো হয়েছে। অবস্থা প্রোফাইল → আমার রিপোর্টে দেখুন।</p>}
      {reportOpen && (
        <ReportDialog token={token} questionId={q.id} questionText={q.text}
          onClose={() => setReportOpen(false)} onDone={() => setReported(true)} />
      )}

      <p className="mt-4 text-xl font-bold leading-relaxed">
        {indexLabel ? <span className="mr-1 text-[var(--dim)]">{indexLabel}.</span> : null}{q.text}
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {q.options.map((opt, idx) => {
          let cls = "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]";
          if (revealed && idx === q.correctIndex) cls = "border-green-500 bg-green-500/15 text-green-200";
          else if (revealed && chosen === idx && idx !== q.correctIndex) cls = "border-red-500 bg-red-500/15 text-red-200";
          else if (revealed) cls = "border-[var(--border)] bg-[var(--bg)] opacity-60";
          return (
            <button key={idx} type="button" onClick={() => pick(idx)} disabled={revealed}
              aria-label={`অপশন ${LETTERS[idx]}: ${opt}`}
              className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-lg font-semibold transition-colors ${cls}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">{LETTERS[idx]}</span>
              <span>{opt}</span>
              {revealed && idx === q.correctIndex && <span className="ml-auto" aria-hidden>✓</span>}
              {revealed && chosen === idx && idx !== q.correctIndex && <span className="ml-auto" aria-hidden>✗</span>}
            </button>
          );
        })}
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}

      {revealed && (
        <div className="mt-4 rounded-xl bg-[var(--surface2)] p-4">
          {chosen !== null && (
            <p className={`font-bold ${chosen === q.correctIndex ? "text-green-300" : "text-red-300"}`}>
              {chosen === q.correctIndex
                ? `🎉 সঠিক উত্তর!${xpResult && xpResult.xpEarned > 0 ? ` +${bn(xpResult.xpEarned)} XP` : xpResult?.xpCapped ? " (আজকের XP সীমা শেষ)" : xpResult ? " (এই প্রশ্নে আজ XP পেয়ে গেছেন)" : ""}`
                : `ভুল হয়েছে। সঠিক উত্তর: ${LETTERS[q.correctIndex]}. ${q.options[q.correctIndex] ?? ""}${xpResult && xpResult.xpEarned > 0 ? ` (+${bn(xpResult.xpEarned)} XP)` : " — প্রশ্নটি স্মার্ট রিভিশনে যোগ হয়েছে"}`}
            </p>
          )}
          <BookQuoteBlock q={q} />
          {q.explanation && (
            <>
              <h3 className="mt-3 text-sm font-bold text-[var(--accent)]">ব্যাখ্যা</h3>
              <p className="mt-1 leading-relaxed text-[var(--text)]/90">{q.explanation}</p>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {q.videoId && (
              <button type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("noor-open-video", {
                  detail: {
                    url: q.videoId,
                    title: `ব্যাখ্যা: ${q.subject}${q.topic ? ` · ${q.topic}` : q.chapter ? ` · ${q.chapter}` : ""}`,
                    subject: q.subject, chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
                    description: `প্রশ্ন: ${q.text}\n${q.explanation ? `ব্যাখ্যা: ${q.explanation}` : ""}`,
                  },
                }))}
                className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                <Play size={18} /> এই প্রশ্নের ব্যাখ্যার ভিডিও
              </button>
            )}
            <button type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("noor-open-explanation", {
                detail: {
                  subject: q.subject, chapter: q.chapter, topic: q.topic,
                  subtopic: q.subtopic, source: "", questionId: q.id,
                },
              }))}
              className="flex items-center gap-2 rounded-full border-2 border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
              <PlaySquare size={18} /> {q.topic ? `“${q.topic}” টপিকের ব্যাখ্যা ভিডিও` : "এই অধ্যায়ের ব্যাখ্যা ভিডিও"}
            </button>
          </div>
          {chosen !== null && (
            <button type="button" onClick={() => { setChosen(null); setXpResult(null); startRef.current = Date.now(); }}
              className="mt-3 rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-medium">
              আবার চেষ্টা করুন
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function PremiumBanner({ onPremium }: { onPremium: () => void }) {
  return (
    <button type="button" onClick={onPremium} aria-label="ফিচারসমূহ সম্পর্কে জানুন"
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/12 px-4 py-2.5 text-center text-sm font-semibold text-emerald-300">
      <Sparkles size={16} /> নূর এডুকেশনের ফিচারসমূহ — ব্যাখ্যা, ভিডিও ক্লাস ও পরীক্ষা এক জায়গায়
    </button>
  );
}

function ModelTestGrid({ onModelTest }: { onModelTest: (name: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {MODEL_TESTS.map((m) => (
        <button key={m.name} type="button" onClick={() => onModelTest(m.name)} aria-label={m.name}
          className="relative min-h-36 overflow-hidden rounded-3xl p-5 text-left shadow-sm transition-transform hover:scale-[1.01]"
          style={{ background: m.bg, color: m.fg }}>
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden /> Live
          </span>
          <span className="block pr-14 text-lg font-bold leading-snug sm:text-xl">{m.name}</span>
          <span className="mt-2 block text-sm opacity-85">{m.sub}</span>
          <span className="mt-4 inline-block rounded-full bg-black/25 px-3 py-1 text-xs font-semibold text-white">মডেল টেস্ট</span>
        </button>
      ))}
    </div>
  );
}

function InstitutionGrid({ token, openInstitution }: { token: string; openInstitution: (inst: Institution) => void }) {
  const data = useQuery({
    queryKey: ["questions", token, "institutionCounts"],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, kind: "mcq", limit: 1 }),
  });
  const sourceCounts = data.data?.facets.sourceCounts ?? [];
  const countFor = (inst: Institution) =>
    sourceCounts.reduce((sum, r) =>
      r.value === inst.source || r.value.startsWith(`${inst.source} `) || inst.source.startsWith(`${r.value} `)
        ? sum + r.count : sum, 0);
  const visible = INSTITUTIONS.map((inst) => ({ inst, count: countFor(inst) }))
    .filter((x) => !data.data || x.count > 0);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {visible.map(({ inst, count }) => (
        <button key={inst.name} type="button"
          onClick={() => openInstitution(inst)}
          aria-label={`${inst.name} প্রতিষ্ঠানের প্রশ্ন দেখুন`}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center shadow-sm transition-transform hover:scale-[1.01]"
          style={{ background: inst.bg, color: inst.fg }}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-lg font-bold shadow" style={{ color: inst.fg }} aria-hidden>
            {inst.initial}
          </span>
          <span className="text-lg font-bold leading-snug">{inst.name}</span>
          {inst.sub && <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs font-semibold text-white">{inst.sub}</span>}
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs font-semibold text-white">{bn(count)}টি প্রশ্ন</span>
        </button>
      ))}
    </div>
  );
}

function SubjectGrid({ token, openSubject }: { token: string; openSubject: (c: SubjectCard) => void }) {
  const data = useQuery({
    queryKey: ["questions", token, "subjectCounts"],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, kind: "mcq", limit: 1 }),
  });
  const subjectCounts = data.data?.facets.subjectCounts ?? [];
  const visible = SUBJECT_CARDS.filter((c) => !data.data || countOf(subjectCounts, c.subject) > 0);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {visible.map((c) => (
        <button key={`${c.title}-${c.paper}`} type="button" onClick={() => openSubject(c)}
          aria-label={`${c.title} ${c.paper} প্রশ্নব্যাংক`}
          className="relative min-h-40 overflow-hidden rounded-3xl p-5 text-left shadow-sm transition-transform hover:scale-[1.01]"
          style={{ background: c.bg, color: c.fg }}>
          <span className="block text-xl font-bold leading-snug sm:text-2xl">{c.title}</span>
          {c.paper && <span className="mt-1 block text-base opacity-90">{c.paper}</span>}
          <span className="mt-2 inline-block rounded-full bg-black/30 px-2.5 py-0.5 text-xs font-semibold text-white">
            {bn(countOf(subjectCounts, c.subject))}টি প্রশ্ন
          </span>
          <span aria-hidden className="absolute -bottom-4 right-2 text-7xl font-bold opacity-30">{c.glyph}</span>
        </button>
      ))}
    </div>
  );
}

function QuestionBankHome({ token, goPractice, openSubject, openInstitution, onModelTest, onModelGroups }: {
  token: string;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openSubject: (c: SubjectCard) => void;
  openInstitution: (inst: Institution) => void;
  onModelTest: (name: string) => void;
  onModelGroups: () => void;
}) {
  const totals = useQuery({
    queryKey: ["questions", token, "qbTotals"],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, kind: "mcq", limit: 1 }),
  });
  const [tab, setTab] = useState<"model" | "institution" | "subject" | "category">("model");
  const [search, setSearch] = useState("");
  const jump = (t: typeof tab) => {
    setTab(t);
    document.getElementById(`qb-${t}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const tabs = [["model", "মডেল টেস্ট"], ["institution", "প্রতিষ্ঠান ভিত্তিক"], ["subject", "বিষয় ভিত্তিক"], ["category", "ক্যাটাগরি অনুযায়ী সব প্রশ্ন"]] as const;
  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="প্রশ্নব্যাংকের ধরন">
          {tabs.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => jump(key)}
              className={`rounded-full px-5 py-2 font-semibold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
        <SearchBox className="ml-auto w-full sm:w-[26rem]" value={search} onChange={setSearch}
          label="প্রশ্নব্যাংক খুঁজুন" placeholder="প্রশ্ন, টপিক বা অধ্যায় খুঁজুন…"
          onSubmit={() => goPractice({ search }, search ? `“${search}” — খোঁজার ফলাফল` : "সব প্রশ্ন")} />
      </div>

      <section id="qb-model" aria-label="মডেল টেস্ট" className="mt-8 scroll-mt-24 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/60 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">মডেল টেস্ট</h2>
          <button type="button" onClick={onModelGroups}
            className="ml-auto rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm font-semibold">
            সব মডেল টেস্ট গ্রুপ →
          </button>
        </div>
        <p className="mb-4 mt-1 text-sm text-[var(--dim)]">
          ডেইলি ও উইকলি মডেল টেস্ট — কার্ডে ক্লিক করলেই সেই পরীক্ষার পেজ, “প্রশ্ন দেখো”-তে ঠিক সেই পুলের প্রশ্ন।
          {totals.data ? ` প্রশ্নব্যাংকে মোট ${bn(totals.data.total)}টি MCQ (SSC ${bn(countOf(totals.data.facets.trackCounts, "SSC"))} · HSC ${bn(countOf(totals.data.facets.trackCounts, "HSC"))} · Admission ${bn(countOf(totals.data.facets.trackCounts, "Admission"))})।` : ""}
        </p>
        <ModelTestGrid onModelTest={onModelTest} />
      </section>

      <section id="qb-institution" aria-label="প্রতিষ্ঠান ভিত্তিক" className="mt-6 scroll-mt-24 rounded-3xl border border-[var(--border)] bg-emerald-950/30 p-4 sm:p-6">
        <h2 className="text-xl font-bold">প্রতিষ্ঠান ভিত্তিক</h2>
        <p className="mb-4 mt-1 text-sm text-[var(--dim)]">প্রতিষ্ঠানে ক্লিক করলে সেই প্রতিষ্ঠানের পেজ খুলবে — MCQ সেট, সব সালের প্রশ্ন, বিষয় ও টপিক ভিত্তিক প্রশ্ন, অধ্যায়ভিত্তিক ১০০ প্রশ্নের সেট।</p>
        <InstitutionGrid token={token} openInstitution={openInstitution} />
      </section>

      <section id="qb-subject" aria-label="বিষয় ভিত্তিক" className="mt-6 scroll-mt-24 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/60 p-4 sm:p-6">
        <h2 className="text-xl font-bold">বিষয় ভিত্তিক</h2>
        <p className="mb-4 mt-1 text-sm text-[var(--dim)]">সকল বিষয়ের প্রশ্নব্যাংক — বিষয়ে ক্লিক করলে MCQ, CQ, ক ভান্ডার ও খ ভান্ডার পাবেন।</p>
        <SubjectGrid token={token} openSubject={openSubject} />
      </section>

      <section id="qb-category" aria-label="ক্যাটাগরি অনুযায়ী সব প্রশ্ন" className="mt-6 scroll-mt-24 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/60 p-4 sm:p-6">
        <h2 className="text-xl font-bold">সব প্রশ্ন — ক্যাটাগরি অনুযায়ী</h2>
        <p className="mb-4 mt-1 text-[var(--dim)]">
          বিষয় → অধ্যায় → টপিক → সাবটপিক, প্রতিটি ধাপে প্রশ্নের সংখ্যা। যেকোনো ধাপ খুলে
          সরাসরি সেই অংশের প্র্যাকটিসে যান — সংখ্যা ডাটাবেজ থেকে লাইভ আসে।
        </p>
        {totals.data
          ? <CategoryTree taxonomy={totals.data.facets.taxonomy}
              onPick={(f, title) => goPractice(f, title)} />
          : <p className="text-[var(--dim)]">ক্যাটাগরি লোড হচ্ছে…</p>}
      </section>
    </div>
  );
}

function subjectPaperTitle(card: SubjectCard): string {
  return card.paper ? `HSC ${card.title} ${card.paper} Test Paper` : `${card.title} প্রশ্নব্যাংক`;
}

function SubjectDetail({ card, onBack, go, openRead }: {
  card: SubjectCard; onBack: () => void; go: (v: View) => void; openRead: (ctx: ReadCtx) => void;
}) {
  const title = subjectPaperTitle(card);
  const cards = [
    { label: "MCQ", bg: "linear-gradient(135deg,#a16207,#facc15)", fg: "#422006", glyph: "?", action: () => go("subjectMcq") },
    { label: "CQ", bg: "linear-gradient(135deg,#991b1b,#ef4444)", fg: "#fef2f2", glyph: "✎", action: () => go("cq") },
    {
      label: "ক ভান্ডার", bg: "linear-gradient(135deg,#1d4ed8,#38bdf8)", fg: "#eff6ff", glyph: "ক",
      action: () => openRead({ title: `${title} — ক ভান্ডার (বইয়ের অনুশীলনী)`, subject: card.subject, source: "", exerciseType: "book", videoOnly: false, backTo: "subject" }),
    },
    {
      label: "খ ভান্ডার", bg: "linear-gradient(135deg,#166534,#22c55e)", fg: "#f0fdf4", glyph: "খ",
      action: () => openRead({ title: `${title} — খ ভান্ডার (লেখকভিত্তিক অনুশীলনী)`, subject: card.subject, source: "", exerciseType: "author", videoOnly: false, backTo: "subject" }),
    },
  ];
  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">প্রশ্নব্যাংক</button>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{title}</span>
      </nav>
      <button type="button" onClick={onBack} aria-label="পেছনে যান" className="mt-4 flex items-center gap-2 text-xl font-bold">
        <ChevronLeft size={22} /> {title}
      </button>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <button key={c.label} type="button" onClick={c.action} aria-label={`${title} ${c.label}`}
            className="relative min-h-44 overflow-hidden rounded-3xl p-5 text-left shadow-sm transition-transform hover:scale-[1.01]"
            style={{ background: c.bg, color: c.fg }}>
            <span className="block text-2xl font-bold">{c.label}</span>
            <span aria-hidden className="absolute -bottom-3 right-3 text-7xl font-bold opacity-30">{c.glyph}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-[var(--dim)]">
        ক ভান্ডার = বইয়ের অনুশীলনীর প্রশ্ন, খ ভান্ডার = লেখকভিত্তিক অনুশীলনীর প্রশ্ন। MCQ-তে বোর্ডভিত্তিক সেট, CQ-তে সৃজনশীল প্রশ্ন।
      </p>
    </div>
  );
}

function SubjectMcq({ token, card, onBack, goPractice, openRead, onSet, onExplanation, searchQuery = "" }: {
  token: string; card: SubjectCard; onBack: () => void; searchQuery?: string;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openRead: (ctx: ReadCtx) => void;
  onSet: (s: ExamSet) => void;
  onExplanation: () => void;
}) {
  const [type, setType] = useState<"all" | "madrasa" | "board" | "college">("all");
  const [search, setSearch] = useState("");
  useEffect(() => { if (searchQuery) setSearch(searchQuery); }, [searchQuery]);
  const title = `${subjectPaperTitle(card).replace(" Test Paper", "")}-MCQ`;
  const sets = EXAM_SETS.filter((s) =>
    (type === "all" || s.type === type) &&
    (!search || s.name.toLowerCase().includes(search.toLowerCase())));
  const typeTabs = [["madrasa", "মাদ্রাসা"], ["board", "বোর্ড"], ["college", "কলেজ"]] as const;
  const pool = useQuery({
    queryKey: ["questions", token, "subjectPool", card.subject],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, subject: card.subject, kind: "mcq", limit: 1 }),
  });
  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <span>প্রশ্নব্যাংক</span><span aria-hidden> › </span><span className="text-[var(--text)]">{title}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} aria-label="পেছনে যান" className="flex items-center gap-2 text-xl font-bold">
          <ChevronLeft size={22} /> {title}
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button"
            onClick={() => openRead({ title, subject: card.subject, source: "", exerciseType: "", videoOnly: false, backTo: "subjectMcq" })}
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-semibold">
            <Eye size={18} /> টপিক ভিত্তিক প্রশ্ন
          </button>
          <button type="button" onClick={onExplanation}
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-semibold">
            <PlaySquare size={18} /> ব্যাখ্যা ভিডিও
          </button>
          <button type="button" onClick={() => goPractice({ subject: card.subject }, `${card.title} ${card.paper} প্র্যাকটিস`)}
            className="flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]">
            <NotebookPen size={18} /> প্র্যাকটিস
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="flex gap-2" role="tablist" aria-label="সেটের ধরন">
          {typeTabs.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={type === key}
              onClick={() => setType(type === key ? "all" : key)}
              className={`rounded-full px-5 py-2 font-semibold ${type === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
        <SearchBox className="ml-auto w-full sm:w-96" value={search} onChange={setSearch}
          label="পরীক্ষার সেট খুঁজুন" placeholder="পরীক্ষার সেট খুঁজুন…" />
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[var(--dim)]">
        <span>{bn(sets.length)}টি সেট · সেটে ক্লিক করলে পরীক্ষা শুরুর পেজ আসবে।</span>
        {pool.data && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">এই বিষয়ের পুলে {bn(pool.data.total)}টি প্রশ্ন</span>}
        <span>নির্দিষ্ট সেট থাকলে ঠিক সেই প্রশ্ন, না থাকলে সেই বোর্ড-স্ট্যান্ডার্ড পুল থেকে প্রশ্ন আসবে (পেজে লেখা থাকবে)।</span>
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sets.map((s) => (
          <button key={s.id} type="button" onClick={() => onSet(s)} aria-label={`সেট: ${s.name}`}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
            <span className="block font-bold">{s.name}</span>
            <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
              <span className="flex items-center gap-1"><Clock size={14} className="text-red-400" /> {bn(s.minutes)} মিনিট</span>
              <span className="flex items-center gap-1"><FileText size={14} className="text-emerald-400" /> {bn(s.questions)} টি প্রশ্ন</span>
              <span className="flex items-center gap-1"><Trophy size={14} className="text-amber-400" /> মোট {bn(s.marks)} মার্কস</span>
            </span>
          </button>
        ))}
      </div>
      {sets.length === 0 && <p className="py-10 text-center text-[var(--dim)]">এই খোঁজে কোনো সেট পাওয়া যায়নি।</p>}
    </div>
  );
}

function SetStart({ token, user, card, set, onBack, openRead, onLaunched, openPool }: {
  token: string; card: SubjectCard; set: ExamSet; onBack: () => void;
  user: User;
  openRead: (ctx: ReadCtx) => void;
  onLaunched: (attemptId: number, note: string) => void;
  openPool: (ctx: PoolCtx) => void;
}) {
  const [error, setError] = useState("");
  const catalog = useQuery({ queryKey: ["examCatalog", token], queryFn: () => api.examCatalog({ token }) });
  const boardSource = set.type === "board" ? `${set.name.replace(/ বোর্ড.*$/, "")} বোর্ড স্ট্যান্ডার্ড` : "";
  // If an admin/seeded fixed set exists for this board+subject, the exam uses
  // exactly those questions in fixed order. Otherwise it is clearly labeled
  // a sample random draw from the subject pool — never presented as the
  // real board paper.
  const fixedSet = (catalog.data?.sets ?? []).find(
    (s) => s.subject === card.subject && s.name.includes(set.name),
  );
  const start = useMutation({
    mutationFn: () => fixedSet
      ? api.startExam({
          token, kind: "set", refId: fixedSet.id, title: fixedSet.name, subject: card.subject,
          questionCount: fixedSet.questionCount, minutes: fixedSet.minutes,
          marksPerQuestion: fixedSet.marksPerQuestion, negativeMark: fixedSet.negativeMark,
          feedback: "end", sources: [], subjects: [], chapters: [], exerciseType: "", author: "", track: "",
          dayKey: todayKey(),
        })
      : api.startExam({
          token, kind: "boardSet", refId: null,
          title: `${set.name} — ${card.title} ${card.paper} (স্ট্যান্ডার্ড সেট)`.trim(),
          subject: card.subject, questionCount: set.questions, minutes: set.minutes,
          marksPerQuestion: 1, negativeMark: 0, feedback: "end",
          sources: boardSource ? [boardSource] : [], subjects: [], chapters: [], exerciseType: "", author: "", track: "",
          dayKey: todayKey(),
        }),
    onSuccess: (r) => onLaunched(r.attempt.id, r.note),
    onError: (e) => setError(errMsg(e)),
  });
  const minutes = fixedSet?.minutes ?? set.minutes;
  const questionCount = fixedSet?.questionCount ?? set.questions;
  const marks = fixedSet ? fixedSet.questionCount * fixedSet.marksPerQuestion : set.marks;
  const negative = fixedSet?.negativeMark ?? 0;
  return (
    <div className="py-6">
      <button type="button" onClick={onBack} aria-label="পেছনে যান" className="flex items-center gap-2 font-bold">
        <ChevronLeft size={20} /> {set.name}
      </button>
      <div className="mx-auto mt-10 max-w-xl">
        <h2 className="text-center text-xl font-bold">{card.title} {card.paper} — {set.name}</h2>
        <p className="mt-2 text-center">
          {catalog.isPending ? (
            <span className="text-sm text-[var(--dim)]">সেট যাচাই হচ্ছে…</span>
          ) : fixedSet ? (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-300">
              নির্দিষ্ট সেট — ঠিক এই {bn(fixedSet.questionCount)}টি প্রশ্নই আসবে, ক্রম ঠিক থাকবে
            </span>
          ) : (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-300">
              {set.name} স্ট্যান্ডার্ড সেট — {boardSource ? `${boardSource} পুল` : `${card.title} বিষয়ের পুল`} থেকে প্রশ্ন আসবে
            </span>
          )}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-sm font-semibold sm:gap-x-10">
          <span className="flex items-center gap-1.5"><Clock size={16} className="text-red-400" /> {bn(minutes)} মিনিট</span>
          <span className="flex items-center gap-1.5"><FileText size={16} className="text-emerald-400" /> {bn(questionCount)} টি প্রশ্ন</span>
          <span className="flex items-center gap-1.5"><Trophy size={16} className="text-amber-400" /> মার্কস - {fmtNum(marks)}</span>
          <span className="flex items-center gap-1.5"><Flag size={16} className="text-orange-400" /> নেগেটিভ {negative > 0 ? `−${fmtNum(negative)}` : "নেই"}</span>
        </div>
        <button type="button" onClick={() => start.mutate()} disabled={start.isPending || catalog.isPending}
          className="mt-4 w-full rounded-2xl bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
          {start.isPending ? "পরীক্ষা তৈরি হচ্ছে…" : "পরীক্ষা শুরু করো"}
        </button>
        <button type="button"
          onClick={() => openPool(fixedSet
            ? { ...EMPTY_POOL, title: fixedSet.name, kind: "set", refId: fixedSet.id }
            : { ...EMPTY_POOL, title: `${set.name} — ${card.title} ${card.paper}`.trim(), kind: "custom",
                sources: boardSource ? [boardSource] : [], subject: card.subject })}
          className="mt-3 w-full rounded-2xl border-2 border-[var(--accent)] py-4 text-lg font-bold text-[var(--accent)]">
          প্রশ্ন দেখো
        </button>
        <button type="button"
          onClick={() => openRead({ title: `${card.title} — টপিক ভিত্তিক প্রশ্ন`, subject: card.subject, source: boardSource, exerciseType: "", videoOnly: false, backTo: "setStart" })}
          className="mt-3 w-full rounded-2xl border border-[var(--border)] py-3 font-semibold">
          টপিক ভিত্তিক প্রশ্ন দেখুন
        </button>
        {error && <p role="alert" className="mt-3 text-center text-sm text-red-300">{error}</p>}
        <p className="mt-4 text-center text-sm text-[var(--dim)]">
          টাইমার শেষ হলে অটো সাবমিট হবে, ভুল প্রশ্ন যাবে পরীক্ষায় ভুলের খাতায়।
          “প্রশ্ন দেখো”-তে এই সেট/পুলেরই প্রশ্ন আসবে।
        </p>
      </div>
      {!catalog.isPending && (
        <ExamQuestionPreview token={token} user={user}
          poolCtx={fixedSet
            ? { ...EMPTY_POOL, title: fixedSet.name, kind: "set", refId: fixedSet.id }
            : { ...EMPTY_POOL, title: `${set.name} — ${card.title} ${card.paper}`.trim(), kind: "custom",
                sources: boardSource ? [boardSource] : [], subject: card.subject }}
          questionCount={questionCount} fixed={Boolean(fixedSet)} />
      )}
    </div>
  );
}

function ReadList({ token, user, ctx, onBack, onPremium, goPractice, onExplanation, searchQuery = "" }: {
  token: string; user: User; ctx: ReadCtx; onBack: () => void; onPremium: () => void; searchQuery?: string;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  onExplanation: (ctx: Partial<ExplanationCtx>) => void;
}) {
  const [bookMode, setBookMode] = useState(false);
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [sourceChip, setSourceChip] = useState("");
  const [visibleCount, setVisibleCount] = useState(50);
  const data = useQuery({
    queryKey: ["questions", token, "read", ctx],
    queryFn: () => api.listQuestions({
      token, ...EMPTY_FILTERS, subject: ctx.subject, source: ctx.source,
      exerciseType: ctx.exerciseType, kind: "mcq", limit: 500,
    }),
  });
  const all = data.data?.questions ?? [];
  const taxonomy = data.data?.facets.taxonomy ?? [];
  const total = data.data?.total ?? all.length;

  const sumBy = (rows: typeof taxonomy, key: "chapter" | "topic" | "subtopic") => {
    const map = new Map<string, number>();
    for (const r of rows) {
      const name = r[key];
      if (name) map.set(name, (map.get(name) ?? 0) + r.count);
    }
    return [...map.entries()].map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  };
  const chapters = sumBy(taxonomy, "chapter");
  const topics = sumBy(taxonomy.filter((r) => !chapter || r.chapter === chapter), "topic");
  const subtopics = sumBy(
    taxonomy.filter((r) => (!chapter || r.chapter === chapter) && (!topic || r.topic === topic)),
    "subtopic",
  );
  const sourceOptions = (data.data?.facets.sourceCounts ?? [])
    .map((r) => ({ name: r.value, count: r.count })).sort((a, b) => b.count - a.count);

  const questions = all.filter((q) =>
    (!chapter || q.chapter === chapter) &&
    (!topic || q.topic === topic) &&
    (!subtopic || q.subtopic === subtopic) &&
    (!sourceChip || q.sources.includes(sourceChip)) &&
    matchesQuestionSearch(q, searchQuery) &&
    (!ctx.videoOnly || Boolean(q.videoId)));
  const shown = questions.slice(0, visibleCount);
  const savedSet = new Set(data.data?.savedIds ?? []);

  type Block = { stimulus: string; items: Question[] };
  const blocks: Block[] = [];
  for (const q of shown) {
    const last = blocks[blocks.length - 1];
    if (q.stimulus && last && last.stimulus === q.stimulus) last.items.push(q);
    else blocks.push({ stimulus: q.stimulus, items: [q] });
  }
  let counter = 0;

  const chipCls = (active: boolean) =>
    `rounded-full px-4 py-1.5 font-medium ${active ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`;
  const practiceHere = () => goPractice(
    { subject: ctx.subject, chapter, topic, subtopic, source: sourceChip || ctx.source, exerciseType: ctx.exerciseType },
    `${ctx.subject}${chapter ? ` · ${chapter}` : ""}${topic ? ` · ${topic}` : ""}${subtopic ? ` · ${subtopic}` : ""} — প্র্যাকটিস`,
  );

  return (
    <div className="py-6">
      <div className="relative flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="পেছনে যান"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
          <ChevronLeft size={20} />
        </button>
        <h2 className="flex-1 text-center text-xl font-bold sm:text-2xl">{ctx.title}</h2>
        <button type="button"
          onClick={() => onExplanation({
            subject: ctx.subject, chapter, topic, subtopic,
            source: sourceChip || ctx.source,
          })}
          aria-label={topic ? `${topic} টপিকের ব্যাখ্যা ভিডিও দেখুন` : "এই অংশের ব্যাখ্যা ভিডিও দেখুন"}
          className="flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--accent)] px-4 py-2 font-bold text-[var(--accent)]">
          <PlaySquare size={18} /> ব্যাখ্যা ভিডিও
        </button>
      </div>
      <p className="mt-2 text-center text-[var(--dim)]">
        মোট {bn(total)}টি প্রশ্ন · অধ্যায় → টপিক → সাবটপিক অ্যারোতে ক্লিক করলেই নিচের প্রশ্ন সাজিয়ে যাবে
      </p>
      <SearchBanner query={searchQuery} count={questions.length} />
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />

      <div className="mx-auto mt-3 max-w-3xl space-y-3">
        <div className="sticky top-[6.75rem] sm:top-14 z-20 -mx-1 space-y-1.5 bg-[var(--bg)]/97 px-1 py-2 backdrop-blur">
        <SelectionBreadcrumb parts={[ctx.subject, chapter, topic, subtopic]} />
        <ArrowChips label="অধ্যায়" items={chapters} value={chapter}
          allLabel="সব অধ্যায়" allCount={total}
          onChange={(v) => { setChapter(v); setTopic(""); setSubtopic(""); setVisibleCount(50); }} />
        <ArrowChips label="টপিক" items={topics} value={topic}
          allLabel="সব টপিক"
          onChange={(v) => { setTopic(v); setSubtopic(""); setVisibleCount(50); }} />
        {topic && (
          <ArrowChips label="সাবটপিক" items={subtopics} value={subtopic}
            allLabel="সব সাবটপিক"
            onChange={(v) => { setSubtopic(v); setVisibleCount(50); }} />
        )}
        {topic && subtopics.length === 0 && (
          <p className="text-[13px] text-[var(--dim)]">এই টপিকে আলাদা সাবটপিক নেই — টপিকের সব প্রশ্ন নিচে আছে।</p>
        )}
        </div>

        {sourceOptions.length > 0 && (
          <div>
            <p className="text-sm font-bold">প্রশ্নের উৎস <span className="font-medium text-[var(--dim)]">(এই পেজের প্রসঙ্গ অনুযায়ী)</span></p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" aria-pressed={sourceChip === ""} onClick={() => setSourceChip("")} className={chipCls(sourceChip === "")}>
                সব উৎস
              </button>
              {sourceOptions.map((o) => (
                <button key={o.name} type="button" aria-pressed={sourceChip === o.name}
                  onClick={() => setSourceChip(sourceChip === o.name ? "" : o.name)} className={chipCls(sourceChip === o.name)}>
                  {o.name} ({bn(o.count)}টি)
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">{bn(questions.length)}টি প্রশ্ন দেখাচ্ছে</span>
          <button type="button" onClick={practiceHere}
            className="ml-auto flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
            <NotebookPen size={16} /> এই অংশটা প্র্যাকটিস করুন
          </button>
        </div>

        <PremiumBanner onPremium={onPremium} />

        {data.isPending ? (
          <AppSkeleton label="প্রশ্ন লোড হচ্ছে" />
        ) : data.isError ? (
          <p role="alert" className="py-12 text-center text-red-300">{errMsg(data.error)}</p>
        ) : questions.length === 0 ? (
          <Card className="text-center">
            <p className="font-bold">{ctx.videoOnly ? "এই বিষয়ে এখনো ব্যাখ্যা ভিডিও যুক্ত হয়নি" : "এই অংশে এখনো কোনো প্রশ্ন নেই"}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {ctx.videoOnly
                ? "অ্যাডমিন প্রশ্নের ব্যাখ্যায় YouTube ভিডিও যুক্ত করলেই এখানে দেখা যাবে।"
                : "উপরের ফিল্টার বদলে দেখুন, অথবা অ্যাডমিন প্যানেল থেকে এই অংশের প্রশ্ন যোগ করুন।"}
            </p>
          </Card>
        ) : (
          <>
            <div className="space-y-4">
              {blocks.map((block, bi) => {
                counter += 1;
                const base = counter;
                if (!block.stimulus) {
                  const q = block.items[0] as Question;
                  return (
                    <QuestionCard key={q.id} q={q} token={token} canRecord={user.role === "student"}
                      saved={savedSet.has(q.id)} bookMode={bookMode} indexLabel={bn(base)} />
                  );
                }
                return (
                  <div key={`stim-${bi}`} className="space-y-4">
                    <Card>
                      <p className="font-semibold">{bn(base)}. উদ্দীপক পড়ে প্রশ্নগুলোর উত্তর দাও:</p>
                      <p className="mt-2 leading-relaxed">{block.stimulus.replace(/^উদ্দীপকটি পড়ে প্রশ্নগুলোর উত্তর দাও:\s*/, "")}</p>
                    </Card>
                    {block.items.map((q, i) => (
                      <QuestionCard key={q.id} q={q} token={token} canRecord={user.role === "student"}
                        saved={savedSet.has(q.id)} bookMode={bookMode}
                        indexLabel={`${bn(base)}.${bn(i + 1)}`} showStimulus={false} />
                    ))}
                  </div>
                );
              })}
            </div>
            {visibleCount < questions.length && (
              <button type="button" onClick={() => setVisibleCount((n) => n + 50)}
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 font-bold">
                আরও প্রশ্ন দেখুন ({bn(questions.length - visibleCount)}টি বাকি)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function CqCard({ q, token, saved, indexLabel, onPremium, bookMode = false }: {
  q: Question; token: string; saved: boolean; indexLabel: string; onPremium: () => void; bookMode?: boolean;
}) {
  const queryClient = useQueryClient();
  const [openPart, setOpenPart] = useState<string>("");
  const [isSaved, setIsSaved] = useState(saved);
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setIsSaved(saved); }, [saved]);
  const toggleSave = useMutation({
    mutationFn: () => api.toggleSave({ token, questionId: q.id }),
    onSuccess: (r) => { setIsSaved(r.saved); queryClient.invalidateQueries({ queryKey: ["myData"] }); },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 font-medium">{q.subject}</span>
        {q.chapter && <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5">{q.chapter}</span>}
        {q.sources.map((s) => (
          <span key={s} className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-300">{s}{q.year ? ` ${bn(q.year)}` : ""}</span>
        ))}
        {q.isSample && <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-300">নমুনা CQ</span>}
        <span className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setReportOpen(true)}
            aria-label={reported ? "রিপোর্ট করা হয়েছে" : "প্রশ্নে সমস্যা থাকলে রিপোর্ট করুন"}
            className={`flex h-10 items-center gap-1.5 rounded-full px-3 font-bold ${reported ? "bg-red-500/20 text-red-300" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Flag size={18} /> রিপোর্ট
          </button>
          <button type="button" onClick={() => toggleSave.mutate()} disabled={toggleSave.isPending}
            aria-label={isSaved ? "সেভ সরিয়ে ফেলুন" : "প্রশ্নটি সেভ করুন"} aria-pressed={isSaved}
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-sm font-semibold ${isSaved ? "bg-[var(--amber)] text-black" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Bookmark size={16} />{isSaved ? "সেভ করা" : "সেভ"}
          </button>
        </span>
      </div>
      {reported && <p role="status" className="mt-2 font-semibold text-red-300">রিপোর্ট অ্যাডমিনের কাছে পাঠানো হয়েছে।</p>}
      {reportOpen && (
        <ReportDialog token={token} questionId={q.id} questionText={q.stimulus || q.text}
          onClose={() => setReportOpen(false)} onDone={() => setReported(true)} />
      )}
      <p className="mt-3 text-lg leading-relaxed"><span className="mr-1 font-bold text-[var(--dim)]">{indexLabel}.</span>{q.stimulus || q.text}</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      <div className="mt-4 space-y-4">
        {q.parts.map((part) => (
          <div key={part.label}>
            <p className="font-medium"><span className="mr-1 font-bold">{part.label}.</span>{part.text}</p>
            {bookMode || openPart === part.label ? (
              <div className="mt-2 rounded-xl bg-[var(--surface2)] p-4">
                <h3 className="text-sm font-bold text-[var(--accent)]">উত্তর / ব্যাখ্যা</h3>
                <p className="mt-1 leading-relaxed">{part.answer || "উত্তর এখনো যোগ হয়নি — অ্যাডমিন যোগ করবেন।"}</p>
                <button type="button" onClick={() => setOpenPart("")} className="mt-2 text-sm font-medium text-[var(--accent)]">উত্তর লুকান</button>
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                <button type="button" onClick={() => setOpenPart(part.label)}
                  aria-label={`${part.label} অংশের উত্তর দেখুন`}
                  className="w-full rounded-xl border border-[var(--accent)]/60 px-4 py-2.5 font-semibold text-[var(--accent)]">
                  উত্তর / ব্যাখ্যা দেখুন
                </button>
                <PremiumBanner onPremium={onPremium} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function CqList({ token, card, onBack, onPremium, searchQuery = "" }: {
  token: string; card: SubjectCard; onBack: () => void; onPremium: () => void; searchQuery?: string;
}) {
  const [bookMode, setBookMode] = useState(false);
  const [topic, setTopic] = useState("");
  const [sourceChip, setSourceChip] = useState("");
  const title = `${subjectPaperTitle(card).replace(" Test Paper", "")}-CQ`;
  const data = useQuery({
    queryKey: ["questions", token, "cq", card.subject],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, subject: card.subject, kind: "cq", limit: 200 }),
  });
  const all = data.data?.questions ?? [];
  const topics = [...new Set(all.map((q) => q.chapter).filter(Boolean))]
    .map((t) => ({ name: t, count: all.filter((q) => q.chapter === t).length }));
  const sourceOptions = (data.data?.facets.sourceCounts ?? [])
    .map((r) => ({ name: r.value, count: r.count })).sort((a, b) => b.count - a.count);
  const questions = all.filter((q) =>
    (!topic || q.chapter === topic) &&
    matchesQuestionSearch(q, searchQuery) &&
    (!sourceChip || q.sources.includes(sourceChip)));
  const savedSet = new Set(data.data?.savedIds ?? []);
  return (
    <div className="py-6">
      <div className="relative flex items-center">
        <button type="button" onClick={onBack} aria-label="পেছনে যান"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]">
          <ChevronLeft size={20} />
        </button>
        <h2 className="flex-1 text-center text-xl font-bold sm:text-2xl">{title}</h2>
        <span className="w-9" aria-hidden />
      </div>
      <SearchBanner query={searchQuery} count={questions.length} />
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      {topics.length > 0 && (
        <div className="mt-5 flex flex-wrap justify-center gap-2" role="tablist" aria-label="টপিক">
          <button type="button" role="tab" aria-selected={topic === ""} onClick={() => setTopic("")}
            className={`rounded-full px-4 py-1.5 font-medium ${topic === "" ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            সব ({bn(all.length)})
          </button>
          {topics.map((t) => (
            <button key={t.name} type="button" role="tab" aria-selected={topic === t.name}
              onClick={() => setTopic(topic === t.name ? "" : t.name)}
              className={`rounded-full px-4 py-1.5 font-medium ${topic === t.name ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              {t.name} ({bn(t.count)})
            </button>
          ))}
        </div>
      )}
      <div className="mx-auto mt-5 max-w-3xl">
        <p className="text-sm font-medium text-[var(--dim)]">প্রশ্নের উৎস (এই বিষয়ের প্রসঙ্গ অনুযায়ী)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" aria-pressed={sourceChip === ""} onClick={() => setSourceChip("")}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${sourceChip === "" ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            সব উৎস
          </button>
          {sourceOptions.map((o) => (
            <button key={o.name} type="button" aria-pressed={sourceChip === o.name}
              onClick={() => setSourceChip(sourceChip === o.name ? "" : o.name)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${sourceChip === o.name ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              {o.name} ({bn(o.count)}টি)
            </button>
          ))}
          <span className="ml-auto self-center text-sm text-[var(--dim)]">{bn(questions.length)}টি CQ</span>
        </div>
        {data.isPending ? (
          <AppSkeleton />
        ) : questions.length === 0 ? (
          <Card className="mt-4 text-center">
            <p className="font-bold">এই বিষয়ে এখনো CQ নেই</p>
            <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্যানেল থেকে সৃজনশীল প্রশ্ন যোগ করলেই এখানে দেখা যাবে।</p>
          </Card>
        ) : (
          <div className="mt-4 space-y-4">
            {questions.map((q, i) => (
              <CqCard key={q.id} q={q} token={token} saved={savedSet.has(q.id)} indexLabel={bn(i + 1)} onPremium={onPremium} bookMode={bookMode} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterSelect({ label, value, options, onChange, allLabel }: {
  label: string; value: string; options: { value: string; label: string }[];
  onChange: (v: string) => void; allLabel: string;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <select aria-label={label} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function PoolPage({ token, user, ctx, onBack, goPractice, searchQuery = "" }: {
  token: string; user: User; ctx: PoolCtx; onBack: () => void; searchQuery?: string;
  goPractice: (f: Partial<Filters>, title?: string) => void;
}) {
  const [bookMode, setBookMode] = useState(false);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(50);
  const data = useQuery({
    queryKey: ["pool", token, ctx],
    queryFn: () => api.poolQuestions({
      token, kind: ctx.kind, refId: ctx.refId,
      sources: ctx.sources, subjects: ctx.subjects, chapters: ctx.chapters,
      topics: ctx.topics, subtopics: ctx.subtopics,
      exerciseType: ctx.exerciseType, author: ctx.author, track: ctx.track,
      year: ctx.year, difficulty: ctx.difficulty,
      subject: ctx.subject, limit: 600,
    }),
  });
  const d = data.data;
  const all = d?.questions ?? [];
  const questions = all.filter((q) =>
    (!subject || q.subject === subject) &&
    (!chapter || q.chapter === chapter) &&
    (!topic || q.topic === topic) &&
    (!subtopic || q.subtopic === subtopic) &&
    matchesQuestionSearch(q, searchQuery) &&
    (year === null || q.year === year));
  const tax = d?.topicCounts ?? [];
  const sumTax = (rows: typeof tax, key: "subject" | "chapter" | "topic" | "subtopic") => {
    const map = new Map<string, number>();
    for (const r of rows) if (r[key]) map.set(r[key], (map.get(r[key]) ?? 0) + r.count);
    return [...map.entries()].map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "bn"));
  };
  const subjectItems = sumTax(tax, "subject");
  const chapterItems = sumTax(tax.filter((r) => !subject || r.subject === subject), "chapter");
  const topicItems = sumTax(tax.filter((r) =>
    (!subject || r.subject === subject) && (!chapter || r.chapter === chapter)), "topic");
  const subtopicItems = topic ? sumTax(tax.filter((r) =>
    r.topic === topic && (!subject || r.subject === subject) && (!chapter || r.chapter === chapter)), "subtopic") : [];
  const shown = questions.slice(0, visibleCount);
  const savedSet = new Set(d?.savedIds ?? []);
  const chipCls = (active: boolean) =>
    `rounded-full px-4 py-1.5 font-medium ${active ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`;

  return (
    <div className="py-6">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="পেছনে যান"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold sm:text-2xl">{d?.title || ctx.title || "পরীক্ষার প্রশ্ন"}</h2>
          <p className="text-sm text-[var(--dim)]">
            {d
              ? `পরীক্ষায় ${bn(d.examQuestionCount)}টি প্রশ্ন আসবে · এই পুলে মোট ${bn(d.total)}টি প্রশ্ন আছে`
              : "প্রশ্ন লোড হচ্ছে…"}
          </p>
        </div>
      </div>

      <SearchBanner query={searchQuery} count={questions.length} />
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      {d && (
        <div className="mx-auto mt-3 max-w-3xl space-y-3">
          <div className="sticky top-[6.75rem] sm:top-14 z-20 -mx-1 space-y-1.5 bg-[var(--bg)]/97 px-1 py-2 backdrop-blur">
          <SelectionBreadcrumb parts={[subject, chapter, topic, subtopic]} />
          {subjectItems.length > 1 && (
            <ArrowChips label="বিষয়" items={subjectItems} value={subject}
              allLabel="সব বিষয়" allCount={d.total}
              onChange={(v) => { setSubject(v); setChapter(""); setTopic(""); setSubtopic(""); setVisibleCount(50); }} />
          )}
          <ArrowChips label="অধ্যায়" items={chapterItems} value={chapter}
            allLabel="সব অধ্যায়"
            onChange={(v) => { setChapter(v); setTopic(""); setSubtopic(""); setVisibleCount(50); }} />
          <ArrowChips label="টপিক" items={topicItems} value={topic}
            allLabel="সব টপিক"
            onChange={(v) => { setTopic(v); setSubtopic(""); setVisibleCount(50); }} />
          {topic && (
            <ArrowChips label="সাবটপিক" items={subtopicItems} value={subtopic}
              allLabel="সব সাবটপিক"
              onChange={(v) => { setSubtopic(v); setVisibleCount(50); }} />
          )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {d.yearCounts.length > 0 && (
              <>
                <span className="text-sm font-bold">সাল:</span>
                <button type="button" aria-pressed={year === null} onClick={() => setYear(null)} className={chipCls(year === null)}>সব সাল</button>
                {[...d.yearCounts].sort((a, b) => b.value - a.value).map(({ value: y, count }) => (
                  <button key={y} type="button" aria-pressed={year === y}
                    onClick={() => setYear(year === y ? null : y)} className={chipCls(year === y)}>
                    {bn(y)} ({bn(count)}টি)
                  </button>
                ))}
              </>
            )}
            {d.sourceCounts.map(({ value: name, count }) => (
              <span key={name} className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-300">
                উৎস: {name} ({bn(count)}টি)
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">{bn(questions.length)}টি প্রশ্ন দেখাচ্ছে</span>
            <button type="button"
              onClick={() => goPractice(
                { subject, source: d.sourceCounts[0]?.value ?? "", year },
                `${d.title} — প্র্যাকটিস`,
              )}
              className="ml-auto flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
              <NotebookPen size={16} /> এই পুল প্র্যাকটিস করুন
            </button>
          </div>

          {questions.length === 0 ? (
            <Card className="text-center">
              <p className="font-bold">এই পুলে এখনো প্রশ্ন নেই</p>
              <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্রশ্ন যোগ করলেই এখানে দেখা যাবে।</p>
            </Card>
          ) : (
            <>
              <div className="space-y-4">
                {shown.map((q, i) => (
                  <QuestionCard key={q.id} q={q} token={token} canRecord={user.role === "student"}
                    saved={savedSet.has(q.id)} bookMode={bookMode} indexLabel={bn(i + 1)} />
                ))}
              </div>
              {visibleCount < questions.length && (
                <button type="button" onClick={() => setVisibleCount((n) => n + 50)}
                  className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 font-bold">
                  আরও প্রশ্ন দেখুন ({bn(questions.length - visibleCount)}টি বাকি)
                </button>
              )}
            </>
          )}
        </div>
      )}
      {data.isError && <p role="alert" className="py-12 text-center text-red-300">{errMsg(data.error)}</p>}
    </div>
  );
}

function PracticeList({ token, user, filters, setFilters, title, onBack, onExplanation }: {
  token: string; user: User; filters: Filters; setFilters: (f: Filters) => void; title: string; onBack: () => void;
  onExplanation: () => void;
}) {
  const [bookMode, setBookMode] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(50);
  const data = useQuery({
    queryKey: ["questions", token, filters, limit],
    queryFn: () => api.listQuestions({ token, ...filters, kind: "mcq", limit }),
  });
  const set = (patch: Partial<Filters>) => { setLimit(50); setFilters({ ...filters, ...patch }); };
  const facets = data.data?.facets;
  const questions = data.data?.questions ?? [];
  const total = data.data?.total ?? questions.length;
  const savedSet = new Set(data.data?.savedIds ?? []);
  const taxonomy = facets?.taxonomy ?? [];
  const sumBy = (rows: typeof taxonomy, key: "chapter" | "topic" | "subtopic") => {
    const map = new Map<string, number>();
    for (const r of rows) if (r[key]) map.set(r[key], (map.get(r[key]) ?? 0) + r.count);
    return [...map.entries()].map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "bn"));
  };
  const chapterOptions = sumBy(taxonomy, "chapter");
  const topicOptions = sumBy(
    taxonomy.filter((r) => !filters.chapter || r.chapter === filters.chapter), "topic");
  const subtopicOptions = filters.topic
    ? sumBy(taxonomy.filter((r) =>
        r.topic === filters.topic && (!filters.chapter || r.chapter === filters.chapter)), "subtopic")
    : [];
  const activeContext = [
    filters.track && (TRACK_BN[filters.track] ?? filters.track),
    filters.source, filters.subject, filters.chapter, filters.topic, filters.subtopic,
    filters.year ? bn(filters.year) : "",
  ].filter(Boolean) as string[];

  const filterSelects = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <FilterSelect label="ট্র্যাক" value={filters.track} allLabel="সব ট্র্যাক"
        options={TRACKS.map((t) => ({ value: t, label: `${TRACK_BN[t] ?? t} (${bn(countOf(facets?.trackCounts, t))}টি)` }))}
        onChange={(v) => set({ track: v })} />
      <FilterSelect label="বিষয়" value={filters.subject} allLabel="সব বিষয়"
        options={(facets?.subjects ?? []).map((x) => ({ value: x, label: `${x} (${bn(countOf(facets?.subjectCounts, x))}টি)` }))}
        onChange={(v) => set({ subject: v, chapter: "", topic: "", subtopic: "" })} />
      <FilterSelect label="উৎস (প্রসঙ্গ অনুযায়ী)" value={filters.source} allLabel="সব উৎস"
        options={(facets?.sources ?? []).map((x) => ({ value: x, label: `${x} (${bn(countOf(facets?.sourceCounts, x))}টি)` }))}
        onChange={(v) => set({ source: v })} />
      <FilterSelect label="অনুশীলনীর ধরন" value={filters.exerciseType} allLabel="সব ধরন"
        options={Object.entries(EXERCISE_BN).map(([value, label]) => ({ value, label }))}
        onChange={(v) => set({ exerciseType: v })} />
      <FilterSelect label="লেখক" value={filters.author} allLabel="সব লেখক"
        options={(facets?.authors ?? []).map((x) => ({ value: x, label: x }))} onChange={(v) => set({ author: v })} />
      <FilterSelect label="সাল" value={filters.year ? String(filters.year) : ""} allLabel="সব সাল"
        options={(facets?.years ?? []).map((y) => ({ value: String(y), label: `${bn(y)} (${bn(facets?.yearCounts.find((r) => r.value === y)?.count ?? 0)}টি)` }))}
        onChange={(v) => set({ year: v ? Number(v) : null })} />
      <FilterSelect label="কঠিনের মাত্রা" value={filters.difficulty} allLabel="সব মাত্রা"
        options={Object.entries(DIFF_BN).map(([value, label]) => ({ value, label }))}
        onChange={(v) => set({ difficulty: v })} />
    </div>
  );
  const taxonomyRows = (
    <div className="space-y-1.5">
      <ArrowChips label="অধ্যায়" items={chapterOptions} value={filters.chapter}
        allLabel="সব অধ্যায়" allCount={taxonomy.reduce((sum, r) => sum + r.count, 0)}
        onChange={(v) => set({ chapter: v, topic: "", subtopic: "" })} />
      <ArrowChips label="টপিক" items={topicOptions} value={filters.topic} allLabel="সব টপিক"
        onChange={(v) => set({ topic: v, subtopic: "" })} />
      {filters.topic && subtopicOptions.length > 0 && (
        <ArrowChips label="সাবটপিক" items={subtopicOptions} value={filters.subtopic} allLabel="সব সাবটপিক"
          onChange={(v) => set({ subtopic: v })} />
      )}
    </div>
  );

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onBack} aria-label="প্রশ্নব্যাংকে ফিরুন"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] hover:bg-[var(--active)]">
          <ChevronLeft size={19} />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold leading-tight">{title || "প্রশ্ন ব্যাংক — প্র্যাকটিস"}</h2>
          <p className="text-[13px] leading-tight text-[var(--dim)]">
            অপশনে ক্লিক করলেই উত্তর ও ব্যাখ্যা খুলবে{data.data ? ` · মোট ${bn(total)}টি প্রশ্ন` : ""}
          </p>
        </div>
        <span className="ml-auto flex shrink-0 gap-1.5">
          <button type="button" onClick={onExplanation}
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-bold hover:bg-[var(--active)]">
            <PlaySquare size={16} /> <span className="hidden sm:inline">ব্যাখ্যা ভিডিও</span><span className="sm:hidden">ভিডিও</span>
          </button>
        </span>
      </div>

      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      {/* Sticky compact bar: stays floating while scrolling questions,
          topic/subtopic/filter change from here via the drawer. */}
      <div className="sticky top-[6.75rem] sm:top-14 z-20 -mx-1 mt-2 bg-[var(--bg)]/97 px-1 py-2 backdrop-blur">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" aria-hidden />
            <input {...FIELDS.listQuestions.search} aria-label="প্রশ্ন খুঁজুন" value={filters.search}
              onChange={(e) => set({ search: e.target.value.slice(0, 200) })}
              placeholder="প্রশ্ন, টপিক বা অধ্যায় খুঁজুন…"
              className="h-9 w-full rounded-full border border-[var(--border)] bg-[var(--surface)] pl-9 pr-8 text-sm outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]" />
            {filters.search && (
              <button type="button" aria-label="খোঁজা মুছুন" onClick={() => set({ search: "" })}
                className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)]">
                <X size={15} />
              </button>
            )}
          </div>
          <button type="button" onClick={() => setShowFilters(true)} aria-haspopup="dialog"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 text-sm font-bold hover:bg-[var(--active)]">
            <SlidersHorizontal size={15} /> ফিল্টার
            {activeContext.length > 0 && (
              <span className="rounded-full bg-[var(--accent)] px-1.5 text-[11px] font-bold text-[var(--on-accent)]">{bn(activeContext.length)}</span>
            )}
          </button>
        </div>
        {activeContext.length > 0 && (
          <p className="no-scrollbar mt-1.5 flex gap-1 overflow-x-auto" aria-label="সক্রিয় প্রসঙ্গ">
            {activeContext.map((c) => (
              <span key={c} className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">{c}</span>
            ))}
            <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}
              className="shrink-0 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--dim)]">
              সব মুছুন
            </button>
          </p>
        )}
      </div>

      <div className="mt-1">{taxonomyRows}</div>
      {filters.topic && subtopicOptions.length === 0 && (
        <p className="mt-1 text-[13px] text-[var(--dim)]">এই টপিকে আলাদা সাবটপিক নেই — টপিকের সব প্রশ্নই নিচে।</p>
      )}

      {showFilters && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="ফিল্টার ও টপিক বাছুন">
          <button type="button" aria-label="ফিল্টার বন্ধ করুন" className="absolute inset-0 bg-black/60"
            onClick={() => setShowFilters(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[86vh] overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-4 pb-safe sm:inset-x-auto sm:right-0 sm:top-0 sm:h-full sm:max-h-none sm:w-[26rem] sm:rounded-none">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold">ফিল্টার ও টপিক</h3>
              <span className="text-sm text-[var(--dim)]">{data.data ? `${bn(total)}টি প্রশ্ন` : ""}</span>
              <button type="button" aria-label="ফিল্টার বন্ধ করুন" onClick={() => setShowFilters(false)}
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface2)]">
                <X size={17} />
              </button>
            </div>
            <div className="mt-3">
              <SelectionBreadcrumb parts={[filters.subject, filters.chapter, filters.topic, filters.subtopic]} />
            </div>
            <div className="mt-3">{taxonomyRows}</div>
            <div className="mt-4">{filterSelects}</div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)}
                className="rounded-full bg-[var(--surface2)] px-5 py-2.5 font-bold">
                সব ফিল্টার মুছুন
              </button>
              <button type="button" onClick={() => setShowFilters(false)}
                className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]">
                প্রশ্ন দেখুন{data.data ? ` (${bn(total)}টি)` : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {data.isPending ? (
        <AppSkeleton label="প্রশ্ন লোড হচ্ছে" />
      ) : data.isError ? (
        <p role="alert" className="py-12 text-center text-red-300">{errMsg(data.error)}</p>
      ) : questions.length === 0 ? (
        <Card className="mt-4 text-center">
          <p className="font-bold">এই ফিল্টারে কোনো প্রশ্ন নেই</p>
          <p className="mt-1 text-sm text-[var(--dim)]">ফিল্টার বদলে আবার দেখুন, অথবা অ্যাডমিন প্যানেল থেকে নতুন প্রশ্ন যোগ করুন।</p>
        </Card>
      ) : (
        <>
          <div className="mt-4 space-y-4">
            {questions.map((q, i) => (
              <QuestionCard key={q.id} q={q} token={token} canRecord={user.role === "student"}
                saved={savedSet.has(q.id)} bookMode={bookMode} indexLabel={bn(i + 1)} />
            ))}
          </div>
          {questions.length < total && (
            <button type="button" onClick={() => setLimit((n) => Math.min(500, n + 50))}
              className="mt-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 font-bold">
              আরও প্রশ্ন দেখুন ({bn(total - questions.length)}টি বাকি)
            </button>
          )}
        </>
      )}
    </div>
  );
}

function PersonalSection({ token, kind, goPractice, go, searchQuery = "" }: {
  token: string; kind: "mistakes" | "examMistakes" | "saved";
  goPractice: () => void; go: (v: View) => void; searchQuery?: string;
}) {
  const [bookMode, setBookMode] = useState(false);
  const my = useMyData(token);
  const allItems = kind === "mistakes" ? (my.data?.mistakes ?? [])
    : kind === "examMistakes" ? (my.data?.examMistakes ?? [])
    : (my.data?.saved ?? []);
  const items = allItems.filter((q) => matchesQuestionSearch(q, searchQuery));
  const savedSet = new Set(my.data?.savedIds ?? []);
  const headings = {
    mistakes: ["প্র্যাকটিসে ভুলের খাতা", "প্র্যাকটিসে যেসব প্রশ্নে শেষবার ভুল করেছেন, সেগুলো এখানে জমা আছে। সঠিক করলেই খাতা থেকে সরে যাবে।"],
    examMistakes: ["পরীক্ষায় ভুলের খাতা", "পরীক্ষায় ভুল করা প্রশ্ন এখানে আলাদা জমা আছে (প্র্যাকটিসের ভুল থেকে আলাদা)। আবার প্র্যাকটিসে সঠিক করলেই খাতা থেকে সরে যাবে, ইতিহাস থাকবে।"],
    saved: ["সেভ করা প্রশ্ন", "সেভ বাটনে রাখা আপনার প্রশ্নগুলো।"],
  } as const;
  const [heading, sub] = headings[kind];
  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold">{heading}</h2>
          <p className="text-sm text-[var(--dim)]">{sub}</p>
        </div>
      </div>
      <SearchBanner query={searchQuery} count={items.length} />
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="ভুলের খাতার ধরন">
        {([["mistakes", "প্র্যাকটিসে ভুল"], ["examMistakes", "পরীক্ষায় ভুল"], ["saved", "সেভ করা"]] as [View, string][]).map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={kind === v} onClick={() => go(v)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${kind === v ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      {my.isPending ? (
        <AppSkeleton />
      ) : items.length === 0 ? (
        <Card className="mt-5 text-center">
          <p className="text-4xl" aria-hidden>{kind === "saved" ? "☆" : "🎉"}</p>
          <p className="mt-2 font-bold">
            {kind === "mistakes" ? "প্র্যাকটিসের ভুলের খাতা খালি!"
              : kind === "examMistakes" ? "পরীক্ষায় ভুলের খাতা খালি"
              : "এখনো কিছু সেভ করেননি"}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {kind === "mistakes" ? "প্র্যাকটিসে ভুল হলে প্রশ্ন এখানে জমবে।"
              : kind === "examMistakes" ? "পরীক্ষায় ভুল হলে প্রশ্ন এখানে জমবে। পরীক্ষা সেকশন থেকে পরীক্ষা দিন।"
              : "প্রশ্ন ব্যাংকে সেভ বাটনে ক্লিক করলেই এখানে আসবে।"}
          </p>
          <button type="button" onClick={goPractice} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
            প্রশ্ন ব্যাংকে যান
          </button>
        </Card>
      ) : (
        <div className="mt-5 space-y-4">
          {items.map((q, i) => (
            <QuestionCard key={q.id} q={q} token={token} canRecord saved={savedSet.has(q.id)} bookMode={bookMode} indexLabel={bn(i + 1)} />
          ))}
        </div>
      )}
    </div>
  );
}

type ExamCatalog = ApiResponse<typeof api, "examCatalog">;
type ExamTemplate = ExamCatalog["templates"][number];
type ExamSetItem = ExamCatalog["sets"][number];
type ModelTestItem = ExamCatalog["modelTests"][number];

interface ExamLaunch {
  kind: "set" | "template" | "model" | "custom" | "quick" | "boardSet";
  refId?: number | null;
  title?: string;
  subject?: string;
  questionCount?: number;
  minutes?: number;
  marksPerQuestion?: number;
  negativeMark?: number;
  feedback?: "end" | "instant";
  sources?: string[];
  subjects?: string[];
  chapters?: string[];
  topics?: string[];
  subtopics?: string[];
  year?: number | null;
  exerciseType?: string;
  author?: string;
  track?: string;
}

function fmtNum(n: number): string {
  return bn(Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
}
function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${bn(String(m).padStart(2, "0"))}:${bn(String(r).padStart(2, "0"))}`;
}
function fmtDuration(totalSec: number): string {
  if (totalSec < 60) return `${bn(totalSec)} সেকেন্ড`;
  const m = Math.floor(totalSec / 60);
  const r = totalSec % 60;
  return r ? `${bn(m)} মিনিট ${bn(r)} সেকেন্ড` : `${bn(m)} মিনিট`;
}
const EXAM_KIND_BN: Record<string, string> = {
  set: "সেট পরীক্ষা", template: "টেমপ্লেট পরীক্ষা", model: "মডেল টেস্ট",
  custom: "কাস্টম পরীক্ষা", quick: "Quick Practice", boardSet: "বোর্ড সেট",
};

interface StartSpec {
  title: string;
  kindLabel: string;
  launch: ExamLaunch;
  questionCount: number;
  poolSize: number;
  minutes: number;
  marksPerQuestion: number;
  negativeMark: number;
  participants?: number;
  isSample?: boolean;
  live?: boolean;
  scheduleLabel?: string;
  description?: string;
  readFilters?: Partial<Filters>;
  pool?: PoolCtx;
}

function ExamChips({ spec }: { spec: { questionCount: number; poolSize?: number; minutes: number; marksPerQuestion: number; negativeMark: number } }) {
  const actual = spec.poolSize != null ? Math.min(spec.questionCount, spec.poolSize) : spec.questionCount;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
      <span className="flex items-center gap-1"><Clock size={14} className="text-red-400" /> {bn(spec.minutes)} মিনিট</span>
      <span className="flex items-center gap-1"><FileText size={14} className="text-emerald-400" /> {bn(actual)}টি প্রশ্ন{spec.poolSize != null && spec.poolSize < spec.questionCount ? ` (লক্ষ্য ${bn(spec.questionCount)}টি, পুলে ${bn(spec.poolSize)}টি)` : ""}</span>
      <span className="flex items-center gap-1"><Trophy size={14} className="text-amber-400" /> প্রতি প্রশ্ন {fmtNum(spec.marksPerQuestion)} মার্ক · মোট {fmtNum(actual * spec.marksPerQuestion)}</span>
      <span className="flex items-center gap-1"><Flag size={14} className="text-orange-400" /> নেগেটিভ {spec.negativeMark > 0 ? `−${fmtNum(spec.negativeMark)}` : "নেই"}</span>
    </span>
  );
}

function ExamStartPanel({ token, spec, onLaunched, goPractice, onClose, openPool }: {
  token: string; spec: StartSpec;
  onLaunched: (attemptId: number, note: string) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  onClose: () => void;
  openPool: (ctx: PoolCtx) => void;
}) {
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  // Selecting an exam anywhere brings this start panel into view at once.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [spec.title]);
  const start = useMutation({
    mutationFn: () => api.startExam({
      token, kind: spec.launch.kind, refId: spec.launch.refId ?? null,
      title: spec.launch.title ?? spec.title, subject: spec.launch.subject ?? "",
      questionCount: spec.launch.questionCount ?? spec.questionCount,
      minutes: spec.launch.minutes ?? spec.minutes,
      marksPerQuestion: spec.launch.marksPerQuestion ?? spec.marksPerQuestion,
      negativeMark: spec.launch.negativeMark ?? spec.negativeMark,
      feedback: spec.launch.feedback ?? "end",
      sources: spec.launch.sources ?? [], subjects: spec.launch.subjects ?? [],
      chapters: spec.launch.chapters ?? [], topics: spec.launch.topics ?? [],
      subtopics: spec.launch.subtopics ?? [], year: spec.launch.year ?? null,
      exerciseType: spec.launch.exerciseType ?? "",
      author: spec.launch.author ?? "", track: spec.launch.track ?? "",
      dayKey: todayKey(),
    }),
    onSuccess: (r) => onLaunched(r.attempt.id, r.note),
    onError: (e) => setError(errMsg(e)),
  });
  const boardEnabled = spec.launch.kind === "model" || spec.launch.kind === "template" || spec.launch.kind === "set";
  const board = useQuery({
    queryKey: ["examLeaderboard", spec.launch.kind, spec.launch.refId, showAll ? 100 : 7],
    queryFn: () => api.examLeaderboard({
      token, kind: spec.launch.kind, refId: spec.launch.refId ?? null,
      title: spec.title, limit: showAll ? 100 : 7,
    }),
    enabled: boardEnabled,
  });
  const entries = board.data?.entries ?? [];
  return (
    <div ref={panelRef} className="grid scroll-mt-20 items-start gap-4 lg:grid-cols-[1fr_340px]">
      <Card className="!border-[var(--accent)]/60">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">{spec.kindLabel}</p>
            <h3 className="mt-0.5 text-xl font-bold">{spec.title}</h3>
            {spec.description && <p className="mt-1 text-sm text-[var(--dim)]">{spec.description}</p>}
            {spec.scheduleLabel && <p className="mt-1 text-sm text-[var(--dim)]">🗓 {spec.scheduleLabel}</p>}
          </div>
          {spec.live && <LiveBadge />}

          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)]">
            <X size={16} />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-center gap-6 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-4 sm:gap-10">
          <ExamChips spec={spec} />
        </div>
        {spec.participants != null && (
          <p className="mt-2 text-center text-sm text-[var(--dim)]">👥 এখন পর্যন্ত {bn(spec.participants)} জন এই পরীক্ষা দিয়েছে</p>
        )}
        {spec.poolSize < spec.questionCount && (
          <p className="mt-2 text-center text-sm text-amber-300">
            পুলে এখন {bn(spec.poolSize)}টি প্রশ্ন আছে — পরীক্ষায় {bn(spec.poolSize)}টিই আসবে। অ্যাডমিন প্রশ্ন যোগ করলে সংখ্যা বাড়বে।
          </p>
        )}
        <div className="mx-auto mt-4 grid max-w-xl gap-3">
          <button type="button" onClick={() => start.mutate()} disabled={start.isPending || spec.poolSize === 0}
            className="w-full rounded-2xl bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
            {start.isPending ? "পরীক্ষা তৈরি হচ্ছে…" : "পরীক্ষা শুরু করো"}
          </button>
          <button type="button"
            onClick={() => spec.pool
              ? openPool(spec.pool)
              : goPractice(spec.readFilters ?? {}, `${spec.title} — প্রশ্ন দেখো`)}
            className="w-full rounded-2xl border-2 border-[var(--accent)] py-4 text-lg font-bold text-[var(--accent)]">
            প্রশ্ন দেখো{spec.poolSize > 0 ? ` (পুলে ${bn(spec.poolSize)}টি)` : ""}
          </button>
        </div>
        {error && <p role="alert" className="mt-3 text-center text-sm text-red-300">{error}</p>}
        <p className="mt-4 text-center text-sm text-[var(--dim)]">
          টাইমার শেষ হলে অটো সাবমিট হবে। ভুল প্রশ্ন যাবে “পরীক্ষায় ভুলের খাতা”য়, আর XP যোগ হবে লিডারবোর্ডে।
        </p>
      </Card>

      <aside aria-label="পরীক্ষার লিডারবোর্ড">
        <Card>
          <div className="flex items-center gap-2">
            <Trophy size={19} className="text-amber-400" />
            <h4 className="font-bold">লিডারবোর্ড</h4>
            <span className="ml-auto rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">ফাইনাল লিডারবোর্ড</span>
          </div>
          {boardEnabled ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="text-xs text-[var(--dim)]">সর্বোচ্চ মার্কস</p>
                  <p className="mt-0.5 text-xl font-bold">
                    {board.data?.topScore != null
                      ? `${fmtNum(board.data.topScore)}${board.data.topTotalMarks != null ? `/${fmtNum(board.data.topTotalMarks)}` : ""}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="text-xs text-[var(--dim)]">অংশগ্রহণকারী</p>
                  <p className="mt-0.5 text-xl font-bold">{bn(board.data?.participants ?? spec.participants ?? 0)} জন</p>
                </div>
              </div>
              {board.isPending ? (
                <p className="mt-4 text-center text-sm text-[var(--dim)]">লিডারবোর্ড লোড হচ্ছে…</p>
              ) : entries.length === 0 ? (
                <p className="mt-4 text-center text-sm leading-relaxed text-[var(--dim)]">
                  এখনো কেউ এই পরীক্ষা শেষ করেনি।<br />প্রথম হয়ে লিডারবোর্ডের শীর্ষে উঠুন!
                </p>
              ) : (
                <>
                  <ul className={`mt-3 space-y-1.5 ${showAll ? "max-h-96 overflow-y-auto pr-1" : ""}`}>
                    {entries.map((e) => (
                      <li key={`${e.rank}-${e.name}`}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${e.isMe ? "bg-[var(--accent)]/15 font-bold" : "bg-[var(--surface2)]"}`}>
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold ${e.rank === 1 ? "bg-amber-500 text-black" : e.rank === 2 ? "bg-gray-300 text-black" : e.rank === 3 ? "bg-amber-700 text-white" : "bg-[var(--bg)]"}`}>
                          {bn(e.rank)}
                        </span>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-sm font-bold">
                          {e.name.slice(0, 1)}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{e.name}{e.isMe ? " (আপনি)" : ""}</span>
                        <span className="font-semibold">{fmtNum(e.score)}/{fmtNum(e.totalMarks)}</span>
                        <span className="hidden text-xs text-[var(--dim)] sm:block">{fmtDuration(e.timeTakenSec)}</span>
                      </li>
                    ))}
                  </ul>
                  {(board.data?.participants ?? 0) > 7 && (
                    <button type="button" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}
                      className="mt-3 w-full rounded-full border border-[var(--accent)] py-2.5 font-bold text-[var(--accent)]">
                      {showAll ? "কম দেখুন" : `সবাইকে দেখো (${bn(board.data?.participants ?? 0)} জন)`}
                    </button>
                  )}
                </>
              )}
              <p className="mt-3 text-xs text-[var(--dim)]">প্রতি ছাত্রের সেরা স্কোর ধরে র‍্যাংক তৈরি হয়; সমান স্কোরে কম সময় এগিয়ে থাকে।</p>
            </>
          ) : (
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--dim)]">
              <p>এই পরীক্ষায় অংশ নিলে স্কোর, রিভিউ ও ভুলের খাতা তৈরি হবে।</p>
              <p>মডেল টেস্ট, টেমপ্লেট ও সেট পরীক্ষায় সবার র‍্যাংকসহ ফাইনাল লিডারবোর্ড দেখা যায়।</p>
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}


// Question preview under the start panel: exactly as many questions as the
// exam is set for (100 set -> 100 questions below). Fixed sets show the
// exact paper; template/model/custom exams draw randomly from the pool, so
// the preview shows that many pool questions and says so honestly.
function ExamQuestionPreview({ token, user, poolCtx, questionCount, fixed }: {
  token: string; user: User; poolCtx: PoolCtx; questionCount: number; fixed: boolean;
}) {
  const [bookMode, setBookMode] = useState(false);
  const data = useQuery({
    queryKey: ["pool", token, poolCtx, "examPreview"],
    queryFn: () => api.poolQuestions({
      token, kind: poolCtx.kind, refId: poolCtx.refId,
      sources: poolCtx.sources, subjects: poolCtx.subjects, chapters: poolCtx.chapters,
      topics: poolCtx.topics, subtopics: poolCtx.subtopics,
      exerciseType: poolCtx.exerciseType, author: poolCtx.author, track: poolCtx.track,
      year: poolCtx.year, difficulty: poolCtx.difficulty,
      subject: poolCtx.subject, limit: 600,
    }),
  });
  const all = data.data?.questions ?? [];
  const actual = Math.min(questionCount, all.length);
  const preview = all.slice(0, actual);
  const savedSet = new Set(data.data?.savedIds ?? []);
  return (
    <section aria-label="পরীক্ষার প্রশ্ন প্রিভিউ" className="mx-auto mt-8 max-w-3xl">
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      <h3 className="text-xl font-bold">
        {data.isPending
          ? "প্রশ্ন লোড হচ্ছে…"
          : fixed
            ? `এই পরীক্ষার ${bn(actual)}টি প্রশ্ন — ঠিক এগুলোই আসবে`
            : `পরীক্ষায় ${bn(actual)}টি প্রশ্ন আসবে — নিচে সেই ${bn(actual)}টি প্রশ্নের প্রিভিউ`}
      </h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {fixed
          ? "নির্দিষ্ট সেট: প্রশ্নের ক্রমও ঠিক এমনই থাকবে। উত্তর দেখতে নিচের কোণার বই মোড (আই) বাটন চাপুন।"
          : `পুলে মোট ${bn(data.data?.total ?? all.length)}টি প্রশ্ন আছে; পরীক্ষায় পুল থেকে এলোমেলোভাবে ${bn(actual)}টি আসবে। উত্তর দেখতে নিচের কোণার বই মোড (আই) বাটন চাপুন।`}
      </p>
      {data.isError ? (
        <p role="alert" className="py-8 text-center text-red-300">{errMsg(data.error)}</p>
      ) : preview.length === 0 && !data.isPending ? (
        <Card className="mt-4 text-center">
          <p className="font-bold">এই পুলে এখনো প্রশ্ন নেই</p>
          <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্রশ্ন যোগ করলেই এখানে প্রিভিউ দেখা যাবে।</p>
        </Card>
      ) : (
        <div className="mt-4 space-y-4">
          {preview.map((q, i) => (
            <QuestionCard key={q.id} q={q} token={token} canRecord={user.role === "student"}
              saved={savedSet.has(q.id)} bookMode={bookMode} indexLabel={bn(i + 1)} />
          ))}
        </div>
      )}
    </section>
  );
}

function ExamStartPage({ token, user, spec, onBack, onLaunched, goPractice, openPool }: {
  token: string; user: User; spec: StartSpec; onBack: () => void;
  onLaunched: (attemptId: number, note: string) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openPool: (ctx: PoolCtx) => void;
}) {
  const poolCtx: PoolCtx = spec.pool ?? {
    ...EMPTY_POOL, title: spec.title, kind: "custom",
    sources: spec.launch.sources ?? [], subjects: spec.launch.subjects ?? [],
    chapters: spec.launch.chapters ?? [], exerciseType: spec.launch.exerciseType ?? "",
    author: spec.launch.author ?? "", track: spec.launch.track ?? "",
    subject: spec.launch.subject ?? "",
  };
  const fixed = spec.launch.kind === "set" || poolCtx.kind === "set";
  return (
    <div className="py-6">
      <button type="button" onClick={onBack} aria-label="পরীক্ষার তালিকায় ফিরুন"
        className="mb-4 flex h-9 items-center gap-1 rounded-full bg-[var(--surface2)] pl-2 pr-3.5 text-sm font-bold hover:bg-[var(--active)]">
        <ChevronLeft size={17} /> ব্যাক
      </button>
      <ExamStartPanel token={token} spec={spec} onLaunched={onLaunched}
        goPractice={goPractice} onClose={onBack} openPool={openPool} />
      <ExamQuestionPreview token={token} user={user} poolCtx={poolCtx}
        questionCount={spec.questionCount} fixed={fixed} />
    </div>
  );
}

// ---- Institution hierarchy (Medical standard, DU, BUET, ...): institution
// page -> MCQ / all years / subjects / topics -> 100-question set page ->
// পরীক্ষা দাও or প্রশ্ন দেখো. Counts are live from the question bank; a set
// targets 100 questions and honestly shows the current pool size.
function InstitutionPage({ token, user, inst, onBack, goPractice, openPool, onSelectExam }: {
  token: string; user: User; inst: Institution; onBack: () => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openPool: (ctx: PoolCtx) => void;
  onSelectExam: (spec: StartSpec) => void;
}) {
  const [step, setStep] = useState<"home" | "sets" | "topics" | "years" | "subjects">("home");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [search, setSearch] = useState("");
  void user; void openPool;
  const data = useQuery({
    queryKey: ["questions", token, "institution", inst.source],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, source: inst.source, kind: "mcq", limit: 1 }),
  });
  const catalog = useQuery({ queryKey: ["examCatalog", token], queryFn: () => api.examCatalog({ token }) });
  const facets = data.data?.facets;
  const total = data.data?.total ?? 0;
  const taxonomy = facets?.taxonomy ?? [];
  const subjectCounts = facets?.subjectCounts ?? [];
  const yearCounts = facets?.yearCounts ?? [];

  const chapterPools = (() => {
    const m = new Map<string, { subject: string; chapter: string; count: number }>();
    for (const t of taxonomy) {
      const key = `${t.subject}|${t.chapter}`;
      const cur = m.get(key) ?? { subject: t.subject, chapter: t.chapter, count: 0 };
      cur.count += t.count;
      m.set(key, cur);
    }
    return [...m.values()].sort((a, b) =>
      a.subject.localeCompare(b.subject, "bn") || b.count - a.count || a.chapter.localeCompare(b.chapter, "bn"));
  })();
  const topicPools = (() => {
    const m = new Map<string, { subject: string; chapter: string; topic: string; count: number }>();
    for (const t of taxonomy) {
      const key = `${t.subject}|${t.chapter}|${t.topic}`;
      const cur = m.get(key) ?? { subject: t.subject, chapter: t.chapter, topic: t.topic, count: 0 };
      cur.count += t.count;
      m.set(key, cur);
    }
    return [...m.values()].sort((a, b) =>
      a.subject.localeCompare(b.subject, "bn") || a.chapter.localeCompare(b.chapter, "bn") || b.count - a.count);
  })();
  const fixedSets = (catalog.data?.sets ?? []).filter((s) =>
    s.active && (s.board === inst.name || s.name.includes(inst.name) ||
      (s.board !== "" && inst.source.includes(s.board))));

  interface InstSet {
    key: string; title: string; subtitle: string; pool: number;
    spec: StartSpec;
  }
  const poolSpec = (title: string, pool: number, poolCtx: Partial<PoolCtx>, launch: Partial<ExamLaunch>): StartSpec => {
    const actual = Math.min(100, pool);
    return {
      title,
      kindLabel: `${inst.name} স্ট্যান্ডার্ড · ১০০ প্রশ্নের সেট`,
      launch: {
        kind: "custom", title, questionCount: 100,
        minutes: Math.max(10, Math.ceil(actual * 0.6)) || 60,
        marksPerQuestion: 1, negativeMark: 0.25, feedback: "end",
        sources: [inst.source], ...launch,
      },
      questionCount: 100, poolSize: pool,
      minutes: Math.max(10, Math.ceil(actual * 0.6)) || 60,
      marksPerQuestion: 1, negativeMark: 0.25,
      description: pool >= 100
        ? `${inst.source} পুল থেকে ১০০টি প্রশ্নের সেট।`
        : `${inst.source} পুলে এখন ${bn(pool)}টি প্রশ্ন আছে — সেটে সেগুলোই আসবে, প্রশ্ন বাড়লে ১০০ পূর্ণ হবে।`,
      pool: { ...EMPTY_POOL, title, kind: "custom", sources: [inst.source], ...poolCtx },
    };
  };
  const allSets: InstSet[] = [
    {
      key: "full", title: `${inst.name} স্ট্যান্ডার্ড — পূর্ণাঙ্গ সেট`,
      subtitle: `সব বিষয় মিলিয়ে · পুলে ${bn(total)}টি প্রশ্ন`, pool: total,
      spec: poolSpec(`${inst.name} স্ট্যান্ডার্ড — পূর্ণাঙ্গ ১০০ প্রশ্নের সেট`, total, {}, {}),
    },
    ...fixedSets.map((s): InstSet => ({
      key: `fixed-${s.id}`, title: s.name,
      subtitle: `নির্দিষ্ট সেট · ঠিক এই ${bn(s.questionCount)}টি প্রশ্নই আসবে${s.year ? ` · সাল ${bn(s.year)}` : ""}`,
      pool: s.questionCount,
      spec: {
        title: s.name, kindLabel: `${inst.name} · নির্দিষ্ট সেট`,
        launch: {
          kind: "set", refId: s.id, title: s.name, subject: s.subject,
          questionCount: s.questionCount, minutes: s.minutes,
          marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark, feedback: "end",
        },
        questionCount: s.questionCount, poolSize: s.questionCount, minutes: s.minutes,
        marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark,
        participants: s.participants, isSample: s.isSample,
        pool: { ...EMPTY_POOL, title: s.name, kind: "set", refId: s.id },
      },
    })),
    ...subjectCounts.map((sc): InstSet => ({
      key: `subject-${sc.value}`, title: `${sc.value} — ${inst.name} স্ট্যান্ডার্ড সেট`,
      subtitle: `${sc.value} বিষয়ের সব অধ্যায় · পুলে ${bn(sc.count)}টি প্রশ্ন`, pool: sc.count,
      spec: poolSpec(`${inst.name} স্ট্যান্ডার্ড — ${sc.value} ১০০ প্রশ্নের সেট`, sc.count,
        { subjects: [sc.value], subject: sc.value }, { subjects: [sc.value], subject: sc.value }),
    })),
    ...chapterPools.map((cp): InstSet => ({
      key: `chapter-${cp.subject}-${cp.chapter}`,
      title: `${cp.chapter} — অধ্যায়ভিত্তিক সেট`,
      subtitle: `${cp.subject} · ${cp.chapter} · পুলে ${bn(cp.count)}টি প্রশ্ন`, pool: cp.count,
      spec: poolSpec(`${inst.name} স্ট্যান্ডার্ড — ${cp.subject} · ${cp.chapter} (১০০ প্রশ্নের সেট)`, cp.count,
        { subjects: [cp.subject], chapters: [cp.chapter], subject: cp.subject },
        { subjects: [cp.subject], chapters: [cp.chapter], subject: cp.subject }),
    })),
  ];
  const visibleSets = allSets.filter((x) =>
    (!subjectFilter || x.key === "full" || x.subtitle.includes(subjectFilter) || x.title.includes(subjectFilter)) &&
    (!search || (x.title + " " + x.subtitle).toLowerCase().includes(search.toLowerCase())));

  const cards = [
    { label: "MCQ সেট", sub: `${bn(allSets.length)}টি সেট · ১০০ প্রশ্নের সেটসহ`, bg: "linear-gradient(135deg,#a16207,#facc15)", fg: "#422006", glyph: "?", action: () => { setSubjectFilter(""); setStep("sets"); } },
    { label: "অধ্যায়ভিত্তিক প্রশ্ন", sub: `${bn(chapterPools.length)}টি অধ্যায় · প্রতি অধ্যায়ে ১০০ প্রশ্নের সেট`, bg: "linear-gradient(135deg,#166534,#22c55e)", fg: "#f0fdf4", glyph: "অ", action: () => { setSubjectFilter(""); setStep("sets"); } },
    { label: "টপিক ভিত্তিক প্রশ্ন", sub: `${bn(topicPools.length)}টি টপিক`, bg: "linear-gradient(135deg,#1d4ed8,#38bdf8)", fg: "#eff6ff", glyph: "ট", action: () => setStep("topics") },
    { label: "সব সালের প্রশ্ন", sub: yearCounts.length ? `${bn(yearCounts.length)}টি সালের প্রশ্ন` : "সাল অনুযায়ী সাজানো", bg: "linear-gradient(135deg,#991b1b,#ef4444)", fg: "#fef2f2", glyph: "স", action: () => setStep("years") },
    { label: "বিষয় ভিত্তিক", sub: `${bn(subjectCounts.length)}টি বিষয়`, bg: "linear-gradient(135deg,#7c3aed,#c4b5fd)", fg: "#2e1065", glyph: "বি", action: () => setStep("subjects") },
    { label: "সব প্রশ্ন প্র্যাকটিস", sub: `পুলের সব ${bn(total)}টি প্রশ্ন`, bg: "linear-gradient(135deg,#0f766e,#2dd4bf)", fg: "#042f2e", glyph: "✓", action: () => goPractice({ source: inst.source }, `${inst.name} স্ট্যান্ডার্ড — সব প্রশ্ন প্র্যাকটিস`) },
  ];

  const setCard = (x: InstSet) => (
    <button key={x.key} type="button" onClick={() => onSelectExam(x.spec)} aria-label={`সেট: ${x.title}`}
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
      <span className="block font-bold leading-snug">{x.title}</span>
      <span className="mt-1 block text-sm text-[var(--dim)]">{x.subtitle}</span>
      <span className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
        <span className="flex items-center gap-1"><Clock size={14} className="text-red-400" /> {bn(x.spec.minutes)} মিনিট</span>
        <span className="flex items-center gap-1"><FileText size={14} className="text-emerald-400" />
          {x.pool >= 100 ? "১০০ টি প্রশ্ন" : `${bn(x.pool)} টি প্রশ্ন (লক্ষ্য ১০০)`}</span>
        <span className="flex items-center gap-1"><Trophy size={14} className="text-amber-400" /> মোট {bn(Math.min(x.spec.questionCount, x.pool))} মার্কস</span>
        <span className="flex items-center gap-1"><Flag size={14} className="text-orange-400" /> নেগেটিভ −{fmtNum(x.spec.negativeMark)}</span>
      </span>
      <span className="mt-3 inline-block rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">
        পরীক্ষা দাও / প্রশ্ন দেখো →
      </span>
    </button>
  );

  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">প্রতিষ্ঠান ভিত্তিক</button>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{inst.name} স্ট্যান্ডার্ড</span>
        {step !== "home" && (
          <>
            <span aria-hidden> › </span>
            <span className="text-[var(--text)]">
              {step === "sets" ? (subjectFilter ? `${subjectFilter} সেট` : "MCQ সেট")
                : step === "topics" ? "টপিক ভিত্তিক প্রশ্ন"
                : step === "years" ? "সব সালের প্রশ্ন" : "বিষয় ভিত্তিক"}
            </span>
          </>
        )}
      </nav>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={step === "home" ? onBack : () => setStep("home")} aria-label="পেছনে যান"
          className="flex items-center gap-2 text-xl font-bold">
          <ChevronLeft size={22} /> {inst.name} স্ট্যান্ডার্ড
        </button>
        <span className="flex h-11 w-11 items-center justify-center rounded-full text-base font-bold"
          style={{ background: inst.bg, color: inst.fg }} aria-hidden>{inst.initial}</span>
        {data.data && (
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-300">
            পুলে {bn(total)}টি প্রশ্ন · {bn(subjectCounts.length)}টি বিষয় · {bn(chapterPools.length)}টি অধ্যায়
          </span>
        )}
      </div>

      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">{inst.name} স্ট্যান্ডার্ড লোড হচ্ছে…</p>
        : data.isError ? <p role="alert" className="py-16 text-center text-red-300">{errMsg(data.error)}</p>
        : total === 0 ? (
          <Card className="mt-6 text-center">
            <p className="font-bold">{inst.name} স্ট্যান্ডার্ডের প্রশ্ন এখনো যোগ হয়নি</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              অ্যাডমিন প্যানেল থেকে “{inst.source}” উৎস ট্যাগ দিয়ে প্রশ্ন যোগ বা JSON আপলোড করলেই
              এখানে অধ্যায়ভিত্তিক ১০০ প্রশ্নের সেট, সব সাল আর টপিক ভিত্তিক প্রশ্ন নিজে থেকেই সাজিয়ে যাবে।
            </p>
          </Card>
        ) : step === "home" ? (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {cards.map((c) => (
                <button key={c.label} type="button" onClick={c.action} aria-label={`${inst.name} স্ট্যান্ডার্ড ${c.label}`}
                  className="relative min-h-40 overflow-hidden rounded-3xl p-5 text-left shadow-sm transition-transform hover:scale-[1.01]"
                  style={{ background: c.bg, color: c.fg }}>
                  <span className="block text-xl font-bold leading-snug sm:text-2xl">{c.label}</span>
                  <span className="mt-1.5 block text-sm opacity-90">{c.sub}</span>
                  <span aria-hidden className="absolute -bottom-3 right-3 text-7xl font-bold opacity-30">{c.glyph}</span>
                </button>
              ))}
            </div>
            <h3 className="mt-8 text-lg font-bold">জনপ্রিয় সেট</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allSets.slice(0, 6).map(setCard)}
            </div>
          </>
        ) : step === "sets" ? (
          <>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="বিষয় বেছে নিন">
                <button type="button" role="tab" aria-selected={subjectFilter === ""} onClick={() => setSubjectFilter("")}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold ${subjectFilter === "" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                  সব বিষয়
                </button>
                {subjectCounts.map((sc) => (
                  <button key={sc.value} type="button" role="tab" aria-selected={subjectFilter === sc.value}
                    onClick={() => setSubjectFilter(sc.value)}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold ${subjectFilter === sc.value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                    {sc.value} ({bn(sc.count)})
                  </button>
                ))}
              </div>
              <SearchBox className="ml-auto w-full sm:w-80" value={search} onChange={setSearch}
                label="সেট খুঁজুন" placeholder="সেট, অধ্যায় বা বিষয় খুঁজুন…" />
            </div>
            <p className="mt-3 text-sm text-[var(--dim)]">
              {bn(visibleSets.length)}টি সেট — সেটে ক্লিক করলে পরীক্ষার পেজ আসবে, সেখান থেকে
              “পরীক্ষা শুরু করো” অথবা “প্রশ্ন দেখো” বেছে নিতে পারবেন। নিচে সেটের প্রশ্নের প্রিভিউও থাকবে।
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSets.map(setCard)}
            </div>
            {visibleSets.length === 0 && <p className="py-10 text-center text-[var(--dim)]">এই খোঁজে কোনো সেট পাওয়া যায়নি।</p>}
          </>
        ) : step === "topics" ? (
          <div className="mt-5 space-y-6">
            {subjectCounts.map((sc) => {
              const topics = topicPools.filter((t) => t.subject === sc.value);
              if (topics.length === 0) return null;
              return (
                <section key={sc.value} aria-label={`${sc.value} টপিক`}>
                  <h3 className="font-bold">{sc.value} <span className="text-sm font-medium text-[var(--dim)]">· {bn(sc.count)}টি প্রশ্ন</span></h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {topics.map((t) => (
                      <div key={`${t.chapter}-${t.topic}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                        <button type="button" aria-label={`টপিক সেট: ${t.topic}`}
                          onClick={() => onSelectExam(poolSpec(
                            `${inst.name} স্ট্যান্ডার্ড — ${t.subject} · ${t.topic} (১০০ প্রশ্নের সেট)`, t.count,
                            { subjects: [t.subject], chapters: [t.chapter], topics: [t.topic], subject: t.subject },
                            { subjects: [t.subject], chapters: [t.chapter], topics: [t.topic], subject: t.subject }))}
                          className="block w-full text-left">
                          <span className="block font-bold leading-snug">{t.topic}</span>
                          <span className="mt-0.5 block text-sm text-[var(--dim)]">{t.chapter} · {bn(t.count)}টি প্রশ্ন</span>
                        </button>
                        <button type="button"
                          onClick={() => goPractice(
                            { source: inst.source, subject: t.subject, chapter: t.chapter, topic: t.topic },
                            `${inst.name} স্ট্যান্ডার্ড — ${t.topic} প্র্যাকটিস`)}
                          aria-label={`টপিক প্র্যাকটিস: ${t.topic}`}
                          className="mt-2.5 rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                          টপিক প্র্যাকটিস →
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : step === "years" ? (
          <div className="mt-5">
            {yearCounts.length === 0 ? (
              <Card className="text-center">
                <p className="font-bold">সাল ট্যাগ করা প্রশ্ন এখনো নেই</p>
                <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্রশ্নে সাল বসালে এখানে সাল অনুযায়ী সেট সাজিয়ে যাবে।</p>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {yearCounts.map((yc) => (
                  <div key={yc.value} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <button type="button" aria-label={`${inst.name} ${bn(yc.value)} সালের সেট`}
                      onClick={() => onSelectExam(poolSpec(
                        `${inst.name} স্ট্যান্ডার্ড — ${bn(yc.value)} সালের প্রশ্ন (১০০ প্রশ্নের সেট)`, yc.count,
                        { year: yc.value }, { year: yc.value }))}
                      className="block w-full text-left">
                      <span className="block text-lg font-bold">{inst.name} {bn(yc.value)}</span>
                      <span className="mt-0.5 block text-sm text-[var(--dim)]">{bn(yc.count)}টি প্রশ্ন · পরীক্ষা দাও / প্রশ্ন দেখো →</span>
                    </button>
                    <button type="button"
                      onClick={() => goPractice({ source: inst.source, year: yc.value },
                        `${inst.name} স্ট্যান্ডার্ড — ${bn(yc.value)} সালের প্রশ্ন প্র্যাকটিস`)}
                      aria-label={`${bn(yc.value)} সালের প্রশ্ন প্র্যাকটিস`}
                      className="mt-2.5 rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                      প্র্যাকটিস →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {subjectCounts.map((sc) => {
              const style = subjectStyle(sc.value);
              const chapters = chapterPools.filter((c) => c.subject === sc.value).length;
              return (
                <button key={sc.value} type="button"
                  onClick={() => { setSubjectFilter(sc.value); setStep("sets"); }}
                  aria-label={`${inst.name} স্ট্যান্ডার্ড ${sc.value} সেট`}
                  className="relative min-h-40 overflow-hidden rounded-3xl p-5 text-left shadow-sm transition-transform hover:scale-[1.01]"
                  style={{ background: style.bg, color: style.fg }}>
                  <span className="block text-xl font-bold leading-snug">{sc.value}</span>
                  <span className="mt-1 block text-sm opacity-90">{bn(chapters)}টি অধ্যায়</span>
                  <span className="mt-2 inline-block rounded-full bg-black/30 px-2.5 py-0.5 text-xs font-semibold text-white">
                    {bn(sc.count)}টি প্রশ্ন
                  </span>
                  <span aria-hidden className="absolute -bottom-4 right-2 text-7xl font-bold opacity-30">{style.glyph}</span>
                </button>
              );
            })}
          </div>
        )}
    </div>
  );
}

function ExamSection({ token, initialName, go, goPractice, onLaunched, openResult, openPool, searchQuery = "", onSelectExam }: {
  token: string; initialName: string; go: (v: View) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  onLaunched: (attemptId: number, note: string) => void;
  openResult: (attemptId: number) => void;
  openPool: (ctx: PoolCtx) => void;
  searchQuery?: string;
  onSelectExam: (spec: StartSpec) => void;
}) {
  const catalog = useQuery({ queryKey: ["examCatalog", token], queryFn: () => api.examCatalog({ token }) });
  const [tab, setTab] = useState<"model" | "template" | "set" | "custom" | "quick">("model");
  const [selected, setSelected] = useState<StartSpec | null>(null);
  const [setSearch, setSetSearch] = useState("");
  const d = catalog.data;

  useEffect(() => {
    if (!initialName || !d) return;
    const key = initialName.replace(/মডেল টেস্ট/g, "").trim();
    const model = d.modelTests.find((m) => m.name === initialName)
      ?? d.modelTests.find((m) => m.name.includes(key.split(" ")[0] ?? "") || initialName.includes(m.name.split(" ")[0] ?? "___"));
    if (model && (model.name === initialName || !d.templates.some((t) => t.name === initialName))) {
      setTab("model");
      setSelected(modelSpec(model));
      return;
    }
    const template = d.templates.find((t) => t.name === initialName);
    if (template) {
      setTab("template");
      setSelected(templateSpec(template));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialName, Boolean(d)]);

  function templateSpec(t: ExamTemplate): StartSpec {
    return {
      title: t.name, kindLabel: "টেমপ্লেট পরীক্ষা",
      launch: { kind: "template", refId: t.id },
      questionCount: t.questionCount, poolSize: t.poolSize, minutes: t.minutes,
      marksPerQuestion: t.marksPerQuestion, negativeMark: t.negativeMark,
      participants: t.participants, isSample: t.isSample, description: t.description,
      pool: {
        ...EMPTY_POOL, title: t.name, kind: "template", refId: t.id,
        sources: t.poolSources, subjects: t.poolSubjects, chapters: t.poolChapters,
        exerciseType: t.exerciseType, author: t.author, track: t.track,
      },
    };
  }
  function setSpec(s: ExamSetItem): StartSpec {
    return {
      title: s.name, kindLabel: "সেট পরীক্ষা",
      launch: { kind: "set", refId: s.id },
      questionCount: s.questionCount, poolSize: s.questionCount, minutes: s.minutes,
      marksPerQuestion: s.marksPerQuestion, negativeMark: s.negativeMark,
      participants: s.participants, isSample: s.isSample,
      description: [s.board, s.year ? bn(s.year) : "", s.subject].filter(Boolean).join(" · "),
      pool: { ...EMPTY_POOL, title: s.name, kind: "set", refId: s.id },
    };
  }
  function modelSpec(m: ModelTestItem): StartSpec {
    return {
      title: m.name, kindLabel: m.cadence === "daily" ? "ডেইলি মডেল টেস্ট" : "উইকলি মডেল টেস্ট",
      launch: { kind: "model", refId: m.id },
      questionCount: m.questionCount, poolSize: m.poolSize, minutes: m.minutes,
      marksPerQuestion: m.marksPerQuestion, negativeMark: m.negativeMark,
      participants: m.participants, isSample: m.isSample, live: m.live,
      scheduleLabel: m.scheduleLabel,
      description: m.myBestScore != null ? `আপনার সেরা স্কোর: ${fmtNum(m.myBestScore)}` : undefined,
      pool: { ...EMPTY_POOL, title: m.name, kind: "model", refId: m.id },
    };
  }

  const tabs = [
    ["model", "মডেল টেস্ট"], ["template", "টেমপ্লেট পরীক্ষা"], ["set", "সেট পরীক্ষা"],
    ["custom", "কাস্টম পরীক্ষা"], ["quick", "Quick Practice"],
  ] as const;
  const sets = (d?.sets ?? []).filter((s) => !setSearch || s.name.toLowerCase().includes(setSearch.toLowerCase()));
  const examNeedle = searchQuery.trim().toLowerCase();
  const searchModels = examNeedle ? (d?.modelTests ?? []).filter((m) => m.name.toLowerCase().includes(examNeedle)) : [];
  const searchTemplates = examNeedle ? (d?.templates ?? []).filter((t) => t.name.toLowerCase().includes(examNeedle)) : [];
  const searchSets = examNeedle ? (d?.sets ?? []).filter((x) => x.name.toLowerCase().includes(examNeedle)) : [];

  return (
    <div className="py-6">
      <h2 className="text-2xl font-bold">পরীক্ষা</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        মডেল টেস্ট, টেমপ্লেট, বোর্ড সেট, কাস্টম আর Quick Practice — টাইমার, নেগেটিভ মার্কিং, রেজাল্ট, রিভিউ ও র‍্যাংকসহ।
        পরীক্ষায় ভুল প্রশ্ন আলাদা “পরীক্ষায় ভুলের খাতা”য় জমবে।
      </p>

      {d?.inProgress && (
        <Card className="mt-4 !border-amber-500/60">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300"><Timer size={22} /></span>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold">অসমাপ্ত পরীক্ষা: {d.inProgress.title}</h3>
              <p className="text-sm text-[var(--dim)]">
                {bn(d.inProgress.answeredCount)}/{bn(d.inProgress.questionCount)}টি উত্তর দেওয়া · {bn(d.inProgress.minutes)} মিনিটের পরীক্ষা · শুরু {new Date(d.inProgress.startedAt).toLocaleString("bn-BD")}
              </p>
            </div>
            <button type="button" onClick={() => onLaunched(d.inProgress?.id ?? 0, "")}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
              পরীক্ষা চালিয়ে যান
            </button>
          </div>
        </Card>
      )}

      {selected && (
        <div className="mt-4">
          <ExamStartPanel token={token} spec={selected} onLaunched={onLaunched} goPractice={goPractice} onClose={() => setSelected(null)} openPool={openPool} />
        </div>
      )}

      {examNeedle && (
        <section aria-label="পরীক্ষা খোঁজার ফলাফল" className="mt-5">
          <h3 className="font-bold">“{searchQuery}” — {bn(searchModels.length + searchTemplates.length + searchSets.length)}টি পরীক্ষা পাওয়া গেছে</h3>
          {searchModels.length + searchTemplates.length + searchSets.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--dim)]">এই নামে কোনো পরীক্ষা নেই। অন্য নাম দিয়ে খুঁজুন, অথবা উপরের সার্চে ✕ চাপুন।</p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {searchModels.map((m) => (
                <button key={`m-${m.id}`} type="button" onClick={() => onSelectExam(modelSpec(m))} aria-label={m.name}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{m.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">মডেল টেস্ট · {bn(Math.min(m.questionCount, m.poolSize))}টি প্রশ্ন · {bn(m.minutes)} মিনিট</span>
                </button>
              ))}
              {searchTemplates.map((t) => (
                <button key={`t-${t.id}`} type="button" onClick={() => onSelectExam(templateSpec(t))} aria-label={t.name}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{t.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">টেমপ্লেট পরীক্ষা · {bn(Math.min(t.questionCount, t.poolSize))}টি প্রশ্ন · {bn(t.minutes)} মিনিট</span>
                </button>
              ))}
              {searchSets.map((x) => (
                <button key={`s-${x.id}`} type="button" onClick={() => onSelectExam(setSpec(x))} aria-label={`সেট: ${x.name}`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{x.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">সেট পরীক্ষা · {bn(x.questionCount)}টি প্রশ্ন · {bn(x.minutes)} মিনিট</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="পরীক্ষার ধরন">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            onClick={() => { setTab(key); setSelected(null); }}
            className={`whitespace-nowrap rounded-full px-5 py-2 font-semibold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>



      {catalog.isPending ? <AppSkeleton />
        : catalog.isError ? <p role="alert" className="py-12 text-center text-red-300">{errMsg(catalog.error)}</p>
        : d && (
          <>
            {tab === "model" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {d.modelTests.map((m) => (
                  <button key={m.id} type="button" onClick={() => onSelectExam(modelSpec(m))} aria-label={m.name}
                    className="relative rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left hover:border-[var(--accent)]">
                    {m.live ? (
                      <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden /> Live
                      </span>
                    ) : (
                      <span className="absolute right-3 top-3 rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">আসন্ন</span>
                    )}
                    <span className="block pr-16 text-lg font-bold leading-snug">{m.name}</span>
                    <span className="mt-1 block text-sm text-[var(--dim)]">
                      {m.cadence === "daily" ? "ডেইলি" : "উইকলি"} · {m.scheduleLabel}
                    </span>
                    <span className="mt-3 block"><ExamChips spec={m} /></span>
                    <span className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-[var(--surface2)] px-2.5 py-1">👥 {bn(m.participants)} জন দিয়েছে</span>
                      {m.myBestScore != null && <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">আপনার সেরা {fmtNum(m.myBestScore)}</span>}
                      {m.isSample && <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-300">নমুনা</span>}
                    </span>
                  </button>
                ))}
                {d.modelTests.length === 0 && <p className="text-[var(--dim)]">এখনো মডেল টেস্ট নেই। অ্যাডমিন প্যানেল থেকে যোগ করা যাবে।</p>}
              </div>
            )}

            {tab === "template" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {d.templates.map((t) => (
                  <Card key={t.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold">{t.name}</h3>
                      {t.isSample && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">নমুনা</span>}
                      <span className="ml-auto text-sm text-[var(--dim)]">👥 {bn(t.participants)} জন</span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--dim)]">{t.description}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      পুল: {[t.poolSources.join(", "), t.poolSubjects.join(", "), t.poolChapters.join(", "),
                        t.exerciseType ? EXERCISE_BN[t.exerciseType] : "", t.author, t.track ? TRACK_BN[t.track] ?? t.track : ""]
                        .filter(Boolean).join(" · ") || "সব প্রশ্ন"} — এখন {bn(t.poolSize)}টি প্রশ্ন
                    </p>
                    <div className="mt-3"><ExamChips spec={t} /></div>
                    <button type="button" onClick={() => onSelectExam(templateSpec(t))} aria-label={`${t.name} পরীক্ষা`}
                      className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                      পরীক্ষা দিন
                    </button>
                  </Card>
                ))}
              </div>
            )}

            {tab === "set" && (
              <div className="mt-4">
                <SearchBox className="max-w-md" value={setSearch} onChange={setSetSearch}
                  label="সেট খুঁজুন" placeholder="সেট খুঁজুন…" />
                <p className="mt-3 text-sm text-[var(--dim)]">
                  নির্দিষ্ট প্রশ্নের সেট — প্রশ্নের ক্রম ঠিক থাকবে। বিষয়ভিত্তিক বোর্ড সেটের পুরো তালিকা প্রশ্নব্যাংকের বিষয় → MCQ পেজেও আছে।
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sets.map((s) => (
                    <button key={s.id} type="button" onClick={() => onSelectExam(setSpec(s))} aria-label={`সেট: ${s.name}`}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                      <span className="block font-bold">{s.name}</span>
                      <span className="mt-2 block"><ExamChips spec={s} /></span>
                      <span className="mt-2 flex gap-2 text-xs">
                        <span className="rounded-full bg-[var(--surface2)] px-2.5 py-1">👥 {bn(s.participants)} জন দিয়েছে</span>
                        {s.isSample && <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-300">নমুনা সেট</span>}
                      </span>
                    </button>
                  ))}
                </div>
                {sets.length === 0 && <p className="py-10 text-center text-[var(--dim)]">কোনো সেট পাওয়া যায়নি।</p>}
                <button type="button" onClick={() => go("qbank")} className="mt-4 rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
                  প্রশ্নব্যাংকে বিষয়ভিত্তিক বোর্ড সেট দেখুন
                </button>
              </div>
            )}

            {tab === "custom" && (
              <MockWizard token={token} onLaunched={onLaunched} />
            )}
            {tab === "quick" && (
              <QuickFlow token={token} onLaunched={onLaunched} />
            )}

            {d.myAttempts.length > 0 && (
              <section className="mt-8" aria-label="আমার সাম্প্রতিক পরীক্ষা">
                <h3 className="text-lg font-bold">আমার সাম্প্রতিক পরীক্ষা</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {d.myAttempts.slice(0, 6).map((a) => (
                    <button key={a.id} type="button" onClick={() => openResult(a.id)} aria-label={`রেজাল্ট দেখুন: ${a.title}`}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-bold">{a.title}</span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">{EXAM_KIND_BN[a.kind] ?? a.kind}</span>
                      </span>
                      <span className="mt-1 block text-sm text-[var(--dim)]">
                        স্কোর <strong className="text-[var(--text)]">{fmtNum(a.score)}/{fmtNum(a.totalMarks)}</strong> · ✓{bn(a.correctCount)} ✗{bn(a.wrongCount)} বাদ {bn(a.skippedCount)}
                      </span>
                      <span className="mt-1 block text-xs text-[var(--dim)]">
                        {a.submittedAt ? new Date(a.submittedAt).toLocaleString("bn-BD") : ""} · রিভিউ দেখতে ক্লিক করুন
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
    </div>
  );
}

function ExamTake({ token, attemptId, note, onSubmitted, onExit }: {
  token: string; attemptId: number; note: string;
  onSubmitted: (attemptId: number) => void;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const data = useQuery({
    queryKey: ["examAttempt", token, attemptId],
    queryFn: () => api.getExamAttempt({ token, attemptId }),
  });
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [flags, setFlags] = useState<boolean[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [checked, setChecked] = useState<Record<number, { correct: boolean; correctIndex: number; explanation: string; videoId: string | null }>>({});
  const [reportFor, setReportFor] = useState<{ id: number; text: string } | null>(null);
  const [written, setWritten] = useState<Record<number, string>>({});
  const [revealedWritten, setRevealedWritten] = useState<Record<number, boolean>>({});
  const initRef = useRef(0);
  const submittedRef = useRef(false);
  const startRef = useRef(Date.now());
  const answerAtRef = useRef<Record<number, number>>({});
  const answersRef = useRef<(number | null)[]>([]);
  const flagsRef = useRef<boolean[]>([]);
  answersRef.current = answers;
  flagsRef.current = flags;

  const attempt = data.data?.attempt;
  const questions = data.data?.questions ?? [];

  useEffect(() => {
    if (!data.data) return;
    if (data.data.result) { onSubmitted(attemptId); return; }
    if (initRef.current !== attemptId) {
      initRef.current = attemptId;
      startRef.current = Date.now();
      setAnswers(data.data.answers.length ? data.data.answers : data.data.questions.map(() => null));
      setFlags(data.data.flags.length ? data.data.flags : data.data.questions.map(() => false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data, attemptId]);

  const save = useMutation({
    mutationFn: (payload: { answers: (number | null)[]; flags: boolean[] }) =>
      api.saveExamProgress({ token, attemptId, answers: payload.answers, flags: payload.flags }),
    onError: (e) => setError(errMsg(e)),
  });
  const submit = useMutation({
    mutationFn: () => {
      const now = Date.now();
      const questionTimesSec = questions.map((q, i) => {
        const at = answerAtRef.current[q.id];
        if (at) return Math.max(1, Math.round((at - startRef.current) / 1000));
        return answersRef.current[i] != null ? Math.max(1, Math.round((now - startRef.current) / 1000 / Math.max(1, questions.length))) : 0;
      });
      return api.submitExam({
        token, attemptId, answers: answersRef.current, flags: flagsRef.current,
        dayKey: todayKey(), questionTimesSec,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["examCatalog"] });
      queryClient.invalidateQueries({ queryKey: ["myData"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["reportCard"] });
      onSubmitted(attemptId);
    },
    onError: (e) => { submittedRef.current = false; setError(errMsg(e)); },
  });
  const doSubmit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    submit.mutate();
  };

  useEffect(() => {
    if (!attempt) return;
    const deadline = new Date(attempt.startedAt).getTime() + attempt.minutes * 60000;
    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) doSubmit();
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.startedAt, attempt?.minutes]);

  if (data.isPending) return <p className="py-16 text-center text-[var(--dim)]">পরীক্ষা লোড হচ্ছে…</p>;
  if (data.isError || !attempt) {
    return (
      <div className="py-16 text-center">
        <p role="alert" className="text-red-300">{data.isError ? errMsg(data.error) : "পরীক্ষাটি পাওয়া যায়নি।"}</p>
        <button type="button" onClick={onExit} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">পরীক্ষা সেকশনে ফিরুন</button>
      </div>
    );
  }

  const writtenMode = attempt.kind === "written" || attempt.kind === "mockcq";
  const answered = writtenMode
    ? questions.filter((q) => (written[q.id] ?? "").trim().length > 0).length
    : answers.filter((a) => a != null).length;
  const unanswered = questions.length - answered;
  const instant = attempt.feedback === "instant";

  const pick = (qi: number, idx: number) => {
    const q = questions[qi];
    if (!q) return;
    if (instant && checked[q.id]) return;
    if (!answerAtRef.current[q.id]) answerAtRef.current[q.id] = Date.now();
    const next = answers.map((a, i) => (i === qi ? idx : a));
    setAnswers(next);
    save.mutate({ answers: next, flags });
    if (instant) {
      api.checkExamAnswer({ token, attemptId, questionId: q.id, chosenIndex: idx })
        .then((r) => setChecked((prev) => ({ ...prev, [q.id]: r })))
        .catch((e: unknown) => setError(errMsg(e)));
    }
  };
  const toggleFlag = (qi: number) => {
    const next = flags.map((f, i) => (i === qi ? !f : f));
    setFlags(next);
    save.mutate({ answers, flags: next });
  };
  const jumpTo = (qi: number) => {
    document.getElementById(`exam-q-${qi}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="py-4">
      {/* Sticky exam bar: timer + progress always visible while scrolling */}
      <div className="sticky top-[64px] z-10 -mx-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/97 px-4 py-3 shadow-lg backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <h2 className="truncate text-xl font-bold">{attempt.title}</h2>
            <p className="text-sm text-[var(--dim)]">
              স্ক্রল করে সব প্রশ্নের উত্তর দিন · {bn(answered)}/{bn(questions.length)}টি দেওয়া হয়েছে
              {attempt.negativeMark > 0 ? ` · ভুলে −${fmtNum(attempt.negativeMark)}` : " · নেগেটিভ নেই"}
              {instant ? " · তাৎক্ষণিক ফলাফল" : ""}
            </p>
          </div>
          <span className={`flex items-center gap-2 rounded-full px-4 py-2 text-lg font-bold ${remaining != null && remaining <= 60 ? "bg-red-600 text-white" : "bg-[var(--surface2)]"}`}
            role="timer" aria-label="বাকি সময়">
            <Timer size={20} /> {remaining != null ? fmtClock(remaining) : "…"}
          </span>
          <button type="button" onClick={onExit} className="rounded-full border border-[var(--border)] px-4 py-2 font-semibold">
            পরে চালিয়ে যাব
          </button>
          <button type="button" onClick={() => setConfirming(true)}
            className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
            সাবমিট করুন
          </button>
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" aria-hidden>
          <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
        </div>
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="প্রশ্ন নেভিগেটর">
          {questions.map((item, i) => (
            <button key={item.id} type="button" onClick={() => jumpTo(i)}
              aria-label={`প্রশ্ন ${bn(i + 1)}-এ যান${(writtenMode ? (written[item.id] ?? "").trim() : answers[i] != null) ? " (উত্তর দেওয়া)" : " (বাকি)"}${flags[i] ? " (ফ্ল্যাগ করা)" : ""}`}
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold ${
                (writtenMode ? (written[item.id] ?? "").trim() : answers[i] != null) ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {bn(i + 1)}
              {flags[i] && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden />}
            </button>
          ))}
        </div>
      </div>

      {note && <p role="status" className="mt-3 rounded-xl bg-amber-500/10 px-4 py-2.5 text-amber-300">{note}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 text-red-300">{error}</p>}

      <div className="mx-auto mt-4 max-w-3xl space-y-4">
        {questions.map((q, qi) => {
          const check = checked[q.id];
          return (
            <div key={q.id} id={`exam-q-${qi}`} className="scroll-mt-56">
              <Card>
                {q.stimulus && (
                  <div className="mb-4 rounded-xl bg-[var(--surface2)] p-4 leading-relaxed">
                    <p className="mb-1 font-bold text-[var(--accent)]">উদ্দীপক</p>
                    <p className="text-lg">{q.stimulus}</p>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-sm font-semibold">
                    প্রশ্ন {bn(qi + 1)}/{bn(questions.length)} · {q.subject}{q.chapter ? ` · ${q.chapter}` : ""}
                  </span>
                  <span className="ml-auto flex items-center gap-1.5">
                    <button type="button" onClick={() => toggleFlag(qi)} aria-pressed={Boolean(flags[qi])}
                      aria-label={flags[qi] ? `প্রশ্ন ${bn(qi + 1)} ফ্ল্যাগ সরান` : `প্রশ্ন ${bn(qi + 1)} পরে দেখার জন্য ফ্ল্যাগ করুন`}
                      className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-bold ${flags[qi] ? "bg-amber-500 text-black" : "border border-[var(--border)]"}`}>
                      <Flag size={16} /> {flags[qi] ? "ফ্ল্যাগ করা" : "ফ্ল্যাগ"}
                    </button>
                    <button type="button" onClick={() => setReportFor({ id: q.id, text: q.text })}
                      aria-label={`প্রশ্ন ${bn(qi + 1)}-এ সমস্যা রিপোর্ট করুন`}
                      className="flex items-center gap-1.5 rounded-full border border-red-500/50 px-3.5 py-1.5 font-bold text-red-300">
                      রিপোর্ট
                    </button>
                  </span>
                </div>
                <p className="mt-3 text-xl font-bold leading-relaxed">
                  <span className="mr-1 text-[var(--dim)]">{bn(qi + 1)}.</span>{q.text}
                </p>
                {writtenMode ? (
                  <div className="mt-4">
                    {q.parts.length > 0 && (
                      <ol className="mb-3 space-y-2">
                        {q.parts.map((part, pi) => (
                          <li key={pi} className="rounded-xl bg-[var(--surface2)] px-4 py-3 text-lg">
                            <strong>{part.label || LETTERS[pi]}.</strong> {part.text}
                          </li>
                        ))}
                      </ol>
                    )}
                    <label htmlFor={`written-${q.id}`} className="mb-1.5 block font-semibold text-[var(--dim)]">
                      আপনার উত্তর লিখুন (নিজে যাচাইয়ের জন্য)
                    </label>
                    <textarea id={`written-${q.id}`} rows={4} value={written[q.id] ?? ""}
                      onChange={(e) => setWritten((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="এখানে নিজের ভাষায় উত্তর লিখুন…"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-lg outline-none focus:border-[var(--accent)]" />
                    {revealedWritten[q.id] ? (
                      <div className="mt-3 rounded-xl bg-[var(--surface2)] p-4">
                        {q.parts.length > 0 ? q.parts.map((part, pi) => (
                          <p key={pi} className="mt-1 leading-relaxed">
                            <strong className="text-[var(--accent)]">{part.label || LETTERS[pi]}. নমুনা উত্তর:</strong> {part.answer || "—"}
                          </p>
                        )) : (
                          <p className="leading-relaxed">
                            <strong className="text-[var(--accent)]">সঠিক উত্তর:</strong> {q.correctText}
                          </p>
                        )}
                        {q.explanation && <p className="mt-2 leading-relaxed"><strong>ব্যাখ্যা:</strong> {q.explanation}</p>}
                      </div>
                    ) : (
                      <button type="button"
                        onClick={() => setRevealedWritten((prev) => ({ ...prev, [q.id]: true }))}
                        aria-label={`প্রশ্ন ${bn(qi + 1)}-এর নমুনা উত্তর দেখুন`}
                        className="mt-3 rounded-full border-2 border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
                        নমুনা উত্তর দেখুন
                      </button>
                    )}
                  </div>
                ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    let cls = "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]";
                    if (check && idx === check.correctIndex) cls = "border-green-500 bg-green-500/15 text-green-200";
                    else if (check && answers[qi] === idx && idx !== check.correctIndex) cls = "border-red-500 bg-red-500/15 text-red-200";
                    else if (answers[qi] === idx) cls = "border-[var(--accent)] bg-[var(--accent)]/15";
                    return (
                      <button key={idx} type="button" onClick={() => pick(qi, idx)} disabled={Boolean(instant && check)}
                        aria-label={`প্রশ্ন ${bn(qi + 1)} অপশন ${LETTERS[idx]}: ${opt}`} aria-pressed={answers[qi] === idx}
                        className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-lg font-semibold transition-colors ${cls}`}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">{LETTERS[idx]}</span>
                        <span>{opt}</span>
                        {check && idx === check.correctIndex && <span className="ml-auto" aria-hidden>✓</span>}
                        {check && answers[qi] === idx && idx !== check.correctIndex && <span className="ml-auto" aria-hidden>✗</span>}
                      </button>
                    );
                  })}
                </div>
                )}
                {!writtenMode && answers[qi] != null && !instant && (
                  <button type="button"
                    onClick={() => {
                      const next = answers.map((a, i) => (i === qi ? null : a));
                      setAnswers(next);
                      save.mutate({ answers: next, flags });
                    }}
                    aria-label={`প্রশ্ন ${bn(qi + 1)}-এর উত্তর মুছুন`}
                    className="mt-3 text-sm font-semibold text-[var(--dim)] underline">
                    উত্তর মুছে ফেলুন
                  </button>
                )}
                {check && (
                  <div className="mt-4 rounded-xl bg-[var(--surface2)] p-4">
                    <p className={`font-bold ${check.correct ? "text-green-300" : "text-red-300"}`}>
                      {check.correct ? "🎉 সঠিক উত্তর!" : `ভুল হয়েছে। সঠিক উত্তর: ${LETTERS[check.correctIndex]}. ${q.options[check.correctIndex] ?? ""}`}
                    </p>
                    {check.explanation && <p className="mt-1 leading-relaxed">{check.explanation}</p>}
                    {check.videoId && (
                      <button type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent("noor-open-video", {
                          detail: {
                            url: check.videoId,
                            title: `ব্যাখ্যা: ${q.subject}${q.chapter ? ` · ${q.chapter}` : ""}`,
                            subject: q.subject, chapter: q.chapter,
                            description: `প্রশ্ন: ${q.text}`,
                          },
                        }))}
                        className="mt-3 flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                        <Play size={18} /> ব্যাখ্যার ভিডিও দেখুন
                      </button>
                    )}
                  </div>
                )}
              </Card>
            </div>
          );
        })}

        {confirming ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="পরীক্ষা সাবমিট নিশ্চিত করুন">
          <Card className="max-h-[88dvh] w-full max-w-lg overflow-y-auto !border-amber-500/60">
            <h3 className="text-lg font-bold">পরীক্ষা সাবমিট করবেন?</h3>
            <p className="mt-1 text-[var(--dim)]">
              {bn(answered)}টি উত্তর দেওয়া হয়েছে, {bn(unanswered)}টি বাকি
              {flags.some(Boolean) ? `, ${bn(flags.filter(Boolean).length)}টি ফ্ল্যাগ করা` : ""}।
              {unanswered > 0 ? " বাকি প্রশ্নে ০ পাবেন, মার্ক কাটা হবে না।" : ""}
              {attempt.negativeMark > 0 ? ` ভুল উত্তরে −${fmtNum(attempt.negativeMark)} করে কাটা যাবে।` : ""}
            </p>
            {unanswered > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="বাকি প্রশ্ন">
                {questions.map((item, i) => answers[i] == null && (
                  <button key={item.id} type="button" onClick={() => { setConfirming(false); jumpTo(i); }}
                    aria-label={`বাকি প্রশ্ন ${bn(i + 1)}-এ যান`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15 font-bold text-red-300">
                    {bn(i + 1)}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={doSubmit} disabled={submit.isPending}
                className="rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                {submit.isPending ? "সাবমিট হচ্ছে…" : "হ্যাঁ, সাবমিট করুন"}
              </button>
              <button type="button" onClick={() => setConfirming(false)}
                className="rounded-full border border-[var(--border)] px-8 py-3 font-semibold">
                না, আরও উত্তর দিই
              </button>
            </div>
          </Card>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)}
            className="w-full rounded-full bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)]">
            পরীক্ষা সাবমিট করুন ({bn(answered)}/{bn(questions.length)}টি উত্তর দেওয়া)
          </button>
        )}
        <p className="pb-4 text-center text-sm text-[var(--dim)]">
          সময় শেষ হলে অটো সাবমিট হবে। উত্তর সার্ভারে সেভ থাকে — পেজ রিলোড করলেও চালিয়ে যেতে পারবেন।
        </p>
      </div>
      {reportFor && (
        <ReportDialog token={token} questionId={reportFor.id} questionText={reportFor.text}
          onClose={() => setReportFor(null)} onDone={() => undefined} />
      )}
    </div>
  );
}

function ReviewCard({ q, chosenIndex, token, saved, indexLabel }: {
  q: Question; chosenIndex: number | null; token: string; saved: boolean; indexLabel: string;
}) {
  const queryClient = useQueryClient();
  const [isSaved, setIsSaved] = useState(saved);
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setIsSaved(saved); }, [saved]);
  const toggleSave = useMutation({
    mutationFn: () => api.toggleSave({ token, questionId: q.id }),
    onSuccess: (r) => { setIsSaved(r.saved); queryClient.invalidateQueries({ queryKey: ["myData"] }); },
    onError: (e) => setError(errMsg(e)),
  });
  const status = chosenIndex == null ? "বাদ দিয়েছেন" : chosenIndex === q.correctIndex ? "✓ সঠিক" : "✗ ভুল";
  return (
    <Card>
      {q.stimulus && (
        <div className="mb-4 rounded-xl bg-[var(--surface2)] p-4 leading-relaxed">
          <p className="mb-1 text-sm font-bold text-[var(--accent)]">উদ্দীপক</p>
          <p>{q.stimulus}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 font-bold ${chosenIndex == null ? "bg-[var(--surface2)] text-[var(--dim)]" : chosenIndex === q.correctIndex ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"}`}>{status}</span>
        <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5">{q.subject}{q.chapter ? ` · ${q.chapter}` : ""}</span>
        {q.sources.map((s) => (
          <span key={s} className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-300">{s}{q.year ? ` ${bn(q.year)}` : ""}</span>
        ))}
        {q.isSample && <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-300">নমুনা প্রশ্ন</span>}
        <span className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setReportOpen(true)}
            aria-label={reported ? "রিপোর্ট করা হয়েছে" : "প্রশ্নে সমস্যা থাকলে রিপোর্ট করুন"} title="ভুল রিপোর্ট করুন"
            className={`flex h-10 items-center gap-1.5 rounded-full px-3 font-bold ${reported ? "bg-red-500/20 text-red-300" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Flag size={18} /> রিপোর্ট
          </button>
          <button type="button" onClick={() => toggleSave.mutate()} disabled={toggleSave.isPending}
            aria-label={isSaved ? "সেভ সরিয়ে ফেলুন" : "প্রশ্নটি সেভ করুন"} aria-pressed={isSaved}
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-sm font-semibold ${isSaved ? "bg-[var(--amber)] text-black" : "text-[var(--dim)] hover:bg-[var(--hover)]"}`}>
            <Bookmark size={16} />{isSaved ? "সেভ করা" : "সেভ"}
          </button>
        </span>
      </div>
      {reported && <p role="status" className="mt-2 font-semibold text-red-300">রিপোর্ট অ্যাডমিনের কাছে পাঠানো হয়েছে। ধন্যবাদ!</p>}
      {reportOpen && (
        <ReportDialog token={token} questionId={q.id} questionText={q.text}
          onClose={() => setReportOpen(false)} onDone={() => setReported(true)} />
      )}
      <p className="mt-3 text-xl font-bold leading-relaxed">
        <span className="mr-1 text-[var(--dim)]">{indexLabel}.</span>{q.text}
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {q.options.map((opt, idx) => {
          let cls = "border-[var(--border)] bg-[var(--bg)] opacity-60";
          if (idx === q.correctIndex) cls = "border-green-500 bg-green-500/15 text-green-200";
          else if (chosenIndex === idx) cls = "border-red-500 bg-red-500/15 text-red-200";
          return (
            <div key={idx} className={`flex items-center gap-3 rounded-xl border px-4 py-3 font-medium ${cls}`}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-sm font-bold">{LETTERS[idx]}</span>
              <span>{opt}</span>
              {idx === q.correctIndex && <span className="ml-auto text-xs font-bold">সঠিক উত্তর ✓</span>}
              {chosenIndex === idx && idx !== q.correctIndex && <span className="ml-auto text-xs font-bold">আপনার উত্তর ✗</span>}
              {chosenIndex === idx && idx === q.correctIndex && <span className="ml-auto text-xs font-bold">আপনার উত্তর</span>}
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      {(q.explanation || q.videoId || (q as any).bookQuote) && (
        <div className="mt-4 rounded-xl bg-[var(--surface2)] p-4">
          <BookQuoteBlock q={q} />
          {q.explanation && (
            <>
              <h3 className="text-sm font-bold text-[var(--accent)]">ব্যাখ্যা</h3>
              <p className="mt-1 leading-relaxed text-[var(--text)]/90">{q.explanation}</p>
            </>
          )}
          {q.videoId && (
            <div className="mt-3">
              <p className="mb-2 text-sm font-bold text-[var(--accent)]">🎬 ব্যাখ্যার ভিডিও</p>
              <NoorPlayer youtubeId={q.videoId} title="ব্যাখ্যার ভিডিও" />
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function ExamResult({ token, attemptId, go }: { token: string; attemptId: number; go: (v: View) => void }) {
  const data = useQuery({
    queryKey: ["examAttempt", token, attemptId],
    queryFn: () => api.getExamAttempt({ token, attemptId }),
  });
  const [filter, setFilter] = useState<"all" | "wrong" | "skipped">("all");
  if (data.isPending) return <p className="py-16 text-center text-[var(--dim)]">রেজাল্ট লোড হচ্ছে…</p>;
  const result = data.data?.result;
  if (data.isError || !result) {
    return (
      <div className="py-16 text-center">
        <p role="alert" className="text-red-300">{data.isError ? errMsg(data.error) : "রেজাল্ট পাওয়া যায়নি — পরীক্ষাটি হয়তো এখনো সাবমিট হয়নি।"}</p>
        <button type="button" onClick={() => go("exam")} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">পরীক্ষা সেকশনে ফিরুন</button>
      </div>
    );
  }
  const a = result.attempt;
  const deduction = Math.round(a.wrongCount * a.negativeMark * 100) / 100;
  const savedSet = new Set(result.savedIds);
  const review = result.review.filter((r) =>
    filter === "all" ? true
      : filter === "wrong" ? r.chosenIndex != null && r.chosenIndex !== r.question.correctIndex
      : r.chosenIndex == null);
  return (
    <div className="py-6">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-5xl" aria-hidden>🏆</p>
        <h2 className="mt-2 text-2xl font-bold">{a.title} — রেজাল্ট</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          {EXAM_KIND_BN[a.kind] ?? a.kind}
          {a.submittedAt ? ` · ${new Date(a.submittedAt).toLocaleString("bn-BD")}` : ""}
        </p>
        <p className="mt-4 text-5xl font-bold">{fmtNum(a.score)}<span className="text-2xl text-[var(--dim)]"> / {fmtNum(a.totalMarks)}</span></p>
        {result.rank != null && (
          <p className="mt-2 font-semibold text-[var(--accent)]">
            আপনার র‍্যাংক #{bn(result.rank)} · {bn(result.participants)} জন অংশগ্রহণকারীর মধ্যে
            {result.highestScore != null ? ` · সর্বোচ্চ স্কোর ${fmtNum(result.highestScore)}` : ""}
          </p>
        )}
      </div>

      <div className="mx-auto mt-6 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="✓ সঠিক" value={`${bn(a.correctCount)}টি (+${fmtNum(a.correctCount * a.marksPerQuestion)})`} />
        <Stat label="✗ ভুল" value={`${bn(a.wrongCount)}টি${deduction > 0 ? ` (−${fmtNum(deduction)})` : ""}`} />
        <Stat label="বাদ দেওয়া" value={`${bn(a.skippedCount)}টি (০)`} />
        <Stat label="সময় লেগেছে" value={fmtDuration(a.timeTakenSec)} />
      </div>
      <p className="mx-auto mt-3 max-w-3xl text-center text-sm text-[var(--dim)]">
        হিসাব: সঠিক {bn(a.correctCount)} × {fmtNum(a.marksPerQuestion)} = {fmtNum(a.correctCount * a.marksPerQuestion)}
        {a.negativeMark > 0 ? `, ভুল ${bn(a.wrongCount)} × −${fmtNum(a.negativeMark)} = −${fmtNum(deduction)}` : ", নেগেটিভ মার্কিং নেই"}
        {` → মোট ${fmtNum(a.score)}`} · ⭐ +{bn(a.xpEarned)} XP যোগ হয়েছে
      </p>
      {a.wrongCount > 0 && (
        <p className="mx-auto mt-2 max-w-3xl text-center text-sm text-orange-300">
          ভুল {bn(a.wrongCount)}টি প্রশ্ন “পরীক্ষায় ভুলের খাতা”য় জমা হয়েছে — সেখান থেকে আবার প্র্যাকটিস করুন।
        </p>
      )}

      <div className="mx-auto mt-5 flex max-w-3xl flex-wrap justify-center gap-2">
        <button type="button" onClick={() => go("examMistakes")} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
          পরীক্ষায় ভুলের খাতা
        </button>
        <button type="button" onClick={() => go("exam")} className="rounded-full border border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)]">
          আরেকটি পরীক্ষা দিন
        </button>
        <button type="button" onClick={() => go("dashboard")} className="rounded-full border border-[var(--border)] px-6 py-2.5 font-semibold">
          ড্যাশবোর্ড
        </button>
      </div>

      {result.leaderboard.length > 0 && (
        <Card className="mx-auto mt-6 max-w-3xl">
          <h3 className="font-bold">🏆 এই পরীক্ষার লিডারবোর্ড</h3>
          <ul className="mt-3 space-y-1.5">
            {result.leaderboard.map((e) => (
              <li key={`${e.rank}-${e.name}`} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${e.isMe ? "bg-[var(--accent)]/15 font-bold" : "bg-[var(--surface2)]"}`}>
                <span className="w-8 text-center font-bold">{e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : bn(e.rank)}</span>
                <span className="min-w-0 flex-1 truncate">{e.name}{e.isMe ? " (আপনি)" : ""}</span>
                <span className="font-bold">{fmtNum(e.score)}/{fmtNum(e.totalMarks)}</span>
                <span className="text-sm text-[var(--dim)]">{fmtDuration(e.timeTakenSec)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mx-auto mt-8 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold">উত্তর রিভিউ</h3>
          <div className="ml-auto flex gap-2" role="tablist" aria-label="রিভিউ ফিল্টার">
            {([["all", "সব"], ["wrong", "শুধু ভুল"], ["skipped", "বাদ দেওয়া"]] as const).map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ${filter === key ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 space-y-4">
          {review.map((r, i) => (
            <ReviewCard key={r.question.id} q={r.question} chosenIndex={r.chosenIndex}
              token={token} saved={savedSet.has(r.question.id)} indexLabel={bn(i + 1)} />
          ))}
          {review.length === 0 && <p className="py-8 text-center text-[var(--dim)]">এই ফিল্টারে কোনো প্রশ্ন নেই। 🎉</p>}
        </div>
      </div>
    </div>
  );
}

function LeaderboardSection({ token, go, openProfile, challengeBattle, searchQuery = "" }: {
  token: string; go: (v: View) => void; openProfile: (userId: number) => void;
  challengeBattle: (userId: number) => void;
  searchQuery?: string;
}) {
  const [tab, setTab] = useState<"league" | "all" | "friends" | "track">("league");
  const league = useQuery({
    queryKey: ["league", token, tab],
    queryFn: () => api.leagueData({ token, todayKey: todayKey(), tab }),
  });
  const d = league.data;
  const mine = d?.entries.find((e) => e.isMe);
  const lbNeedle = searchQuery.trim().toLowerCase();
  const visibleEntries = (d?.entries ?? []).filter((e) =>
    !lbNeedle || (e.name + " " + e.track + " " + e.leagueName).toLowerCase().includes(lbNeedle));
  const zoneLabel = (zone: string) =>
    zone === "promotion" ? "প্রমোশন জোন" : zone === "demotion" ? "ডিমোশন জোন" : zone === "safe" ? "নিরাপদ জোন" : "";
  return (
    <div className="mx-auto max-w-3xl pb-28 pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <Trophy size={26} className="text-amber-400" />
        <h2 className="text-2xl font-bold">লিডারবোর্ড</h2>
        {d && (
          <span className="rounded-full px-3 py-1 text-sm font-bold text-black" style={{ background: LEAGUE_COLORS[d.myLeagueIndex] }}>
            <Shield size={14} className="mr-1 inline" />{LEAGUE_NAMES[d.myLeagueIndex]}
          </span>
        )}
        <button type="button" onClick={() => go("battles")}
          className="ml-auto rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
          <Swords size={15} className="mr-1 inline" />ব্যাটল খেলুন
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        প্রতি সপ্তাহে (শনি–শুক্র) XP অনুযায়ী লিগে প্রমোশন/ডিমোশন হয়। প্র্যাকটিস, পরীক্ষা, লেসন, রিভিশন ও ব্যাটল — সব XP এখানে যোগ হয়।
      </p>

      {d && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="লিগসমূহ">
          {d.leagues.map((l) => (
            <div key={l.index}
              className={`flex shrink-0 flex-col items-center gap-1 rounded-2xl border px-4 py-3 ${
                l.index === d.myLeagueIndex ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)] bg-[var(--surface)] opacity-70"
              }`}>
              <Shield size={26} style={{ color: l.color }} aria-hidden />
              <span className="text-sm font-bold">{l.short}</span>
              {l.index === d.myLeagueIndex && <span className="text-[11px] font-bold text-[var(--accent)]">আপনার লিগ</span>}
            </div>
          ))}
        </div>
      )}

      {d && tab === "league" && (
        <Card className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">এই সপ্তাহে আপনার অবস্থা</h3>
            <span className="text-sm text-[var(--dim)]">{dateLabelBn(d.weekStart)} — {dateLabelBn(d.weekEnd)}</span>
            {mine && (
              <span className={`ml-auto rounded-full px-3 py-0.5 text-xs font-bold ${
                mine.zone === "promotion" ? "bg-green-500/15 text-green-300"
                : mine.zone === "demotion" ? "bg-red-500/15 text-red-300"
                : "bg-[var(--surface2)] text-[var(--dim)]"
              }`}>{zoneLabel(mine.zone)}</span>
            )}
          </div>
          <p className="mt-1 text-sm text-[var(--dim)]">
            সাপ্তাহিক XP <strong className="text-[var(--text)]">{bn(d.myWeeklyXp)}</strong>
            {mine ? ` · র‍্যাংক #${bn(mine.rank)}` : ""}
            {d.xpToPromotion > 0
              ? ` · প্রমোশন জোনে যেতে আরও ${bn(d.xpToPromotion)} XP লাগবে`
              : mine?.zone === "promotion"
                ? " · এই ধারা ধরে রাখলেই উপরের লিগে উঠবেন! 🎉"
                : ""}
          </p>
          <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
            aria-valuenow={d.myWeeklyXp} aria-label="সাপ্তাহিক XP অগ্রগতি">
            <div className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{ width: `${Math.min(100, (d.myWeeklyXp / Math.max(1, d.myWeeklyXp + d.xpToPromotion)) * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
            <span className="text-red-300">ডিমোশন জোন</span>
            <span className="text-[var(--dim)]">নিরাপদ</span>
            <span className="text-green-300">প্রমোশন জোন</span>
          </div>
        </Card>
      )}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="লিডারবোর্ড ট্যাব">
        {([
          ["league", "সাপ্তাহিক লিগ"], ["all", "সর্বকালের"], ["friends", "বন্ধুদের মধ্যে"], ["track", "আমার ট্র্যাক"],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`whitespace-nowrap rounded-full px-5 py-2 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>

      <SearchBanner query={searchQuery} count={visibleEntries.length} />
      {league.isPending ? <AppSkeleton />
        : league.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(league.error)}</p>
        : d && visibleEntries.length === 0 ? (
          <Card className="mt-5 text-center">
            <p className="font-bold">{tab === "friends" ? "বন্ধুদের মধ্যে তুলনা করতে আগে বন্ধু যোগ করুন" : "এখনো কোনো র‍্যাংক নেই"}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">প্র্যাকটিস শুরু করলেই XP জমবে ও লিডারবোর্ডে নাম উঠবে।</p>
            <button type="button" onClick={() => go(tab === "friends" ? "friends" : "qbank")}
              className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
              {tab === "friends" ? "বন্ধু খুঁজুন" : "প্র্যাকটিস শুরু করুন"}
            </button>
          </Card>
        ) : d && (
          <ul className="mt-4 space-y-2">
            {visibleEntries.map((e) => (
              <li key={e.userId} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${
                e.isMe ? "border-[var(--accent)] bg-[var(--accent)]/10"
                : e.zone === "promotion" ? "border-green-500/40 bg-[var(--surface)]"
                : e.zone === "demotion" ? "border-red-500/40 bg-[var(--surface)]"
                : "border-[var(--border)] bg-[var(--surface)]"
              }`}>
                <span className="w-10 text-center text-lg font-bold">{e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : bn(e.rank)}</span>
                <button type="button" onClick={() => openProfile(e.userId)}
                  aria-label={`${e.name}-এর প্রোফাইল দেখুন`}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">
                    {e.name.slice(0, 1)}
                    <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] ${e.activeToday ? "bg-green-500" : "bg-gray-500"}`} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">
                      {e.name}{e.isMe ? " (আপনি)" : ""}
                      {e.isFriend && !e.isMe && <span className="ml-2 rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-bold text-green-300">বন্ধু</span>}
                    </span>
                    <span className="block truncate text-xs text-[var(--dim)]">
                      {TRACK_BN[e.track] ?? e.track} · Lv {bn(e.level)} · {e.leagueName}
                      {tab === "league" && e.zone !== "none" ? ` · ${zoneLabel(e.zone)}` : ""}
                    </span>
                  </span>
                </button>
                <span className="text-right">
                  <span className="block font-bold">{bn(e.xp)} XP</span>
                  <span className="block text-[11px] text-[var(--dim)]">{tab === "all" ? `সপ্তাহে ${bn(e.weeklyXp)}` : `মোট ${bn(e.totalXp)}`}</span>
                </span>
                {!e.isMe && (
                  <button type="button" onClick={() => challengeBattle(e.userId)}
                    aria-label={`${e.name}-কে ব্যাটলে চ্যালেঞ্জ করুন`}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--accent)] text-[var(--accent)]" title="ব্যাটলে চ্যালেঞ্জ">
                    <Swords size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

      {d && mine && (
        <div className="fixed inset-x-0 bottom-16 z-20 px-4 md:bottom-4 md:left-60">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-3.5 shadow-2xl">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] font-bold text-[var(--on-accent)]">{bn(mine.rank)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">আপনি · {LEAGUE_NAMES[d.myLeagueIndex]}</span>
              <span className="block text-xs text-[var(--dim)]">
                {tab === "league" ? zoneLabel(mine.zone) : "আপনার অবস্থান"}
                {d.xpToPromotion > 0 && tab === "league" ? ` · প্রমোশনে আরও ${bn(d.xpToPromotion)} XP` : ""}
              </span>
            </span>
            <span className="font-bold">{bn(mine.xp)} XP</span>
            <button type="button" onClick={() => go("qbank")} className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
              XP বাড়ান
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type ReportCardData = ApiResponse<typeof api, "reportCard">["card"];
const TIMELINE_KIND_BN: Record<string, string> = {
  page: "পেজে ছিলেন", video: "ভিডিও ক্লাস", question: "প্রশ্ন প্র্যাকটিস",
  exam: "পরীক্ষা", lesson: "লেসন",
};
function ReportCardView({ card, siteName = "নূর এডুকেশন" }: { card: ReportCardData; siteName?: string }) {
  const [showFull, setShowFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const summaryText = [
    `${siteName} — রিপোর্ট কার্ড`,
    `ছাত্র: ${card.name} (${TRACK_BN[card.track] ?? card.track})`,
    `আজ পড়ার সময়: ${fmtStudyTime(card.todaySec)} · এই সপ্তাহে: ${fmtStudyTime(card.weekSec)} · মোট: ${fmtStudyTime(card.totalSec)}`,
    `ভিডিও ক্লাসে: ${fmtStudyTime(card.videoSec)} · প্রশ্ন প্র্যাকটিসে: ${fmtStudyTime(card.questionSec)} · পরীক্ষায়: ${fmtStudyTime(card.examSec)}`,
    `প্র্যাকটিস: ${bn(card.attempted)}টি প্রশ্ন, সঠিক হার ${bn(card.accuracy)}% · পরীক্ষা: ${bn(card.examCount)}টি, গড় ${bn(card.examAvgPct)}%`,
    `স্ট্রিক: ${bn(card.streak)} দিন (সর্বোচ্চ ${bn(card.longestStreak)}) · XP: ${bn(card.xp)} · লেভেল ${bn(card.level)} · ${card.leagueName}${card.rank ? ` · লিডারবোর্ডে ${bn(card.rank)} নম্বর` : ""}`,
    ...card.bySubject.slice(0, 8).map((s) =>
      `${s.subject}: ${bn(s.total)}টি প্রশ্ন, সঠিক ${bn(s.accuracy)}%, সময় ${fmtStudyTime(s.seconds)}`),
  ].join("\n");
  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch { setCopied(false); }
  };
  return (
    <Card className="!border-[var(--accent)]/60">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)]">
          <FileText size={24} />
        </span>
        <div className="min-w-0 flex-1 basis-52">
          <h3 className="text-xl font-bold">আমার রিপোর্ট কার্ড</h3>
          <p className="text-sm text-[var(--dim)]">
            কোথায় কখন কী করলেন, কোনটাতে কত সময় দিলেন — সব নিজে থেকে ডাটাবেজে সেভ হয়।
          </p>
        </div>
        <button type="button" onClick={() => setShowFull(!showFull)} aria-expanded={showFull}
          className="rounded-full border-2 border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
          {showFull ? "ছোট করে দেখুন" : "পুরো রিপোর্ট কার্ড"}
        </button>
        <button type="button" onClick={() => void copySummary()}
          className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
          <Share2 size={17} /> {copied ? "কপি হয়েছে ✓" : "রিপোর্ট কপি করুন"}
        </button>
        <button type="button" onClick={() => downloadText(`noor-report-card-${card.name}.txt`, summaryText)}
          className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-2.5 font-bold">
          <Download size={17} /> ডাউনলোড
        </button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="আজ পড়ার সময়" value={fmtStudyTime(card.todaySec)} />
        <Stat label="এই সপ্তাহে (৭ দিন)" value={fmtStudyTime(card.weekSec)} />
        <Stat label="মোট পড়ার সময়" value={fmtStudyTime(card.totalSec)} />
        <Stat label="লিডারবোর্ড র‍্যাংক" value={card.rank ? `${bn(card.rank)} / ${bn(card.totalStudents)}` : "—"} />
        <Stat label="🎬 ভিডিওতে সময়" value={fmtStudyTime(card.videoSec)} />
        <Stat label="❓ প্রশ্নে সময়" value={fmtStudyTime(card.questionSec)} />
        <Stat label="📝 পরীক্ষায় সময়" value={fmtStudyTime(card.examSec)} />
        <Stat label="সঠিক হার" value={`${bn(card.accuracy)}% (${bn(card.correctCount)}/${bn(card.attempted)})`} />
      </div>
      {showFull && (
        <div className="mt-5 space-y-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <p className="text-center text-sm font-semibold text-[var(--accent)]">{siteName}</p>
            <h4 className="mt-1 text-center text-2xl font-bold">রিপোর্ট কার্ড — {card.name}</h4>
            <p className="mt-1 text-center text-[var(--dim)]">
              {TRACK_BN[card.track] ?? card.track} · স্ট্রিক {bn(card.streak)} দিন (সর্বোচ্চ {bn(card.longestStreak)}, মোট সক্রিয় {bn(card.activeDays)} দিন)
              · {bn(card.xp)} XP · লেভেল {bn(card.level)} · {card.leagueName}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--dim)]">
                    <th className="py-2 pr-3 font-semibold">বিষয়</th>
                    <th className="py-2 pr-3 font-semibold">প্রশ্ন</th>
                    <th className="py-2 pr-3 font-semibold">সঠিক হার</th>
                    <th className="py-2 font-semibold">সময়</th>
                  </tr>
                </thead>
                <tbody>
                  {card.bySubject.map((s) => (
                    <tr key={s.subject} className="border-b border-[var(--border)]/60 last:border-0">
                      <td className="py-2.5 pr-3 font-semibold">{s.subject}</td>
                      <td className="py-2.5 pr-3">{bn(s.total)}টি</td>
                      <td className={`py-2.5 pr-3 font-bold ${s.accuracy >= 70 ? "text-green-300" : s.accuracy >= 40 ? "text-amber-300" : "text-red-300"}`}>
                        {s.total ? `${bn(s.accuracy)}%` : "—"}
                      </td>
                      <td className="py-2.5">{fmtStudyTime(s.seconds)}</td>
                    </tr>
                  ))}
                  {card.bySubject.length === 0 && (
                    <tr><td colSpan={4} className="py-3 text-[var(--dim)]">এখনো বিষয়ভিত্তিক তথ্য নেই — প্র্যাকটিস শুরু করলেই আসবে।</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[var(--dim)]">
              পরীক্ষা: {bn(card.examCount)}টি শেষ, গড় স্কোর {bn(card.examAvgPct)}%।
              এই রিপোর্ট কার্ড ভবিষ্যতে অভিভাবকের কাছে পাঠানোর জন্য তৈরি — এখন “রিপোর্ট কপি করুন” বা ডাউনলোড করে ভাগ করা যায়।
            </p>
          </div>
          <div>
            <h4 className="font-bold">সাম্প্রতিক কার্যকলাপ — কখন, কোথায়, কী, কত সময়</h4>
            {card.timeline.length === 0 ? (
              <p className="mt-2 text-[var(--dim)]">এখনো কোনো কার্যকলাপ রেকর্ড হয়নি। ভিডিও দেখুন বা প্র্যাকটিস করুন — সময় নিজে থেকে যোগ হবে।</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {card.timeline.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
                    <span className="rounded-full bg-[var(--bg)] px-3 py-1 text-sm font-bold text-[var(--accent)]">
                      {TIMELINE_KIND_BN[t.kind] ?? t.kind}
                    </span>
                    <span className="min-w-0 flex-1 font-medium">
                      {t.label || TIMELINE_KIND_BN[t.kind] || t.kind}
                      {t.subject ? <span className="text-[var(--dim)]"> · {t.subject}</span> : null}
                    </span>
                    <span className="font-bold">{fmtStudyTime(t.seconds)}</span>
                    <span className="text-sm text-[var(--dim)]">{new Date(t.at).toLocaleString("bn-BD")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function ProgressSection({ token, user, goPractice, go, openSubjectProgress }: {
  token: string; user: User; goPractice: (f: Partial<Filters>, title?: string) => void;
  go: (v: View) => void; openSubjectProgress: (subject: string) => void;
}) {
  const my = useMyData(token);
  const d = my.data;
  const game = useGamification(token);
  const g = game.data;
  const analytics = useQuery({
    queryKey: ["analytics", token],
    queryFn: () => api.analyticsData({ token, todayKey: todayKey() }),
  });
  const reportCardQ = useQuery({
    queryKey: ["reportCard", token],
    queryFn: () => api.reportCard({ token, todayKey: todayKey() }),
  });
  const a = analytics.data;
  const maxAccTotal = Math.max(1, ...(a?.accuracySeries.map((s) => s.total) ?? [1]));
  return (
    <div className="py-6">
      <h2 className="text-2xl font-bold">প্রগ্রেস</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">{user.name} · {TRACK_BN[user.track] ?? user.track} — আপনার অগ্রগতি এক নজরে।</p>
      {my.isPending ? <AppSkeleton /> : d && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="🔥 স্ট্রিক" value={`${bn(d.stats.streak)} দিন`} />
            <Stat label="⭐ XP · লেভেল" value={`${bn(d.stats.xp)} XP · Lv ${bn(d.stats.level)}`} />
            <Stat label="মোট প্র্যাকটিস" value={`${bn(d.stats.attempted)}টি`} />
            <Stat label="সঠিক হার" value={`${bn(d.stats.accuracy)}%`} />
          </div>
          <div className="mt-4">
            {reportCardQ.data
              ? <ReportCardView card={reportCardQ.data.card} />
              : <Card><p className="text-[var(--dim)]">রিপোর্ট কার্ড লোড হচ্ছে…</p></Card>}
          </div>
          {g && g.customChallenges.length > 0 && (
            <Card className="mt-4">
              <h3 className="font-bold">🎯 বিশেষ চ্যালেঞ্জ (অ্যাডমিনের দেওয়া)</h3>
              <ul className="mt-3 space-y-3">
                {g.customChallenges.map((c) => (
                  <li key={c.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{c.title}</span>
                      <span className="text-sm text-[var(--dim)]">
                        {c.period === "daily" ? "আজ" : c.period === "weekly" ? "এই সপ্তাহে" : "মোট"} {bn(c.progress)}/{bn(c.target)}টি প্রশ্ন · পুরস্কার {bn(c.rewardXp)} XP
                        {c.claimed ? " · ✅ পেয়ে গেছেন" : ""}
                      </span>
                    </div>
                    {c.desc && <p className="text-sm text-[var(--dim)]">{c.desc}</p>}
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                      <div className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${c.target ? Math.min(100, (c.progress / c.target) * 100) : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {g && (
            <Card className="mt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Star size={18} className="text-amber-400" />
                <h3 className="font-bold">লেভেল {bn(g.level)} · {g.leagueName}</h3>
                <span className="text-sm text-[var(--dim)]">পরের লেভেলে আরও {bn(Math.max(0, g.nextLevelXp - g.xp))} XP</span>
                <button type="button" onClick={() => go("leaderboard")} className="ml-auto text-sm font-medium text-[var(--accent)]">লিগ দেখুন →</button>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${g.levelProgressPct}%` }} />
              </div>
              <div className="mt-4">
                <h4 className="font-bold">ব্যাজ ও অর্জন <span className="text-sm font-medium text-[var(--dim)]">({bn(g.badges.filter((b) => b.unlocked).length)}/{bn(g.badges.length)} অর্জিত)</span></h4>
                <div className="mt-3"><BadgeGrid badges={g.badges} /></div>
              </div>
            </Card>
          )}
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">বিষয়ভিত্তিক রিপোর্ট</h3>
              <p className="mt-0.5 text-xs text-[var(--dim)]">বিষয়ে ক্লিক করে অধ্যায় খুলুন, বিস্তারিত রিপোর্টে ডোনাট চার্ট ও ভুল প্রশ্ন দেখুন।</p>
              <SubjectReport d={d} goPractice={goPractice} openSubjectProgress={openSubjectProgress} />
            </Card>
            <div className="space-y-4">
              <Card>
                <h3 className="font-bold">সঠিক হার (গত ১৪ দিন)</h3>
                {analytics.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">লোড হচ্ছে…</p> : a && (
                  <>
                    <div className="mt-4 flex h-28 items-end gap-1.5" role="img" aria-label="গত ১৪ দিনের সঠিক হারের চার্ট">
                      {a.accuracySeries.map((s) => (
                        <div key={s.dayKey} className="flex flex-1 flex-col items-center gap-1">
                          <span className="text-[10px] font-bold text-[var(--dim)]">{s.total ? `${bn(s.accuracy)}%` : ""}</span>
                          <div className="flex w-full flex-col justify-end" style={{ height: "72px" }}>
                            <div className="w-full rounded-t bg-[var(--accent)]"
                              style={{ height: `${Math.max(s.total ? 4 : 1, (s.total / maxAccTotal) * 72 * (s.accuracy / 100))}px` }}
                              title={`${s.dayKey}: ${s.correct}/${s.total} সঠিক`} />
                            <div className="w-full bg-red-500/60"
                              style={{ height: `${Math.max(0, (s.total / maxAccTotal) * 72 * ((100 - s.accuracy) / 100))}px` }} />
                          </div>
                          <span className="text-[10px] text-[var(--dim)]">{bn(s.dayKey.slice(8))}</span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[var(--dim)]">🟩 সঠিক · 🟥 ভুল — বারের উচ্চতা ওই দিনের মোট প্রশ্ন অনুযায়ী।</p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[var(--surface2)] p-3 text-center">
                        <p className="text-xl font-bold">{a.avgTimeSec ? `${bn(a.avgTimeSec)} সে.` : "—"}</p>
                        <p className="text-xs text-[var(--dim)]">প্রতি প্রশ্নে গড় সময় ({bn(a.timedCount)}টি মাপা)</p>
                      </div>
                      <div className="rounded-xl bg-[var(--surface2)] p-3 text-center">
                        <p className="text-xl font-bold">{bn(a.examSeries.length)}টি</p>
                        <p className="text-xs text-[var(--dim)]">শেষ করা পরীক্ষা</p>
                      </div>
                    </div>
                  </>
                )}
              </Card>
              <Card>
                <h3 className="font-bold">পরীক্ষার স্কোরের ধারা</h3>
                {analytics.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">লোড হচ্ছে…</p>
                  : !a || a.examSeries.length === 0 ? (
                    <div className="mt-2 text-sm text-[var(--dim)]">
                      <p>এখনো কোনো পরীক্ষা শেষ হয়নি। পরীক্ষা দিলে স্কোরের গ্রাফ এখানে আসবে।</p>
                      <button type="button" onClick={() => go("exam")} className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">পরীক্ষা দিন</button>
                    </div>
                  ) : (
                    <>
                      <div className="mt-4 flex h-28 items-end gap-2" role="img" aria-label="পরীক্ষার স্কোর শতাংশের চার্ট">
                        {a.examSeries.map((e) => (
                          <div key={e.id} className="flex flex-1 flex-col items-center gap-1">
                            <span className="text-[10px] font-bold text-[var(--dim)]">{bn(e.scorePct)}%</span>
                            <div className="w-full rounded-t-md bg-sky-500" style={{ height: `${Math.max(4, e.scorePct * 0.72)}px` }}
                              title={`${e.title}: ${e.score}/${e.totalMarks}`} />
                          </div>
                        ))}
                      </div>
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {[...a.examSeries].reverse().slice(0, 5).map((e) => (
                          <li key={e.id} className="flex items-center gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2">
                            <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                            <span className="text-[var(--dim)]">{fmtNum(e.score)}/{fmtNum(e.totalMarks)}</span>
                            <span className="font-bold">{bn(e.scorePct)}%</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
              </Card>
              <Card>
                <h3 className="font-bold">দৈনিক পয়েন্ট <span className="text-sm font-medium text-[var(--dim)]">(গত ৭ দিন)</span></h3>
                <div className="mt-3"><DailyPointsChart d={d} /></div>
              </Card>
              <Card>
                <h3 className="font-bold">এই সপ্তাহের স্ট্রিক (শনি–শুক্র)</h3>
                <div className="mt-3 grid grid-cols-7 gap-1 text-center">
                  {WEEK_DAYS.map((day, i) => (
                    <div key={day}>
                      <div className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full ${d.weekActivity[i] ? "bg-orange-500/20 text-orange-400" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                        <Flame size={18} />
                      </div>
                      <p className="mt-1 text-xs text-[var(--dim)]">{day}</p>
                    </div>
                  ))}
                </div>
              </Card>
              {a && a.weakChapters.length > 0 && (
                <Card>
                  <h3 className="font-bold">🎯 দুর্বল অধ্যায়সমূহ</h3>
                  <ul className="mt-3 space-y-2">
                    {a.weakChapters.slice(0, 5).map((c) => (
                      <li key={`${c.subject}-${c.chapter}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{c.subject} — {c.chapter}</span>
                          <span className="block text-xs text-[var(--dim)]">{bn(c.correct)}/{bn(c.total)} সঠিক · {bn(c.accuracy)}%</span>
                        </span>
                        <button type="button" onClick={() => goPractice({ subject: c.subject, chapter: c.chapter }, `${c.subject} — ${c.chapter}`)}
                          className="rounded-full border border-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
                          প্র্যাকটিস
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => go("revision")} className="mt-3 text-sm font-medium text-[var(--accent)]">
                    স্মার্ট রিভিশনে ভুলগুলো ঝালিয়ে নিন →
                  </button>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function DailyPointsLineChart({ d }: { d: MyData }) {
  const points = d.dailyPoints;
  const max = Math.max(10, ...points.map((p) => p.points));
  const width = 560;
  const height = 150;
  const pad = 28;
  const coords = points.map((p, i) => {
    const x = pad + (i * (width - pad * 2)) / Math.max(1, points.length - 1);
    const y = height - 24 - (p.points / max) * (height - 56);
    return { x, y, ...p };
  });
  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="গত ৭ দিনের দৈনিক পয়েন্টের লাইন চার্ট">
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((c) => (
          <g key={c.dayKey}>
            <circle cx={c.x} cy={c.y} r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
            <text x={c.x} y={c.y - 12} textAnchor="middle" fill="var(--text)" fontSize="13" fontWeight="bold">{bn(c.points)}</text>
            <text x={c.x} y={height - 6} textAnchor="middle" fill="var(--dim)" fontSize="12">
              {bn(c.dayKey.slice(8))}/{bn(c.dayKey.slice(5, 7))}
            </text>
          </g>
        ))}
      </svg>
      {points.every((p) => p.points === 0) && (
        <p className="text-xs text-[var(--dim)]">প্র্যাকটিস করলেই এখানে প্রতিদিনের পয়েন্টের রেখা উঠবে।</p>
      )}
    </div>
  );
}

function Profile({ token, user, go, goPractice, openSubjectProgress }: {
  token: string; user: User; go: (v: View) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openSubjectProgress: (subject: string) => void;
}) {
  const queryClient = useQueryClient();
  const my = useMyData(token);
  const game = useGamification(token);
  const g = game.data;
  const board = useQuery({ queryKey: ["leaderboard", token], queryFn: () => api.leaderboard({ token }) });
  const myReportsQ = useQuery({
    queryKey: ["myReports", token],
    queryFn: () => api.myReports({ token }),
    enabled: user.role === "student",
  });
  const activities = useQuery({
    queryKey: ["activities", token, "mine"],
    queryFn: () => api.activitiesData({ token, todayKey: todayKey(), tab: "mine" }),
    enabled: user.role === "student",
  });
  const [name, setName] = useState(user.name);
  const [track, setTrack] = useState(user.track);
  const [examYear, setExamYear] = useState(user.examYear ? String(user.examYear) : "");
  const [school, setSchool] = useState(user.school);
  const [district, setDistrict] = useState(user.district);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const update = useMutation({
    mutationFn: () => api.updateProfile({
      token, name, track: track as Track,
      examYear: examYear ? Number(examYear) : null,
      school: school.trim(), district: district.trim(),
    }),
    onSuccess: () => { setNotice("প্রোফাইল সংরক্ষিত হয়েছে।"); setError(""); queryClient.invalidateQueries(); },
    onError: (e) => setError(errMsg(e)),
  });
  const changePass = useMutation({
    mutationFn: () => api.changePassword({ token, current, next }),
    onSuccess: () => { setNotice("পাসওয়ার্ড বদলে গেছে।"); setError(""); setCurrent(""); setNext(""); },
    onError: (e) => setError(errMsg(e)),
  });
  const d = my.data;
  const profQ = useProfile(token);
  const prof = profQ.data?.profile;
  const isStudent = user.role === "student";
  return (
    <div className="py-6">
      <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="h-28 bg-gradient-to-r from-emerald-700 via-teal-600 to-sky-700" aria-hidden />
        <div className="p-5">
          <div className="-mt-16 flex flex-wrap items-end gap-4">
            <span className="rounded-full border-4 border-[var(--surface)]">
              <ProfileAvatar name={user.name} photoUrl={prof?.photoUrl ?? ""} avatar={prof?.avatar} size={96} />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="text-2xl font-bold">{user.name}</h2>
              <p className="text-sm text-[var(--dim)]">
                {user.identifier} · {user.role === "admin" ? "অ্যাডমিন" : "ছাত্র"} · {TRACK_BN[user.track] ?? user.track}
                {user.examYear ? ` ${bn(user.examYear)}` : ""}
                {user.school ? ` · ${user.school}` : ""}
                {user.district ? ` · ${user.district}` : ""}
              </p>
            </div>
          </div>
          {prof && prof.completionPct < 100 && (
            <div className="mt-4 rounded-2xl bg-[var(--surface2)] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex-1 font-bold">প্রোফাইল {bn(prof.completionPct)}% সম্পূর্ণ</p>
                <button type="button" onClick={() => go("settings")}
                  className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">
                  সম্পূর্ণ করুন
                </button>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--bg)]" role="progressbar"
                aria-valuenow={prof.completionPct} aria-valuemin={0} aria-valuemax={100} aria-label="প্রোফাইল সম্পূর্ণতা">
                <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${prof.completionPct}%` }} />
              </div>
            </div>
          )}
          {isStudent && g && (
            <>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full px-3 py-1 font-bold text-black" style={{ background: LEAGUE_COLORS[g.leagueIndex] }}>
                  <Shield size={14} className="mr-1 inline" />{g.leagueName}
                </span>
                <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">⭐ Lv {bn(g.level)} · {bn(g.xp)} XP</span>
                <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">🔥 {bn(g.streak)} দিনের স্ট্রিক</span>
                {d && <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">✓ {bn(d.stats.correctCount)} সঠিক উত্তর</span>}
                <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">
                  <Medal size={14} className="mr-1 inline text-amber-400" />
                  {bn(g.badges.filter((b) => b.unlocked).length)}/{bn(g.badges.length)} ব্যাজ
                </span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
                aria-valuenow={g.levelProgressPct} aria-valuemin={0} aria-valuemax={100} aria-label="পরের লেভেলের অগ্রগতি">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${g.levelProgressPct}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-[var(--dim)]">পরের লেভেল (Lv {bn(g.level + 1)})-এ আরও {bn(Math.max(0, g.nextLevelXp - g.xp))} XP</p>
            </>
          )}
          {isStudent && d && (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="পয়েন্ট (XP)" value={bn(d.stats.xp)} />
              <Stat label="লিডারবোর্ড র‍্যাংক" value={board.data?.myRank != null ? `#${bn(board.data.myRank)}` : "—"} />
              <Stat label="পরীক্ষা দিয়েছেন" value={`${bn(d.examCount)}টি`} />
              <Stat label="🔥 স্ট্রিক" value={`${bn(d.stats.streak)} দিন`} />
            </div>
          )}
        </div>
      </div>
      {notice && <p role="status" className="mt-4 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      {isStudent && d && (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <h3 className="font-bold">দৈনিক পয়েন্ট <span className="text-sm font-medium text-[var(--dim)]">(গত ৭ দিন)</span></h3>
            <div className="mt-3"><DailyPointsLineChart d={d} /></div>
          </Card>
          <Card>
            <h3 className="font-bold">প্র্যাকটিস ক্যালেন্ডার</h3>
            <div className="mt-3">
              {g ? <MonthCalendar activeDays={g.activeDays} freezeDays={g.freezeDays} />
                : <p className="text-sm text-[var(--dim)]">লোড হচ্ছে…</p>}
            </div>
          </Card>
        </div>
      )}

      {isStudent && d && (
        <Card className="mt-4">
          <h3 className="font-bold">বিষয়ভিত্তিক রিপোর্ট</h3>
          <SubjectReport d={d} goPractice={goPractice} openSubjectProgress={openSubjectProgress} />
        </Card>
      )}

      {isStudent && g && (
        <Card className="mt-4">
          <h3 className="font-bold">ব্যাজ ও অর্জন</h3>
          <div className="mt-3"><BadgeGrid badges={g.badges} /></div>
        </Card>
      )}

      {isStudent && (
        <Card className="mt-4">
          <div className="flex items-center gap-2">
            <h3 className="font-bold">সাম্প্রতিক কার্যকলাপ</h3>
            <button type="button" onClick={() => go("activities")} className="ml-auto text-sm font-medium text-[var(--accent)]">
              সব কার্যকলাপ দেখুন →
            </button>
          </div>
          {activities.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">লোড হচ্ছে…</p>
            : !activities.data || activities.data.items.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো কার্যকলাপ নেই — পরীক্ষা, ব্যাটল বা ক্লাস শেষ করলেই এখানে আসবে।</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {activities.data.items.slice(0, 6).map((a) => {
                  const Icon = activityIcon(a.kind);
                  return (
                    <li key={a.id} className="flex items-start gap-3 rounded-xl bg-[var(--surface2)] p-3">
                      <Icon size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                      <div className="min-w-0">
                        <p className="font-medium">{a.title}</p>
                        {a.detail && <p className="text-sm text-[var(--dim)]">{a.detail}</p>}
                        <p className="text-xs text-[var(--dim)]">{new Date(a.createdAt).toLocaleString("bn-BD")}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => go("friends")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
              <Users size={15} className="mr-1 inline" />বন্ধু
            </button>
            <button type="button" onClick={() => go("battles")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
              <Swords size={15} className="mr-1 inline" />ব্যাটল
            </button>
            <button type="button" onClick={() => go("revision")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
              <Repeat size={15} className="mr-1 inline" />স্মার্ট রিভিশন
            </button>
            <button type="button" onClick={() => go("mistakes")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
              ভুলের খাতা{d ? ` (${bn(d.stats.mistakeCount)})` : ""}
            </button>
            <button type="button" onClick={() => go("saved")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
              সেভ করা{d ? ` (${bn(d.stats.savedCount)})` : ""}
            </button>
          </div>
        </Card>
      )}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="font-bold">প্রোফাইল এডিট</h3>
          <form className="mt-4 space-y-4" onSubmit={(ev) => { ev.preventDefault(); update.mutate(); }}>
            <div>
              <label htmlFor="pf-name" className={labelCls}>নাম</label>
              <input {...FIELDS.updateProfile.name} id="pf-name" aria-label="নাম" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pf-track" className={labelCls}>ট্র্যাক</label>
                <select id="pf-track" aria-label="ট্র্যাক" className={inputCls} value={track} onChange={(e) => setTrack(e.target.value)}>
                  {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t]}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pf-year" className={labelCls}>পরীক্ষার সাল</label>
                <input {...FIELDS.updateProfile.examYear} id="pf-year" aria-label="পরীক্ষার সাল" type="number" className={inputCls} value={examYear} onChange={(e) => setExamYear(e.target.value)} />
              </div>
              <div>
                <label htmlFor="pf-school" className={labelCls}>স্কুল / কলেজ</label>
                <input {...FIELDS.updateProfile.school} id="pf-school" aria-label="স্কুল বা কলেজের নাম" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} placeholder="যেমন: ঢাকা কলেজ" />
              </div>
              <div>
                <label htmlFor="pf-district" className={labelCls}>জেলা</label>
                <input {...FIELDS.updateProfile.district} id="pf-district" aria-label="জেলা" className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="যেমন: ঢাকা" />
              </div>
            </div>
            <button type="submit" disabled={update.isPending} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
              সংরক্ষণ করুন
            </button>
          </form>
          <form className="mt-6 space-y-4 border-t border-[var(--border)] pt-5" onSubmit={(ev) => {
            ev.preventDefault();
            if (next.length < 4) { setError("নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।"); return; }
            changePass.mutate();
          }}>
            <h3 className="font-bold">পাসওয়ার্ড বদলান</h3>
            <div>
              <label htmlFor="pf-cur" className={labelCls}>বর্তমান পাসওয়ার্ড</label>
              <input {...FIELDS.changePassword.current} id="pf-cur" aria-label="বর্তমান পাসওয়ার্ড" type="password" className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
            <div>
              <label htmlFor="pf-next" className={labelCls}>নতুন পাসওয়ার্ড</label>
              <input {...FIELDS.changePassword.next} id="pf-next" aria-label="নতুন পাসওয়ার্ড" type="password" className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <button type="submit" disabled={changePass.isPending} className="rounded-full border border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)] disabled:opacity-60">
              পাসওয়ার্ড বদলান
            </button>
          </form>
        </Card>

        <Card>
          <h3 className="font-bold">আমার রিপোর্ট (প্রশ্নে সমস্যা জানিয়েছেন)</h3>
          {!myReportsQ.data || myReportsQ.data.reports.length === 0 ? (
            <p className="mt-2 text-[var(--dim)]">এখনো কোনো প্রশ্ন রিপোর্ট করেননি। প্রশ্নের পাশের ফ্ল্যাগ বাটনে রিপোর্ট করা যায়।</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {myReportsQ.data.reports.map((r) => (
                <li key={r.id} className="rounded-xl bg-[var(--surface2)] p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-sm font-bold ${
                      r.status === "resolved" ? "bg-green-500/15 text-green-300" : "bg-amber-500/15 text-amber-300"}`}>
                      {r.status === "resolved" ? "✅ সমাধান হয়েছে" : "⏳ অ্যাডমিন দেখছেন"}
                    </span>
                    <span className="font-semibold">{r.reason}</span>
                    <span className="ml-auto text-sm text-[var(--dim)]">{new Date(r.createdAt).toLocaleString("bn-BD")}</span>
                  </div>
                  <p className="mt-1.5 font-medium">{r.questionText}</p>
                  {r.note && <p className="mt-1 text-[var(--dim)]">আপনার কথা: {r.note}</p>}
                  {r.adminReply && <p className="mt-1 font-semibold text-[var(--accent)]">অ্যাডমিনের উত্তর: {r.adminReply}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3 className="font-bold">সাম্প্রতিক প্র্যাকটিস হিস্ট্রি</h3>
          {user.role !== "student" ? (
            <p className="mt-2 text-sm text-[var(--dim)]">অ্যাডমিন অ্যাকাউন্টে প্র্যাকটিস হিস্ট্রি থাকে না।</p>
          ) : !d || d.recent.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো প্র্যাকটিস হয়নি।</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {d.recent.map((r) => (
                <li key={r.id} className="flex gap-3 rounded-xl bg-[var(--surface2)] p-3">
                  <span aria-hidden className={r.correct ? "text-green-300" : "text-red-300"}>{r.correct ? "✓" : "✗"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-relaxed">{r.text}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {r.subject}{r.chapter ? ` · ${r.chapter}` : ""}{r.topic ? ` · টপিক: ${r.topic}` : ""}
                      {r.timeMs > 0 ? ` · সময় ${fmtStudyTime(Math.round(r.timeMs / 1000))}` : ""}
                      {" "}· {new Date(r.createdAt).toLocaleString("bn-BD")}
                    </p>
                    <p className={`mt-1 font-semibold ${r.correct ? "text-green-300" : "text-red-300"}`}>
                      আপনার উত্তর: {LETTERS[r.chosenIndex] ?? "-"}. {r.chosenText || "—"}
                    </p>
                    {!r.correct && (
                      <p className="font-bold text-green-300">
                        সঠিক উত্তর: {LETTERS[r.correctIndex] ?? "-"}. {r.correctText || "—"}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

interface QForm {
  id?: number; text: string; options: string[]; correctIndex: number; explanation: string;
  video: string; sources: string; exerciseType: string; author: string; subject: string;
  chapter: string; topic: string; subtopic: string; tags: string;
  paper: string; year: string; difficulty: string; track: string;
  stimulus: string; qtype: string; parts: { label: string; text: string; answer: string }[];
  bookId: string; bookPage: string; bookQuote: string;
}
const EMPTY_QFORM: QForm = {
  text: "", options: ["", "", "", ""], correctIndex: 0, explanation: "", video: "",
  sources: "", exerciseType: "direct", author: "", subject: "", chapter: "", topic: "", subtopic: "", tags: "", paper: "",
  year: "", difficulty: "medium", track: "HSC", stimulus: "", qtype: "mcq", parts: [],
  bookId: "", bookPage: "", bookQuote: "",
};

const QDB_COLUMNS = "id,track,subject,paper,chapter,topic,subtopic,type,question,option_a,option_b,option_c,option_d,correct_option,explanation,source,year,difficulty,exercise_type,author,video_url,tags,stimulus";
const QDB_SAMPLE_CSV = [
  QDB_COLUMNS,
  ',Admission,জীববিজ্ঞান,১ম পত্র,কোষ ও এর গঠন,কোষের অঙ্গাণু,মাইটোকন্ড্রিয়া,mcq,"কোষের পাওয়ার হাউস কোনটি?",রাইবোসোম,মাইটোকন্ড্রিয়া,গলজি বডি,লাইসোসোম,2,"মাইটোকন্ড্রিয়ায় ATP তৈরি হয়, তাই একে পাওয়ার হাউস বলে।",মেডিকেল স্ট্যান্ডার্ড,2025,medium,direct,,,কোষ;অঙ্গাণু',
  ',HSC,পদার্থবিজ্ঞান,১ম পত্র,নিউটনীয় বলবিদ্যা,নিউটনের সূত্র,ভরবেগ,mcq,"ভরবেগের একক কোনটি?",kg m/s,kg m/s2,N m,J,1,"ভরবেগ = ভর × বেগ, একক kg m/s।",ঢাকা বোর্ড স্ট্যান্ডার্ড,2024,easy,book,শাহজাহান তপন,,বলবিদ্যা',
  ',SSC,গণিত,,বীজগণিত,সূচক,সূচকের নিয়ম,mcq,"2^3 × 2^2 = কত?",16,32,64,12,2,"2^(3+2) = 2^5 = 32।",কুমিল্লা বোর্ড স্ট্যান্ডার্ড,2023,easy,direct,,,সূচক',
].join("\n");

function QuestionDbAdmin({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const overview = useQuery({
    queryKey: ["questionDb", token],
    queryFn: () => api.questionDbOverview({ token }),
  });
  const [fileName, setFileName] = useState("");
  const [fileText, setFileText] = useState("");
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [mode, setMode] = useState<"add" | "update" | "skipDuplicates">("skipDuplicates");
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof api.importQuestionsDb>> | null>(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [delTrack, setDelTrack] = useState("");
  const [delSubject, setDelSubject] = useState("");
  const [delSource, setDelSource] = useState("");
  const [delYear, setDelYear] = useState("");
  const [delMatched, setDelMatched] = useState<number | null>(null);
  const [defs, setDefs] = useState({ track: "HSC", subject: "", paper: "১ম পত্র", chapter: "", topic: "", source: "", year: "" });
  const [pasteText, setPasteText] = useState("");
  const [copied, setCopied] = useState("");
  const [taxField, setTaxField] = useState<"subject" | "chapter" | "topic" | "subtopic" | "source" | "author" | "track">("topic");
  const [taxFrom, setTaxFrom] = useState("");
  const [taxTo, setTaxTo] = useState("");

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["questionDb"] });
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["questions"] });
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["examCatalog"] });
  };

  const readFile = (file: File) => {
    setFileName(file.name);
    setFormat(file.name.toLowerCase().endsWith(".json") ? "json" : "csv");
    setPreview(null);
    setResult("");
    void file.text().then((text) => setFileText(text)).catch(() => setError("ফাইল পড়া যায়নি।"));
  };

  const importDefaults = {
    track: defs.track, subject: defs.subject.trim(), paper: defs.paper,
    chapter: defs.chapter.trim(), topic: defs.topic.trim(), source: defs.source.trim(),
    year: defs.year ? Number(defs.year) : null,
  };
  const aiPrompt = [
    "তুমি একজন বাংলাদেশি পরীক্ষার প্রশ্ন-সম্পাদক। আমি একটি PDF দিচ্ছি। PDF-এ থাকা MCQ প্রশ্নগুলো হুবহু বের করে শুধু একটি valid JSON array দাও — কোনো ব্যাখ্যা, markdown বা code fence দেবে না।",
    "",
    `প্রসঙ্গ: ট্র্যাক ${defs.track}${defs.subject.trim() ? `, বিষয় ${defs.subject.trim()}` : ""}${defs.paper ? `, ${defs.paper}` : ""}${defs.chapter.trim() ? `, অধ্যায় ${defs.chapter.trim()}` : ""}${defs.source.trim() ? `, উৎস ${defs.source.trim()}` : ""}${defs.year ? `, সাল ${defs.year}` : ""}।`,
    "",
    "নিয়ম:",
    "1. শুধু PDF-এ থাকা প্রশ্নই নেবে — নিজে নতুন প্রশ্ন বানাবে না, কোনো প্রশ্ন বাদও দেবে না।",
    "2. প্রতিটি প্রশ্নে থাকবে: question, option_a, option_b, option_c, option_d, correct_option (1-4), explanation, chapter, topic, subtopic।",
    "3. অধ্যায়/টপিক/সাবটপিক প্রশ্নের বিষয়বস্তু দেখে ঠিকভাবে বসাবে; একই টপিকের প্রশ্নে একই নাম ব্যবহার করবে।",
    "4. PDF-তে উত্তর বা ব্যাখ্যা না থাকলে সঠিক উত্তর নিজে যাচাই করে ছোট, স্পষ্ট বাংলা ব্যাখ্যা লিখবে।",
    "5. উদ্দীপক (stimulus) থাকলে stimulus ক্ষেত্রে রাখবে, নাহলে খালি রাখবে।",
    "6. difficulty হবে easy / medium / hard।",
    "",
    "প্রতিটি আইটেমের গঠন ঠিক এমন হবে:",
    '[{"track":"' + defs.track + '","subject":"' + (defs.subject.trim() || "বিষয়ের নাম") + '","paper":"' + defs.paper + '","chapter":"অধ্যায়ের নাম","topic":"টপিকের নাম","subtopic":"সাবটপিকের নাম","type":"mcq","question":"প্রশ্নের লেখা","option_a":"...","option_b":"...","option_c":"...","option_d":"...","correct_option":1,"explanation":"বাংলা ব্যাখ্যা","source":"' + (defs.source.trim() || "উৎস") + '","year":' + (defs.year || "null") + ',"difficulty":"medium","stimulus":""}]',
  ].join("\n");
  const jsonSchema = JSON.stringify([{
    track: defs.track, subject: defs.subject.trim() || "রসায়ন", paper: defs.paper,
    chapter: defs.chapter.trim() || "অধ্যায়ের নাম", topic: "টপিকের নাম", subtopic: "সাবটপিকের নাম",
    type: "mcq", question: "প্রশ্নের লেখা", option_a: "অপশন ক", option_b: "অপশন খ",
    option_c: "অপশন গ", option_d: "অপশন ঘ", correct_option: 1,
    explanation: "বাংলা ব্যাখ্যা", source: defs.source.trim() || "উৎস",
    year: defs.year ? Number(defs.year) : null, difficulty: "medium", stimulus: "",
  }], null, 2);
  const copyText = (label: string, text: string) => {
    void navigator.clipboard?.writeText(text)
      .then(() => { setCopied(label); setError(""); })
      .catch(() => setError("কপি করা যায়নি — লেখাটি সিলেক্ট করে নিজে কপি করুন।"));
  };

  const dryRun = useMutation({
    mutationFn: () => api.importQuestionsDb({ token, text: fileText, format, mode, dryRun: true, defaults: importDefaults }),
    onSuccess: (r) => { setPreview(r); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });
  const doImport = useMutation({
    mutationFn: () => api.importQuestionsDb({ token, text: fileText, format, mode, dryRun: false, defaults: importDefaults }),
    onSuccess: (r) => {
      setResult(`ইমপোর্ট শেষ: নতুন ${bn(r.imported)}টি যোগ, আপডেট ${bn(r.updated)}টি, বাদ ${bn(r.skipped)}টি (ডুপ্লিকেট ${bn(r.duplicates)}টি), ভুল ${bn(r.errors.length)}টি।${r.taxonomyNew.length ? ` নতুন ট্যাক্সোনমি তৈরি: ${r.taxonomyNew.join(", ")}` : ""}`);
      setPreview(null);
      invalidateAll();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const doExport = useMutation({
    mutationFn: (fmt: "csv" | "json") => api.exportQuestionsDb({ token, format: fmt }),
    onSuccess: (r, fmt) => {
      downloadText(`noor-question-database.${fmt}`, r.text);
      setResult(`${bn(r.count)}টি প্রশ্ন ${fmt.toUpperCase()} ফাইলে ডাউনলোড হয়েছে।`);
    },
    onError: (e) => setError(errMsg(e)),
  });
  const delCheck = useMutation({
    mutationFn: () => api.bulkDeleteQuestions({
      token, track: delTrack, subject: delSubject, source: delSource,
      year: delYear ? Number(delYear) : null, dryRun: true,
    }),
    onSuccess: (r) => { setDelMatched(r.matched); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });
  const delDo = useMutation({
    mutationFn: () => api.bulkDeleteQuestions({
      token, track: delTrack, subject: delSubject, source: delSource,
      year: delYear ? Number(delYear) : null, dryRun: false,
    }),
    onSuccess: (r) => {
      setResult(`${bn(r.deleted)}টি প্রশ্ন মুছে ফেলা হয়েছে।`);
      setDelMatched(null);
      invalidateAll();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const taxDo = useMutation({
    mutationFn: () => api.taxonomyRename({ token, field: taxField, from: taxFrom.trim(), to: taxTo.trim() }),
    onSuccess: (r) => {
      setResult(`ট্যাক্সোনমি বদল হয়েছে: ${bn(r.changed)}টি প্রশ্ন আপডেট হয়েছে।`);
      setTaxFrom(""); setTaxTo("");
      invalidateAll();
    },
    onError: (e) => setError(errMsg(e)),
  });

  const d = overview.data;
  const countChips = (rows: { value: string; count: number }[]) => (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {rows.map((r) => (
        <span key={r.value} className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-sm font-medium">
          {r.value} · {bn(r.count)}টি
        </span>
      ))}
      {rows.length === 0 && <span className="text-sm text-[var(--dim)]">—</span>}
    </div>
  );

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-lg font-bold">PDF → AI → JSON প্রশ্ন আপলোড</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[var(--dim)]">
          <li>নিচে ট্র্যাক, বিষয়, পত্র, অধ্যায় ঠিক করুন (JSON-এ ফাঁকা থাকলে এগুলোই বসবে)।</li>
          <li>“বাংলা AI প্রম্পট কপি করুন” চাপুন, তারপর PDF-সহ যেকোনো AI-কে প্রম্পটটি দিন।</li>
          <li>AI যে JSON দেবে তা ফাইল হিসেবে সেভ করুন অথবা সরাসরি নিচে পেস্ট করুন।</li>
          <li>ফাইল টেনে ছাড়ুন / পেস্ট করুন → “যাচাই করে দেখুন” → প্রিভিউ, ডুপ্লিকেট ও নতুন টপিক দেখে “ইমপোর্ট করুন”।</li>
          <li>ইমপোর্ট হলেই প্রশ্ন, অধ্যায়, টপিক, সাবটপিক অটোমেটিক তৈরি হয়ে ছাত্রদের প্রশ্নব্যাংকে চলে যাবে।</li>
        </ol>
        <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--dim)]">
          এখন প্রশ্ন সরাসরি অ্যাপের সার্ভার ডাটাবেসে ঢুকবে। MongoDB এখনো সংযুক্ত নয় — পাবলিক লঞ্চে
          নিজের সার্ভারে গেলে এই পেজের JSON এক্সপোর্ট দিয়েই MongoDB-তে মাইগ্রেশন করা যাবে।
          কানেকশন স্ট্রিং কখনো চ্যাটে পাঠাবেন না।
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="block">
            <span className={labelCls}>ট্র্যাক</span>
            <select aria-label="ডিফল্ট ট্র্যাক" className={inputCls} value={defs.track}
              onChange={(e) => setDefs({ ...defs, track: e.target.value })}>
              {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t] ?? t}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>বিষয়</span>
            <input aria-label="ডিফল্ট বিষয়" className={inputCls} value={defs.subject}
              onChange={(e) => setDefs({ ...defs, subject: e.target.value })} placeholder="যেমন: রসায়ন" maxLength={80} />
          </label>
          <label className="block">
            <span className={labelCls}>পত্র</span>
            <select aria-label="ডিফল্ট পত্র" className={inputCls} value={defs.paper}
              onChange={(e) => setDefs({ ...defs, paper: e.target.value })}>
              <option value="১ম পত্র">১ম পত্র</option>
              <option value="২য় পত্র">২য় পত্র</option>
              <option value="">পত্র নেই</option>
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>অধ্যায় (ঐচ্ছিক)</span>
            <input aria-label="ডিফল্ট অধ্যায়" className={inputCls} value={defs.chapter}
              onChange={(e) => setDefs({ ...defs, chapter: e.target.value })} placeholder="এক অধ্যায়ের PDF হলে" maxLength={120} />
          </label>
          <label className="block">
            <span className={labelCls}>টপিক (ঐচ্ছিক)</span>
            <input aria-label="ডিফল্ট টপিক" className={inputCls} value={defs.topic}
              onChange={(e) => setDefs({ ...defs, topic: e.target.value })} maxLength={120} />
          </label>
          <label className="block">
            <span className={labelCls}>উৎস (ঐচ্ছিক)</span>
            <input aria-label="ডিফল্ট উৎস" className={inputCls} value={defs.source}
              onChange={(e) => setDefs({ ...defs, source: e.target.value })} placeholder="যেমন: মেডিকেল স্ট্যান্ডার্ড" maxLength={120} />
          </label>
          <label className="block">
            <span className={labelCls}>সাল (ঐচ্ছিক)</span>
            <input aria-label="ডিফল্ট সাল" className={inputCls} value={defs.year} inputMode="numeric"
              onChange={(e) => setDefs({ ...defs, year: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })} placeholder="যেমন: 2025" />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => copyText("prompt", aiPrompt)}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
            {copied === "prompt" ? "প্রম্পট কপি হয়েছে ✓" : "বাংলা AI প্রম্পট কপি করুন"}
          </button>
          <button type="button" onClick={() => copyText("schema", jsonSchema)}
            className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
            {copied === "schema" ? "স্কিমা কপি হয়েছে ✓" : "JSON স্কিমা কপি করুন"}
          </button>
          <button type="button" onClick={() => downloadText("noor-question-schema.json", jsonSchema)}
            className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold">
            JSON স্কিমা ডাউনলোড
          </button>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-bold text-[var(--accent)]">AI প্রম্পটটি দেখুন</summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--surface2)] p-3.5 text-[13px] leading-relaxed">{aiPrompt}</pre>
        </details>
        <h4 className="mt-5 font-bold">প্রশ্ন ডাটাবেসের অবস্থা</h4>
        {overview.isPending ? <p className="mt-3 text-sm text-[var(--dim)]">ডাটাবেসের অবস্থা লোড হচ্ছে…</p>
          : overview.isError ? <p role="alert" className="mt-3 text-sm text-red-300">{errMsg(overview.error)}</p>
          : d && (
            <>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[var(--surface2)] p-4">
                  <p className="text-2xl font-bold">{bn(d.total)}</p>
                  <p className="text-sm text-[var(--dim)]">মোট প্রশ্ন</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface2)] p-4">
                  <p className="text-2xl font-bold">{bn(d.mcq)}</p>
                  <p className="text-sm text-[var(--dim)]">MCQ</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface2)] p-4">
                  <p className="text-2xl font-bold">{bn(d.cq)}</p>
                  <p className="text-sm text-[var(--dim)]">CQ</p>
                </div>
              </div>
              <p className="mt-4 text-sm font-bold">ট্র্যাক অনুযায়ী</p>
              {countChips(d.byTrack)}
              <p className="mt-3 text-sm font-bold">বিষয় অনুযায়ী</p>
              {countChips(d.bySubject)}
              <p className="mt-3 text-sm font-bold">উৎস অনুযায়ী</p>
              {countChips(d.bySource)}
              <p className="mt-4 text-sm font-bold">ডাটাবেস স্ট্যাটাস (টেবিল অনুযায়ী রো)</p>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {d.tables.map((t) => (
                  <p key={t.name} className="flex items-center justify-between rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm">
                    <span>{t.name}</span>
                    <strong>{bn(t.rows)}টি</strong>
                  </p>
                ))}
              </div>
            </>
          )}
      </Card>

      <Card>
        <h3 className="font-bold">JSON / CSV আপলোড ও যাচাই</h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          AI-এর দেওয়া JSON ফাইল নিচের বাক্সে টেনে ছাড়ুন, অথবা JSON লেখা সরাসরি পেস্ট করুন। তারপর “যাচাই করে দেখুন” — ডুপ্লিকেট ও নতুন টপিক আগেই দেখা যাবে।
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadText("noor-question-template.csv", `${QDB_COLUMNS}\n`)}
            className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
            খালি টেমপ্লেট CSV ডাউনলোড
          </button>
          <button type="button" onClick={() => downloadText("noor-question-sample.csv", QDB_SAMPLE_CSV)}
            className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold">
            ভরা নমুনা CSV ডাউনলোড
          </button>
          <button type="button" onClick={() => doExport.mutate("csv")} disabled={doExport.isPending}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            পুরো ডাটাবেস CSV এক্সপোর্ট
          </button>
          <button type="button" onClick={() => doExport.mutate("json")} disabled={doExport.isPending}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            পুরো ডাটাবেস JSON এক্সপোর্ট
          </button>
        </div>

        <label
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault(); setDragOver(false);
            const file = e.dataTransfer.files[0];
            if (file) readFile(file);
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed px-4 py-8 text-center ${dragOver ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)]"}`}>
          <Upload size={26} className="text-[var(--dim)]" aria-hidden />
          <span className="font-bold">{fileName || "CSV / JSON ফাইল এখানে টেনে ছাড়ুন, অথবা ক্লিক করে বেছে নিন"}</span>
          <span className="text-sm text-[var(--dim)]">টেমপ্লেটের কলাম অনুযায়ী সাজানো ফাইল দিন</span>
          <input type="file" accept=".csv,.json,text/csv,application/json" className="sr-only"
            aria-label="প্রশ্নের CSV বা JSON ফাইল আপলোড করুন"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); }} />
        </label>

        <label className="mt-3 block">
          <span className={labelCls}>অথবা JSON এখানে পেস্ট করুন</span>
          <textarea {...FIELDS.importQuestionsDb.text} aria-label="JSON পেস্ট করুন" className={`${inputCls} min-h-28 font-mono text-[13px]`}
            value={pasteText} placeholder='[{"question":"...","option_a":"...","correct_option":1}]'
            onChange={(e) => {
              const v = e.target.value;
              setPasteText(v);
              if (v.trim()) { setFileText(v); setFormat("json"); setFileName("পেস্ট করা JSON"); setPreview(null); }
            }} />
        </label>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className={labelCls}>ইমপোর্ট মোড</span>
            <select aria-label="ইমপোর্ট মোড" className={inputCls} value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="skipDuplicates">ডুপ্লিকেট বাদ দিয়ে যোগ করুন</option>
              <option value="add">সব যোগ করুন</option>
              <option value="update">id অনুযায়ী আপডেট করুন</option>
            </select>
          </label>
          <button type="button" disabled={!fileText || dryRun.isPending} onClick={() => dryRun.mutate()}
            className="rounded-full border-2 border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)] disabled:opacity-50">
            {dryRun.isPending ? "যাচাই হচ্ছে…" : "যাচাই করে দেখুন (প্রিভিউ)"}
          </button>
          {preview && preview.validRows > 0 && (
            <button type="button" disabled={doImport.isPending} onClick={() => doImport.mutate()}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
              {doImport.isPending ? "ইমপোর্ট হচ্ছে…" : `${bn(preview.validRows)}টি প্রশ্ন ইমপোর্ট করুন`}
            </button>
          )}
        </div>

        {preview && (
          <div className="mt-4 rounded-2xl bg-[var(--surface2)] p-4">
            <p className="font-bold">
              মোট {bn(preview.totalRows)}টি সারি · সঠিক {bn(preview.validRows)}টি · ভুল {bn(preview.errors.length)}টি · ডুপ্লিকেট {bn(preview.duplicates)}টি
            </p>
            {preview.taxonomyNew.length > 0 && (
              <p className="mt-1.5 text-sm text-emerald-300">
                ইমপোর্টে নতুন তৈরি হবে: {preview.taxonomyNew.join(", ")}
              </p>
            )}
            {preview.errors.length > 0 && (
              <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto text-sm text-red-300">
                {preview.errors.slice(0, 50).map((e, i) => (
                  <li key={i}>লাইন {bn(e.line)}: {e.message}</li>
                ))}
              </ul>
            )}
            {preview.preview.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-[var(--dim)]">
                      <th className="py-1 pr-3">লাইন</th><th className="py-1 pr-3">ট্র্যাক</th>
                      <th className="py-1 pr-3">বিষয়</th><th className="py-1 pr-3">অধ্যায় / টপিক / সাবটপিক</th>
                      <th className="py-1">প্রশ্ন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.preview.map((r) => (
                      <tr key={r.line} className="border-t border-[var(--border)]">
                        <td className="py-1.5 pr-3">{bn(r.line)}</td>
                        <td className="py-1.5 pr-3">{r.track}</td>
                        <td className="py-1.5 pr-3">{r.subject}</td>
                        <td className="py-1.5 pr-3">{[r.chapter, r.topic, r.subtopic].filter(Boolean).join(" / ")}</td>
                        <td className="max-w-xs truncate py-1.5">{r.question}
                          {r.duplicate && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">ডুপ্লিকেট</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="font-bold">কলাম গাইড — কোন কলামে কী দেবেন</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--dim)]">
          <li><strong className="text-[var(--text)]">id</strong> — নতুন প্রশ্নে খালি রাখুন; আপডেট মোডে পুরনো প্রশ্নের id দিন।</li>
          <li><strong className="text-[var(--text)]">track</strong> — SSC / HSC / Admission (শুধু এই তিনটি)।</li>
          <li><strong className="text-[var(--text)]">subject, paper, chapter, topic, subtopic</strong> — বিষয় → অধ্যায় → টপিক → সাবটপিক; এগুলো দিয়েই টপিকভিত্তিক কাউন্ট তৈরি হয়।</li>
          <li><strong className="text-[var(--text)]">type</strong> — mcq / cq / ka / kha।</li>
          <li><strong className="text-[var(--text)]">question, option_a–option_d</strong> — প্রশ্ন ও চারটি অপশন।</li>
          <li><strong className="text-[var(--text)]">correct_option</strong> — 1–4 অথবা ক/খ/গ/ঘ অথবা a–d।</li>
          <li><strong className="text-[var(--text)]">explanation</strong> — উত্তর খুললে যে ব্যাখ্যা দেখাবে।</li>
          <li><strong className="text-[var(--text)]">source</strong> — যেমন “মেডিকেল স্ট্যান্ডার্ড”, “ঢাকা বোর্ড স্ট্যান্ডার্ড”, “বুয়েট স্ট্যান্ডার্ড” (একাধিক হলে ; দিয়ে আলাদা করুন)।</li>
          <li><strong className="text-[var(--text)]">year, difficulty</strong> — সাল (যেমন 2025), কঠিনের মাত্রা easy / medium / hard।</li>
          <li><strong className="text-[var(--text)]">exercise_type, author</strong> — book (ক ভান্ডার) / author (খ ভান্ডার) / direct; লেখকের নাম থাকলে দিন।</li>
          <li><strong className="text-[var(--text)]">video_url</strong> — ব্যাখ্যার YouTube লিংক (যেকোনো ফরম্যাট চলবে)।</li>
          <li><strong className="text-[var(--text)]">tags</strong> — ; দিয়ে আলাদা করা ট্যাগ।</li>
          <li><strong className="text-[var(--text)]">paper, stimulus</strong> — ১ম পত্র / ২য় পত্র; উদ্দীপক থাকলে stimulus-এ লিখুন। JSON-এ options অ্যারে ও correctIndex (0–3) দিলেও চলবে।</li>
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="font-bold">ফিল্টার দিয়ে বাল্ক ডিলিট</h3>
          <p className="mt-1 text-sm text-[var(--dim)]">অন্তত একটি ফিল্টার বেছে আগে সংখ্যা দেখুন, তারপর নিশ্চিত করে মুছুন।</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>ট্র্যাক</span>
              <select aria-label="ডিলিটের ট্র্যাক" className={inputCls} value={delTrack}
                onChange={(e) => { setDelTrack(e.target.value); setDelMatched(null); }}>
                <option value="">সব ট্র্যাক</option>
                {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t] ?? t}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>বিষয়</span>
              <input {...FIELDS.bulkDeleteQuestions.subject} aria-label="ডিলিটের বিষয়" className={inputCls} value={delSubject}
                onChange={(e) => { setDelSubject(e.target.value); setDelMatched(null); }} placeholder="যেমন: রসায়ন" />
            </label>
            <label className="block">
              <span className={labelCls}>উৎস</span>
              <input {...FIELDS.bulkDeleteQuestions.source} aria-label="ডিলিটের উৎস" className={inputCls} value={delSource}
                onChange={(e) => { setDelSource(e.target.value); setDelMatched(null); }} placeholder="যেমন: মেডিকেল স্ট্যান্ডার্ড" />
            </label>
            <label className="block">
              <span className={labelCls}>সাল</span>
              <input aria-label="ডিলিটের সাল" className={inputCls} value={delYear} inputMode="numeric"
                onChange={(e) => { setDelYear(e.target.value); setDelMatched(null); }} placeholder="যেমন: 2024" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => delCheck.mutate()} disabled={delCheck.isPending}
              className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold disabled:opacity-50">
              কতটি মিলবে দেখুন
            </button>
            {delMatched !== null && (
              <>
                <span className="text-sm font-semibold">{bn(delMatched)}টি প্রশ্ন মিলেছে</span>
                {delMatched > 0 && (
                  <button type="button" onClick={() => delDo.mutate()} disabled={delDo.isPending}
                    className="rounded-full bg-red-600 px-5 py-2.5 font-bold text-white disabled:opacity-50">
                    নিশ্চিত — {bn(delMatched)}টি মুছে ফেলুন
                  </button>
                )}
              </>
            )}
          </div>
        </Card>

        <Card>
          <h3 className="font-bold">ট্যাক্সোনমি ম্যানেজার</h3>
          <p className="mt-1 text-sm text-[var(--dim)]">বিষয়/অধ্যায়/টপিক/সাবটপিক/উৎসের নাম বদলান বা দুটি নাম এক করুন — সব প্রশ্নে একসঙ্গে বদলে যাবে।</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>কোন ক্ষেত্র</span>
              <select aria-label="ট্যাক্সোনমির ক্ষেত্র" className={inputCls} value={taxField}
                onChange={(e) => setTaxField(e.target.value as typeof taxField)}>
                <option value="subject">বিষয়</option>
                <option value="chapter">অধ্যায়</option>
                <option value="topic">টপিক</option>
                <option value="subtopic">সাবটপিক</option>
                <option value="source">উৎস</option>
                <option value="author">লেখক</option>
                <option value="track">ট্র্যাক</option>
              </select>
            </label>
            <span aria-hidden />
            <label className="block">
              <span className={labelCls}>পুরনো নাম</span>
              <input {...FIELDS.taxonomyRename.from} aria-label="পুরনো নাম" className={inputCls} value={taxFrom}
                onChange={(e) => setTaxFrom(e.target.value)} placeholder="যেমন: কোষ" />
            </label>
            <label className="block">
              <span className={labelCls}>নতুন নাম</span>
              <input {...FIELDS.taxonomyRename.to} aria-label="নতুন নাম" className={inputCls} value={taxTo}
                onChange={(e) => setTaxTo(e.target.value)} placeholder="যেমন: কোষের গঠন" />
            </label>
          </div>
          <button type="button" disabled={!taxFrom.trim() || !taxTo.trim() || taxDo.isPending}
            onClick={() => taxDo.mutate()}
            className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            নাম বদলে দিন
          </button>
        </Card>
      </div>

      {result && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-3 font-semibold text-green-300">{result}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 font-semibold text-red-300">{error}</p>}
    </div>
  );
}


// ---- Branding & channel admin sector: logo, wordmark, colours, channel ----
function AdminBranding({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["adminControl", token], queryFn: () => api.adminControlData({ token }) });
  const site = data.data?.site;
  const [form, setForm] = useState<null | {
    brandName: string; siteName: string; tagline: string; primaryColor: string; accentColor: string;
    footerText: string; channelName: string; channelHandle: string; channelUrl: string;
    channelId: string; channelDescription: string; logoBlobKey: string;
  }>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (site && !form) {
      setForm({
        brandName: site.brandName, siteName: site.siteName, tagline: site.tagline,
        primaryColor: site.primaryColor, accentColor: site.accentColor, footerText: site.footerText,
        channelName: site.channelName, channelHandle: site.channelHandle, channelUrl: site.channelUrl,
        channelId: site.channelId, channelDescription: site.channelDescription, logoBlobKey: site.logoBlobKey,
      });
      setLogoPreview(site.logoUrl);
    }
  }, [site, form]);
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminControl"] });
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  };
  const save = useMutation({
    mutationFn: () => api.updateSiteSettings({ token, site: form ?? {} }),
    onSuccess: () => { setNotice("ব্র্যান্ডিং সেভ হয়েছে — হেডার, ফুটার ও রঙ এখনই বদলে গেছে।"); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return api.uploadBrandLogo({ token, dataBase64, mimeType });
    },
    onSuccess: (r) => {
      setForm((f) => (f ? { ...f, logoBlobKey: r.blobKey } : f));
      setLogoPreview(r.url);
      setNotice("নতুন লোগো আপলোড হয়েছে — নিচে “ব্র্যান্ডিং সেভ করুন” চাপলেই সবার জন্য চালু হবে।");
      setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending || !form) return <p className="py-12 text-center text-[var(--dim)]">ব্র্যান্ডিং লোড হচ্ছে…</p>;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });
  const field = (id: string, label: string, key: keyof typeof form, hint?: string) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} aria-label={label} className={inputCls} value={form[key]} onChange={set(key)} />
      {hint && <p className="mt-1 text-xs text-[var(--dim)]">{hint}</p>}
    </div>
  );
  return (
    <div className="mt-4 space-y-4">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2.5 font-semibold text-green-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}

      <Card>
        <h3 className="text-lg font-bold">লোগো ও নাম</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          এখান থেকে লোগো, নাম, ট্যাগলাইন, রঙ আর YouTube চ্যানেলের তথ্য — সব বদলানো যাবে।
          সেভ করলেই ছাত্রদের হেডার ও ফুটারে সঙ্গে সঙ্গে দেখা যাবে।
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-5 rounded-2xl bg-[var(--bg)] p-4" aria-label="ব্র্যান্ডিং প্রিভিউ">
          <span className="flex items-center gap-2.5">
            <img src={logoPreview || defaultLogo} alt="বর্তমান লোগো" className="h-11 w-11 rounded-xl object-cover" />
            <span className="leading-tight">
              <span className="block text-xl font-bold tracking-tight">{form.brandName || "NoorEducation"}</span>
              <span className="block text-xs font-semibold text-[var(--dim)]">{form.tagline}</span>
            </span>
          </span>
          <span className="text-sm text-[var(--dim)]">↑ হেডারে এমন দেখাবে</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label htmlFor="brand-logo-file"
            className="flex cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
            <Upload size={17} /> {upload.isPending ? "আপলোড হচ্ছে…" : "নতুন লোগো আপলোড করুন"}
          </label>
          <input id="brand-logo-file" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
            aria-label="লোগোর ছবি বেছে নিন (JPG, PNG বা WebP)"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <button type="button"
            onClick={() => { setForm({ ...form, logoBlobKey: "" }); setLogoPreview(""); }}
            className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">
            ডিফল্ট লোগোতে ফিরুন
          </button>
          <span className="text-sm text-[var(--dim)]">JPG/PNG/WebP, সর্বোচ্চ ৩ MB। বর্গাকার ছবি সবচেয়ে ভালো দেখায়।</span>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {field("brand-name", "ইংরেজি নাম (একসাথে লাগানো)", "brandName", "হেডার ও ফুটারে এভাবেই দেখাবে, যেমন NoorEducation")}
          {field("brand-site-name", "বাংলা নাম", "siteName")}
          {field("brand-tagline", "ট্যাগলাইন", "tagline", "নামের নিচে ছোট করে দেখায়, যেমন “পড়াশোনার ভিডিও ও প্রশ্নব্যাংক”")}
          <div>
            <label htmlFor="brand-footer" className={labelCls}>ফুটারের লেখা</label>
            <textarea id="brand-footer" aria-label="ফুটারের লেখা" rows={3} className={inputCls}
              value={form.footerText} onChange={set("footerText")} />
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="text-lg font-bold">রঙ</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="brand-primary" className={labelCls}>প্রধান রঙ (বাটন ও অ্যাকসেন্ট)</label>
            <span className="flex items-center gap-3">
              <input id="brand-primary" type="color" aria-label="প্রধান রঙ বেছে নিন"
                className="h-11 w-16 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                value={/^#[0-9a-fA-F]{6}$/.test(form.primaryColor) ? form.primaryColor : "#22c55e"}
                onChange={set("primaryColor")} />
              <input aria-label="প্রধান রঙের হেক্স কোড" className={inputCls}
                value={form.primaryColor} onChange={set("primaryColor")} />
            </span>
          </div>
          <div>
            <label htmlFor="brand-accent" className={labelCls}>দ্বিতীয় রঙ (অ্যাকসেন্ট)</label>
            <span className="flex items-center gap-3">
              <input id="brand-accent" type="color" aria-label="দ্বিতীয় রঙ বেছে নিন"
                className="h-11 w-16 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                value={/^#[0-9a-fA-F]{6}$/.test(form.accentColor) ? form.accentColor : "#f59e0b"}
                onChange={set("accentColor")} />
              <input aria-label="দ্বিতীয় রঙের হেক্স কোড" className={inputCls}
                value={form.accentColor} onChange={set("accentColor")} />
            </span>
          </div>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">প্রধান রঙ বদলালে সব প্রধান বাটন ও হাইলাইট সেই রঙের হয়ে যাবে (ডার্ক মোডে)।</p>
      </Card>

      <Card>
        <h3 className="text-lg font-bold">YouTube চ্যানেল</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          আপনার চ্যানেলের তথ্য এখানে রাখুন। Noor Studio-র “সিঙ্ক” ট্যাবে এই চ্যানেলের লিংক দিলেই
          সর্বশেষ ভিডিওগুলো অটোমেটিক অ্যাপে চলে আসবে — API key লাগবে না।
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field("brand-channel-name", "চ্যানেলের নাম", "channelName")}
          {field("brand-channel-handle", "চ্যানেল হ্যান্ডল (@…)", "channelHandle", "যেমন @NoorEducation")}
          {field("brand-channel-url", "চ্যানেলের লিংক (URL)", "channelUrl", "যেমন https://www.youtube.com/@NoorEducation")}
          {field("brand-channel-id", "চ্যানেল ID (UC…)", "channelId", "YouTube Studio → Settings → Channel → Advanced settings-এ পাবেন")}
        </div>
        <div className="mt-4">
          <label htmlFor="brand-channel-desc" className={labelCls}>চ্যানেলের বিবরণ</label>
          <textarea id="brand-channel-desc" aria-label="চ্যানেলের বিবরণ" rows={3} className={inputCls}
            value={form.channelDescription} onChange={set("channelDescription")} />
        </div>
      </Card>

      <button type="button" disabled={save.isPending} onClick={() => save.mutate()}
        className="w-full rounded-2xl bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)] disabled:opacity-50 sm:w-auto sm:px-10">
        {save.isPending ? "সেভ হচ্ছে…" : "ব্র্যান্ডিং সেভ করুন"}
      </button>
    </div>
  );
}

/** বইয়ের অধ্যায়/টপিক/সাবটপিক — books.tsx না ছুঁয়ে App থেকে upsertBook-এ পাঠানো হয়। */
function AdminBookTaxonomy({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const booksQ = useQuery({ queryKey: ["books", token], queryFn: () => api.listBooks({ token }) });
  const books: any[] = booksQ.data?.books ?? [];
  const [bookId, setBookId] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const pick = (id: string) => {
    setBookId(id); setMsg(""); setError("");
    const b = books.find((x) => String(x.id) === id);
    setChapter(b?.chapter ?? ""); setTopic(b?.topic ?? ""); setSubtopic(b?.subtopic ?? "");
  };
  const save = useMutation({
    mutationFn: () => {
      const b = books.find((x) => String(x.id) === bookId);
      if (!b) throw new Error("আগে একটি বই বাছুন।");
      return api.upsertBook({
        token, id: b.id, title: b.title, subject: b.subject, track: b.track,
        classLabel: b.classLabel, coverColor: b.coverColor, coverEmoji: b.coverEmoji,
        coverUrl: b.coverUrl, driveUrl: b.driveUrl, description: b.description,
        pages: b.pages ?? 0,
        chapter: chapter.trim(), topic: topic.trim(), subtopic: subtopic.trim(),
      });
    },
    onSuccess: () => {
      setMsg("বইয়ের অধ্যায়/টপিক/সাবটপিক সেভ হয়েছে।"); setError("");
      queryClient.invalidateQueries({ queryKey: ["books"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <Card className="mt-4">
      <h3 className="font-medium">📖 বইয়ের অধ্যায় / টপিক / সাবটপিক</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        বই বেছে তার অধ্যায়, টপিক ও সাবটপিক বসান — প্রশ্নের ব্যাখ্যা থেকে “বইয়ে দেখুন” দিলে ছাত্র ঠিক সেই জায়গায় পৌঁছাবে।
      </p>
      {msg && <p role="status" className="mt-3 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{msg}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="book-tax-book" className={labelCls}>বই বাছুন</label>
          <select id="book-tax-book" aria-label="বই বাছুন" className={inputCls} value={bookId}
            onChange={(e) => pick(e.target.value)}>
            <option value="">— বই বাছুন —</option>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.subject})</option>)}
          </select>
          {books.length === 0 && !booksQ.isPending && (
            <p className="mt-1.5 text-sm text-[var(--dim)]">এখনো কোনো বই নেই — নিচের ফর্মে আগে বই যোগ করুন।</p>
          )}
        </div>
        <div>
          <label htmlFor="book-tax-chapter" className={labelCls}>অধ্যায়</label>
          <input id="book-tax-chapter" aria-label="বইয়ের অধ্যায়" className={inputCls} value={chapter}
            onChange={(e) => setChapter(e.target.value)} placeholder="যেমন: গুণগত রসায়ন" />
        </div>
        <div>
          <label htmlFor="book-tax-topic" className={labelCls}>টপিক</label>
          <input id="book-tax-topic" aria-label="বইয়ের টপিক" className={inputCls} value={topic}
            onChange={(e) => setTopic(e.target.value)} placeholder="যেমন: বাফার দ্রবণ" />
        </div>
        <div>
          <label htmlFor="book-tax-subtopic" className={labelCls}>সাবটপিক</label>
          <input id="book-tax-subtopic" aria-label="বইয়ের সাবটপিক" className={inputCls} value={subtopic}
            onChange={(e) => setSubtopic(e.target.value)} placeholder="যেমন: বাফার দ্রবণের pH" />
        </div>
      </div>
      <button type="button" disabled={!bookId || save.isPending} onClick={() => save.mutate()}
        className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
        {save.isPending ? "সেভ হচ্ছে…" : "অধ্যায়/টপিক সেভ করুন"}
      </button>
    </Card>
  );
}

function AdminPanel({ token, searchQuery = "" }: { token: string; searchQuery?: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"overview" | "branding" | "control" | "questions" | "add" | "bulk" | "qdb" | "tags" | "students" | "reports" | "exams" | "studio" | "lessons" | "explanation" | "admission" | "groups" | "game" | "content" | "sync" | "discussion" | "books" | "notes" | "admchart">("overview");
  const [form, setForm] = useState<QForm>(EMPTY_QFORM);
  const [bulkText, setBulkText] = useState("");
  const [bulkResult, setBulkResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (searchQuery) { setSearch(searchQuery); setTab("questions"); }
  }, [searchQuery]);
  const [tagKind, setTagKind] = useState<"source" | "author" | "subject" | "chapter">("source");
  const [tagValue, setTagValue] = useState("");

  const admin = useQuery({ queryKey: ["admin", token], queryFn: () => api.adminOverview({ token }) });
  const adminBooksQ = useQuery({
    queryKey: ["books", token], queryFn: () => api.listBooks({ token }),
    enabled: tab === "add",
  });
  const adminBooks: any[] = adminBooksQ.data?.books ?? [];
  const d: AdminData | undefined = admin.data;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["questions"] });
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  const saveQ = useMutation({
    mutationFn: () => api.upsertQuestion({
      token,
      question: {
        ...(form.id ? { id: form.id } : {}),
        text: form.text, options: form.options, correctIndex: form.correctIndex,
        explanation: form.explanation, video: form.video,
        sources: form.sources.split(",").map((s) => s.trim()).filter(Boolean),
        exerciseType: form.exerciseType as "book" | "author" | "direct",
        author: form.author, subject: form.subject, chapter: form.chapter,
        topic: form.topic, subtopic: form.subtopic,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        paper: form.paper,
        year: form.year ? Number(form.year) : null,
        difficulty: form.difficulty as "easy" | "medium" | "hard",
        track: form.track as Track,
        stimulus: form.stimulus,
        bookId: form.bookId ? Number(form.bookId) : null,
        bookPage: form.bookPage ? Number(form.bookPage) : null,
        bookQuote: form.bookQuote.trim(),
        qtype: form.qtype as "mcq" | "cq",
        parts: form.parts.filter((p) => p.text.trim()),
      },
    }),
    onSuccess: () => {
      setNotice(form.id ? "প্রশ্ন আপডেট হয়েছে। ছাত্রদের প্রশ্ন ব্যাংকে এখনই দেখা যাবে।" : "নতুন প্রশ্ন যোগ হয়েছে। ছাত্রদের প্রশ্ন ব্যাংকে এখনই দেখা যাবে।");
      setError(""); setForm(EMPTY_QFORM); setTab("questions"); invalidate();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteQ = useMutation({
    mutationFn: (id: number) => api.deleteQuestion({ token, id }),
    onSuccess: () => { setNotice("প্রশ্ন মুছে ফেলা হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const bulk = useMutation({
    mutationFn: () => api.bulkImport({ token, text: bulkText }),
    onSuccess: (r) => { setBulkResult(r); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const addTag = useMutation({
    mutationFn: () => api.addTag({ token, kind: tagKind, value: tagValue }),
    onSuccess: () => { setTagValue(""); setNotice("ট্যাগ যোগ হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteTag = useMutation({
    mutationFn: (id: number) => api.deleteTag({ token, id }),
    onSuccess: invalidate,
    onError: (e) => setError(errMsg(e)),
  });

  const editQuestion = (q: Question) => {
    setForm({
      id: q.id, text: q.text, options: [...q.options], correctIndex: q.correctIndex,
      explanation: q.explanation, video: q.videoId ? `https://www.youtube.com/watch?v=${q.videoId}` : "",
      sources: q.sources.join(", "), exerciseType: q.exerciseType, author: q.author,
      subject: q.subject, chapter: q.chapter, topic: q.topic, subtopic: q.subtopic,
      tags: q.tags.join(", "), paper: q.paper, year: q.year ? String(q.year) : "",
      difficulty: q.difficulty, track: q.track,
      stimulus: q.stimulus, qtype: q.qtype, parts: q.parts.map((p) => ({ ...p })),
      bookId: (q as any).bookId ? String((q as any).bookId) : "",
      bookPage: (q as any).bookPage ? String((q as any).bookPage) : "",
      bookQuote: (q as any).bookQuote ?? "",
    });
    setTab("add");
  };
  const submitQ = (ev: FormEvent) => {
    ev.preventDefault();
    if (!form.text.trim()) { setError("প্রশ্নের লেখা দিন।"); return; }
    if (form.qtype === "mcq" && form.options.some((o) => !o.trim())) { setError("৪টি অপশনই পূরণ করুন।"); return; }
    if (form.qtype === "cq" && form.parts.every((p) => !p.text.trim())) { setError("CQ-এর অন্তত একটি অংশ (ক/খ/গ/ঘ) দিন।"); return; }
    if (!form.subject.trim()) { setError("বিষয় দিন।"); return; }
    setError("");
    saveQ.mutate();
  };

  const tabs = [
    ["overview", "সারসংক্ষেপ"], ["branding", "ব্র্যান্ডিং ও চ্যানেল 🎨"], ["control", "নিয়ন্ত্রণ কেন্দ্র"], ["questions", "সব প্রশ্ন"], ["add", form.id ? "প্রশ্ন এডিট" : "প্রশ্ন যোগ"],
    ["qdb", "PDF → JSON প্রশ্ন আপলোড"], ["bulk", "বাল্ক ইমপোর্ট (টেক্সট)"], ["studio", "Noor Studio 🎬"], ["exams", "পরীক্ষা ব্যবস্থাপনা"],
    ["lessons", "লেসন ব্যবস্থাপনা"], ["books", "বই ব্যবস্থাপনা 📚"], ["notes", "নোট ব্যবস্থাপনা 📝"], ["explanation", "ব্যাখ্যা ভিডিও"],
    ["admission", "অ্যাডমিশন ক্যালেন্ডার"], ["admchart", "ভর্তি চার্ট 🎓"], ["groups", "মডেল গ্রুপ"],
    ["game", "গেমিফিকেশন ও অ্যানালিটিক্স"],
    ["content", "কনটেন্ট (ব্লগ/FAQ/পেজ)"],
    ["discussion", "ডিসকাশন মডারেশন"], ["sync", "সিঙ্ক ও লঞ্চ"],
    ["tags", "ট্যাগ ব্যবস্থাপনা"], ["students", "ছাত্র তালিকা"],
    ["reports", `রিপোর্ট${d && d.reports.some((r) => r.status === "pending") ? ` (${bn(d.reports.filter((r) => r.status === "pending").length)} অপেক্ষমাণ)` : ""}`],
  ] as const;
  const filteredQ = (d?.questions ?? []).filter((q) =>
    !search || q.text.toLowerCase().includes(search.toLowerCase()) || q.subject.includes(search)
    || q.chapter.includes(search) || q.topic.includes(search) || q.subtopic.includes(search)
    || q.sources.some((src) => src.includes(search)));
  const tagGroups: { kind: string; label: string }[] = [
    { kind: "source", label: "উৎস" }, { kind: "author", label: "লেখক" },
    { kind: "subject", label: "বিষয়" }, { kind: "chapter", label: "অধ্যায়" },
  ];
  const bulkSample = [
    "বাংলাদেশের রাজধানী কোনটি? | ঢাকা | চট্টগ্রাম | খুলনা | রাজশাহী | 1 | বাংলাদেশের রাজধানী ঢাকা। | সাধারণ জ্ঞান | বাংলাদেশ | Admission | ভার্সিটি স্ট্যান্ডার্ড | direct |  | 2024 | easy |",
    "2 + 2 × 3 = কত? | 12 | 8 | 10 | 6 | 2 | গুণ আগে: 2 + 6 = 8। | উচ্চতর গণিত | পাটিগণিত | SSC |  | direct |  |  | easy |",
  ].join("\n");

  return (
    <div className="py-6">
      <h2 className="text-2xl font-bold">অ্যাডমিন প্যানেল</h2>
      <p className="text-sm text-[var(--dim)]">প্রশ্ন, পরীক্ষা, লেসন (অধ্যায়/ক্লাস/YouTube লিংক), ব্যাখ্যা ভিডিও, অ্যাডমিশন ক্যালেন্ডার ও নোটিশ, মডেল টেস্ট গ্রুপ, গেমিফিকেশন (XP/স্ট্রিক/চ্যালেঞ্জ/ব্যাজ) ও অ্যানালিটিক্স, ট্যাগ, ছাত্র ও রিপোর্ট — সব নিয়ন্ত্রণ এখান থেকে। পরিবর্তন সঙ্গে সঙ্গে ছাত্রদের পেজে দেখা যাবে।</p>
      {notice && <p role="status" className="mt-4 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      <div className="mt-4 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="অ্যাডমিন ট্যাব">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            onClick={() => { setTab(key); if (key === "add" && tab !== "add") setForm(EMPTY_QFORM); }}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${tab === key ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>

      {admin.isPending ? <AppSkeleton label="অ্যাডমিন প্যানেল লোড হচ্ছে" /> : d && (
        <>
          {tab === "branding" && <AdminBranding token={token} />}
          {tab === "control" && <AdminControl token={token} />}
          {tab === "studio" && <AdminStudio token={token} />}
          {tab === "books" && (<><AdminBookTaxonomy token={token} /><AdminBooks token={token} /></>)}
          {tab === "notes" && <AdminNotes token={token} />}
          {tab === "admchart" && <div className="mt-4"><AdminAdmission token={token} /></div>}
          {tab === "exams" && <AdminExams token={token} questions={d.questions} />}
          {tab === "game" && <AdminGamification token={token} />}
          {tab === "content" && <div className="mt-4"><AdminContent token={token} /></div>}
          {tab === "discussion" && <div className="mt-4"><AdminDiscussionMod token={token} /></div>}
          {tab === "sync" && <div className="mt-4"><AdminSyncLaunch token={token} /></div>}
          {(tab === "lessons" || tab === "explanation" || tab === "admission" || tab === "groups") && (
            <AdminBatch1 token={token} section={tab} />
          )}
          {tab === "overview" && (
            <div className="mt-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Stat label="মোট প্রশ্ন" value={bn(d.stats.questions)} />
                <Stat label="নমুনা প্রশ্ন" value={bn(d.stats.sampleQuestions)} />
                <Stat label="ছাত্র" value={bn(d.stats.students)} />
                <Stat label="মোট প্র্যাকটিস" value={bn(d.stats.attempts)} />
                <Stat label="রিপোর্ট" value={bn(d.reports.length)} />
              </div>
              <Card className="mt-4">
                <h3 className="font-bold">দ্রুত কাজ</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setForm(EMPTY_QFORM); setTab("add"); }} className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">+ নতুন প্রশ্ন যোগ করুন</button>
                  <button type="button" onClick={() => setTab("bulk")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">বাল্ক ইমপোর্ট</button>
                  <button type="button" onClick={() => setTab("exams")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">পরীক্ষা ব্যবস্থাপনা</button>
                  <button type="button" onClick={() => setTab("studio")} className="rounded-full bg-red-600 px-5 py-2.5 font-bold text-white">🎬 Noor Studio — ভিডিও সিঙ্ক</button>
                  <button type="button" onClick={() => setTab("branding")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">🎨 ব্র্যান্ডিং ও চ্যানেল</button>
                  <button type="button" onClick={() => setTab("lessons")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">লেসন ব্যবস্থাপনা</button>
                  <button type="button" onClick={() => setTab("admission")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">অ্যাডমিশন ক্যালেন্ডার</button>
                  <button type="button" onClick={() => setTab("groups")} className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">মডেল গ্রুপ</button>
                  <button type="button" onClick={() => setTab("students")} className="rounded-full border border-[var(--border)] px-5 py-2.5 font-medium">ছাত্র তালিকা দেখুন</button>
                  <button type="button" onClick={() => setTab("reports")} className="rounded-full border border-[var(--border)] px-5 py-2.5 font-medium">রিপোর্ট দেখুন</button>
                </div>
                <p className="mt-4 text-sm text-[var(--dim)]">
                  লেসন ব্যবস্থাপনায় অধ্যায় ও ক্লাসে নিজের YouTube লিংক বসান; অ্যাডমিশন ক্যালেন্ডারে আসল তারিখ ও নোটিশ দিন;
                  মডেল গ্রুপে গ্রুপ/ইউনিট বানিয়ে মডেল টেস্ট যুক্ত করুন। নমুনা কনটেন্ট এডিট করলেই আপনার আসল কনটেন্ট হয়ে যাবে।
                  গেমিফিকেশন ট্যাবে XP, স্ট্রিক ফ্রিজ ও চ্যালেঞ্জের সেটিংস বদলানো যায়, সঙ্গে অ্যানালিটিক্সও দেখা যায়।
                </p>
              </Card>
            </div>
          )}

          {tab === "questions" && (
            <div className="mt-4">
              <SearchBox value={search} onChange={setSearch} label="প্রশ্ন খুঁজুন"
                placeholder="প্রশ্ন, বিষয়, অধ্যায়, টপিক বা সাবটপিক খুঁজুন…" />
              <p className="mt-2 text-sm text-[var(--dim)]">{bn(filteredQ.length)}টি প্রশ্ন</p>
              <ul className="mt-3 space-y-2">
                {filteredQ.map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{q.qtype === "cq" ? `CQ: ${q.stimulus.slice(0, 90)}…` : q.text}</p>
                      <p className="mt-0.5 text-xs text-[var(--dim)]">
                        {q.qtype === "cq" ? "সৃজনশীল · " : "MCQ · "}{q.subject}{q.chapter ? ` · ${q.chapter}` : ""} · {TRACK_BN[q.track] ?? q.track}
                        {q.sources.length ? ` · উৎস: ${q.sources.join(", ")}` : " · সরাসরি বানানো"}
                        {q.author ? ` · লেখক: ${q.author}` : ""}{q.videoId ? " · 🎬 ভিডিও আছে" : ""}
                        {q.stimulus && q.qtype === "mcq" ? " · উদ্দীপক আছে" : ""}
                        {q.isSample ? " · নমুনা" : ""}
                      </p>
                    </div>
                    <button type="button" onClick={() => editQuestion(q)} aria-label={`এডিট করুন: ${q.text}`}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    <button type="button" onClick={() => deleteQ.mutate(q.id)} aria-label={`মুছুন: ${q.text}`}
                      className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-bold text-red-300">মুছুন</button>
                  </li>
                ))}
              </ul>
              {filteredQ.length === 0 && <p className="py-8 text-center text-[var(--dim)]">কোনো প্রশ্ন পাওয়া যায়নি।</p>}
            </div>
          )}

          {tab === "add" && (
            <Card className="mt-4">
              <h3 className="font-bold">{form.id ? "প্রশ্ন এডিট করুন" : "নতুন প্রশ্ন যোগ করুন"}</h3>
              <form onSubmit={submitQ} className="mt-4 space-y-4">
                <div>
                  <span className={labelCls}>প্রশ্নের ধরন</span>
                  <div className="flex gap-2">
                    {([["mcq", "MCQ"], ["cq", "CQ (সৃজনশীল)"]] as const).map(([v, l]) => (
                      <button key={v} type="button" onClick={() => setForm({
                        ...form, qtype: v,
                        parts: v === "cq" && form.parts.length === 0
                          ? LETTERS.map((label) => ({ label, text: "", answer: "" })) : form.parts,
                      })} aria-pressed={form.qtype === v}
                        className={`rounded-full px-5 py-2 font-bold ${form.qtype === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="q-stimulus" className={labelCls}>উদ্দীপক (ঐচ্ছিক — একই উদ্দীপকের প্রশ্নগুলোতে হুবহু একই লেখা দিন)</label>
                  <textarea {...FIELDS.upsertQuestion.question.stimulus} id="q-stimulus" aria-label="উদ্দীপক" className={inputCls} rows={3} value={form.stimulus}
                    onChange={(e) => setForm({ ...form, stimulus: e.target.value })} placeholder="উদ্দীপকের অনুচ্ছেদ" />
                </div>
                <div>
                  <label htmlFor="q-text" className={labelCls}>{form.qtype === "cq" ? "শিরোনাম *" : "প্রশ্ন *"}</label>
                  <textarea {...FIELDS.upsertQuestion.question.text} id="q-text" aria-label="প্রশ্ন" className={inputCls} rows={2} value={form.text}
                    onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder={form.qtype === "cq" ? "সৃজনশীল প্রশ্ন" : "প্রশ্নের লেখা"} />
                </div>
                {form.qtype === "mcq" ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {form.options.map((opt, i) => (
                        <div key={i}>
                          <label htmlFor={`q-opt-${i}`} className={labelCls}>অপশন {LETTERS[i]} *</label>
                          <input id={`q-opt-${i}`} aria-label={`অপশন ${LETTERS[i]}`} className={inputCls} value={opt}
                            onChange={(e) => {
                              const options = [...form.options];
                              options[i] = e.target.value;
                              setForm({ ...form, options });
                            }} />
                        </div>
                      ))}
                    </div>
                    <div>
                      <span className={labelCls}>সঠিক উত্তর *</span>
                      <div className="flex gap-2">
                        {LETTERS.map((l, i) => (
                          <button key={l} type="button" onClick={() => setForm({ ...form, correctIndex: i })}
                            aria-label={`সঠিক উত্তর অপশন ${l}`} aria-pressed={form.correctIndex === i}
                            className={`rounded-full px-5 py-2 font-bold ${form.correctIndex === i ? "bg-green-500 text-black" : "border border-[var(--border)] text-[var(--dim)]"}`}>
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    {form.parts.map((part, i) => (
                      <div key={part.label} className="rounded-xl bg-[var(--surface2)] p-4">
                        <label htmlFor={`cq-part-${i}`} className={labelCls}>{part.label}. অংশের প্রশ্ন</label>
                        <textarea id={`cq-part-${i}`} aria-label={`${part.label} অংশের প্রশ্ন`} className={inputCls} rows={2} value={part.text}
                          onChange={(e) => {
                            const parts = form.parts.map((p, j) => j === i ? { ...p, text: e.target.value } : p);
                            setForm({ ...form, parts });
                          }} />
                        <label htmlFor={`cq-ans-${i}`} className={`${labelCls} mt-3`}>{part.label}. অংশের উত্তর/ব্যাখ্যা</label>
                        <textarea id={`cq-ans-${i}`} aria-label={`${part.label} অংশের উত্তর`} className={inputCls} rows={2} value={part.answer}
                          onChange={(e) => {
                            const parts = form.parts.map((p, j) => j === i ? { ...p, answer: e.target.value } : p);
                            setForm({ ...form, parts });
                          }} />
                      </div>
                    ))}
                  </div>
                )}
                <div>
                  <label htmlFor="q-exp" className={labelCls}>ব্যাখ্যা</label>
                  <textarea {...FIELDS.upsertQuestion.question.explanation} id="q-exp" aria-label="ব্যাখ্যা" className={inputCls} rows={3} value={form.explanation}
                    onChange={(e) => setForm({ ...form, explanation: e.target.value })} placeholder="কেন এই উত্তর সঠিক, সহজে বুঝিয়ে লিখুন" />
                </div>
                <div>
                  <label htmlFor="q-video" className={labelCls}>ব্যাখ্যার YouTube ভিডিও লিংক/ID (ঐচ্ছিক)</label>
                  <input {...FIELDS.upsertQuestion.question.video} id="q-video" aria-label="ব্যাখ্যার ভিডিও লিংক" className={inputCls} value={form.video}
                    onChange={(e) => setForm({ ...form, video: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
                </div>
                <fieldset className="rounded-2xl border border-[var(--border)] p-4">
                  <legend className="px-2 text-sm font-bold text-[var(--accent)]">📖 বইয়ের রেফারেন্স (ঐচ্ছিক)</legend>
                  <p className="-mt-1 text-sm text-[var(--dim)]">
                    বই, পৃষ্ঠা ও বইয়ের লেখা দিলে ব্যাখ্যার উপরে “📖 বই থেকে” উদ্ধৃতি আর “বইয়ে দেখুন” বাটন দেখাবে।
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="q-book" className={labelCls}>বই বাছুন</label>
                      <select id="q-book" aria-label="বই বাছুন" className={inputCls} value={form.bookId}
                        onChange={(e) => setForm({ ...form, bookId: e.target.value })}>
                        <option value="">— বই নেই —</option>
                        {adminBooks.map((b) => (
                          <option key={b.id} value={b.id}>{b.title} ({b.subject})</option>
                        ))}
                      </select>
                      {adminBooks.length === 0 && !adminBooksQ.isPending && (
                        <p className="mt-1.5 text-sm text-[var(--dim)]">কোনো বই নেই — “বই ব্যবস্থাপনা” ট্যাবে আগে বই যোগ করুন।</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="q-book-page" className={labelCls}>পৃষ্ঠা নম্বর</label>
                      <input id="q-book-page" aria-label="বইয়ের পৃষ্ঠা নম্বর" type="number" min={1} className={inputCls}
                        value={form.bookPage} onChange={(e) => setForm({ ...form, bookPage: e.target.value })}
                        placeholder="যেমন: ১২৩ / 123" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <label htmlFor="q-book-quote" className={labelCls}>বই থেকে উদ্ধৃতি (quote)</label>
                    <textarea id="q-book-quote" aria-label="বই থেকে উদ্ধৃতি" className={inputCls} rows={3}
                      value={form.bookQuote} onChange={(e) => setForm({ ...form, bookQuote: e.target.value })}
                      placeholder="বইয়ের যে লাইন/অনুচ্ছেদ থেকে উত্তর আসে, সেটা এখানে লিখুন" />
                  </div>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="q-subject" className={labelCls}>বিষয় *</label>
                    <input {...FIELDS.upsertQuestion.question.subject} id="q-subject" aria-label="বিষয়" className={inputCls} value={form.subject} list="subject-list"
                      onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="যেমন: পদার্থবিজ্ঞান" />
                    <datalist id="subject-list">
                      {d.tags.filter((t) => t.kind === "subject").map((t) => <option key={t.id} value={t.value} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="q-chapter" className={labelCls}>অধ্যায়</label>
                    <input {...FIELDS.upsertQuestion.question.chapter} id="q-chapter" aria-label="অধ্যায়" className={inputCls} value={form.chapter} list="chapter-list"
                      onChange={(e) => setForm({ ...form, chapter: e.target.value })} />
                    <datalist id="chapter-list">
                      {d.tags.filter((t) => t.kind === "chapter").map((t) => <option key={t.id} value={t.value} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="q-topic" className={labelCls}>টপিক</label>
                    <input {...FIELDS.upsertQuestion.question.topic} id="q-topic" aria-label="টপিক" className={inputCls} value={form.topic} list="topic-list"
                      onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="যেমন: কোষের অঙ্গাণু" />
                    <datalist id="topic-list">
                      {d.tags.filter((t) => t.kind === "topic").map((t) => <option key={t.id} value={t.value} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="q-subtopic" className={labelCls}>সাবটপিক</label>
                    <input {...FIELDS.upsertQuestion.question.subtopic} id="q-subtopic" aria-label="সাবটপিক" className={inputCls} value={form.subtopic} list="subtopic-list"
                      onChange={(e) => setForm({ ...form, subtopic: e.target.value })} placeholder="যেমন: মাইটোকন্ড্রিয়া" />
                    <datalist id="subtopic-list">
                      {d.tags.filter((t) => t.kind === "subtopic").map((t) => <option key={t.id} value={t.value} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="q-tags" className={labelCls}>ট্যাগ (কমা দিয়ে)</label>
                    <input id="q-tags" aria-label="ট্যাগ" className={inputCls} value={form.tags}
                      onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="কোষ, অঙ্গাণু" />
                  </div>
                  <div>
                    <label htmlFor="q-paper" className={labelCls}>পত্র</label>
                    <select id="q-paper" aria-label="পত্র" className={inputCls} value={form.paper}
                      onChange={(e) => setForm({ ...form, paper: e.target.value })}>
                      <option value="">পত্র উল্লেখ নেই</option>
                      <option value="১ম পত্র">১ম পত্র</option>
                      <option value="২য় পত্র">২য় পত্র</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-track" className={labelCls}>ট্র্যাক</label>
                    <select id="q-track" aria-label="ট্র্যাক" className={inputCls} value={form.track}
                      onChange={(e) => setForm({ ...form, track: e.target.value })}>
                      {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-sources" className={labelCls}>উৎস (কমা দিয়ে একাধিক)</label>
                    <input id="q-sources" aria-label="উৎস" className={inputCls} value={form.sources}
                      onChange={(e) => setForm({ ...form, sources: e.target.value })}
                      placeholder="মেডিকেল স্ট্যান্ডার্ড, বুয়েট স্ট্যান্ডার্ড, ঢাকা বোর্ড স্ট্যান্ডার্ড…" />
                  </div>
                  <div>
                    <label htmlFor="q-exercise" className={labelCls}>অনুশীলনীর ধরন</label>
                    <select id="q-exercise" aria-label="অনুশীলনীর ধরন" className={inputCls} value={form.exerciseType}
                      onChange={(e) => setForm({ ...form, exerciseType: e.target.value })}>
                      {Object.entries(EXERCISE_BN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-author" className={labelCls}>লেখক (লেখকভিত্তিক হলে)</label>
                    <input {...FIELDS.upsertQuestion.question.author} id="q-author" aria-label="লেখক" className={inputCls} value={form.author} list="author-list"
                      onChange={(e) => setForm({ ...form, author: e.target.value })} />
                    <datalist id="author-list">
                      {d.tags.filter((t) => t.kind === "author").map((t) => <option key={t.id} value={t.value} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="q-year" className={labelCls}>সাল (কবে এসেছিল)</label>
                    <input {...FIELDS.upsertQuestion.question.year} id="q-year" aria-label="সাল" type="number" className={inputCls} value={form.year}
                      onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="2024" />
                  </div>
                  <div>
                    <label htmlFor="q-diff" className={labelCls}>কঠিনের মাত্রা</label>
                    <select id="q-diff" aria-label="কঠিনের মাত্রা" className={inputCls} value={form.difficulty}
                      onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                      {Object.entries(DIFF_BN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="submit" disabled={saveQ.isPending} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
                    {saveQ.isPending ? "সংরক্ষণ হচ্ছে…" : form.id ? "আপডেট সংরক্ষণ করুন" : "প্রশ্ন যোগ করুন"}
                  </button>
                  {form.id && (
                    <button type="button" onClick={() => { setForm(EMPTY_QFORM); setTab("questions"); }}
                      className="rounded-full border border-[var(--border)] px-6 py-2.5 font-medium">বাতিল</button>
                  )}
                </div>
              </form>
            </Card>
          )}

          {tab === "qdb" && (
            <div className="mt-4"><QuestionDbAdmin token={token} /></div>
          )}
          {tab === "bulk" && (
            <Card className="mt-4">
              <h3 className="font-bold">বাল্ক ইমপোর্ট — একসাথে অনেক প্রশ্ন</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">CSV/JSON ফাইল আপলোড, টেমপ্লেট ও এক্সপোর্টের জন্য “প্রশ্ন ডাটাবেস” ট্যাব ব্যবহার করুন। এখানে সরাসরি টেক্সট পেস্ট করে যোগ করা যায়।</p>
              <div className="mt-3 rounded-xl bg-[var(--surface2)] p-4 text-sm leading-relaxed">
                <p><strong>ফরম্যাট ১ (লাইনভিত্তিক):</strong> প্রতি লাইনে একটি প্রশ্ন, অংশগুলো <code>|</code> বা Tab দিয়ে আলাদা:</p>
                <p className="mt-1 break-words text-[var(--dim)]">
                  প্রশ্ন | অপশন ক | অপশন খ | অপশন গ | অপশন ঘ | সঠিক (1-4) | ব্যাখ্যা | বিষয় | অধ্যায় | ট্র্যাক (HSC/SSC/Admission…) |
                  উৎস (কমা দিয়ে) | অনুশীলনী (book/author/direct) | লেখক | সাল | মাত্রা (easy/medium/hard) | YouTube লিংক
                </p>
                <p className="mt-2"><strong>ফরম্যাট ২ (JSON):</strong> <code>[{`{"text":"…","options":["…","…","…","…"],"correct":1,"explanation":"…","subject":"…","chapter":"…","track":"HSC","sources":["BUET"],"exerciseType":"book","author":"","year":2024,"difficulty":"medium","video":""}`}]</code></p>
                <button type="button" onClick={() => setBulkText(bulkSample)} className="mt-3 rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                  নমুনা ফরম্যাট বসান
                </button>
              </div>
              <label htmlFor="bulk-text" className={`${labelCls} mt-4`}>প্রশ্নগুলো এখানে পেস্ট করুন</label>
              <textarea {...FIELDS.bulkImport.text} id="bulk-text" aria-label="বাল্ক ইমপোর্টের প্রশ্ন" className={`${inputCls} font-mono text-sm`} rows={10}
                value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder="প্রতি লাইনে একটি প্রশ্ন…" />
              <button type="button" disabled={bulk.isPending || !bulkText.trim()}
                onClick={() => { setBulkResult(null); bulk.mutate(); }}
                className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
                {bulk.isPending ? "ইমপোর্ট হচ্ছে…" : "ইমপোর্ট করুন"}
              </button>
              {bulkResult && (
                <div role="status" className="mt-4 rounded-xl bg-[var(--surface2)] p-4 text-sm">
                  <p className="font-bold text-green-300">{bn(bulkResult.imported)}টি প্রশ্ন ইমপোর্ট হয়েছে।</p>
                  {bulkResult.errors.length > 0 && (
                    <>
                      <p className="mt-2 font-bold text-red-300">যেগুলো হয়নি:</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-[var(--dim)]">
                        {bulkResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </Card>
          )}

          {tab === "tags" && (
            <div className="mt-4">
              <Card>
                <h3 className="font-bold">নতুন ট্যাগ যোগ করুন</h3>
                <form className="mt-3 flex flex-wrap gap-2" onSubmit={(ev) => {
                  ev.preventDefault();
                  if (!tagValue.trim()) { setError("ট্যাগের নাম লিখুন।"); return; }
                  addTag.mutate();
                }}>
                  <select aria-label="ট্যাগের ধরন" className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
                    value={tagKind} onChange={(e) => setTagKind(e.target.value as typeof tagKind)}>
                    {tagGroups.map((g) => <option key={g.kind} value={g.kind}>{g.label}</option>)}
                  </select>
                  <input {...FIELDS.addTag.value} aria-label="ট্যাগের নাম" className="min-w-48 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5"
                    value={tagValue} onChange={(e) => setTagValue(e.target.value)} placeholder="যেমন: জাহাঙ্গীরনগর বিশ্ববিদ্যালয়" />
                  <button type="submit" disabled={addTag.isPending} className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">যোগ করুন</button>
                </form>
              </Card>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {tagGroups.map((g) => (
                  <Card key={g.kind}>
                    <h3 className="font-bold">{g.label} ({bn(d.tags.filter((t) => t.kind === g.kind).length)})</h3>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {d.tags.filter((t) => t.kind === g.kind).map((t) => (
                        <span key={t.id} className="flex items-center gap-1 rounded-full bg-[var(--surface2)] py-0.5 pl-3 pr-1 text-sm">
                          {t.value}
                          <button type="button" onClick={() => deleteTag.mutate(t.id)} aria-label={`ট্যাগ মুছুন: ${t.value}`}
                            className="flex h-6 w-6 items-center justify-center rounded-full text-red-300">×</button>
                        </span>
                      ))}
                      {d.tags.filter((t) => t.kind === g.kind).length === 0 && (
                        <p className="text-sm text-[var(--dim)]">কোনো ট্যাগ নেই।</p>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              <p className="mt-3 text-sm text-[var(--dim)]">ট্যাগ মুছলে আগের প্রশ্নে থাকা ট্যাগ মুছবে না; শুধু তালিকা থেকে সরবে।</p>
            </div>
          )}

          {tab === "students" && <AdminStudents token={token} students={d.students} />}

          {tab === "reports" && (
            <AdminReports token={token} reports={d.reports} questions={d.questions} editQuestion={editQuestion} />
          )}
        </>
      )}
    </div>
  );
}

function AdminStudents({ token, students }: { token: string; students: AdminData["students"] }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const detail = useQuery({
    queryKey: ["adminStudent", token, selectedId],
    queryFn: () => api.adminStudentDetail({ token, userId: selectedId, todayKey: todayKey() }),
    enabled: selectedId > 0,
  });
  const control = useQuery({ queryKey: ["adminControl", token], queryFn: () => api.adminControlData({ token }) });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["adminStudent"] });
    queryClient.invalidateQueries({ queryKey: ["adminControl"] });
    queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
  };
  const setActive = useMutation({
    mutationFn: (active: boolean) => api.adminSetUserActive({ token, userId: selectedId, active }),
    onSuccess: (_r, active) => {
      setNotice(active ? "অ্যাকাউন্ট চালু করা হয়েছে।" : "অ্যাকাউন্ট বন্ধ করা হয়েছে — ছাত্রটি আর লগইন করতে পারবে না।");
      setError(""); invalidate();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const reset = useMutation({
    mutationFn: () => api.adminResetProgress({ token, userId: selectedId }),
    onSuccess: () => {
      setNotice("ছাত্রের সব প্রগ্রেস রিসেট হয়েছে। অ্যাকাউন্টটি আছে।");
      setError(""); setConfirmReset(false); invalidate();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const assignBatch = useMutation({
    mutationFn: (batchId: number | null) => api.adminAssignBatch({ token, userId: selectedId, batchId }),
    onSuccess: () => { setNotice("ব্যাচ আপডেট হয়েছে।"); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const filtered = students.filter((s) =>
    !search || s.name.includes(search) || s.identifier.includes(search)
    || s.school.includes(search) || s.district.includes(search));
  const d = detail.data;

  return (
    <div className="mt-4">
      {notice && <p role="status" className="mb-3 rounded-xl bg-green-500/10 px-4 py-2.5 font-semibold text-green-300">{notice}</p>}
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <SearchBox className="max-w-md" value={search} onChange={setSearch}
        label="ছাত্র খুঁজুন" placeholder="নাম, মোবাইল/ইমেইল, স্কুল বা জেলা খুঁজুন…" />
      <p className="mt-2 text-[var(--dim)]">{bn(filtered.length)} জন ছাত্র — নামে ক্লিক করলেই তার সবকিছু দেখা যাবে।</p>
      <div className="mt-3 space-y-2">
        {filtered.map((s) => (
          <button key={s.id} type="button"
            aria-label={`ছাত্রের বিস্তারিত: ${s.name}`}
            aria-expanded={selectedId === s.id}
            onClick={() => { setSelectedId(selectedId === s.id ? 0 : s.id); setConfirmReset(false); }}
            className={`flex w-full flex-wrap items-center gap-3 rounded-2xl border-2 p-4 text-left ${
              selectedId === s.id ? "border-[var(--accent)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface2)] text-lg font-bold">{s.name.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{s.name}
                {!s.active && <span className="ml-2 rounded-full bg-red-500/15 px-2.5 py-0.5 text-sm font-bold text-red-300">বন্ধ অ্যাকাউন্ট</span>}
              </span>
              <span className="block text-sm text-[var(--dim)]">
                {s.identifier} · {TRACK_BN[s.track] ?? s.track}{s.examYear ? ` ${bn(s.examYear)}` : ""}
                {s.school ? ` · ${s.school}` : ""}{s.district ? ` · ${s.district}` : ""}
                {" "}· যোগ দিয়েছেন {new Date(s.createdAt).toLocaleDateString("bn-BD")}
              </span>
            </span>
            <span className="font-semibold">প্র্যাকটিস {bn(s.attempts)}টি · সঠিক {bn(s.accuracy)}%</span>
            <ChevronDown size={20} className={selectedId === s.id ? "rotate-180 transition-transform" : "transition-transform"} />
          </button>
        ))}
        {filtered.length === 0 && <p className="py-8 text-center text-[var(--dim)]">কোনো ছাত্র পাওয়া যায়নি।</p>}
      </div>

      {selectedId > 0 && (
        <div className="mt-4">
          {detail.isPending ? <p className="py-8 text-center text-[var(--dim)]">ছাত্রের তথ্য লোড হচ্ছে…</p>
            : detail.isError || !d ? <p role="alert" className="py-8 text-center text-red-300">{detail.isError ? errMsg(detail.error) : "তথ্য পাওয়া যায়নি।"}</p>
            : (
              <div className="space-y-4">
                <Card>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-bold">{d.student.name} — সবকিছু</h3>
                    <span className={`rounded-full px-3 py-1 font-bold ${d.student.active ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"}`}>
                      {d.student.active ? "অ্যাকাউন্ট চালু" : "অ্যাকাউন্ট বন্ধ"}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Stat label="সঠিক হার" value={`${bn(d.card.accuracy)}%`} />
                    <Stat label="প্র্যাকটিস ভুল (খাতায়)" value={`${bn(d.mistakeCount)}টি`} />
                    <Stat label="পরীক্ষার ভুল" value={`${bn(d.examMistakeCount)}টি`} />
                    <Stat label="সেভ করা প্রশ্ন" value={`${bn(d.savedCount)}টি`} />
                    <Stat label="🎬 ভিডিওতে সময়" value={fmtStudyTime(d.card.videoSec)} />
                    <Stat label="❓ প্রশ্নে সময়" value={fmtStudyTime(d.card.questionSec)} />
                    <Stat label="📝 পরীক্ষায় সময়" value={fmtStudyTime(d.card.examSec)} />
                    <Stat label="মোট পড়ার সময়" value={fmtStudyTime(d.card.totalSec)} />
                  </div>
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <div>
                      <label htmlFor="student-batch" className={labelCls}>ব্যাচে দিন</label>
                      <select id="student-batch" aria-label="ছাত্রের ব্যাচ" className={`${inputCls} w-64`}
                        value={d.student.batchId ?? 0}
                        onChange={(e) => assignBatch.mutate(Number(e.target.value) || null)}>
                        <option value={0}>কোনো ব্যাচে নেই</option>
                        {(control.data?.batches ?? []).map((b) => (
                          <option key={b.id} value={b.id}>{b.name}{b.active ? "" : " (বন্ধ)"}</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" disabled={setActive.isPending}
                      onClick={() => setActive.mutate(!d.student.active)}
                      className={`rounded-full px-6 py-3 font-bold disabled:opacity-50 ${
                        d.student.active ? "border border-red-500/60 text-red-300" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
                      {d.student.active ? "অ্যাকাউন্ট বন্ধ করুন" : "অ্যাকাউন্ট চালু করুন"}
                    </button>
                    {confirmReset ? (
                      <button type="button" disabled={reset.isPending}
                        onClick={() => reset.mutate()}
                        className="rounded-full bg-red-600 px-6 py-3 font-bold text-white disabled:opacity-50">
                        সত্যিই সব প্রগ্রেস মুছুন?
                      </button>
                    ) : (
                      <button type="button" onClick={() => setConfirmReset(true)}
                        className="rounded-full border border-red-500/60 px-6 py-3 font-bold text-red-300">
                        প্রগ্রেস রিসেট
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-[var(--dim)]">
                    অ্যাকাউন্ট বন্ধ করলে ছাত্রটি লগইন করতে পারবে না। প্রগ্রেস রিসেটে প্র্যাকটিস, XP, স্ট্রিক,
                    পরীক্ষা, ভুলের খাতা, ট্র্যাকিং সব মুছে যাবে — অ্যাকাউন্ট থাকবে।
                  </p>
                </Card>
                <ReportCardView card={d.card} />
                <Card>
                  <h4 className="font-bold">সাম্প্রতিক পরীক্ষা</h4>
                  {d.recentExams.length === 0 ? (
                    <p className="mt-2 text-[var(--dim)]">এখনো কোনো পরীক্ষা শেষ করেনি।</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {d.recentExams.map((e) => (
                        <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
                          <span className="min-w-0 flex-1 font-semibold">{e.title}</span>
                          <span>স্কোর {fmtNum(e.score)}/{fmtNum(e.totalMarks)}</span>
                          <span className="text-green-300">✓ {bn(e.correctCount)}</span>
                          <span className="text-red-300">✗ {bn(e.wrongCount)}</span>
                          <span className="text-[var(--dim)]">{fmtStudyTime(e.timeTakenSec)}</span>
                          <span className="text-sm text-[var(--dim)]">
                            {e.submittedAt ? new Date(e.submittedAt).toLocaleString("bn-BD") : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

function AdminReports({ token, reports, questions, editQuestion }: {
  token: string; reports: AdminData["reports"]; questions: Question[];
  editQuestion: (q: Question) => void;
}) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "resolved" | "all">("pending");
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const resolve = useMutation({
    mutationFn: (args: { reportId: number; status: "pending" | "resolved"; adminReply: string }) =>
      api.adminResolveReport({ token, ...args }),
    onSuccess: (_r, args) => {
      setNotice(args.status === "resolved"
        ? "রিপোর্ট সমাধান হিসেবে চিহ্নিত — ছাত্রটি তার প্রোফাইলে অবস্থা ও উত্তর দেখতে পাবে।"
        : "রিপোর্ট আবার অপেক্ষমাণ করা হয়েছে।");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["adminControl"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const pending = reports.filter((r) => r.status === "pending").length;
  const shown = reports.filter((r) => filter === "all" || r.status === filter);
  return (
    <div className="mt-4">
      {notice && <p role="status" className="mb-3 rounded-xl bg-green-500/10 px-4 py-2.5 font-semibold text-green-300">{notice}</p>}
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="রিপোর্টের অবস্থা">
        {([["pending", `⏳ অপেক্ষমাণ (${bn(pending)})`], ["resolved", "✅ সমাধান হয়েছে"], ["all", "সব রিপোর্ট"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-5 py-2.5 font-bold ${filter === key
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {shown.length === 0 ? (
          <Card className="text-center">
            <p className="font-bold">{filter === "pending" ? "কোনো অপেক্ষমাণ রিপোর্ট নেই 🎉" : "এই অবস্থায় কোনো রিপোর্ট নেই।"}</p>
            <p className="mt-1 text-[var(--dim)]">ছাত্ররা প্রশ্নে ভুল দেখলে ফ্ল্যাগ বাটনে কারণ ও নিজের কথা লিখে রিপোর্ট করবে — সব এখানে জমা হবে।</p>
          </Card>
        ) : shown.map((r) => (
          <div key={r.id} className={`rounded-2xl border-2 bg-[var(--surface)] p-4 ${r.status === "pending" ? "border-amber-500/50" : "border-[var(--border)]"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-1 font-bold ${r.status === "pending" ? "bg-amber-500/15 text-amber-300" : "bg-green-500/15 text-green-300"}`}>
                {r.status === "pending" ? "⏳ অপেক্ষমাণ" : "✅ সমাধান হয়েছে"}
              </span>
              <span className="font-bold">{r.reason || "সমস্যা"}</span>
              <span className="ml-auto text-sm text-[var(--dim)]">
                {r.reporterName} · {new Date(r.createdAt).toLocaleString("bn-BD")}
              </span>
            </div>
            <p className="mt-2 text-lg font-semibold leading-relaxed">🚩 {r.questionText}</p>
            {r.note && <p className="mt-1 rounded-xl bg-[var(--surface2)] px-4 py-2.5">ছাত্রের কথা: {r.note}</p>}
            {r.adminReply && <p className="mt-2 font-semibold text-[var(--accent)]">আপনার উত্তর: {r.adminReply}</p>}
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="min-w-56 flex-1">
                <label htmlFor={`reply-${r.id}`} className={labelCls}>ছাত্রকে উত্তর (প্রোফাইলে দেখবে)</label>
                <input {...FIELDS.adminResolveReport.adminReply} id={`reply-${r.id}`} aria-label="রিপোর্টের উত্তর" className={inputCls}
                  value={replies[r.id] ?? r.adminReply}
                  onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })}
                  placeholder="যেমন: ধন্যবাদ, উত্তর ঠিক করে দিয়েছি।" />
              </div>
              {r.status === "pending" ? (
                <button type="button" disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ reportId: r.id, status: "resolved", adminReply: replies[r.id] ?? r.adminReply })}
                  className="rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  সমাধান হয়েছে
                </button>
              ) : (
                <button type="button" disabled={resolve.isPending}
                  onClick={() => resolve.mutate({ reportId: r.id, status: "pending", adminReply: replies[r.id] ?? r.adminReply })}
                  className="rounded-full border border-[var(--border)] px-6 py-3 font-semibold disabled:opacity-50">
                  আবার খুলুন
                </button>
              )}
              <button type="button" onClick={() => {
                const q = questions.find((x) => x.id === r.questionId);
                if (q) editQuestion(q);
              }} className="rounded-full border border-[var(--accent)] px-5 py-3 font-bold text-[var(--accent)]">
                প্রশ্নটি এডিট করুন
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type ControlData = ApiResponse<typeof api, "adminControlData">;

function AdminControl({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const data = useQuery({ queryKey: ["adminControl", token], queryFn: () => api.adminControlData({ token }) });
  const d: ControlData | undefined = data.data;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminControl"] });
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    queryClient.invalidateQueries({ queryKey: ["questions"] });
    queryClient.invalidateQueries({ queryKey: ["examCatalog"] });
    queryClient.invalidateQueries({ queryKey: ["gamification"] });
  };
  const done = (msg: string) => { setNotice(msg); setError(""); invalidate(); };
  const fail = (e: unknown) => setError(errMsg(e));

  // batches
  const emptyBatch = { id: 0, name: "", description: "", track: "", active: true };
  const [batchForm, setBatchForm] = useState(emptyBatch);
  const saveBatch = useMutation({
    mutationFn: (form: typeof emptyBatch) => api.upsertBatch({
      token,
      batch: {
        ...(form.id ? { id: form.id } : {}),
        name: form.name, description: form.description,
        track: form.track, active: form.active,
      },
    }),
    onSuccess: () => { done("ব্যাচ সংরক্ষিত হয়েছে।"); setBatchForm(emptyBatch); },
    onError: fail,
  });
  const deleteBatchMut = useMutation({
    mutationFn: (id: number) => api.deleteBatch({ token, id }),
    onSuccess: () => done("ব্যাচ মুছে ফেলা হয়েছে; ছাত্রদের ব্যাচ খালি করা হয়েছে।"),
    onError: fail,
  });
  const [confirmKey, setConfirmKey] = useState("");

  // site settings (local form seeded from server once loaded)
  const [siteForm, setSiteForm] = useState<{ siteName: string; tracksEnabled: string[]; premiumNote: string; announcement: string } | null>(null);
  const saveSite = useMutation({
    mutationFn: (site: { siteName: string; tracksEnabled: string[]; premiumNote: string; announcement: string }) =>
      api.updateSiteSettings({ token, site }),
    onSuccess: () => done("সাইট সেটিংস সংরক্ষিত — ছাত্রদের পেজে এখনই দেখা যাবে।"),
    onError: fail,
  });

  // custom challenges / badges
  const [challengeForm, setChallengeForm] = useState({ id: "", title: "", desc: "", target: "50", xp: "50", period: "daily" as "daily" | "weekly" | "once", active: true });
  const [badgeForm, setBadgeForm] = useState({ id: "", title: "", desc: "", icon: "star", xpAtLeast: "500", active: true });
  const saveRewards = useMutation({
    mutationFn: (payload: { challenges: ControlData["customRewards"]["challenges"]; badges: ControlData["customRewards"]["badges"] }) =>
      api.saveCustomRewards({
        token,
        challenges: payload.challenges.map((c) => ({ ...c, period: c.period as "daily" | "weekly" | "once" })),
        badges: payload.badges,
      }),
    onSuccess: () => done("চ্যালেঞ্জ/ব্যাজ সংরক্ষিত — ছাত্রদের প্রগ্রেস পেজে দেখা যাবে।"),
    onError: fail,
  });

  // hardest -> special set
  const [hardSel, setHardSel] = useState<number[]>([]);
  const [setName, setSetName] = useState("সবচেয়ে বেশি ভুল করা প্রশ্ন");
  const [setMinutes, setSetMinutes] = useState("30");
  const makeSet = useMutation({
    mutationFn: () => api.createSpecialSet({
      token, name: setName, questionIds: hardSel, minutes: Number(setMinutes) || 30,
    }),
    onSuccess: () => { done("বিশেষ সেট তৈরি হয়েছে — ছাত্ররা পরীক্ষা সেকশনে পাবে।"); setHardSel([]); },
    onError: fail,
  });

  // taxonomy manager
  const [taxLevel, setTaxLevel] = useState<"subject" | "chapter" | "topic" | "subtopic" | "source">("subject");
  const [taxSubject, setTaxSubject] = useState("");
  const [taxChapter, setTaxChapter] = useState("");
  const [taxTopic, setTaxTopic] = useState("");
  const [taxFrom, setTaxFrom] = useState("");
  const [taxTo, setTaxTo] = useState("");
  const [taxSearch, setTaxSearch] = useState("");
  const taxMut = useMutation({
    mutationFn: (op: "add" | "rename" | "merge" | "delete") => api.taxonomyAction({
      token, op, level: taxLevel,
      from: op === "add" ? "" : taxFrom,
      to: op === "delete" ? "" : taxTo,
      subject: taxLevel === "subject" || taxLevel === "source" ? "" : taxSubject,
      chapter: taxLevel === "topic" || taxLevel === "subtopic" ? taxChapter : "",
      topic: taxLevel === "subtopic" ? taxTopic : "",
    }),
    onSuccess: (r) => { done(`ট্যাক্সনমি আপডেট হয়েছে — ${bn(r.changed)}টি প্রশ্নে পরিবর্তন লেগেছে।`); setTaxFrom(""); setTaxTo(""); },
    onError: fail,
  });

  // embed diagnostic
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedResult, setEmbedResult] = useState<{ ok: boolean; title: string; author: string; message: string } | null>(null);
  const checkEmbed = useMutation({
    mutationFn: () => api.checkVideoEmbed({ token, url: embedUrl }),
    onSuccess: (r) => setEmbedResult(r),
    onError: fail,
  });

  const exportMut = useMutation({
    mutationFn: (name: string) => api.exportCollection({ token, name }),
    onSuccess: (r) => {
      downloadText(`noor-${r.name}.json`, r.json);
      done(`“${r.name}” কালেকশনের ${bn(r.count)}টি রেকর্ড JSON ডাউনলোড হয়েছে (MongoDB-তে ইমপোর্টের উপযোগী)।`);
    },
    onError: fail,
  });

  if (data.isPending) return <p className="py-12 text-center text-[var(--dim)]">নিয়ন্ত্রণ কেন্দ্র লোড হচ্ছে…</p>;
  if (data.isError || !d) return <p role="alert" className="py-12 text-center text-red-300">{data.isError ? errMsg(data.error) : "তথ্য পাওয়া যায়নি।"}</p>;

  const site = siteForm ?? d.site;
  const subjects = [...new Set(d.taxonomy.map((t) => t.subject))];
  const chaptersOf = (subject: string) => [...new Set(d.taxonomy.filter((t) => !subject || t.subject === subject).map((t) => t.chapter).filter(Boolean))];
  const topicsOf = (subject: string, chapter: string) =>
    [...new Set(d.taxonomy.filter((t) => (!subject || t.subject === subject) && (!chapter || t.chapter === chapter)).map((t) => t.topic).filter(Boolean))];
  const levelValues: { name: string; count: number }[] = (() => {
    const map = new Map<string, number>();
    for (const t of d.taxonomy) {
      if (taxLevel === "chapter" && taxSubject && t.subject !== taxSubject) continue;
      if (taxLevel === "topic" && ((taxSubject && t.subject !== taxSubject) || (taxChapter && t.chapter !== taxChapter))) continue;
      if (taxLevel === "subtopic" && ((taxSubject && t.subject !== taxSubject) || (taxChapter && t.chapter !== taxChapter) || (taxTopic && t.topic !== taxTopic))) continue;
      const value = taxLevel === "subject" ? t.subject : taxLevel === "chapter" ? t.chapter
        : taxLevel === "topic" ? t.topic : taxLevel === "subtopic" ? t.subtopic : "";
      if (!value) continue;
      map.set(value, (map.get(value) ?? 0) + t.count);
    }
    return [...map.entries()].map(([name, count]) => ({ name, count }))
      .filter((v) => !taxSearch || v.name.includes(taxSearch))
      .sort((a, b) => b.count - a.count);
  })();

  return (
    <div className="mt-4 space-y-6">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2.5 font-semibold text-green-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <p className="text-[var(--dim)]">
        প্রতিটি সূক্ষ্ম জিনিস এখান থেকে বদলানো যায় — ব্যাচ, সাইট সেটিংস, নতুন চ্যালেঞ্জ/ব্যাজ,
        সবচেয়ে বেশি ভুল করা প্রশ্নের বিশেষ সেট, বিষয়→অধ্যায়→টপিক→সাবটপিক ট্যাক্সনমি,
        আর ডাটাবেজ ও MongoDB সিঙ্ক। বদলালেই ছাত্রদের পেজে সঙ্গে সঙ্গে দেখা যাবে।
        {d.pendingReports > 0 ? ` ⏳ ${bn(d.pendingReports)}টি রিপোর্ট উত্তরের অপেক্ষায় (রিপোর্ট ট্যাব)।` : ""}
      </p>

      {/* ---- Batches ---- */}
      <Card>
        <h3 className="text-lg font-bold">ব্যাচ ব্যবস্থাপনা ({bn(d.batches.length)}টি)</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">ব্যাচ তৈরি/এডিট/চালু-বন্ধ/মুছুন। ছাত্রকে ব্যাচে দিতে ছাত্র তালিকায় ছাত্রের নামে ক্লিক করুন।</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="batch-name" className={labelCls}>ব্যাচের নাম</label>
            <input {...FIELDS.upsertBatch.batch.name} id="batch-name" aria-label="ব্যাচের নাম" className={inputCls} value={batchForm.name}
              onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })} placeholder="যেমন: HSC ২০২৭ বিজ্ঞান ব্যাচ" />
          </div>
          <div>
            <label htmlFor="batch-track" className={labelCls}>ট্র্যাক</label>
            <select id="batch-track" aria-label="ব্যাচের ট্র্যাক" className={inputCls} value={batchForm.track}
              onChange={(e) => setBatchForm({ ...batchForm, track: e.target.value })}>
              <option value="">সব ট্র্যাক</option>
              {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t]}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="batch-desc" className={labelCls}>বিবরণ</label>
            <input {...FIELDS.upsertBatch.batch.description} id="batch-desc" aria-label="ব্যাচের বিবরণ" className={inputCls} value={batchForm.description}
              onChange={(e) => setBatchForm({ ...batchForm, description: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={batchForm.active}
              onChange={(e) => setBatchForm({ ...batchForm, active: e.target.checked })} />
            ব্যাচ চালু আছে
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={saveBatch.isPending}
            onClick={() => {
              if (!batchForm.name.trim()) { setError("ব্যাচের নাম দিন।"); return; }
              setError(""); saveBatch.mutate(batchForm);
            }}
            className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            {batchForm.id ? "ব্যাচ আপডেট করুন" : "নতুন ব্যাচ তৈরি করুন"}
          </button>
          {batchForm.id > 0 && (
            <button type="button" onClick={() => setBatchForm(emptyBatch)}
              className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন ব্যাচ</button>
          )}
        </div>
        <ul className="mt-4 space-y-2">
          {d.batches.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{b.name}
                  <span className={`ml-2 rounded-full px-2.5 py-0.5 text-sm font-bold ${b.active ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"}`}>
                    {b.active ? "চালু" : "বন্ধ"}
                  </span>
                </p>
                <p className="text-sm text-[var(--dim)]">
                  {b.track ? `${TRACK_BN[b.track] ?? b.track} · ` : ""}{bn(b.studentCount)} জন ছাত্র{b.description ? ` · ${b.description}` : ""}
                </p>
              </div>
              <button type="button" aria-label={`ব্যাচ এডিট: ${b.name}`}
                onClick={() => setBatchForm({ id: b.id, name: b.name, description: b.description, track: b.track, active: b.active })}
                className="rounded-full border border-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent)]">এডিট</button>
              <button type="button" aria-label={`ব্যাচ ${b.active ? "বন্ধ" : "চালু"} করুন: ${b.name}`}
                onClick={() => saveBatch.mutate({
                  id: b.id, name: b.name, description: b.description, track: b.track, active: !b.active,
                })}
                className="rounded-full border border-[var(--border)] px-4 py-1.5 font-semibold">
                {b.active ? "বন্ধ করুন" : "চালু করুন"}
              </button>
              {confirmKey === `batch-${b.id}` ? (
                <button type="button" aria-label={`ব্যাচ মুছুন নিশ্চিত: ${b.name}`}
                  onClick={() => { setConfirmKey(""); deleteBatchMut.mutate(b.id); }}
                  className="rounded-full bg-red-600 px-4 py-1.5 font-bold text-white">সত্যিই মুছুন?</button>
              ) : (
                <button type="button" aria-label={`ব্যাচ মুছুন: ${b.name}`}
                  onClick={() => setConfirmKey(`batch-${b.id}`)}
                  className="rounded-full border border-red-500/50 px-4 py-1.5 font-semibold text-red-300">মুছুন</button>
              )}
            </li>
          ))}
          {d.batches.length === 0 && <li className="text-[var(--dim)]">এখনো কোনো ব্যাচ নেই — উপরে থেকে প্রথম ব্যাচ তৈরি করুন।</li>}
        </ul>
      </Card>

      {/* ---- Site settings ---- */}
      <Card>
        <h3 className="text-lg font-bold">সাইট সেটিংস</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="site-name" className={labelCls}>সাইটের নাম</label>
            <input {...FIELDS.updateSiteSettings.site.siteName} id="site-name" aria-label="সাইটের নাম" className={inputCls} value={site.siteName}
              onChange={(e) => setSiteForm({ ...site, siteName: e.target.value })} />
          </div>
          <div>
            <span className={labelCls}>কোন ট্র্যাক চালু থাকবে</span>
            <div className="flex flex-wrap gap-4 pt-1">
              {TRACKS.map((t) => (
                <label key={t} className="flex items-center gap-2 font-medium">
                  <input type="checkbox" checked={site.tracksEnabled.includes(t)}
                    onChange={(e) => setSiteForm({
                      ...site,
                      tracksEnabled: e.target.checked
                        ? [...site.tracksEnabled, t]
                        : site.tracksEnabled.filter((x) => x !== t),
                    })} />
                  {TRACK_BN[t]}
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="site-announcement" className={labelCls}>ঘোষণা (সবার উপরে দেখাবে, খালি রাখলে দেখাবে না)</label>
            <input {...FIELDS.updateSiteSettings.site.announcement} id="site-announcement" aria-label="ঘোষণা" className={inputCls} value={site.announcement}
              onChange={(e) => setSiteForm({ ...site, announcement: e.target.value })}
              placeholder="যেমন: আগামীকাল রাত ৯টায় মেডিকেল মডেল টেস্ট" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="site-premium" className={labelCls}>ফিচার পেজের নোট</label>
            <input {...FIELDS.updateSiteSettings.site.premiumNote} id="site-premium" aria-label="ফিচার পেজের নোট" className={inputCls} value={site.premiumNote}
              onChange={(e) => setSiteForm({ ...site, premiumNote: e.target.value })}
              placeholder="যেমন: মাসে ১৯৯ টাকা — বিকাশে পেমেন্ট" />
          </div>
        </div>
        <button type="button" disabled={saveSite.isPending}
          onClick={() => {
            if (!site.siteName.trim()) { setError("সাইটের নাম দিন।"); return; }
            if (site.tracksEnabled.length === 0) { setError("অন্তত একটি ট্র্যাক চালু রাখুন।"); return; }
            setSiteForm(site); setError(""); saveSite.mutate(site);
          }}
          className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
          সেটিংস সংরক্ষণ করুন
        </button>
      </Card>

      {/* ---- Custom challenges & badges ---- */}
      <Card>
        <h3 className="text-lg font-bold">নতুন চ্যালেঞ্জ ও ব্যাজ</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          XP/স্ট্রিকের মূল মান গেমিফিকেশন ট্যাবে; এখানে নিজের চ্যালেঞ্জ/ব্যাজ যোগ, এডিট, চালু-বন্ধ, মুছুন।
          চ্যালেঞ্জের লক্ষ্য পূরণ হলে ছাত্র নিজে থেকেই XP পাবে, প্রগ্রেস পেজে দেখা যাবে।
        </p>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h4 className="font-bold">চ্যালেঞ্জ ({bn(d.customRewards.challenges.length)}টি)</h4>
            <ul className="mt-2 space-y-2">
              {d.customRewards.challenges.map((c) => (
                <li key={c.id} className="rounded-xl bg-[var(--surface2)] px-4 py-3">
                  <p className="font-bold">{c.title}
                    <span className={`ml-2 rounded-full px-2.5 py-0.5 text-sm font-bold ${c.active ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"}`}>
                      {c.active ? "চালু" : "বন্ধ"}
                    </span>
                  </p>
                  <p className="text-sm text-[var(--dim)]">
                    {c.period === "daily" ? "প্রতিদিন" : c.period === "weekly" ? "প্রতি সপ্তাহে" : "একবার"} {bn(c.target)}টি প্রশ্ন · পুরস্কার {bn(c.xp)} XP{c.desc ? ` · ${c.desc}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`চ্যালেঞ্জ এডিট: ${c.title}`}
                      onClick={() => setChallengeForm({ id: c.id, title: c.title, desc: c.desc, target: String(c.target), xp: String(c.xp), period: c.period as "daily" | "weekly" | "once", active: c.active })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent)]">এডিট</button>
                    <button type="button" aria-label={`চ্যালেঞ্জ ${c.active ? "বন্ধ" : "চালু"}: ${c.title}`}
                      onClick={() => saveRewards.mutate({
                        challenges: d.customRewards.challenges.map((x) => x.id === c.id ? { ...x, active: !x.active } : x),
                        badges: d.customRewards.badges,
                      })}
                      className="rounded-full border border-[var(--border)] px-4 py-1.5 font-semibold">{c.active ? "বন্ধ করুন" : "চালু করুন"}</button>
                    <button type="button" aria-label={`চ্যালেঞ্জ মুছুন: ${c.title}`}
                      onClick={() => saveRewards.mutate({
                        challenges: d.customRewards.challenges.filter((x) => x.id !== c.id),
                        badges: d.customRewards.badges,
                      })}
                      className="rounded-full border border-red-500/50 px-4 py-1.5 font-semibold text-red-300">মুছুন</button>
                  </div>
                </li>
              ))}
              {d.customRewards.challenges.length === 0 && <li className="text-[var(--dim)]">নিজের চ্যালেঞ্জ এখনো নেই।</li>}
            </ul>
            <div className="mt-3 grid gap-3">
              <div>
                <label htmlFor="ch-title" className={labelCls}>চ্যালেঞ্জের নাম</label>
                <input id="ch-title" aria-label="চ্যালেঞ্জের নাম" className={inputCls} value={challengeForm.title}
                  onChange={(e) => setChallengeForm({ ...challengeForm, title: e.target.value })}
                  placeholder="যেমন: আজ ৫০টি প্রশ্নের ঝড়" />
              </div>
              <div>
                <label htmlFor="ch-desc" className={labelCls}>বিবরণ</label>
                <input id="ch-desc" aria-label="চ্যালেঞ্জের বিবরণ" className={inputCls} value={challengeForm.desc}
                  onChange={(e) => setChallengeForm({ ...challengeForm, desc: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ch-target" className={labelCls}>লক্ষ্য (প্রশ্ন)</label>
                  <input id="ch-target" aria-label="চ্যালেঞ্জের লক্ষ্য" type="number" className={inputCls}
                    value={challengeForm.target} onChange={(e) => setChallengeForm({ ...challengeForm, target: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="ch-xp" className={labelCls}>পুরস্কার XP</label>
                  <input id="ch-xp" aria-label="চ্যালেঞ্জের XP" type="number" className={inputCls}
                    value={challengeForm.xp} onChange={(e) => setChallengeForm({ ...challengeForm, xp: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="ch-period" className={labelCls}>সময়কাল</label>
                  <select id="ch-period" aria-label="চ্যালেঞ্জের সময়কাল" className={inputCls} value={challengeForm.period}
                    onChange={(e) => setChallengeForm({ ...challengeForm, period: e.target.value as "daily" | "weekly" | "once" })}>
                    <option value="daily">প্রতিদিন</option>
                    <option value="weekly">প্রতি সপ্তাহে</option>
                    <option value="once">একবার</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={challengeForm.active}
                  onChange={(e) => setChallengeForm({ ...challengeForm, active: e.target.checked })} /> চালু আছে
              </label>
              <button type="button" disabled={saveRewards.isPending}
                onClick={() => {
                  if (!challengeForm.title.trim()) { setError("চ্যালেঞ্জের নাম দিন।"); return; }
                  const item = {
                    id: challengeForm.id || `ch-${Date.now()}`,
                    title: challengeForm.title.trim(), desc: challengeForm.desc,
                    target: Math.max(1, Number(challengeForm.target) || 1),
                    xp: Math.max(0, Number(challengeForm.xp) || 0),
                    period: challengeForm.period, active: challengeForm.active,
                  };
                  const exists = d.customRewards.challenges.some((x) => x.id === item.id);
                  saveRewards.mutate({
                    challenges: exists
                      ? d.customRewards.challenges.map((x) => x.id === item.id ? item : x)
                      : [...d.customRewards.challenges, item],
                    badges: d.customRewards.badges,
                  });
                  setChallengeForm({ id: "", title: "", desc: "", target: "50", xp: "50", period: "daily", active: true });
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                {challengeForm.id ? "চ্যালেঞ্জ আপডেট করুন" : "নতুন চ্যালেঞ্জ যোগ করুন"}
              </button>
            </div>
          </div>
          <div>
            <h4 className="font-bold">ব্যাজ ({bn(d.customRewards.badges.length)}টি)</h4>
            <ul className="mt-2 space-y-2">
              {d.customRewards.badges.map((b) => (
                <li key={b.id} className="rounded-xl bg-[var(--surface2)] px-4 py-3">
                  <p className="font-bold">{b.title}
                    <span className={`ml-2 rounded-full px-2.5 py-0.5 text-sm font-bold ${b.active ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"}`}>
                      {b.active ? "চালু" : "বন্ধ"}
                    </span>
                  </p>
                  <p className="text-sm text-[var(--dim)]">{bn(b.xpAtLeast)} XP হলেই পাবে{b.desc ? ` · ${b.desc}` : ""}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`ব্যাজ এডিট: ${b.title}`}
                      onClick={() => setBadgeForm({ id: b.id, title: b.title, desc: b.desc, icon: b.icon, xpAtLeast: String(b.xpAtLeast), active: b.active })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent)]">এডিট</button>
                    <button type="button" aria-label={`ব্যাজ ${b.active ? "বন্ধ" : "চালু"}: ${b.title}`}
                      onClick={() => saveRewards.mutate({
                        challenges: d.customRewards.challenges,
                        badges: d.customRewards.badges.map((x) => x.id === b.id ? { ...x, active: !x.active } : x),
                      })}
                      className="rounded-full border border-[var(--border)] px-4 py-1.5 font-semibold">{b.active ? "বন্ধ করুন" : "চালু করুন"}</button>
                    <button type="button" aria-label={`ব্যাজ মুছুন: ${b.title}`}
                      onClick={() => saveRewards.mutate({
                        challenges: d.customRewards.challenges,
                        badges: d.customRewards.badges.filter((x) => x.id !== b.id),
                      })}
                      className="rounded-full border border-red-500/50 px-4 py-1.5 font-semibold text-red-300">মুছুন</button>
                  </div>
                </li>
              ))}
              {d.customRewards.badges.length === 0 && <li className="text-[var(--dim)]">নিজের ব্যাজ এখনো নেই।</li>}
            </ul>
            <div className="mt-3 grid gap-3">
              <div>
                <label htmlFor="bd-title" className={labelCls}>ব্যাজের নাম</label>
                <input id="bd-title" aria-label="ব্যাজের নাম" className={inputCls} value={badgeForm.title}
                  onChange={(e) => setBadgeForm({ ...badgeForm, title: e.target.value })}
                  placeholder="যেমন: নূর স্টার" />
              </div>
              <div>
                <label htmlFor="bd-desc" className={labelCls}>বিবরণ</label>
                <input id="bd-desc" aria-label="ব্যাজের বিবরণ" className={inputCls} value={badgeForm.desc}
                  onChange={(e) => setBadgeForm({ ...badgeForm, desc: e.target.value })} />
              </div>
              <div>
                <label htmlFor="bd-xp" className={labelCls}>কত XP হলে পাবে</label>
                <input id="bd-xp" aria-label="ব্যাজের XP সীমা" type="number" className={inputCls}
                  value={badgeForm.xpAtLeast} onChange={(e) => setBadgeForm({ ...badgeForm, xpAtLeast: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={badgeForm.active}
                  onChange={(e) => setBadgeForm({ ...badgeForm, active: e.target.checked })} /> চালু আছে
              </label>
              <button type="button" disabled={saveRewards.isPending}
                onClick={() => {
                  if (!badgeForm.title.trim()) { setError("ব্যাজের নাম দিন।"); return; }
                  const item = {
                    id: badgeForm.id || `bd-${Date.now()}`,
                    title: badgeForm.title.trim(), desc: badgeForm.desc, icon: badgeForm.icon || "star",
                    xpAtLeast: Math.max(0, Number(badgeForm.xpAtLeast) || 0), active: badgeForm.active,
                  };
                  const exists = d.customRewards.badges.some((x) => x.id === item.id);
                  saveRewards.mutate({
                    challenges: d.customRewards.challenges,
                    badges: exists
                      ? d.customRewards.badges.map((x) => x.id === item.id ? item : x)
                      : [...d.customRewards.badges, item],
                  });
                  setBadgeForm({ id: "", title: "", desc: "", icon: "star", xpAtLeast: "500", active: true });
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                {badgeForm.id ? "ব্যাজ আপডেট করুন" : "নতুন ব্যাজ যোগ করুন"}
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* ---- Hardest questions ---- */}
      <Card>
        <h3 className="text-lg font-bold">সবচেয়ে বেশি ভুল করা / কঠিন প্রশ্ন</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          ছাত্রদের আসল উত্তর থেকে হিসাব। প্রশ্ন বেছে বিশেষ সেটে পিন করুন — ছাত্ররা পরীক্ষা সেকশনে সেই সেট দিতে পারবে।
        </p>
        {d.hardest.length === 0 ? (
          <p className="mt-3 text-[var(--dim)]">এখনো ভুল উত্তরের তথ্য নেই — ছাত্ররা প্র্যাকটিস করলেই এখানে আসবে।</p>
        ) : (
          <>
            <ul className="mt-3 space-y-2">
              {d.hardest.map((h) => (
                <li key={h.questionId}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
                    <input type="checkbox" className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
                      checked={hardSel.includes(h.questionId)}
                      aria-label={`বিশেষ সেটে নিন: ${h.text}`}
                      onChange={(e) => setHardSel(e.target.checked
                        ? [...hardSel, h.questionId]
                        : hardSel.filter((id) => id !== h.questionId))} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-relaxed">{h.text}</span>
                      <span className="text-sm text-[var(--dim)]">
                        {h.subject}{h.chapter ? ` · ${h.chapter}` : ""}{h.topic ? ` · টপিক: ${h.topic}` : ""}{h.subtopic ? ` · ${h.subtopic}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-red-500/15 px-3 py-1 font-bold text-red-300">
                      {bn(h.wrong)}/{bn(h.total)} ভুল ({bn(h.wrongPct)}%)
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1">
                <label htmlFor="hard-set-name" className={labelCls}>বিশেষ সেটের নাম</label>
                <input {...FIELDS.createSpecialSet.name} id="hard-set-name" aria-label="বিশেষ সেটের নাম" className={inputCls}
                  value={setName} onChange={(e) => setSetName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="hard-set-min" className={labelCls}>সময় (মিনিট)</label>
                <input {...FIELDS.createSpecialSet.minutes} id="hard-set-min" aria-label="বিশেষ সেটের সময়" className={`${inputCls} w-28`}
                  value={setMinutes} onChange={(e) => setSetMinutes(e.target.value)} />
              </div>
              <button type="button" disabled={makeSet.isPending || hardSel.length === 0}
                onClick={() => {
                  if (!setName.trim()) { setError("সেটের নাম দিন।"); return; }
                  setError(""); makeSet.mutate();
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                বাছাই করা {bn(hardSel.length)}টি দিয়ে বিশেষ সেট বানান
              </button>
            </div>
          </>
        )}
      </Card>

      {/* ---- Taxonomy manager ---- */}
      <Card>
        <h3 className="text-lg font-bold">ট্যাক্সনমি ম্যানেজার — বিষয় → অধ্যায় → টপিক → সাবটপিক</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          নতুন বিষয়/অধ্যায়/টপিক/সাবটপিক/উৎস যোগ করুন, নাম বদলান, দুটি মিলিয়ে (মার্জ) দিন বা মুছুন।
          সব প্রশ্নে একসঙ্গে বদলে যাবে, সংখ্যা ডাটাবেজ থেকে লাইভ।
        </p>
        <div className="mt-4">
          <CategoryTree taxonomy={d.taxonomy} onPick={(f) => {
            // Picking a node loads it into the taxonomy manager below.
            if (f.subtopic) { setTaxLevel("subtopic"); setTaxSubject(f.subject ?? ""); setTaxChapter(f.chapter ?? ""); setTaxTopic(f.topic ?? ""); setTaxFrom(f.subtopic); }
            else if (f.topic) { setTaxLevel("topic"); setTaxSubject(f.subject ?? ""); setTaxChapter(f.chapter ?? ""); setTaxFrom(f.topic); }
            else if (f.chapter) { setTaxLevel("chapter"); setTaxSubject(f.subject ?? ""); setTaxFrom(f.chapter); }
            else if (f.subject) { setTaxLevel("subject"); setTaxFrom(f.subject); }
            setNotice("ট্যাক্সনমি ম্যানেজারে বাছাই করা হয়েছে — নিচে নাম বদল/মার্জ/মুছুন।");
          }} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="tax-level" className={labelCls}>কোন ধাপ বদলাবেন</label>
            <select id="tax-level" aria-label="ট্যাক্সনমির ধাপ" className={inputCls} value={taxLevel}
              onChange={(e) => { setTaxLevel(e.target.value as typeof taxLevel); setTaxFrom(""); }}>
              <option value="subject">বিষয়</option>
              <option value="chapter">অধ্যায়</option>
              <option value="topic">টপিক</option>
              <option value="subtopic">সাবটপিক</option>
              <option value="source">উৎস</option>
            </select>
          </div>
          {(taxLevel === "chapter" || taxLevel === "topic" || taxLevel === "subtopic") && (
            <div>
              <label htmlFor="tax-subject" className={labelCls}>বিষয়ের ভিতরে (খালি = সব)</label>
              <select id="tax-subject" aria-label="ট্যাক্সনমির বিষয়" className={inputCls} value={taxSubject}
                onChange={(e) => { setTaxSubject(e.target.value); setTaxChapter(""); setTaxTopic(""); setTaxFrom(""); }}>
                <option value="">সব বিষয়</option>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
          {(taxLevel === "topic" || taxLevel === "subtopic") && (
            <div>
              <label htmlFor="tax-chapter" className={labelCls}>অধ্যায়ের ভিতরে (খালি = সব)</label>
              <select id="tax-chapter" aria-label="ট্যাক্সনমির অধ্যায়" className={inputCls} value={taxChapter}
                onChange={(e) => { setTaxChapter(e.target.value); setTaxTopic(""); setTaxFrom(""); }}>
                <option value="">সব অধ্যায়</option>
                {chaptersOf(taxSubject).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}
          {taxLevel === "subtopic" && (
            <div>
              <label htmlFor="tax-topic" className={labelCls}>টপিকের ভিতরে (খালি = সব)</label>
              <select id="tax-topic" aria-label="ট্যাক্সনমির টপিক" className={inputCls} value={taxTopic}
                onChange={(e) => { setTaxTopic(e.target.value); setTaxFrom(""); }}>
                <option value="">সব টপিক</option>
                {topicsOf(taxSubject, taxChapter).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}
        </div>
        {taxLevel !== "source" && (
          <>
            <SearchBox className="mt-4 max-w-md" value={taxSearch} onChange={setTaxSearch}
              label="ট্যাক্সনমি খুঁজুন" placeholder="নাম খুঁজুন…" />
            <div className="mt-3 flex flex-wrap gap-2" aria-label="বর্তমান মান ও প্রশ্নের সংখ্যা">
              {levelValues.slice(0, 60).map((v) => (
                <button key={v.name} type="button" aria-pressed={taxFrom === v.name}
                  aria-label={`${v.name} বেছে নিন (${bn(v.count)}টি প্রশ্ন)`}
                  onClick={() => setTaxFrom(taxFrom === v.name ? "" : v.name)}
                  className={`rounded-full px-4 py-2 font-semibold ${taxFrom === v.name
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--surface2)]"}`}>
                  {v.name} <span className="opacity-80">({bn(v.count)})</span>
                </button>
              ))}
              {levelValues.length === 0 && <p className="text-[var(--dim)]">এই ধাপে এখনো কিছু নেই।</p>}
            </div>
          </>
        )}
        {taxLevel === "source" && (
          <div className="mt-4">
            <label htmlFor="tax-from-source" className={labelCls}>উৎসের নাম (যেটি বদলাবেন/মুছবেন)</label>
            <input {...FIELDS.taxonomyAction.from} id="tax-from-source" aria-label="উৎসের নাম" className={`${inputCls} max-w-md`}
              value={taxFrom} onChange={(e) => setTaxFrom(e.target.value)}
              placeholder="যেমন: মেডিকেল স্ট্যান্ডার্ড" />
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label htmlFor="tax-to" className={labelCls}>নতুন নাম (যোগ/নাম বদল/মার্জের জন্য)</label>
            <input {...FIELDS.taxonomyAction.to} id="tax-to" aria-label="ট্যাক্সনমির নতুন নাম" className={inputCls}
              value={taxTo} onChange={(e) => setTaxTo(e.target.value)}
              placeholder="নতুন নাম লিখুন…" />
          </div>
          <button type="button" disabled={taxMut.isPending}
            onClick={() => {
              if (!taxTo.trim()) { setError("নতুন নামটি লিখুন।"); return; }
              setError(""); taxMut.mutate("add");
            }}
            className="rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
            নতুন যোগ করুন
          </button>
          <button type="button" disabled={taxMut.isPending || !taxFrom}
            onClick={() => {
              if (!taxTo.trim()) { setError("নতুন নামটি লিখুন।"); return; }
              setError(""); taxMut.mutate("rename");
            }}
            className="rounded-full border-2 border-[var(--accent)] px-5 py-3 font-bold text-[var(--accent)] disabled:opacity-50">
            নাম বদলান{taxFrom ? `: ${taxFrom}` : ""}
          </button>
          <button type="button" disabled={taxMut.isPending || !taxFrom}
            onClick={() => {
              if (!taxTo.trim()) { setError("কোনটির সঙ্গে মিলাবেন, সেই নাম লিখুন।"); return; }
              setError(""); taxMut.mutate("merge");
            }}
            className="rounded-full border border-[var(--border)] px-5 py-3 font-semibold disabled:opacity-50">
            মার্জ করুন
          </button>
          {confirmKey === "tax-delete" ? (
            <button type="button" disabled={taxMut.isPending}
              onClick={() => { setConfirmKey(""); taxMut.mutate("delete"); }}
              className="rounded-full bg-red-600 px-5 py-3 font-bold text-white disabled:opacity-50">
              সত্যিই মুছুন: {taxFrom}?
            </button>
          ) : (
            <button type="button" disabled={!taxFrom}
              onClick={() => setConfirmKey("tax-delete")}
              className="rounded-full border border-red-500/50 px-5 py-3 font-semibold text-red-300 disabled:opacity-50">
              মুছুন{taxFrom ? `: ${taxFrom}` : ""}
            </button>
          )}
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          মুছলে প্রশ্ন মুছবে না — ওই ধাপ খালি হয়ে যাবে (বিষয় মুছলে প্রশ্ন “অন্যান্য”-তে যাবে)। মার্জে দুটি নাম এক হয়ে যাবে।
        </p>
      </Card>

      {/* ---- Video embed diagnostic ---- */}
      <Card>
        <h3 className="text-lg font-bold">ভিডিও চলবে কিনা যাচাই (YouTube embed টেস্ট)</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          যেকোনো YouTube লিংক বসিয়ে টেস্ট করুন — ভিডিও Public ও “Allow embedding” চালু থাকলেই অ্যাপে চলবে।
          Studio-তে ভিডিও যোগের সময়ও এই যাচাই হয়।
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input {...FIELDS.checkVideoEmbed.url} aria-label="যাচাইয়ের YouTube লিংক" className={`${inputCls} min-w-64 flex-1`}
            value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…" />
          <button type="button" disabled={checkEmbed.isPending}
            onClick={() => {
              if (!embedUrl.trim()) { setError("YouTube লিংক দিন।"); return; }
              setError(""); checkEmbed.mutate();
            }}
            className="rounded-full bg-red-600 px-6 py-3 font-bold text-white disabled:opacity-50">
            {checkEmbed.isPending ? "যাচাই হচ্ছে…" : "ভিডিও টেস্ট করুন"}
          </button>
        </div>
        {embedResult && (
          <p role="status" className={`mt-3 rounded-xl px-4 py-3 font-semibold ${embedResult.ok ? "bg-green-500/10 text-green-300" : "bg-red-500/10 text-red-300"}`}>
            {embedResult.ok ? "✅" : "❌"} {embedResult.message}
            {embedResult.title ? ` — “${embedResult.title}” (${embedResult.author})` : ""}
          </p>
        )}
      </Card>

      {/* ---- Database & MongoDB sync ---- */}
      <Card>
        <h3 className="text-lg font-bold">ডাটাবেস ও MongoDB সিঙ্ক</h3>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3">
          <span className="rounded-full bg-amber-500 px-3 py-1 font-bold text-black">
            {d.mongoConnected ? "MongoDB সংযুক্ত" : "MongoDB এখনো সংযুক্ত নয়"}
          </span>
          <p className="min-w-0 flex-1">
            এখন সব তথ্য অ্যাপের নিজের সার্ভার ডাটাবেজে নিজে থেকে সেভ ও আপডেট হচ্ছে — ছাত্র, প্রশ্ন,
            ভিডিওর সময়, প্রশ্নের সময়, পরীক্ষা, স্ট্রিক, XP, লিডারবোর্ড, রিপোর্ট কার্ড সব।
            MongoDB চালু করতে API key/কানেকশন পরে <strong>নিরাপদ এন্ট্রি (secure entry)</strong> দিয়ে দেবেন —
            চ্যাটে কখনো key পাঠাবেন না। ততদিন নিচের প্রতিটি কালেকশন JSON ডাউনলোড করে
            MongoDB-তে সরাসরি ইমপোর্ট করা যাবে (পাসওয়ার্ড হ্যাশ ও সেশন টোকেন বাদ)।
          </p>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {d.collections.map((c) => (
            <li key={c.name} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{c.label}</p>
                <p className="text-sm text-[var(--dim)]"><code>{c.name}</code> · {bn(c.count)}টি রেকর্ড</p>
              </div>
              <button type="button" disabled={exportMut.isPending}
                aria-label={`${c.label} JSON ডাউনলোড`}
                onClick={() => exportMut.mutate(c.name)}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent)] px-3.5 py-1.5 font-bold text-[var(--accent)] disabled:opacity-50">
                <Download size={15} /> JSON
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

type AdminExamData = ApiResponse<typeof api, "adminExamOverview">;

function AdminExams({ token, questions }: { token: string; questions: Question[] }) {
  const queryClient = useQueryClient();
  const [sub, setSub] = useState<"sets" | "templates" | "models" | "attempts">("sets");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  const data = useQuery({ queryKey: ["adminExams", token], queryFn: () => api.adminExamOverview({ token }) });
  const d: AdminExamData | undefined = data.data;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminExams"] });
    queryClient.invalidateQueries({ queryKey: ["examCatalog"] });
  };
  const done = (msg: string) => { setNotice(msg); setError(""); setConfirmDelete(""); invalidate(); };
  const fail = (e: unknown) => setError(errMsg(e));

  // set form
  const [setForm, setSetForm] = useState({ id: 0, name: "", kind: "board", subject: "", board: "", year: "", minutes: "30", marks: "1", negative: "0", active: true });
  const [setQIds, setSetQIds] = useState<number[]>([]);
  const [qSearch, setQSearch] = useState("");
  const [pick, setPick] = useState({ subject: "", chapter: "", topic: "", subtopic: "", source: "", year: "" });
  const [autoName, setAutoName] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [jsonTopic, setJsonTopic] = useState("");
  const [jsonSubtopic, setJsonSubtopic] = useState("");
  const importToSet = useMutation({
    mutationFn: () => api.importQuestionsDb({
      token, text: jsonText,
      format: jsonText.trim().startsWith("[") || jsonText.trim().startsWith("{") ? "json" : "csv",
      mode: "skipDuplicates", dryRun: false,
      defaults: {
        track: setForm.kind === "institution" ? "Admission" : "HSC",
        subject: setForm.subject || pick.subject, paper: "",
        chapter: pick.chapter, topic: jsonTopic || pick.topic,
        subtopic: jsonSubtopic || pick.subtopic,
        source: pick.source || setForm.board,
        year: setForm.year ? Number(setForm.year) : null,
      },
    }),
    onSuccess: (r) => {
      setSetQIds((prev) => [...prev, ...r.questionIds.filter((id) => !prev.includes(id))]);
      setJsonText("");
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      done(`আপলোড হয়েছে: ${bn(r.imported)}টি নতুন প্রশ্ন, ${bn(r.duplicates)}টি ডুপ্লিকেট (আগের প্রশ্নই সেটে যোগ হয়েছে)। মোট ${bn(r.questionIds.length)}টি প্রশ্ন এই সেটে সিলেক্ট করা হয়েছে — টপিক/সাবটপিক অনুযায়ী সাজানো থাকবে।`);
    },
    onError: fail,
  });
  const saveSet = useMutation({
    mutationFn: () => api.upsertExamSet({
      token,
      set: {
        ...(setForm.id ? { id: setForm.id } : {}),
        name: setForm.name, kind: setForm.kind as "board" | "madrasa" | "college" | "institution",
        subject: setForm.subject, board: setForm.board,
        year: setForm.year ? Number(setForm.year) : null,
        questionIds: setQIds, minutes: Number(setForm.minutes) || 30,
        marksPerQuestion: Number(setForm.marks) || 1, negativeMark: Number(setForm.negative) || 0,
        active: setForm.active,
      },
    }),
    onSuccess: () => { done("সেট সংরক্ষণ হয়েছে। ছাত্ররা এখনই এই সেটে পরীক্ষা দিতে পারবে।"); setSetForm({ id: 0, name: "", kind: "board", subject: "", board: "", year: "", minutes: "30", marks: "1", negative: "0", active: true }); setSetQIds([]); },
    onError: fail,
  });
  const deleteSet = useMutation({ mutationFn: (id: number) => api.deleteExamSet({ token, id }), onSuccess: () => done("সেট মুছে ফেলা হয়েছে।"), onError: fail });

  // template form
  const [tplForm, setTplForm] = useState({ id: 0, name: "", description: "", sources: "", subjects: "", chapters: "", exerciseType: "", author: "", track: "", count: "20", minutes: "20", marks: "1", negative: "0.25", active: true });
  const saveTpl = useMutation({
    mutationFn: () => api.upsertExamTemplate({
      token,
      template: {
        ...(tplForm.id ? { id: tplForm.id } : {}),
        name: tplForm.name, description: tplForm.description,
        poolSources: tplForm.sources.split(",").map((x) => x.trim()).filter(Boolean),
        poolSubjects: tplForm.subjects.split(",").map((x) => x.trim()).filter(Boolean),
        poolChapters: tplForm.chapters.split(",").map((x) => x.trim()).filter(Boolean),
        exerciseType: tplForm.exerciseType as "" | "book" | "author" | "direct",
        author: tplForm.author, track: tplForm.track,
        questionCount: Number(tplForm.count) || 20, minutes: Number(tplForm.minutes) || 20,
        marksPerQuestion: Number(tplForm.marks) || 1, negativeMark: Number(tplForm.negative) || 0,
        active: tplForm.active,
      },
    }),
    onSuccess: () => { done("টেমপ্লেট সংরক্ষণ হয়েছে। ছাত্ররা এখনই এই টেমপ্লেটে পরীক্ষা দিতে পারবে।"); setTplForm({ id: 0, name: "", description: "", sources: "", subjects: "", chapters: "", exerciseType: "", author: "", track: "", count: "20", minutes: "20", marks: "1", negative: "0.25", active: true }); },
    onError: fail,
  });
  const deleteTpl = useMutation({ mutationFn: (id: number) => api.deleteExamTemplate({ token, id }), onSuccess: () => done("টেমপ্লেট মুছে ফেলা হয়েছে।"), onError: fail });

  // model form
  const [modelForm, setModelForm] = useState({ id: 0, name: "", cadence: "daily", templateId: "", setId: "", scheduleLabel: "", live: true, active: true });
  const saveModel = useMutation({
    mutationFn: () => api.upsertModelTest({
      token,
      modelTest: {
        ...(modelForm.id ? { id: modelForm.id } : {}),
        name: modelForm.name, cadence: modelForm.cadence as "daily" | "weekly",
        templateId: modelForm.templateId ? Number(modelForm.templateId) : null,
        setId: modelForm.setId ? Number(modelForm.setId) : null,
        scheduleLabel: modelForm.scheduleLabel, live: modelForm.live, active: modelForm.active,
      },
    }),
    onSuccess: () => { done("মডেল টেস্ট সংরক্ষণ হয়েছে। ছাত্ররা এখনই দেখতে ও দিতে পারবে।"); setModelForm({ id: 0, name: "", cadence: "daily", templateId: "", setId: "", scheduleLabel: "", live: true, active: true }); },
    onError: fail,
  });
  const deleteModel = useMutation({ mutationFn: (id: number) => api.deleteModelTest({ token, id }), onSuccess: () => done("মডেল টেস্ট মুছে ফেলা হয়েছে।"), onError: fail });

  const mcqAll = questions.filter((q) => q.qtype === "mcq");
  const pickOptions = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
  const pickSubjects = pickOptions(mcqAll.map((q) => q.subject));
  const pickChapters = pickOptions(mcqAll.filter((q) => !pick.subject || q.subject === pick.subject).map((q) => q.chapter));
  const pickTopics = pickOptions(mcqAll.filter((q) =>
    (!pick.subject || q.subject === pick.subject) && (!pick.chapter || q.chapter === pick.chapter)).map((q) => q.topic));
  const pickSubtopics = pickOptions(mcqAll.filter((q) =>
    (!pick.subject || q.subject === pick.subject) && (!pick.chapter || q.chapter === pick.chapter) &&
    (!pick.topic || q.topic === pick.topic)).map((q) => q.subtopic));
  const pickSources = pickOptions(mcqAll.flatMap((q) => q.sources));
  const pickYears = [...new Set(mcqAll.map((q) => q.year).filter((y): y is number => y != null))].sort((a, b) => b - a);
  const sourceMatches = (q: Question, wanted: string) =>
    q.sources.some((src) => src === wanted || src.startsWith(`${wanted} `) || wanted.startsWith(`${src} `));
  const mcqQuestions = mcqAll.filter((q) =>
    (!pick.subject || q.subject === pick.subject) &&
    (!pick.chapter || q.chapter === pick.chapter) &&
    (!pick.topic || q.topic === pick.topic) &&
    (!pick.subtopic || q.subtopic === pick.subtopic) &&
    (!pick.source || sourceMatches(q, pick.source)) &&
    (!pick.year || q.year === Number(pick.year)) &&
    (!qSearch || q.text.toLowerCase().includes(qSearch.toLowerCase()) ||
      q.subject.includes(qSearch) || q.chapter.includes(qSearch) ||
      q.topic.includes(qSearch) || q.subtopic.includes(qSearch)));
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const quickSets: { label: string; kind: string; board: string; year: string; source: string }[] = [
    { label: "বোর্ড প্রশ্ন ২০২৬", kind: "board", board: "সকল বোর্ড", year: "2026", source: "বোর্ড" },
    { label: "বোর্ড প্রশ্ন ২০২৫", kind: "board", board: "সকল বোর্ড", year: "2025", source: "বোর্ড" },
    { label: "মেডিকেল স্ট্যান্ডার্ড", kind: "institution", board: "মেডিকেল", year: "", source: "মেডিকেল স্ট্যান্ডার্ড" },
    { label: "ঢাবি স্ট্যান্ডার্ড", kind: "institution", board: "ঢাবি", year: "", source: "ঢাবি স্ট্যান্ডার্ড" },
    { label: "বুয়েট স্ট্যান্ডার্ড", kind: "institution", board: "বুয়েট", year: "", source: "বুয়েট স্ট্যান্ডার্ড" },
    { label: "জাবি স্ট্যান্ডার্ড", kind: "institution", board: "জাবি", year: "", source: "জাবি স্ট্যান্ডার্ড" },
    { label: "রাবি স্ট্যান্ডার্ড", kind: "institution", board: "রাবি", year: "", source: "রাবি স্ট্যান্ডার্ড" },
    { label: "চবি স্ট্যান্ডার্ড", kind: "institution", board: "চবি", year: "", source: "চবি স্ট্যান্ডার্ড" },
    { label: "গুচ্ছ ইঞ্জিনিয়ারিং", kind: "institution", board: "গুচ্ছ ইঞ্জিনিয়ারিং", year: "", source: "গুচ্ছ ইঞ্জিনিয়ারিং" },
  ];
  const applyQuickSet = (q: typeof quickSets[number]) => {
    const name = setForm.subject ? `${q.label} — ${setForm.subject}` : q.label;
    setSetForm((f) => ({
      ...f, kind: q.kind, board: q.board, year: q.year,
      name: !f.name.trim() || f.name === autoName ? name : f.name,
      minutes: q.kind === "institution" ? "60" : f.minutes,
      negative: q.kind === "institution" ? "0.25" : f.negative,
    }));
    setAutoName(name);
    setPick((prev) => ({ ...prev, source: q.source, year: q.year }));
  };
  const subs = [["sets", "পরীক্ষার সেট"], ["templates", "টেমপ্লেট"], ["models", "মডেল টেস্ট"], ["attempts", "অংশগ্রহণ ও ফলাফল"]] as const;

  return (
    <div className="mt-4">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="mt-2 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="পরীক্ষা ব্যবস্থাপনা">
        {subs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={sub === key} onClick={() => setSub(key)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${sub === key ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      {data.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : d && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="সেট" value={bn(d.stats.sets)} />
            <Stat label="টেমপ্লেট" value={bn(d.stats.templates)} />
            <Stat label="মডেল টেস্ট" value={bn(d.stats.modelTests)} />
            <Stat label="মোট পরীক্ষা শুরু" value={bn(d.stats.examAttempts)} />
            <Stat label="সাবমিট হয়েছে" value={bn(d.stats.submitted)} />
          </div>

          {sub === "sets" && (
            <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-bold">{setForm.id ? "সেট এডিট করুন" : "নতুন সেট বানান"}</h3>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  বোর্ড/প্রতিষ্ঠান + সাল বেছে নিন, টাইটেল দিন, তারপর প্রশ্নব্যাংক থেকে ফিল্টার করে
                  ১০০টি প্রশ্ন সিলেক্ট করুন অথবা JSON আপলোড করুন — প্রশ্ন টপিক/সাবটপিক অনুযায়ী
                  সাজিয়ে ছাত্রদের পেজে ডাইনামিকভাবে দেখাবে।
                </p>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="কুইক সেট বেছে নিন">
                  {quickSets.map((q) => (
                    <button key={q.label} type="button" onClick={() => applyQuickSet(q)}
                      aria-label={`কুইক সেট: ${q.label}`}
                      aria-pressed={setForm.board === q.board && setForm.year === q.year && pick.source === q.source}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${setForm.board === q.board && setForm.year === q.year && pick.source === q.source ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface2)]"}`}>
                      {q.label}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="as-name" className={labelCls}>সেটের নাম</label>
                    <input {...FIELDS.upsertExamSet.set.name} id="as-name" aria-label="সেটের নাম" className={inputCls}
                      value={setForm.name} onChange={(e) => setSetForm({ ...setForm, name: e.target.value })}
                      placeholder="যেমন: ঢাকা বোর্ড ২০২৫ — বাংলা ১ম পত্র" />
                  </div>
                  <div>
                    <label htmlFor="as-kind" className={labelCls}>ধরন</label>
                    <select id="as-kind" aria-label="সেটের ধরন" className={inputCls} value={setForm.kind} onChange={(e) => setSetForm({ ...setForm, kind: e.target.value })}>
                      <option value="board">বোর্ড</option><option value="madrasa">মাদ্রাসা</option>
                      <option value="college">কলেজ</option><option value="institution">প্রতিষ্ঠান</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="as-subject" className={labelCls}>বিষয়</label>
                    <input {...FIELDS.upsertExamSet.set.subject} id="as-subject" aria-label="বিষয়" className={inputCls} value={setForm.subject}
                      list="as-subject-list"
                      onChange={(e) => { setSetForm({ ...setForm, subject: e.target.value }); setPick((prev) => ({ ...prev, subject: e.target.value, chapter: "", topic: "", subtopic: "" })); }} placeholder="বাংলা" />
                    <datalist id="as-subject-list">{pickSubjects.map((x) => <option key={x} value={x} />)}</datalist>
                  </div>
                  <div>
                    <label htmlFor="as-board" className={labelCls}>বোর্ড/প্রতিষ্ঠান</label>
                    <input {...FIELDS.upsertExamSet.set.board} id="as-board" aria-label="বোর্ড বা প্রতিষ্ঠান" className={inputCls} value={setForm.board}
                      list="as-board-list"
                      onChange={(e) => setSetForm({ ...setForm, board: e.target.value })} placeholder="ঢাকা বোর্ড / মেডিকেল / ঢাবি" />
                    <datalist id="as-board-list">
                      {["সকল বোর্ড", "ঢাকা বোর্ড", "রাজশাহী বোর্ড", "চট্টগ্রাম বোর্ড", "কুমিল্লা বোর্ড", "দিনাজপুর বোর্ড", "সিলেট বোর্ড", "যশোর বোর্ড", "বরিশাল বোর্ড", "ময়মনসিংহ বোর্ড", "মাদ্রাসা বোর্ড",
                        ...INSTITUTIONS.map((x) => x.name)].map((x) => <option key={x} value={x} />)}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="as-year" className={labelCls}>সাল</label>
                    <input {...FIELDS.upsertExamSet.set.year} id="as-year" aria-label="সাল" className={inputCls}
                      value={setForm.year} onChange={(e) => setSetForm({ ...setForm, year: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="as-minutes" className={labelCls}>সময় (মিনিট)</label>
                    <input {...FIELDS.upsertExamSet.set.minutes} id="as-minutes" aria-label="সময় মিনিটে" className={inputCls}
                      value={setForm.minutes} onChange={(e) => setSetForm({ ...setForm, minutes: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="as-marks" className={labelCls}>প্রতি প্রশ্নের মার্ক</label>
                    <input {...FIELDS.upsertExamSet.set.marksPerQuestion} id="as-marks" aria-label="প্রতি প্রশ্নের মার্ক" className={inputCls}
                      value={setForm.marks} onChange={(e) => setSetForm({ ...setForm, marks: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="as-negative" className={labelCls}>নেগেটিভ মার্ক</label>
                    <input {...FIELDS.upsertExamSet.set.negativeMark} id="as-negative" aria-label="নেগেটিভ মার্ক" className={inputCls}
                      value={setForm.negative} onChange={(e) => setSetForm({ ...setForm, negative: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={setForm.active} onChange={(e) => setSetForm({ ...setForm, active: e.target.checked })} />
                    চালু আছে (ছাত্ররা দেখবে)
                  </label>
                </div>
                <div className="mt-4">
                  <p className="font-semibold">
                    প্রশ্ন বেছে নিন{" "}
                    <span className="text-sm text-[var(--dim)]">
                      ({bn(setQIds.length)}/১০০টি সিলেক্ট করা{setQIds.length >= 100 ? " — ১০০ পূর্ণ হয়েছে" : ""})
                    </span>
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg)]" role="progressbar"
                    aria-valuenow={Math.min(100, setQIds.length)} aria-valuemin={0} aria-valuemax={100}
                    aria-label="সেটে প্রশ্ন সিলেকশনের অগ্রগতি">
                    <div className="h-full rounded-full bg-[var(--accent)] transition-all"
                      style={{ width: `${Math.min(100, setQIds.length)}%` }} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {([
                      ["subject", "বিষয়", pickSubjects],
                      ["chapter", "অধ্যায়", pickChapters],
                      ["topic", "টপিক", pickTopics],
                      ["subtopic", "সাবটপিক", pickSubtopics],
                      ["source", "উৎস/স্ট্যান্ডার্ড", pickSources],
                    ] as const).map(([key, label, options]) => (
                      <div key={key}>
                        <label htmlFor={`pick-${key}`} className={labelCls}>{label}</label>
                        <select id={`pick-${key}`} aria-label={`প্রশ্ন ফিল্টার: ${label}`} className={inputCls}
                          value={pick[key]}
                          onChange={(e) => setPick((prev) => ({
                            ...prev, [key]: e.target.value,
                            ...(key === "subject" ? { chapter: "", topic: "", subtopic: "" } : {}),
                            ...(key === "chapter" ? { topic: "", subtopic: "" } : {}),
                            ...(key === "topic" ? { subtopic: "" } : {}),
                          }))}>
                          <option value="">সব {label}</option>
                          {options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                    ))}
                    <div>
                      <label htmlFor="pick-year" className={labelCls}>সাল</label>
                      <select id="pick-year" aria-label="প্রশ্ন ফিল্টার: সাল" className={inputCls}
                        value={pick.year} onChange={(e) => setPick({ ...pick, year: e.target.value })}>
                        <option value="">সব সাল</option>
                        {pickYears.map((y) => <option key={y} value={y}>{bn(y)}</option>)}
                      </select>
                    </div>
                  </div>
                  <SearchBox className="mt-2" value={qSearch} onChange={setQSearch} label="প্রশ্ন খুঁজুন"
                    placeholder="প্রশ্ন, বিষয়, অধ্যায় বা টপিক খুঁজুন…" />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-[var(--dim)]">ফিল্টারে {bn(mcqQuestions.length)}টি প্রশ্ন</span>
                    <button type="button"
                      onClick={() => setSetQIds((prev) => {
                        const next = [...prev];
                        for (const q of mcqQuestions) {
                          if (next.length >= 100) break;
                          if (!next.includes(q.id)) next.push(q.id);
                        }
                        return next;
                      })}
                      className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">
                      প্রথম ১০০টি পর্যন্ত সিলেক্ট করুন
                    </button>
                    <button type="button"
                      onClick={() => setSetQIds((prev) => [...prev, ...mcqQuestions.map((q) => q.id).filter((id) => !prev.includes(id))])}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                      ফিল্টারের সব সিলেক্ট করুন
                    </button>
                    {setQIds.length > 0 && (
                      <button type="button" onClick={() => setSetQIds([])}
                        className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-semibold">
                        সিলেকশন মুছুন
                      </button>
                    )}
                  </div>
                  <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto pr-1">
                    {mcqQuestions.slice(0, 200).map((q) => (
                      <li key={q.id}>
                        <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[var(--surface2)] p-2.5 text-sm">
                          <input type="checkbox" className="mt-1" checked={setQIds.includes(q.id)}
                            aria-label={`প্রশ্ন বেছে নিন: ${q.text}`}
                            onChange={(e) => setSetQIds(e.target.checked ? [...setQIds, q.id] : setQIds.filter((id) => id !== q.id))} />
                          <span className="min-w-0">
                            <span className="block">{q.text}</span>
                            <span className="text-xs text-[var(--dim)]">
                              {q.subject}{q.chapter ? ` · ${q.chapter}` : ""}{q.topic ? ` · ${q.topic}` : ""}
                              {q.subtopic ? ` · ${q.subtopic}` : ""}{q.sources.length ? ` · ${q.sources.join(", ")}` : ""}
                              {q.year ? ` · ${bn(q.year)}` : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {mcqQuestions.length > 200 && (
                    <p className="mt-1 text-xs text-[var(--dim)]">প্রথম ২০০টি দেখানো হচ্ছে — ফিল্টার/খোঁজ দিয়ে সংকুচিত করুন, অথবা বাল্ক সিলেক্ট ব্যবহার করুন।</p>
                  )}
                  {setQIds.length > 0 && (
                    <details className="mt-3 rounded-2xl border border-[var(--border)] p-3">
                      <summary className="cursor-pointer font-semibold">
                        সিলেক্ট করা প্রশ্নের ক্রম ({bn(setQIds.length)}টি) — উপরে/নিচে করে সাজান
                      </summary>
                      <ol className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                        {setQIds.map((id, i) => {
                          const q = questionById.get(id);
                          return (
                            <li key={id} className="flex items-center gap-2 rounded-xl bg-[var(--surface2)] p-2 text-sm">
                              <span className="w-8 shrink-0 text-center font-bold text-[var(--dim)]">{bn(i + 1)}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate">{q?.text ?? `প্রশ্ন #${id}`}</span>
                                {q && <span className="block text-xs text-[var(--dim)]">{q.subject} · {q.chapter}{q.topic ? ` · ${q.topic}` : ""}{q.subtopic ? ` · ${q.subtopic}` : ""}</span>}
                              </span>
                              <button type="button" disabled={i === 0} aria-label={`প্রশ্ন উপরে নিন: ${q?.text ?? id}`}
                                onClick={() => setSetQIds((prev) => {
                                  const next = [...prev];
                                  const tmp = next[i - 1] as number; next[i - 1] = next[i] as number; next[i] = tmp;
                                  return next;
                                })}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--active)] disabled:opacity-30">
                                <ChevronUp size={16} />
                              </button>
                              <button type="button" disabled={i === setQIds.length - 1} aria-label={`প্রশ্ন নিচে নিন: ${q?.text ?? id}`}
                                onClick={() => setSetQIds((prev) => {
                                  const next = [...prev];
                                  const tmp = next[i + 1] as number; next[i + 1] = next[i] as number; next[i] = tmp;
                                  return next;
                                })}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--active)] disabled:opacity-30">
                                <ChevronDown size={16} />
                              </button>
                              <button type="button" aria-label={`সেট থেকে সরান: ${q?.text ?? id}`}
                                onClick={() => setSetQIds(setQIds.filter((x) => x !== id))}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-red-300 hover:bg-[var(--active)]">
                                <X size={16} />
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </details>
                  )}
                  <div className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-3.5">
                    <p className="font-semibold">JSON / CSV আপলোড করে এই সেটে যোগ করুন</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      PDF থেকে AI দিয়ে বানানো JSON এখানে বসান বা ফাইল বেছে নিন। বিষয়/অধ্যায়/উৎস/সাল
                      উপরের সেট ও ফিল্টার থেকে নিজে বসবে; টপিক/সাবটপিক নিচে দিলে সব প্রশ্নে সেটাই বসবে
                      (JSON-এ থাকলে সেটাই থাকবে)। ডুপ্লিকেট প্রশ্ন নতুন করে ঢুকবে না, আগেরটাই সেটে যোগ হবে।
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div>
                        <label htmlFor="set-json-topic" className={labelCls}>টপিক (সবার জন্য)</label>
                        <input {...FIELDS.importQuestionsDb.defaults.topic} id="set-json-topic" aria-label="আপলোডের টপিক" className={inputCls} value={jsonTopic}
                          onChange={(e) => setJsonTopic(e.target.value)} placeholder={pick.topic || "যেমন: ভেক্টর রাশি"} />
                      </div>
                      <div>
                        <label htmlFor="set-json-subtopic" className={labelCls}>সাবটপিক (সবার জন্য)</label>
                        <input {...FIELDS.importQuestionsDb.defaults.subtopic} id="set-json-subtopic" aria-label="আপলোডের সাবটপিক" className={inputCls} value={jsonSubtopic}
                          onChange={(e) => setJsonSubtopic(e.target.value)} placeholder={pick.subtopic || "যেমন: স্কেলার ও ভেক্টর"} />
                      </div>
                    </div>
                    <label className="sr-only" htmlFor="set-json-text">সেটের জন্য JSON প্রশ্ন</label>
                    <textarea {...FIELDS.importQuestionsDb.text} id="set-json-text" aria-label="সেটের জন্য JSON প্রশ্ন" rows={5}
                      className={`${inputCls} mt-2 font-mono text-sm`} value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      placeholder={'[{"text":"প্রশ্ন…","options":["ক","খ","গ","ঘ"],"correct":1,"explanation":"…","subject":"পদার্থবিজ্ঞান","chapter":"ভেক্টর","topic":"ভেক্টর রাশি","subtopic":"স্কেলার ও ভেক্টর"}]'} />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold">
                        ফাইল বেছে নিন (.json/.csv)
                        <input type="file" accept=".json,.csv,.txt" className="sr-only" aria-label="JSON ফাইল বেছে নিন"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void file.text().then(setJsonText).catch(() => setError("ফাইল পড়া যায়নি।"));
                          }} />
                      </label>
                      <button type="button" disabled={importToSet.isPending || !jsonText.trim()}
                        onClick={() => {
                          if (!setForm.subject && !pick.subject) { setError("আপলোডের আগে বিষয় বেছে নিন (সেটের বিষয় বা ফিল্টারে)।"); return; }
                          setError(""); importToSet.mutate();
                        }}
                        className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50">
                        {importToSet.isPending ? "আপলোড হচ্ছে…" : "আপলোড করে সেটে যোগ করুন"}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={saveSet.isPending}
                    onClick={() => {
                      if (!setForm.name.trim()) { setError("সেটের নাম দিন।"); return; }
                      if (setQIds.length === 0) { setError("অন্তত একটি প্রশ্ন বেছে নিন।"); return; }
                      setError(""); saveSet.mutate();
                    }}
                    className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                    {setForm.id ? "সেট আপডেট করুন" : "সেট তৈরি করুন"}
                  </button>
                  {setForm.id > 0 && (
                    <button type="button" onClick={() => { setSetForm({ id: 0, name: "", kind: "board", subject: "", board: "", year: "", minutes: "30", marks: "1", negative: "0", active: true }); setSetQIds([]); }}
                      className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন সেট</button>
                  )}
                </div>
              </Card>
              <div className="space-y-2">
                {d.sets.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <p className="font-bold">{s.name} {s.isSample && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">নমুনা</span>}
                      {!s.active && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {bn(s.questionCount)}টি প্রশ্ন · {bn(s.minutes)} মিনিট · প্রতি প্রশ্ন {fmtNum(s.marksPerQuestion)} · নেগেটিভ {s.negativeMark > 0 ? `−${fmtNum(s.negativeMark)}` : "নেই"} · 👥 {bn(s.participants)} জন দিয়েছে
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" aria-label={`সেট এডিট: ${s.name}`}
                        onClick={() => { setSetForm({ id: s.id, name: s.name, kind: s.kind, subject: s.subject, board: s.board, year: s.year ? String(s.year) : "", minutes: String(s.minutes), marks: String(s.marksPerQuestion), negative: String(s.negativeMark), active: s.active }); setSetQIds(s.questionIds); }}
                        className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                      {confirmDelete === `set-${s.id}` ? (
                        <button type="button" onClick={() => deleteSet.mutate(s.id)} aria-label={`সেট মুছুন নিশ্চিত: ${s.name}`}
                          className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white">নিশ্চিত মুছুন</button>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(`set-${s.id}`)} aria-label={`সেট মুছুন: ${s.name}`}
                          className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-semibold text-red-300">মুছুন</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sub === "templates" && (
            <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-bold">{tplForm.id ? "টেমপ্লেট এডিট করুন" : "নতুন টেমপ্লেট বানান"}</h3>
                <p className="mt-1 text-sm text-[var(--dim)]">পুলের নিয়ম ঠিক করুন — পরীক্ষায় পুল থেকে র‍্যান্ডম প্রশ্ন আসবে। একাধিক মান কমা দিয়ে আলাদা করুন।</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="at-name" className={labelCls}>টেমপ্লেটের নাম</label>
                    <input {...FIELDS.upsertExamTemplate.template.name} id="at-name" aria-label="টেমপ্লেটের নাম" className={inputCls}
                      value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} placeholder="যেমন: মেডিকেল স্ট্যান্ডার্ড" />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="at-desc" className={labelCls}>বর্ণনা</label>
                    <input {...FIELDS.upsertExamTemplate.template.description} id="at-desc" aria-label="বর্ণনা" className={inputCls} value={tplForm.description}
                      onChange={(e) => setTplForm({ ...tplForm, description: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-sources" className={labelCls}>উৎস ট্যাগ (কমা দিয়ে)</label>
                    <input id="at-sources" aria-label="উৎস ট্যাগ" className={inputCls} value={tplForm.sources}
                      onChange={(e) => setTplForm({ ...tplForm, sources: e.target.value })} placeholder="Medical, ঢাবি" />
                  </div>
                  <div>
                    <label htmlFor="at-subjects" className={labelCls}>বিষয় (কমা দিয়ে)</label>
                    <input id="at-subjects" aria-label="বিষয়" className={inputCls} value={tplForm.subjects}
                      onChange={(e) => setTplForm({ ...tplForm, subjects: e.target.value })} placeholder="বাংলা, English" />
                  </div>
                  <div>
                    <label htmlFor="at-chapters" className={labelCls}>অধ্যায় (কমা দিয়ে)</label>
                    <input id="at-chapters" aria-label="অধ্যায়" className={inputCls} value={tplForm.chapters}
                      onChange={(e) => setTplForm({ ...tplForm, chapters: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-exercise" className={labelCls}>অনুশীলনীর ধরন</label>
                    <select id="at-exercise" aria-label="অনুশীলনীর ধরন" className={inputCls} value={tplForm.exerciseType}
                      onChange={(e) => setTplForm({ ...tplForm, exerciseType: e.target.value })}>
                      <option value="">সব ধরন</option><option value="book">বইয়ের অনুশীলনী</option>
                      <option value="author">লেখকভিত্তিক</option><option value="direct">সরাসরি বানানো</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="at-author" className={labelCls}>লেখক</label>
                    <input {...FIELDS.upsertExamTemplate.template.author} id="at-author" aria-label="লেখক" className={inputCls} value={tplForm.author}
                      onChange={(e) => setTplForm({ ...tplForm, author: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-track" className={labelCls}>ট্র্যাক</label>
                    <select id="at-track" aria-label="ট্র্যাক" className={inputCls} value={tplForm.track}
                      onChange={(e) => setTplForm({ ...tplForm, track: e.target.value })}>
                      <option value="">সব ট্র্যাক</option>
                      {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t] ?? t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="at-count" className={labelCls}>প্রশ্ন সংখ্যা</label>
                    <input {...FIELDS.upsertExamTemplate.template.questionCount} id="at-count" aria-label="প্রশ্ন সংখ্যা" className={inputCls}
                      value={tplForm.count} onChange={(e) => setTplForm({ ...tplForm, count: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-minutes" className={labelCls}>সময় (মিনিট)</label>
                    <input {...FIELDS.upsertExamTemplate.template.minutes} id="at-minutes" aria-label="সময় মিনিটে" className={inputCls}
                      value={tplForm.minutes} onChange={(e) => setTplForm({ ...tplForm, minutes: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-marks" className={labelCls}>প্রতি প্রশ্নের মার্ক</label>
                    <input {...FIELDS.upsertExamTemplate.template.marksPerQuestion} id="at-marks" aria-label="প্রতি প্রশ্নের মার্ক" className={inputCls}
                      value={tplForm.marks} onChange={(e) => setTplForm({ ...tplForm, marks: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="at-negative" className={labelCls}>নেগেটিভ মার্ক</label>
                    <input {...FIELDS.upsertExamTemplate.template.negativeMark} id="at-negative" aria-label="নেগেটিভ মার্ক" className={inputCls}
                      value={tplForm.negative} onChange={(e) => setTplForm({ ...tplForm, negative: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={tplForm.active} onChange={(e) => setTplForm({ ...tplForm, active: e.target.checked })} />
                    চালু আছে (ছাত্ররা দেখবে)
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={saveTpl.isPending}
                    onClick={() => { if (!tplForm.name.trim()) { setError("টেমপ্লেটের নাম দিন।"); return; } setError(""); saveTpl.mutate(); }}
                    className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                    {tplForm.id ? "টেমপ্লেট আপডেট করুন" : "টেমপ্লেট তৈরি করুন"}
                  </button>
                  {tplForm.id > 0 && (
                    <button type="button" onClick={() => setTplForm({ id: 0, name: "", description: "", sources: "", subjects: "", chapters: "", exerciseType: "", author: "", track: "", count: "20", minutes: "20", marks: "1", negative: "0.25", active: true })}
                      className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন টেমপ্লেট</button>
                  )}
                </div>
              </Card>
              <div className="space-y-2">
                {d.templates.map((t) => (
                  <div key={t.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <p className="font-bold">{t.name} {t.isSample && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">নমুনা</span>}
                      {!t.active && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      পুলে {bn(t.poolSize)}টি · {bn(t.questionCount)}টি প্রশ্ন · {bn(t.minutes)} মিনিট · নেগেটিভ {t.negativeMark > 0 ? `−${fmtNum(t.negativeMark)}` : "নেই"} · 👥 {bn(t.participants)} জন দিয়েছে
                    </p>
                    <p className="text-xs text-[var(--dim)]">
                      {[t.poolSources.join(", "), t.poolSubjects.join(", "), t.poolChapters.join(", "), t.author, t.track].filter(Boolean).join(" · ") || "সব প্রশ্ন"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" aria-label={`টেমপ্লেট এডিট: ${t.name}`}
                        onClick={() => setTplForm({ id: t.id, name: t.name, description: t.description, sources: t.poolSources.join(", "), subjects: t.poolSubjects.join(", "), chapters: t.poolChapters.join(", "), exerciseType: t.exerciseType, author: t.author, track: t.track, count: String(t.questionCount), minutes: String(t.minutes), marks: String(t.marksPerQuestion), negative: String(t.negativeMark), active: t.active })}
                        className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                      {confirmDelete === `tpl-${t.id}` ? (
                        <button type="button" onClick={() => deleteTpl.mutate(t.id)} aria-label={`টেমপ্লেট মুছুন নিশ্চিত: ${t.name}`}
                          className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white">নিশ্চিত মুছুন</button>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(`tpl-${t.id}`)} aria-label={`টেমপ্লেট মুছুন: ${t.name}`}
                          className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-semibold text-red-300">মুছুন</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sub === "models" && (
            <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-bold">{modelForm.id ? "মডেল টেস্ট এডিট করুন" : "নতুন মডেল টেস্ট বানান"}</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="am-name" className={labelCls}>মডেল টেস্টের নাম</label>
                    <input {...FIELDS.upsertModelTest.modelTest.name} id="am-name" aria-label="মডেল টেস্টের নাম" className={inputCls}
                      value={modelForm.name} onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
                      placeholder="যেমন: মেডিকেল ডেইলি মডেল টেস্ট" />
                  </div>
                  <div>
                    <label htmlFor="am-cadence" className={labelCls}>ধরন</label>
                    <select id="am-cadence" aria-label="ডেইলি না উইকলি" className={inputCls} value={modelForm.cadence}
                      onChange={(e) => setModelForm({ ...modelForm, cadence: e.target.value })}>
                      <option value="daily">ডেইলি</option><option value="weekly">উইকলি</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="am-schedule" className={labelCls}>সময়সূচি (লেখা)</label>
                    <input {...FIELDS.upsertModelTest.modelTest.scheduleLabel} id="am-schedule" aria-label="সময়সূচি" className={inputCls} value={modelForm.scheduleLabel}
                      onChange={(e) => setModelForm({ ...modelForm, scheduleLabel: e.target.value })} placeholder="প্রতিদিন রাত ৯টা" />
                  </div>
                  <div>
                    <label htmlFor="am-template" className={labelCls}>টেমপ্লেট (পুল থেকে র‍্যান্ডম)</label>
                    <select id="am-template" aria-label="টেমপ্লেট" className={inputCls} value={modelForm.templateId}
                      onChange={(e) => setModelForm({ ...modelForm, templateId: e.target.value, setId: e.target.value ? "" : modelForm.setId })}>
                      <option value="">টেমপ্লেট নয়</option>
                      {d.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="am-set" className={labelCls}>অথবা নির্দিষ্ট সেট</label>
                    <select id="am-set" aria-label="সেট" className={inputCls} value={modelForm.setId}
                      onChange={(e) => setModelForm({ ...modelForm, setId: e.target.value, templateId: e.target.value ? "" : modelForm.templateId })}>
                      <option value="">সেট নয়</option>
                      {d.sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={modelForm.live} onChange={(e) => setModelForm({ ...modelForm, live: e.target.checked })} />
                    Live ব্যাজ দেখান
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={modelForm.active} onChange={(e) => setModelForm({ ...modelForm, active: e.target.checked })} />
                    চালু আছে (ছাত্ররা দেখবে)
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={saveModel.isPending}
                    onClick={() => {
                      if (!modelForm.name.trim()) { setError("মডেল টেস্টের নাম দিন।"); return; }
                      if (!modelForm.templateId && !modelForm.setId) { setError("টেমপ্লেট অথবা সেট — যেকোনো একটি বেছে নিন।"); return; }
                      setError(""); saveModel.mutate();
                    }}
                    className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                    {modelForm.id ? "মডেল টেস্ট আপডেট করুন" : "মডেল টেস্ট তৈরি করুন"}
                  </button>
                  {modelForm.id > 0 && (
                    <button type="button" onClick={() => setModelForm({ id: 0, name: "", cadence: "daily", templateId: "", setId: "", scheduleLabel: "", live: true, active: true })}
                      className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন মডেল টেস্ট</button>
                  )}
                </div>
              </Card>
              <div className="space-y-2">
                {d.modelTests.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <p className="font-bold">{m.name}
                      {m.live && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Live</span>}
                      {m.isSample && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">নমুনা</span>}
                      {!m.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {m.cadence === "daily" ? "ডেইলি" : "উইকলি"} · {m.scheduleLabel} · {bn(Math.min(m.questionCount, m.poolSize))}টি প্রশ্ন · {bn(m.minutes)} মিনিট · 👥 {bn(m.participants)} জন দিয়েছে
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" aria-label={`মডেল টেস্ট এডিট: ${m.name}`}
                        onClick={() => setModelForm({ id: m.id, name: m.name, cadence: m.cadence, templateId: m.templateId ? String(m.templateId) : "", setId: m.setId ? String(m.setId) : "", scheduleLabel: m.scheduleLabel, live: m.live, active: m.active })}
                        className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                      {confirmDelete === `model-${m.id}` ? (
                        <button type="button" onClick={() => deleteModel.mutate(m.id)} aria-label={`মডেল টেস্ট মুছুন নিশ্চিত: ${m.name}`}
                          className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white">নিশ্চিত মুছুন</button>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(`model-${m.id}`)} aria-label={`মডেল টেস্ট মুছুন: ${m.name}`}
                          className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-semibold text-red-300">মুছুন</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sub === "attempts" && (
            <Card className="mt-4">
              <h3 className="font-bold">সাম্প্রতিক পরীক্ষা ও ফলাফল</h3>
              {d.attempts.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">এখনো কেউ পরীক্ষা শুরু করেনি।</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.attempts.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--surface2)] p-3 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{a.studentName} — {a.title}</span>
                        <span className="block text-xs text-[var(--dim)]">
                          {EXAM_KIND_BN[a.kind] ?? a.kind} · {a.status === "submitted" ? "সাবমিট হয়েছে" : "চলমান"}
                          {a.submittedAt ? ` · ${new Date(a.submittedAt).toLocaleString("bn-BD")}` : ` · শুরু ${new Date(a.startedAt).toLocaleString("bn-BD")}`}
                        </span>
                      </span>
                      {a.status === "submitted" && (
                        <span>✓{bn(a.correctCount)} ✗{bn(a.wrongCount)} বাদ {bn(a.skippedCount)} · <strong>{fmtNum(a.score)}/{fmtNum(a.totalMarks)}</strong></span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// ---- Batch 1: lessons / admission / explanation videos / model-test groups ----
type LessonsData = ApiResponse<typeof api, "lessonsCatalog">;
type LessonClassItem = LessonsData["classes"][number];
type AdmissionData = ApiResponse<typeof api, "admissionCatalog">;

function subjectStyle(subject: string): { bg: string; fg: string; glyph: string } {
  const card = SUBJECT_CARDS.find((c) => c.subject === subject);
  if (card) return { bg: card.bg, fg: card.fg, glyph: card.glyph };
  return { bg: "linear-gradient(135deg,#14532d,#22c55e)", fg: "#f0fdf4", glyph: subject.slice(0, 1) || "নূ" };
}
function SampleBadge() {
  return <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">নমুনা</span>;
}
function FreePill({ isFree }: { isFree: boolean }) {
  return isFree
    ? <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">উন্মুক্ত ক্লাস</span>
    : <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">বিশেষ ক্লাস</span>;
}
function LiveBadge() {
  return (
    <span className="flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden /> Live
    </span>
  );
}
function ClassThumb({ cls, className = "" }: { cls: LessonClassItem; className?: string }) {
  const style = subjectStyle(cls.subject);
  const pct = cls.durationMin > 0 ? Math.min(100, Math.round((cls.watchedSec / (cls.durationMin * 60)) * 100)) : 0;
  return (
    <span className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ background: style.bg, color: style.fg }}>
      <span aria-hidden className="text-4xl font-bold opacity-80">{style.glyph}</span>
      <span className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white">
        {cls.isFree ? <Play size={18} /> : <Crown size={18} />}
      </span>
      <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">
        {bn(cls.durationMin)} মিনিট
      </span>
      {pct > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
          <span className="block h-full bg-red-500" style={{ width: `${pct}%` }} />
        </span>
      )}
    </span>
  );
}
function timeLabelBn(dateTime: string): string {
  const time = dateTime.slice(11, 16);
  if (!time) return "";
  const [hRaw = "0", mRaw = "00"] = time.split(":");
  const h = Number(hRaw);
  const period = h < 12 ? "সকাল" : h < 16 ? "দুপুর" : h < 19 ? "বিকেল" : "রাত";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return mRaw === "00" ? `${period} ${bn(h12)}টা` : `${period} ${bn(h12)}:${bn(mRaw)}`;
}
function dateLabelBn(dateKey: string): string {
  if (!dateKey) return "";
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function satIndexOf(dateKey: string): number {
  const d = new Date(`${dateKey}T00:00:00`);
  return (d.getDay() + 1) % 7; // শনি=0 ... শুক্র=6
}
function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
function useLessons(token: string) {
  return useQuery({
    queryKey: ["lessonsCatalog", token],
    queryFn: () => api.lessonsCatalog({ token, todayKey: todayKey() }),
  });
}
function sortedClasses(classes: LessonClassItem[]): LessonClassItem[] {
  return [...classes].sort((a, b) => a.chapterId - b.chapterId || a.sortOrder - b.sortOrder || a.id - b.id);
}

function LessonsHome({ token, openChapter, openClass, goExam, searchQuery = "" }: {
  token: string;
  openChapter: (chapterId: number) => void;
  openClass: (classId: number) => void;
  goExam: () => void;
  searchQuery?: string;
}) {
  const [tab, setTab] = useState<"lesson" | "routine" | "progress">("lesson");
  const [subject, setSubject] = useState("");
  const [expandedChapter, setExpandedChapter] = useState(0);
  const data = useLessons(token);
  const d = data.data;
  const subjects = [...new Set((d?.chapters ?? []).map((c) => c.subject))];
  const lessonNeedle = searchQuery.trim().toLowerCase();
  const chapters = (d?.chapters ?? []).filter((c) =>
    (!subject || c.subject === subject) &&
    (!lessonNeedle || (c.title + " " + c.subject).toLowerCase().includes(lessonNeedle) ||
      (d?.classes ?? []).some((cls) => cls.chapterId === c.id &&
        (cls.title + " " + cls.teacher).toLowerCase().includes(lessonNeedle))));
  const searchClasses = lessonNeedle
    ? (d?.classes ?? []).filter((cls) =>
        (cls.title + " " + cls.subject + " " + cls.chapterTitle + " " + cls.teacher).toLowerCase().includes(lessonNeedle))
    : [];
  const todayClass = d?.classes.find((c) => c.id === d.todayClassId);
  const todayExams = (d?.routineExams ?? []).filter((e) => e.startsAt.startsWith(todayKey()) || e.live);
  const tabs = [["lesson", "লেসন"], ["routine", "রুটিন"], ["progress", "প্রগ্রেস"]] as const;

  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="লেসনের ট্যাব">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-full px-6 py-2.5 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
        <span className="ml-auto hidden text-sm text-[var(--dim)] sm:block">অধ্যায়ভিত্তিক ভিডিও ক্লাস, রুটিন ও নিজের প্রগ্রেস</span>
      </div>
      <SearchBanner query={searchQuery} count={chapters.length + searchClasses.length} />
      {lessonNeedle && searchClasses.length > 0 && (
        <section aria-label="খোঁজা ক্লাস" className="mt-4">
          <h3 className="font-bold">খোঁজা ক্লাস ({bn(searchClasses.length)}টি)</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {searchClasses.slice(0, 12).map((cls) => (
              <button key={cls.id} type="button" onClick={() => openClass(cls.id)}
                aria-label={`ক্লাস: ${cls.title}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                <span className="block font-bold">{cls.title}</span>
                <span className="mt-1 block text-sm text-[var(--dim)]">{cls.subject} · {cls.chapterTitle}{cls.teacher ? ` · ${cls.teacher}` : ""}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">লেসন লোড হচ্ছে…</p>
        : data.isError ? <p role="alert" className="py-16 text-center text-red-300">{errMsg(data.error)}</p>
        : d && tab === "routine" ? (
          <LessonsRoutine d={d} openClass={openClass} goExam={goExam} />
        ) : d && tab === "progress" ? (
          <LessonsProgress d={d} />
        ) : d && (
          <div className="mt-5 grid items-start gap-4 xl:grid-cols-[1fr_340px]">
            <div className="min-w-0">
              <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="বিষয় বেছে নিন">
                <button type="button" role="tab" aria-selected={subject === ""} onClick={() => setSubject("")}
                  className={`whitespace-nowrap rounded-full px-5 py-2 font-semibold ${subject === "" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                  সব বিষয়
                </button>
                {subjects.map((s) => (
                  <button key={s} type="button" role="tab" aria-selected={subject === s} onClick={() => setSubject(s)}
                    className={`whitespace-nowrap rounded-full px-5 py-2 font-semibold ${subject === s ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                    {s}
                  </button>
                ))}
              </div>

              {chapters.length === 0 ? (
                <Card className="mt-4 text-center">
                  <p className="font-bold">এই বিষয়ে এখনো কোনো অধ্যায় নেই</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্যানেলের লেসন ব্যবস্থাপনা থেকে অধ্যায় ও ক্লাস যোগ করা যাবে।</p>
                </Card>
              ) : (
                <div className="mt-5 space-y-7">
                  {[...new Set(chapters.map((c) => c.subject))]
                    .sort((a, b) => {
                      const ia = SUBJECT_CARDS.findIndex((c) => c.subject === a);
                      const ib = SUBJECT_CARDS.findIndex((c) => c.subject === b);
                      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, "bn");
                    })
                    .map((subj) => {
                      const subjChapters = chapters.filter((c) => c.subject === subj);
                      const style = subjectStyle(subj);
                      const lessonCount = subjChapters.reduce((sum, c) => sum + c.classCount, 0);
                      const doneCount = subjChapters.reduce((sum, c) => sum + c.completedCount, 0);
                      const totalMin = subjChapters.reduce((sum, c) => sum + c.totalDurationMin, 0);
                      return (
                        <section key={subj} aria-label={`${subj} লেসন`}>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-bold"
                              style={{ background: style.bg, color: style.fg }} aria-hidden>{style.glyph}</span>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-lg font-bold leading-tight">{subj}</h3>
                              <p className="text-sm text-[var(--dim)]">
                                {bn(subjChapters.length)}টি অধ্যায় · {bn(lessonCount)}টি লেসন (ক্লাস) · মোট {bn(totalMin)} মিনিট
                                {doneCount > 0 ? ` · ${bn(doneCount)}টি শেষ` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 space-y-2">
                            {subjChapters.map((ch, chIdx) => {
                              const pct = ch.classCount ? Math.round((ch.completedCount / ch.classCount) * 100) : 0;
                              const expanded = expandedChapter === ch.id;
                              const chapterClasses = sortedClasses((d?.classes ?? []).filter((c) => c.chapterId === ch.id));
                              return (
                                <div key={ch.id} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                                  <div className="flex items-center gap-2 p-3 sm:p-4">
                                    <button type="button" aria-expanded={expanded}
                                      aria-label={`${subj} — ${ch.title} অধ্যায়ের ক্লাস ${expanded ? "লুকান" : "দেখুন"}`}
                                      onClick={() => setExpandedChapter(expanded ? 0 : ch.id)}
                                      className="flex min-w-0 flex-1 items-center gap-3 text-left">
                                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-sm font-bold" aria-hidden>
                                        {bn(chIdx + 1)}
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="flex flex-wrap items-center gap-2">
                                          <span className="font-bold">{ch.title}</span>
                                          {ch.hasNew && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-bold text-red-300">নতুন ক্লাস</span>}
                                          {ch.isSample && <SampleBadge />}
                                        </span>
                                        <span className="mt-0.5 block text-sm text-[var(--dim)]">
                                          {bn(ch.classCount)}টি ক্লাস · মোট {bn(ch.totalDurationMin)} মিনিট
                                          {ch.completedCount > 0 ? ` · ${bn(ch.completedCount)}/${bn(ch.classCount)} শেষ (${bn(pct)}%)` : ""}
                                        </span>
                                        {ch.completedCount > 0 && (
                                          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--bg)]">
                                            <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                                          </span>
                                        )}
                                      </span>
                                      {expanded ? <ChevronUp size={20} className="shrink-0 text-[var(--dim)]" /> : <ChevronDown size={20} className="shrink-0 text-[var(--dim)]" />}
                                    </button>
                                    <button type="button" onClick={() => openChapter(ch.id)}
                                      aria-label={`অধ্যায় পেজ: ${subj} — ${ch.title}`}
                                      className="shrink-0 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm font-semibold hover:border-[var(--accent)]">
                                      অধ্যায় পেজ
                                    </button>
                                  </div>
                                  {expanded && (
                                    <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                                      {chapterClasses.length === 0 && (
                                        <li className="p-4 text-sm text-[var(--dim)]">এই অধ্যায়ে এখনো ক্লাস যোগ হয়নি।</li>
                                      )}
                                      {chapterClasses.map((cls, i) => (
                                        <li key={cls.id}>
                                          <button type="button" onClick={() => openClass(cls.id)}
                                            aria-label={`ক্লাস দেখুন: ${cls.title}`}
                                            className="flex w-full items-center gap-3 p-3 text-left hover:bg-[var(--hover)] sm:p-3.5">
                                            <span className="w-7 shrink-0 text-center text-sm font-bold text-[var(--dim)]" aria-hidden>{bn(i + 1)}</span>
                                            <span className="relative hidden w-32 shrink-0 overflow-hidden rounded-xl sm:block">
                                              <ClassThumb cls={cls} className="aspect-video w-full" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                              <span className="flex flex-wrap items-center gap-2">
                                                <span className="font-semibold leading-snug">{cls.title}</span>
                                                {cls.isNew && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-bold text-red-300">নতুন</span>}
                                                {cls.completed && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">শেষ হয়েছে</span>}
                                              </span>
                                              <span className="mt-0.5 block text-sm text-[var(--dim)]">
                                                {bn(cls.durationMin)} মিনিট{cls.teacher ? ` · ${cls.teacher}` : ""}
                                                {cls.scheduledAt ? ` · ${timeLabelBn(cls.scheduledAt)}` : ""}
                                              </span>
                                            </span>
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white" aria-hidden>
                                              <Play size={18} className="fill-white" />
                                            </span>
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                </div>
              )}
              <p className="mt-4 text-sm text-[var(--dim)]">
                নমুনা ক্লাসগুলোতে প্লেসহোল্ডার YouTube ভিডিও বসানো আছে — অ্যাডমিন নিজের চ্যানেলের ভিডিও লিংক বসালে সেই ক্লাসই চলবে।
              </p>
            </div>

            <aside aria-label="আজকের ক্লাস ও পরীক্ষা">
              <Card>
                <h3 className="font-bold">আজকের ক্লাস ও পরীক্ষা</h3>
                {todayClass ? (
                  <div className="mt-3">
                    <button type="button" onClick={() => openClass(todayClass.id)}
                      aria-label={`আজকের ক্লাস: ${todayClass.title}`} className="block w-full text-left">
                      <ClassThumb cls={todayClass} className="aspect-video w-full rounded-2xl" />
                    </button>
                    <p className="mt-3 font-bold leading-snug">{todayClass.title}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      {todayClass.subject} | {todayClass.chapterTitle}
                      {todayClass.scheduledAt ? ` · ${timeLabelBn(todayClass.scheduledAt)}` : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-sm text-[var(--dim)]">
                      <span className="flex items-center gap-1"><Heart size={14} className="text-red-400" /> {bn(todayClass.likeCount)}</span>
                      <span className="flex items-center gap-1"><Clock size={14} /> {bn(todayClass.durationMin)} মিনিট</span>
                      {todayClass.isSample && <SampleBadge />}
                    </p>
                    <button type="button" onClick={() => openClass(todayClass.id)}
                      className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">
                      {todayClass.isFree ? "ক্লাস দেখো" : "ক্লাসে যাও"}
                    </button>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[var(--dim)]">আজ কোনো ক্লাস নির্ধারিত নেই।</p>
                )}
                {todayExams.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {todayExams.slice(0, 3).map((e) => (
                      <li key={e.id}>
                        <button type="button" onClick={goExam} aria-label={`আজকের পরীক্ষা: ${e.name}`}
                          className="flex w-full items-center gap-2 rounded-xl bg-[var(--surface2)] p-3 text-left text-sm">
                          <FileText size={16} className="shrink-0 text-[var(--accent)]" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{e.name}</span>
                            <span className="block text-xs text-[var(--dim)]">{e.scheduleLabel}</span>
                          </span>
                          {e.live && <LiveBadge />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => setTab("routine")}
                  className="mt-4 w-full text-center font-semibold text-[var(--accent)]">
                  সম্পূর্ণ রুটিন দেখো →
                </button>
              </Card>
            </aside>
          </div>
        )}
    </div>
  );
}

function LessonsRoutine({ d, openClass, goExam }: {
  d: LessonsData; openClass: (classId: number) => void; goExam: () => void;
}) {
  const subjects = [...new Set(d.classes.map((c) => c.subject))];
  const [subject, setSubject] = useState("");
  const [mode, setMode] = useState<"list" | "table">("list");
  const [day, setDay] = useState(() => satIndexOf(todayKey()));
  const [weekOpen, setWeekOpen] = useState(true);
  const [printOpen, setPrintOpen] = useState(false);

  interface RoutineEntry { key: string; dayIdx: number; time: string; title: string; meta: string; kind: "class" | "exam"; classId?: number; live?: boolean }
  const entries: RoutineEntry[] = [
    ...d.classes.filter((c) => c.scheduledAt && (!subject || c.subject === subject)).map((c) => ({
      key: `class-${c.id}`, dayIdx: satIndexOf(c.scheduledAt.slice(0, 10)),
      time: c.scheduledAt.slice(11, 16), title: c.title,
      meta: `${c.subject} | ${c.chapterTitle} · ${bn(c.durationMin)} মিনিট `,
      kind: "class" as const, classId: c.id,
    })),
    ...(subject ? [] : d.routineExams.filter((e) => e.startsAt).map((e) => ({
      key: `exam-${e.id}`, dayIdx: satIndexOf(e.startsAt.slice(0, 10)),
      time: e.startsAt.slice(11, 16), title: e.name,
      meta: `মডেল টেস্ট · ${e.scheduleLabel}`, kind: "exam" as const, live: e.live,
    }))),
  ].sort((a, b) => a.dayIdx - b.dayIdx || a.time.localeCompare(b.time));
  const dayEntries = entries.filter((e) => e.dayIdx === day);
  const liveClasses = d.classes.filter((c) => c.scheduledAt.startsWith(todayKey())).length;
  const liveExams = d.routineExams.filter((e) => e.live).length;
  const routineText = () => [
    "নূর এডুকেশন — সাপ্তাহিক রুটিন (Week 1)",
    ...WEEK_DAYS.map((dayName, i) => {
      const list = entries.filter((e) => e.dayIdx === i);
      return `\n${dayName}বার:\n${list.length ? list.map((e) => `  ${e.time} — ${e.title} (${e.meta})`).join("\n") : "  কোনো ক্লাস নেই"}`;
    }),
  ].join("\n");

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="রুটিনের বিষয় ফিল্টার">
          <button type="button" role="tab" aria-selected={subject === ""} onClick={() => setSubject("")}
            className={`whitespace-nowrap rounded-full px-5 py-2 font-semibold ${subject === "" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            সব
          </button>
          {subjects.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={subject === s} onClick={() => setSubject(s)}
              className={`whitespace-nowrap rounded-full px-5 py-2 font-semibold ${subject === s ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-red-500/15 px-3 py-1.5 text-sm font-semibold text-red-300">🔴 আজকের ক্লাস {bn(liveClasses)}টি</span>
          <span className="rounded-full bg-red-500/15 px-3 py-1.5 text-sm font-semibold text-red-300">🔴 Live পরীক্ষা {bn(liveExams)}টি</span>
          <div className="flex overflow-hidden rounded-full border border-[var(--border)]" role="tablist" aria-label="রুটিনের ভিউ">
            <button type="button" role="tab" aria-selected={mode === "list"} onClick={() => setMode("list")}
              className={`flex items-center gap-1 px-4 py-2 text-sm font-semibold ${mode === "list" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
              <List size={15} /> List
            </button>
            <button type="button" role="tab" aria-selected={mode === "table"} onClick={() => setMode("table")}
              className={`flex items-center gap-1 px-4 py-2 text-sm font-semibold ${mode === "table" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
              <LayoutGrid size={15} /> Table
            </button>
          </div>
          <button type="button" onClick={() => setPrintOpen(true)}
            className="flex items-center gap-2 rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
            <Printer size={16} /> রুটিন প্রিন্ট করো
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <button type="button" onClick={() => setWeekOpen(!weekOpen)} aria-expanded={weekOpen}
          className="flex w-full items-center gap-3 p-4 text-left">
          <span className="text-lg font-bold">Week 1</span>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">চলমান</span>
          <span className="text-sm text-[var(--dim)]">{bn(entries.length)}টি ক্লাস ও পরীক্ষা</span>
          <ChevronDown size={18} className={`ml-auto text-[var(--dim)] transition-transform ${weekOpen ? "rotate-180" : ""}`} />
        </button>
        {weekOpen && (
          <div className="border-t border-[var(--border)] p-4">
            <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="সপ্তাহের দিন">
              {WEEK_DAYS.map((dayName, i) => (
                <button key={dayName} type="button" role="tab" aria-selected={day === i} onClick={() => setDay(i)}
                  aria-label={`${dayName}বারের রুটিন`}
                  className={`rounded-xl py-2.5 text-sm font-bold ${day === i ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                  {dayName}
                  {i === satIndexOf(todayKey()) && <span className="block text-[10px] font-semibold">আজ</span>}
                </button>
              ))}
            </div>

            {dayEntries.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-lg font-bold">{WEEK_DAYS[day]}বারে কোনো ক্লাস নেই</p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {subject ? `${subject} বিষয়ের ক্লাস এই দিনে নির্ধারিত নেই — অন্য দিন বা “সব” ফিল্টার দেখুন।` : "অন্য দিনের রুটিন দেখুন, অথবা লেসন থেকে নিজের সময়ে ক্লাস দেখুন।"}
                </p>
              </div>
            ) : mode === "list" ? (
              <ul className="mt-4 space-y-2">
                {dayEntries.map((e) => (
                  <li key={e.key}>
                    <button type="button" aria-label={`${e.kind === "class" ? "ক্লাস" : "পরীক্ষা"}: ${e.title}`}
                      onClick={() => (e.kind === "class" && e.classId ? openClass(e.classId) : goExam())}
                      className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface2)] p-4 text-left hover:outline hover:outline-1 hover:outline-[var(--accent)]">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${e.kind === "class" ? "bg-blue-500/15 text-blue-300" : "bg-red-500/15 text-red-300"}`}>
                        {e.kind === "class" ? <PlaySquare size={20} /> : <FileText size={20} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{e.title}</span>
                        <span className="block text-sm text-[var(--dim)]">{e.meta}</span>
                      </span>
                      {e.live && <LiveBadge />}
                      <span className="shrink-0 font-bold text-[var(--accent)]">{timeLabelBn(`2026-01-01T${e.time}`)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--dim)]">
                      <th className="py-2 pr-3 font-semibold">সময়</th>
                      <th className="py-2 pr-3 font-semibold">ক্লাস / পরীক্ষা</th>
                      <th className="py-2 pr-3 font-semibold">বিবরণ</th>
                      <th className="py-2 font-semibold">ধরন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dayEntries.map((e) => (
                      <tr key={e.key} className="border-b border-[var(--border)]/60">
                        <td className="py-2.5 pr-3 font-bold text-[var(--accent)]">{timeLabelBn(`2026-01-01T${e.time}`)}</td>
                        <td className="py-2.5 pr-3 font-semibold">
                          <button type="button" className="text-left hover:text-[var(--accent)]"
                            aria-label={`${e.title} খুলুন`}
                            onClick={() => (e.kind === "class" && e.classId ? openClass(e.classId) : goExam())}>
                            {e.title}
                          </button>
                        </td>
                        <td className="py-2.5 pr-3 text-[var(--dim)]">{e.meta}</td>
                        <td className="py-2.5">{e.kind === "class" ? "ক্লাস" : "পরীক্ষা"}{e.live ? " · Live" : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">রুটিনের ক্লাস ও পরীক্ষা অ্যাডমিনের নির্ধারিত সময় অনুযায়ী আসে; নমুনা ক্লাসে নমুনা সময় বসানো আছে।</p>

      {printOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-label="প্রিন্টের জন্য রুটিন">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 text-gray-900 sm:rounded-3xl">
            <div className="flex items-start gap-3">
              <div>
                <h3 className="text-xl font-bold">নূর এডুকেশন — সাপ্তাহিক রুটিন</h3>
                <p className="text-sm text-gray-500">Week 1 · {subject || "সব বিষয়"}</p>
              </div>
              <button type="button" onClick={() => setPrintOpen(false)} aria-label="রুটিন বন্ধ করুন"
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-gray-300">
                <X size={18} />
              </button>
            </div>
            {WEEK_DAYS.map((dayName, i) => {
              const list = entries.filter((e) => e.dayIdx === i);
              return (
                <div key={dayName} className="mt-4">
                  <h4 className="font-bold">{dayName}বার</h4>
                  {list.length === 0 ? <p className="text-sm text-gray-500">কোনো ক্লাস নেই</p> : (
                    <table className="mt-1 w-full text-left text-sm">
                      <tbody>
                        {list.map((e) => (
                          <tr key={e.key} className="border-b border-gray-200">
                            <td className="py-1.5 pr-3 font-semibold">{timeLabelBn(`2026-01-01T${e.time}`)}</td>
                            <td className="py-1.5 pr-3">{e.title}</td>
                            <td className="py-1.5 text-gray-500">{e.meta}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
            <div className="mt-6 flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadText("noor-routine-week1.txt", routineText())}
                className="flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 font-bold text-white">
                <Download size={16} /> রুটিন ডাউনলোড করো
              </button>
              <p className="self-center text-sm text-gray-500">প্রিন্ট করতে ডাউনলোড করা ফাইলটি খুলে প্রিন্ট করুন, অথবা এই পেজের স্ক্রিনশট নিন।</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LessonsProgress({ d }: { d: LessonsData }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const today = new Date(`${todayKey()}T00:00:00`);
  const saturday = new Date(today);
  saturday.setDate(saturday.getDate() - satIndexOf(todayKey()) + weekOffset * 7);
  const fmt = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const watchMap = new Map(d.dailyWatch.map((w) => [w.dayKey, w.minutes]));
  const days = WEEK_DAYS.map((label, i) => {
    const date = new Date(saturday);
    date.setDate(date.getDate() + i);
    const key = fmt(date);
    return { label, key, minutes: watchMap.get(key) ?? 0, isToday: key === todayKey() };
  });
  const weekTotal = days.reduce((sum, x) => sum + x.minutes, 0);
  const max = Math.max(10, ...days.map((x) => x.minutes));
  const completedTotal = d.classes.filter((c) => c.completed).length;

  return (
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1fr_340px]">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold">ফোকাস টাইম</h3>
          <span className="text-sm text-[var(--dim)]">
            {dateLabelBn(days[0]?.key ?? "")} — {dateLabelBn(days[6]?.key ?? "")}
          </span>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={() => setWeekOffset(weekOffset - 1)} aria-label="আগের সপ্তাহ"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={() => setWeekOffset(Math.min(0, weekOffset + 1))} aria-label="পরের সপ্তাহ"
              disabled={weekOffset >= 0}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] disabled:opacity-40">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">এই সপ্তাহে মোট <strong className="text-[var(--text)]">{bn(weekTotal)} মিনিট</strong> ক্লাস দেখেছেন।</p>
        <div className="mt-5 flex h-44 items-end gap-2 sm:gap-3" role="img" aria-label="সাপ্তাহিক ফোকাস টাইমের বার চার্ট">
          {days.map((day) => (
            <div key={day.key} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--dim)]">{bn(day.minutes)}মি</span>
              <div className={`w-full max-w-14 rounded-t-lg ${day.isToday ? "bg-[var(--accent)]" : "bg-[var(--accent)]/45"}`}
                style={{ height: `${Math.max(5, (day.minutes / max) * 120)}px` }} />
              <span className={`text-xs ${day.isToday ? "font-bold text-[var(--accent)]" : "text-[var(--dim)]"}`}>{day.label}</span>
            </div>
          ))}
        </div>
        {weekTotal === 0 && (
          <p className="mt-3 text-sm text-[var(--dim)]">এই সপ্তাহে এখনো ক্লাস দেখা হয়নি। ক্লাস দেখে প্রগ্রেস সংরক্ষণ করলেই এখানে ফোকাস টাইম জমবে।</p>
        )}
      </Card>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="মোট দেখা সময়" value={`${bn(d.totalWatchMinutes)} মিনিট`} />
          <Stat label="শেষ করা ক্লাস" value={`${bn(completedTotal)}/${bn(d.classes.length)}টি`} />
        </div>
        <Card>
          <h3 className="font-bold">বিষয়ভিত্তিক অগ্রগতি</h3>
          <ul className="mt-3 space-y-3">
            {d.subjectWatch.map((s) => {
              const pct = s.total ? Math.round((s.completed / s.total) * 100) : 0;
              return (
                <li key={s.subject}>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="flex-1 font-medium">{s.subject}</span>
                    <span className="text-[var(--dim)]">{bn(s.minutes)} মিনিট দেখা</span>
                    <span className="font-bold">{bn(s.completed)}/{bn(s.total)} ক্লাস</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                    <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function LessonChapterPage({ token, chapterId, onBack, openClass, searchQuery = "" }: {
  token: string; chapterId: number; onBack: () => void; openClass: (classId: number) => void;
  searchQuery?: string;
}) {
  const data = useLessons(token);
  const d = data.data;
  const chapter = d?.chapters.find((c) => c.id === chapterId);
  const chapterNeedle = searchQuery.trim().toLowerCase();
  const classes = sortedClasses((d?.classes ?? []).filter((c) => c.chapterId === chapterId &&
    (!chapterNeedle || (c.title + " " + c.teacher).toLowerCase().includes(chapterNeedle))));
  const nextClass = classes.find((c) => !c.completed) ?? classes[0];
  const nextIndex = nextClass ? classes.findIndex((c) => c.id === nextClass.id) : -1;
  const style = chapter ? subjectStyle(chapter.subject) : subjectStyle("");
  const pct = chapter && chapter.classCount ? Math.round((chapter.completedCount / chapter.classCount) * 100) : 0;

  if (data.isPending) return <p className="py-16 text-center text-[var(--dim)]">অধ্যায় লোড হচ্ছে…</p>;
  if (!chapter) {
    return (
      <div className="py-10 text-center">
        <p className="font-bold">অধ্যায়টি পাওয়া যায়নি</p>
        <button type="button" onClick={onBack} className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">লেসনে ফিরুন</button>
      </div>
    );
  }
  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">লেসন</button>
        <span aria-hidden> › </span><span>{chapter.subject}</span>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{chapter.title}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl text-3xl font-bold"
          style={{ background: style.bg, color: style.fg }} aria-hidden>{style.glyph}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--accent)]">{chapter.subject} · {chapter.title}</p>
          <h2 className="text-2xl font-bold">{chapter.title} {chapter.isSample && <SampleBadge />}</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {bn(pct)}% শেষ · {bn(chapter.completedCount)}/{bn(chapter.classCount)} ক্লাস · মোট {bn(chapter.totalDurationMin)} মিনিট
          </p>
          <div className="mt-2 h-2 max-w-md overflow-hidden rounded-full bg-[var(--surface2)]">
            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <button type="button" onClick={onBack} aria-label="লেসনে ফিরুন"
          className="flex items-center gap-1 rounded-full border border-[var(--border)] px-4 py-2 font-semibold">
          <ChevronLeft size={18} /> সব অধ্যায়
        </button>
      </div>

      <SearchBanner query={searchQuery} count={classes.length} />
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-2">
          {classes.map((cls, i) => (
            <button key={cls.id} type="button" onClick={() => openClass(cls.id)}
              aria-label={`ক্লাস ${bn(i + 1)}: ${cls.title}`}
              className={`flex w-full items-center gap-3 rounded-2xl border bg-[var(--surface)] p-3 text-left hover:border-[var(--accent)] ${nextClass?.id === cls.id ? "border-[var(--accent)]/70" : "border-[var(--border)]"}`}>
              <ClassThumb cls={cls} className="aspect-video w-32 shrink-0 rounded-xl sm:w-40" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[var(--dim)]">ক্লাস {bn(i + 1)}</span>
                  {cls.isNew && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-bold text-red-300">নতুন ক্লাস</span>}
                  {cls.completed && <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300"><Check size={12} /> শেষ</span>}
                </span>
                <span className="mt-0.5 block font-bold leading-snug">{cls.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-3 text-sm text-[var(--dim)]">
                  <span className="flex items-center gap-1"><Heart size={14} className="text-red-400" /> {bn(cls.likeCount)}</span>
                  <span className="flex items-center gap-1"><Eye size={14} /> {bn(cls.viewCount)}</span>
                  {cls.scheduledAt && <span>{dateLabelBn(cls.scheduledAt.slice(0, 10))} · {timeLabelBn(cls.scheduledAt)}</span>}
                </span>
              </span>
              <FreePill isFree={cls.isFree} />
            </button>
          ))}
          {classes.length === 0 && <p className="py-8 text-center text-[var(--dim)]">এই অধ্যায়ে এখনো ক্লাস যোগ হয়নি।</p>}
        </div>

        {nextClass && (
          <aside aria-label="পরের ক্লাস">
            <Card className="!p-3">
              <button type="button" onClick={() => openClass(nextClass.id)} aria-label={`পরের ক্লাস শুরু করুন: ${nextClass.title}`}
                className="block w-full text-left">
                <ClassThumb cls={nextClass} className="aspect-video w-full rounded-2xl" />
              </button>
              <p className="mt-3 px-1 text-sm font-semibold text-[var(--accent)]">
                {nextClass.completed ? "আবার দেখুন" : "পরের ক্লাস"} · ক্লাস {bn(nextIndex + 1)}
              </p>
              <h3 className="px-1 font-bold leading-snug">{nextClass.title}</h3>
              <p className="mt-1 flex items-center gap-3 px-1 text-sm text-[var(--dim)]">
                <span className="flex items-center gap-1"><Clock size={14} /> {bn(nextClass.durationMin)} মিনিট</span>
                <span className="flex items-center gap-1"><Heart size={14} className="text-red-400" /> {bn(nextClass.likeCount)}</span>
                <FreePill isFree={nextClass.isFree} />
              </p>
              <button type="button" onClick={() => openClass(nextClass.id)}
                className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">
                শুরু করো
              </button>
            </Card>
          </aside>
        )}
      </div>
    </div>
  );
}

function CommentList({ comments }: { comments: { id: number; authorName: string; body: string; createdAt: string; isMine: boolean }[] }) {
  if (comments.length === 0) {
    return (
      <div className="py-8 text-center">
        <MessageCircle size={32} className="mx-auto text-[var(--dim)]" />
        <p className="mt-2 font-bold">এখনো কোনো মন্তব্য নেই</p>
        <p className="text-sm text-[var(--dim)]">প্রথম মন্তব্যটি আপনিই করুন!</p>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">
            {c.authorName.slice(0, 1)}
          </span>
          <div className="min-w-0 rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5">
            <p className="text-sm font-bold">{c.authorName}{c.isMine ? " (আপনি)" : ""}
              <span className="ml-2 text-xs font-normal text-[var(--dim)]">{new Date(c.createdAt).toLocaleString("bn-BD")}</span>
            </p>
            <p className="mt-0.5 leading-relaxed">{c.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function LessonVideoPage({ token, classId, onBack, openClass, go }: {
  token: string; classId: number; onBack: () => void;
  openClass: (classId: number) => void; go: (v: View) => void; goPremium: () => void;
}) {
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<"library" | "comments" | "clips">("library");
  const [commentText, setCommentText] = useState("");
  const [watched, setWatched] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [startAt, setStartAt] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const viewedRef = useRef(0);
  const syncedRef = useRef(0);

  const detail = useQuery({
    queryKey: ["lessonClass", token, classId],
    queryFn: () => api.lessonClassDetail({ token, classId }),
  });
  const cls = detail.data?.lessonClass;
  const totalSec = (cls?.durationMin ?? 0) * 60;

  useEffect(() => {
    if (cls && syncedRef.current !== cls.id) {
      syncedRef.current = cls.id;
      setWatched(cls.watchedSec);
      setPlaying(false);
      setStartAt(0);
      setNotice("");
    }
  }, [cls]);

  const recordView = useMutation({
    mutationFn: () => api.recordVideoView({ token, kind: "lesson", targetId: classId }),
  });
  useEffect(() => {
    if (viewedRef.current !== classId) {
      viewedRef.current = classId;
      recordView.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["lessonClass", token, classId] });
    queryClient.invalidateQueries({ queryKey: ["lessonsCatalog"] });
  };
  const saveProgress = useMutation({
    mutationFn: (args: { watchedSec: number; completed: boolean }) =>
      api.saveLessonProgress({ token, classId, watchedSec: args.watchedSec, completed: args.completed, dayKey: todayKey() }),
    onSuccess: (r) => {
      setWatched(r.watchedSec);
      setNotice(r.completed
        ? `অভিনন্দন! ক্লাসটি শেষ হিসেবে সংরক্ষিত হয়েছে।${r.xpEarned ? ` +${bn(r.xpEarned)} XP` : ""}`
        : "দেখার প্রগ্রেস সংরক্ষিত হয়েছে।");
      dispatchXp(r.xpEarned, "ক্লাস শেষ");
      setError("");
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const like = useMutation({
    mutationFn: () => api.toggleVideoLike({ token, kind: "lesson", targetId: classId }),
    onSuccess: invalidate,
    onError: (e) => setError(errMsg(e)),
  });
  const postComment = useMutation({
    mutationFn: () => api.addVideoComment({ token, kind: "lesson", targetId: classId, body: commentText.trim() }),
    onSuccess: () => { setCommentText(""); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });

  useEffect(() => {
    if (!playing || !cls) return;
    const timer = setInterval(() => {
      setWatched((prev) => {
        const next = Math.min(totalSec, prev + 5);
        if (next >= totalSec) setPlaying(false);
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [playing, cls, totalSec]);

  if (detail.isPending) return <p className="py-16 text-center text-[var(--dim)]">ক্লাস লোড হচ্ছে…</p>;
  if (detail.isError || !cls) {
    return (
      <div className="py-10 text-center">
        <p role="alert" className="font-bold text-red-300">{detail.isError ? errMsg(detail.error) : "ক্লাসটি পাওয়া যায়নি"}</p>
        <button type="button" onClick={onBack} className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">লেসনে ফিরুন</button>
      </div>
    );
  }
  const playlist = detail.data?.playlist ?? [];
  const comments = detail.data?.comments ?? [];
  const railItems: { label: string; icon: LucideIcon; view: View }[] = [
    { label: "ড্যাশবোর্ড", icon: Home, view: "dashboard" },
    { label: "লেসন", icon: PlaySquare, view: "lessons" },
    { label: "প্রশ্নব্যাংক", icon: Archive, view: "qbank" },
    { label: "পরীক্ষা", icon: FileText, view: "exam" },
    { label: "অ্যাডমিশন", icon: GraduationCap, view: "admission" },
  ];
  const panelTabs = [
    ["library", "Library"], ["comments", `মন্তব্য (${bn(comments.length)})`], ["clips", "ক্লিপস"],
  ] as const;

  return (
    <div className="py-6">
      <div className="flex items-start gap-3">
        <nav aria-label="ছোট মেনু" className="sticky top-24 hidden shrink-0 flex-col gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 lg:flex">
          {railItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.view} type="button" onClick={() => go(item.view)} aria-label={item.label} title={item.label}
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.view === "lessons" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]"}`}>
                <Icon size={20} />
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">
          <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
            <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">লেসন</button>
            <span aria-hidden> › </span><span>{cls.subject}</span>
            <span aria-hidden> › </span><span>{cls.chapterTitle}</span>
            <span aria-hidden> › </span><span className="text-[var(--text)]">{cls.title}</span>
          </nav>

          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1fr_360px]">
            <div className="min-w-0">
              {cls.videoId ? (
                <NoorPlayer key={`${cls.id}-${startAt}`} youtubeId={cls.videoId}
                  title={`ভিডিও ক্লাস: ${cls.title}`} startSec={startAt} />
              ) : (
                <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center">
                  <PlaySquare size={40} className="text-[var(--dim)]" />
                  <p className="mt-3 font-bold">এই ক্লাসে এখনো ভিডিও যুক্ত হয়নি</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন YouTube লিংক বসালেই এখানে ভিডিও চলবে।</p>
                </div>
              )}
              {cls.isSample && (
                <p className="mt-2 text-sm text-amber-300">
                  নমুনা ক্লাস: প্লেসহোল্ডার YouTube ভিডিও বসানো আছে। অ্যাডমিন নিজের ভিডিওর লিংক বসালে সেটিই চলবে।
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-2 rounded-full bg-[var(--surface2)] py-1 pl-1 pr-3.5 text-sm font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] font-bold text-[var(--on-accent)]">
                    {(cls.teacher || "নূ").slice(0, 1)}
                  </span>
                  {cls.teacher || "নূর এডুকেশন শিক্ষক"}{cls.isSample ? " (নমুনা)" : ""}
                </span>
                <FreePill isFree={cls.isFree} />
                {cls.isSample && <SampleBadge />}
                <span className="flex items-center gap-1 text-sm text-[var(--dim)]"><Eye size={15} /> {bn(cls.viewCount)} বার দেখা</span>
                <button type="button" onClick={() => like.mutate()} disabled={like.isPending}
                  aria-label={cls.likedByMe ? "লাইক তুলে নিন" : "ক্লাসে লাইক দিন"} aria-pressed={cls.likedByMe}
                  className={`ml-auto flex items-center gap-1.5 rounded-full px-4 py-2 font-bold ${cls.likedByMe ? "bg-red-500 text-white" : "border border-[var(--border)]"}`}>
                  <Heart size={17} /> {bn(cls.likeCount)}
                </button>
              </div>
              <h2 className="mt-2 text-xl font-bold leading-snug sm:text-2xl">{cls.title}</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">
                {cls.subject} · {cls.chapterTitle} · {bn(cls.durationMin)} মিনিট
                {cls.scheduledAt ? ` · নির্ধারিত ${dateLabelBn(cls.scheduledAt.slice(0, 10))} ${timeLabelBn(cls.scheduledAt)}` : ""}
              </p>

              <Card className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-bold">আপনার দেখার প্রগ্রেস</h3>
                  {cls.completed
                    ? <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300"><Check size={13} /> ক্লাস শেষ</span>
                    : <span className="text-sm text-[var(--dim)]">{fmtDuration(watched)} / {bn(cls.durationMin)} মিনিট</span>}
                  <div className="ml-auto flex flex-wrap gap-2">
                    <button type="button" onClick={() => setPlaying(!playing)} aria-pressed={playing}
                      className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
                      {playing ? "⏸ টাইমার থামান" : "▶ দেখা শুরু (টাইমার)"}
                    </button>
                    <button type="button" disabled={saveProgress.isPending}
                      onClick={() => saveProgress.mutate({ watchedSec: watched, completed: false })}
                      className="rounded-full border border-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent)] disabled:opacity-50">
                      প্রগ্রেস সংরক্ষণ
                    </button>
                    <button type="button" disabled={saveProgress.isPending || cls.completed}
                      onClick={() => { setWatched(totalSec); saveProgress.mutate({ watchedSec: totalSec, completed: true }); }}
                      className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50">
                      {cls.completed ? "শেষ হয়েছে ✓" : "ক্লাস শেষ হিসেবে চিহ্নিত করো"}
                    </button>
                  </div>
                </div>
                <input type="range" min={0} max={totalSec} step={15} value={watched}
                  aria-label="কতটুকু দেখেছেন (সেকেন্ডে)"
                  onChange={(e) => setWatched(Number(e.target.value))}
                  className="mt-3 w-full accent-[var(--accent)]" />
                <p className="text-xs text-[var(--dim)]">
                  ভিডিও দেখতে দেখতে স্লাইডার টেনে বা টাইমার চালিয়ে প্রগ্রেস রাখুন — সংরক্ষণ করলে ড্যাশবোর্ডের “দেখা শেষ করো” ও লেসন প্রগ্রেসে যোগ হবে।
                </p>
                {notice && <p role="status" className="mt-2 text-sm font-medium text-green-300">{notice}</p>}
                {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
              </Card>
            </div>

            <aside aria-label="ক্লাসের প্যানেল">
              <Card className="!p-0 overflow-hidden">
                <div className="flex border-b border-[var(--border)]" role="tablist" aria-label="ভিডিও প্যানেলের ট্যাব">
                  {panelTabs.map(([key, label]) => (
                    <button key={key} type="button" role="tab" aria-selected={panel === key} onClick={() => setPanel(key)}
                      className={`flex-1 py-3 text-sm font-bold ${panel === key ? "bg-[var(--surface2)] text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="max-h-[560px] overflow-y-auto p-3">
                  {panel === "library" && (
                    <ol className="space-y-1.5">
                      {playlist.map((item, i) => (
                        <li key={item.id}>
                          <button type="button" onClick={() => openClass(item.id)}
                            aria-label={`প্লেলিস্ট ক্লাস ${bn(i + 1)}: ${item.title}`}
                            aria-current={item.id === cls.id ? "true" : undefined}
                            className={`flex w-full items-center gap-2.5 rounded-xl p-2 text-left ${item.id === cls.id ? "bg-[var(--accent)]/15 outline outline-1 outline-[var(--accent)]" : "hover:bg-[var(--hover)]"}`}>
                            <span className="w-6 shrink-0 text-center font-bold text-[var(--dim)]">{bn(i + 1)}</span>
                            <ClassThumb cls={item} className="aspect-video w-24 shrink-0 rounded-lg" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold leading-snug">{item.title}</span>
                              <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--dim)]">
                                <span className="flex items-center gap-1"><Heart size={12} className="text-red-400" /> {bn(item.likeCount)}</span>
                                {item.completed && <span className="font-bold text-emerald-300">শেষ ✓</span>}
                              </span>
                            </span>
                            <FreePill isFree={item.isFree} />
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                  {panel === "comments" && (
                    <div>
                      <CommentList comments={comments} />
                      <form className="mt-4 flex gap-2" onSubmit={(ev) => {
                        ev.preventDefault();
                        if (commentText.trim()) postComment.mutate();
                      }}>
                        <input {...FIELDS.addVideoComment.body} aria-label="মন্তব্য লিখুন" className={inputCls}
                          placeholder="মন্তব্য লিখুন…" value={commentText}
                          onChange={(e) => setCommentText(e.target.value)} />
                        <button type="submit" disabled={!commentText.trim() || postComment.isPending}
                          className="shrink-0 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)] disabled:opacity-50">
                          পাঠান
                        </button>
                      </form>
                    </div>
                  )}
                  {panel === "clips" && (
                    cls.clips.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[var(--dim)]">এই ক্লাসে এখনো ক্লিপ যোগ হয়নি। অ্যাডমিন ক্লাস এডিট করে টাইমস্ট্যাম্পসহ ক্লিপ যোগ করতে পারবেন।</p>
                    ) : (
                      <ul className="space-y-2">
                        {cls.clips.map((clip) => (
                          <li key={`${clip.label}-${clip.seconds}`}>
                            <button type="button" aria-label={`ক্লিপ: ${clip.label}, ${fmtClock(clip.seconds)} থেকে`}
                              onClick={() => { setStartAt(clip.seconds); setWatched((prev) => Math.max(prev, clip.seconds)); }}
                              className="flex w-full items-center gap-3 rounded-xl bg-[var(--surface2)] p-3 text-left hover:outline hover:outline-1 hover:outline-[var(--accent)]">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/40 text-white"><Play size={15} /></span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold">{clip.label}</span>
                                <span className="block text-xs text-[var(--dim)]">{cls.isSample ? "নমুনা টাইমস্ট্যাম্প" : "ক্লিপ"}</span>
                              </span>
                              <span className="font-bold text-[var(--accent)]">{fmtClock(clip.seconds)}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )
                  )}
                </div>
              </Card>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExplanationPage({ token, ctx, onBack, goPractice, searchQuery = "" }: {
  token: string; ctx: ExplanationCtx; onBack: () => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  searchQuery?: string;
}) {
  const [subject, setSubject] = useState(ctx.subject);
  const [chapter, setChapter] = useState(ctx.chapter);
  const [topic, setTopic] = useState(ctx.topic);
  const [subtopic, setSubtopic] = useState(ctx.subtopic);
  const [source, setSource] = useState(ctx.source);
  const data = useQuery({
    queryKey: ["explanationVideos", token],
    queryFn: () => api.explanationVideos({ token }),
  });
  const videos = data.data?.videos ?? [];
  const subjectCounts = new Map<string, number>();
  for (const v of videos) subjectCounts.set(v.subject, (subjectCounts.get(v.subject) ?? 0) + 1);
  // Exact filtering: a topic selection only ever shows that topic's videos,
  // never a random subject list. Broadening is an explicit user action.
  const expNeedle = searchQuery.trim().toLowerCase();
  const filtered = videos.filter((v) =>
    (!expNeedle || (v.title + " " + v.subject + " " + v.chapter + " " + v.topic + " " + v.subtopic + " " + v.sources.join(" ")).toLowerCase().includes(expNeedle)) &&
    (!subject || v.subject === subject) &&
    (!chapter || v.chapter === chapter) &&
    (!topic || v.topic === topic) &&
    (!subtopic || v.subtopic === subtopic) &&
    (!source || v.sources.some((s) => s === source || (source === "ঢাবি" && s === "ঢাকা বিশ্ববিদ্যালয়"))))
    .sort((a, b) => {
      const aq = ctx.questionId != null && a.questionId === ctx.questionId ? 0 : 1;
      const bq = ctx.questionId != null && b.questionId === ctx.questionId ? 0 : 1;
      return aq - bq;
    });
  const exactLabel = subtopic || topic || chapter || subject;
  const clearLevel = (level: string) => {
    if (level === "subtopic") setSubtopic("");
    else if (level === "topic") { setTopic(""); setSubtopic(""); }
    else if (level === "chapter") { setChapter(""); setTopic(""); setSubtopic(""); }
    else if (level === "subject") { setSubject(""); setChapter(""); setTopic(""); setSubtopic(""); }
    else if (level === "source") setSource("");
  };
  const levelChips: [string, string][] = [
    ["subject", subject], ["chapter", chapter], ["topic", topic],
    ["subtopic", subtopic], ["source", source],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-semibold hover:text-[var(--accent)]">← ব্যাক</button>
        <span aria-hidden> › </span><span className="text-[var(--text)]">ব্যাখ্যা ভিডিও</span>
        {exactLabel && <><span aria-hidden> › </span><span className="font-bold text-[var(--accent)]">{exactLabel}</span></>}
      </nav>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} aria-label="পেছনে যান" className="flex items-center gap-2 text-2xl font-bold">
          <ChevronLeft size={26} /> ব্যাখ্যা ভিডিও
        </button>
        <span className="text-[var(--dim)]">
          {exactLabel
            ? <>“<strong className="text-[var(--text)]">{exactLabel}</strong>” {subtopic ? "সাবটপিকের" : topic ? "টপিকের" : chapter ? "অধ্যায়ের" : "বিষয়ের"} {bn(filtered.length)}টি ভিডিও</>
            : `${bn(filtered.length)}টি ভিডিও`}
          {" "}· কার্ডে ক্লিক করলে ভিডিও ক্লাসের ওয়াচ পেজে খুলবে, ব্যাক দিলে এখানেই ফিরবেন
        </span>
        {(subject || topic) && (
          <button type="button"
            onClick={() => goPractice(
              { subject, chapter, topic, subtopic, source },
              `${exactLabel} — প্র্যাকটিস`)}
            className="ml-auto flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
            <NotebookPen size={18} /> এই টপিকের প্রশ্ন প্র্যাকটিস
          </button>
        )}
      </div>

      {levelChips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="সক্রিয় ফিল্টার">
          <span className="font-bold">নির্দিষ্ট করে দেখাচ্ছে:</span>
          {levelChips.map(([level, value]) => (
            <button key={level} type="button" onClick={() => clearLevel(level)}
              aria-label={`${value} ফিল্টার মুছুন`}
              className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--on-accent)]">
              {level === "topic" ? "টপিক: " : level === "subtopic" ? "সাবটপিক: " : level === "chapter" ? "অধ্যায়: " : level === "source" ? "উৎস: " : ""}
              {value} <X size={15} />
            </button>
          ))}
        </div>
      )}

      <div className="mt-4">
        <ArrowChips label="বিষয়"
          items={[...subjectCounts.entries()].map(([name, count]) => ({ name, count }))}
          value={subject} allLabel="সব বিষয়" allCount={videos.length}
          onChange={(v) => { setSubject(v); setChapter(""); setTopic(""); setSubtopic(""); }} />
      </div>

      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">ভিডিও লোড হচ্ছে…</p>
        : data.isError ? <p role="alert" className="py-16 text-center text-red-300">{errMsg(data.error)}</p>
        : filtered.length === 0 ? (
          <Card className="mt-4 text-center">
            <PlaySquare size={40} className="mx-auto text-[var(--dim)]" />
            <p className="mt-2 text-lg font-bold">
              {exactLabel ? `“${exactLabel}” ${topic ? "টপিকের" : "অংশের"} এখনো কোনো ব্যাখ্যা ভিডিও নেই` : "এখনো কোনো ব্যাখ্যা ভিডিও নেই"}
            </p>
            <p className="mt-1 text-[var(--dim)]">
              অন্য টপিকের ভিডিও এলোমেলোভাবে দেখানো হয় না। অ্যাডমিন এই টপিকে ভিডিও যুক্ত করলেই এখানে আসবে।
              চাইলে নিজে পরিধি বাড়িয়ে দেখতে পারেন:
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {subtopic && (
                <button type="button" onClick={() => clearLevel("subtopic")}
                  className="rounded-full border-2 border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
                  পুরো “{topic}” টপিকের ভিডিও দেখুন
                </button>
              )}
              {topic && (
                <button type="button" onClick={() => clearLevel("topic")}
                  className="rounded-full border-2 border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
                  {chapter ? `“${chapter}” অধ্যায়ের` : "সব"} ভিডিও দেখুন
                </button>
              )}
              <button type="button"
                onClick={() => { setSubject(""); setChapter(""); setTopic(""); setSubtopic(""); setSource(""); }}
                className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">
                সব ব্যাখ্যা ভিডিও দেখুন
              </button>
              <button type="button" onClick={onBack}
                className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                ব্যাকে ফিরুন
              </button>
            </div>
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {filtered.map((v) => {
              const style = subjectStyle(v.subject);
              const isExactQuestion = ctx.questionId != null && v.questionId === ctx.questionId;
              return (
                <button key={v.key} type="button"
                  onClick={() => v.videoId && window.dispatchEvent(new CustomEvent("noor-open-video", {
                    detail: {
                      url: v.videoId, title: v.title, subject: v.subject,
                      chapter: v.chapter, topic: v.topic, subtopic: v.subtopic,
                      description: v.questionText || v.title,
                    },
                  }))}
                  aria-label={`ব্যাখ্যা ভিডিও: ${v.title}`}
                  className={`overflow-hidden rounded-2xl border-2 bg-[var(--surface)] text-left hover:border-[var(--accent)] ${
                    isExactQuestion ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
                  <span className="relative flex aspect-[4/5] items-center justify-center sm:aspect-video" style={{ background: style.bg, color: style.fg }}>
                    <span aria-hidden className="text-5xl font-bold opacity-80">{style.glyph}</span>
                    <span className="absolute flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white"><Play size={24} /></span>
                    {v.isSample && <span className="absolute left-2 top-2"><SampleBadge /></span>}
                    {isExactQuestion && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-sm font-bold text-[var(--on-accent)]">
                        এই প্রশ্নের ভিডিও
                      </span>
                    )}
                  </span>
                  <span className="block p-3">
                    <span className="block font-semibold leading-snug">{v.title}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
                      <span className="flex items-center gap-1"><Heart size={14} className="text-red-400" /> {bn(v.likeCount)}</span>
                      <span className="flex items-center gap-1"><Eye size={14} /> {bn(v.viewCount)}</span>
                      <span className="flex items-center gap-1"><MessageCircle size={14} /> {bn(v.commentCount)}</span>
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-sm font-semibold">{v.subject}</span>
                      {v.chapter && <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-sm">{v.chapter}</span>}
                      {v.topic && <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-sm font-semibold text-cyan-300">টপিক: {v.topic}</span>}
                      {v.subtopic && <span className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 text-sm text-cyan-200">সাবটপিক: {v.subtopic}</span>}
                      {v.sources.map((s) => (
                        <span key={s} className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-sm font-semibold text-emerald-300">{s}</span>
                      ))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      <p className="mt-4 text-[var(--dim)]">
        নমুনা ভিডিওতে যাচাই করা ডেমো YouTube ভিডিও বসানো আছে — অ্যাডমিন নিজের চ্যানেলের ব্যাখ্যা ভিডিওর লিংক বসালে সেটিই চলবে।
      </p>
    </div>
  );
}

const ADMISSION_CATEGORIES = ["Engineering", "Varsity", "Unit change", "Medical"] as const;
const CATEGORY_BN: Record<string, string> = {
  Engineering: "ইঞ্জিনিয়ারিং", Varsity: "ভার্সিটি", "Unit change": "ইউনিট পরিবর্তন", Medical: "মেডিকেল",
};

function AdmissionPage({ token, user, goPractice, openInstitution, onExamName, openModelGroup, openResult, searchQuery = "" }: {
  token: string; user: User;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openInstitution: (inst: Institution) => void;
  onExamName: (name: string) => void;
  openModelGroup: () => void;
  openResult: (attemptId: number) => void;
  searchQuery?: string;
}) {
  const [tab, setTab] = useState<"dashboard" | "chart" | "checker" | "exams" | "calendar" | "target">("chart");
  const data = useQuery({
    queryKey: ["admissionCatalog", token],
    queryFn: () => api.admissionCatalog({ token, todayKey: todayKey() }),
  });
  const d = data.data;
  const tabs = [
    ["chart", "🎓 ভর্তি চার্ট"], ["checker", "GPA চেকার"], ["dashboard", "ড্যাশবোর্ড"], ["exams", "পরীক্ষা"], ["calendar", "ক্যালেন্ডার"], ["target", "আমার টার্গেট"],
  ] as const;
  const admNeedle = searchQuery.trim().toLowerCase();
  const admHit = (text: string) => !admNeedle || text.toLowerCase().includes(admNeedle);
  const searchPrograms = admNeedle ? (d?.programs ?? []).filter((x) => admHit(x.name + " " + x.description + " " + x.category)) : [];
  const searchModels = admNeedle ? (d?.modelPrograms ?? []).filter((x) => admHit(x.name + " " + x.category)) : [];
  const searchCalendar = admNeedle ? (d?.calendar ?? []).filter((x) => admHit(x.institution + " " + x.category + " " + x.venue + " " + x.notice)) : [];
  const searchNotices = admNeedle ? (d?.notices ?? []).filter((x) => admHit(x.title + " " + x.body)) : [];
  const searchCount = searchPrograms.length + searchModels.length + searchCalendar.length + searchNotices.length;

  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold">অ্যাডমিশন</h2>
          <p className="text-sm text-[var(--dim)]">
            ট্র্যাক: <strong className="text-[var(--text)]">{TRACK_BN[user.track] ?? user.track}{user.examYear ? ` ${bn(user.examYear)}` : ""}</strong>
            {" "}· মেডিকেল, ভার্সিটি ও ইঞ্জিনিয়ারিং ভর্তির সবকিছু এক জায়গায়
          </p>
        </div>
        <button type="button" onClick={() => setTab("target")} aria-label="অ্যাডমিশন কাস্টমাইজ করুন (আমার টার্গেট)"
          className="ml-auto flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]">
          <SlidersHorizontal size={18} />
        </button>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="অ্যাডমিশনের ট্যাব">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`whitespace-nowrap rounded-full px-6 py-2.5 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>

      <SearchBanner query={searchQuery} count={searchCount} />
      {admNeedle && d && (
        <section aria-label="অ্যাডমিশন খোঁজার ফলাফল" className="mt-4">
          {searchCount === 0 ? (
            <p className="text-sm text-[var(--dim)]">“{searchQuery}” দিয়ে অ্যাডমিশনে কিছু পাওয়া যায়নি।</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {searchModels.map((m) => (
                <button key={`m-${m.id}`} type="button" onClick={() => onExamName(m.name)}
                  aria-label={`মডেল টেস্ট: ${m.name}`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{m.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">মডেল টেস্ট · {m.scheduleLabel}</span>
                </button>
              ))}
              {searchPrograms.map((x) => (
                <button key={`p-${x.id}`} type="button" onClick={() => onExamName(x.name)}
                  aria-label={`প্রোগ্রাম: ${x.name}`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{x.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">{x.description}</span>
                </button>
              ))}
              {searchCalendar.map((x) => (
                <button key={`c-${x.id}`} type="button" onClick={() => setTab("calendar")}
                  aria-label={`ক্যালেন্ডার: ${x.institution}`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                  <span className="block font-bold">{x.institution}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">{x.dateKey ? dateLabelBn(x.dateKey) : ""} {x.timeLabel} {x.venue}</span>
                </button>
              ))}
              {searchNotices.map((x) => (
                <div key={`n-${x.id}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-bold">{x.title}</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">{x.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "chart" ? <AdmissionChart token={token} />
        : tab === "checker" ? <GpaChecker token={token} />
        : data.isPending ? <p className="py-16 text-center text-[var(--dim)]">অ্যাডমিশন লোড হচ্ছে…</p>
        : data.isError ? <p role="alert" className="py-16 text-center text-red-300">{errMsg(data.error)}</p>
        : d && tab === "dashboard" ? (
          <div className="mt-5 grid items-start gap-4 xl:grid-cols-[1fr_340px]">
            <div className="min-w-0">
              <h3 className="text-lg font-bold">আজকের পরীক্ষা</h3>
              {d.todayExams.length === 0 ? (
                <Card className="mt-3 text-center">
                  <FileText size={34} className="mx-auto text-[var(--dim)]" />
                  <p className="mt-2 font-bold">আজ কোনো মডেল টেস্ট নির্ধারিত নেই</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">মডেল টেস্ট গ্রুপ থেকে আসন্ন পরীক্ষা দেখুন, অথবা টেমপ্লেট পরীক্ষা দিন।</p>
                  <button type="button" onClick={openModelGroup}
                    className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                    মডেল টেস্ট গ্রুপ দেখুন
                  </button>
                </Card>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {d.todayExams.map((e) => (
                    <button key={e.id} type="button" onClick={() => onExamName(e.name)}
                      aria-label={`আজকের পরীক্ষা: ${e.name}`}
                      className="relative rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left hover:border-[var(--accent)]">
                      {e.live && <span className="absolute right-3 top-3"><LiveBadge /></span>}
                      <span className="block pr-16 text-lg font-bold leading-snug">{e.name}</span>
                      <span className="mt-1 block text-sm text-[var(--dim)]">
                        {e.scheduleLabel}{e.startsAt ? ` · শুরু ${timeLabelBn(e.startsAt)}` : ""}
                      </span>
                      <span className="mt-4 inline-block rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">পরীক্ষা দিন</span>
                    </button>
                  ))}
                </div>
              )}

              <h3 className="mt-8 text-lg font-bold">টার্গেট অনুযায়ী প্র্যাকটিস</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  { name: "মেডিকেল টার্গেট", instName: "মেডিকেল", desc: "মেডিকেল স্ট্যান্ডার্ড — অধ্যায়ভিত্তিক ১০০ প্রশ্নের সেট", bg: "linear-gradient(135deg,#be123c,#fb7185)" },
                  { name: "বুয়েট টার্গেট", instName: "বুয়েট", desc: "ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড প্রশ্নের সেট", bg: "linear-gradient(135deg,#b45309,#fbbf24)" },
                  { name: "ভার্সিটি টার্গেট", instName: "ঢাবি", desc: "ঢাবি স্ট্যান্ডার্ড — MCQ, সব সাল, টপিক ভিত্তিক", bg: "linear-gradient(135deg,#7c3aed,#c4b5fd)" },
                ].map((t) => {
                  const inst = INSTITUTIONS.find((x) => x.name === t.instName) ?? (INSTITUTIONS[0] as Institution);
                  return (
                    <button key={t.name} type="button" onClick={() => openInstitution(inst)}
                      aria-label={t.name} className="rounded-3xl p-5 text-left text-white shadow-sm hover:scale-[1.01]" style={{ background: t.bg }}>
                      <span className="block text-xl font-bold">{t.name}</span>
                      <span className="mt-1 block text-sm opacity-90">{t.desc}</span>
                      <span className="mt-4 inline-block rounded-full bg-black/25 px-3 py-1 text-xs font-semibold">সেট ও প্রশ্ন দেখুন →</span>
                    </button>
                  );
                })}
              </div>

              <h3 className="mt-8 text-lg font-bold">প্রতিষ্ঠান ভিত্তিক প্রশ্ন</h3>
              <p className="mb-3 mt-1 text-sm text-[var(--dim)]">বিগত বছরের ভর্তি পরীক্ষার প্রশ্ন প্রতিষ্ঠান অনুযায়ী।</p>
              <InstitutionGrid token={token} openInstitution={openInstitution} />
            </div>

            <aside aria-label="সাম্প্রতিক পরীক্ষা">
              <Card>
                <h3 className="font-bold">সাম্প্রতিক পরীক্ষা</h3>
                {d.recentAttempts.length === 0 ? (
                  <div className="mt-3 text-center">
                    <p className="text-sm text-[var(--dim)]">এখনো কোনো পরীক্ষা দেননি। আজকের মডেল টেস্ট দিয়ে শুরু করুন!</p>
                    <button type="button" onClick={openModelGroup}
                      className="mt-3 rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
                      মডেল টেস্ট দেখুন
                    </button>
                  </div>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {d.recentAttempts.map((a) => (
                      <li key={a.id}>
                        <button type="button" onClick={() => openResult(a.id)} aria-label={`সাম্প্রতিক পরীক্ষার রেজাল্ট: ${a.title}`}
                          className="w-full rounded-2xl bg-[var(--surface2)] p-3.5 text-left hover:outline hover:outline-1 hover:outline-[var(--accent)]">
                          <span className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate font-bold">{a.title}</span>
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">{EXAM_KIND_BN[a.kind] ?? a.kind}</span>
                          </span>
                          <span className="mt-1 block text-sm text-[var(--dim)]">
                            মার্কস <strong className="text-[var(--text)]">{fmtNum(a.score)}/{fmtNum(a.totalMarks)}</strong>
                            {" "}· ✓{bn(a.correctCount)} ✗{bn(a.wrongCount)} বাদ {bn(a.skippedCount)}
                          </span>
                          <span className="mt-0.5 block text-xs text-[var(--dim)]">
                            {a.submittedAt ? new Date(a.submittedAt).toLocaleString("bn-BD") : ""}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => setTab("calendar")}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] py-2.5 font-semibold">
                  <CalendarDays size={17} /> ভর্তি পরীক্ষার ক্যালেন্ডার
                </button>
              </Card>
            </aside>
          </div>
        ) : d && tab === "exams" ? (
          <AdmissionExams d={d} onExamName={onExamName} openModelGroup={openModelGroup} />
        ) : d && tab === "calendar" ? (
          <AdmissionCalendar d={d} goTarget={() => setTab("target")} />
        ) : d && (
          <AdmissionTarget token={token} d={d} onExamName={onExamName} />
        )}
    </div>
  );
}

function AdmissionExams({ d, onExamName, openModelGroup }: {
  d: AdmissionData; onExamName: (name: string) => void; openModelGroup: () => void;
}) {
  const [filter, setFilter] = useState("All");
  const filters = ["All", "Medical", "Varsity", "Engineering"];
  const categories = ["Medical", "Varsity", "Engineering"].filter((c) => filter === "All" || filter === c);
  const panelStyle: Record<string, string> = {
    Medical: "linear-gradient(135deg,#881337,#e11d48)",
    Varsity: "linear-gradient(135deg,#4c1d95,#7c3aed)",
    Engineering: "linear-gradient(135deg,#78350f,#d97706)",
  };
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="প্রোগ্রামের ধরন">
        {filters.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
            className={`rounded-full px-5 py-2 font-semibold ${filter === f ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {f === "All" ? "সব" : f}
          </button>
        ))}
        <button type="button" onClick={openModelGroup}
          className="ml-auto rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
          মডেল টেস্ট গ্রুপ →
        </button>
      </div>
      {categories.map((category) => {
        const programs = d.programs.filter((p) => p.category === category);
        const models = d.modelPrograms.filter((m) => m.category === category);
        if (programs.length === 0 && models.length === 0) return null;
        return (
          <section key={category} aria-label={`${category} প্রোগ্রাম`} className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)]/60 p-4 sm:p-6">
            <h3 className="text-xl font-bold">{CATEGORY_BN[category] ?? category}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {models.map((m) => (
                <button key={`model-${m.id}`} type="button" onClick={() => onExamName(m.name)}
                  aria-label={`মডেল টেস্ট: ${m.name}`}
                  className="relative min-h-36 overflow-hidden rounded-3xl p-5 text-left text-white shadow-sm hover:scale-[1.01]"
                  style={{ background: panelStyle[category] }}>
                  {m.live && <span className="absolute right-3 top-3"><LiveBadge /></span>}
                  <span className="block pr-14 text-lg font-bold leading-snug">{m.name}</span>
                  <span className="mt-1 block text-sm opacity-85">{m.scheduleLabel}</span>
                  <span className="mt-4 inline-block rounded-full bg-black/25 px-3 py-1 text-xs font-semibold">মডেল টেস্ট</span>
                </button>
              ))}
              {programs.map((p) => (
                <button key={`tpl-${p.id}`} type="button" onClick={() => onExamName(p.name)}
                  aria-label={`টেমপ্লেট পরীক্ষা: ${p.name}`}
                  className="min-h-36 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left hover:border-[var(--accent)]">
                  <span className="block text-lg font-bold leading-snug">{p.name}</span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">{p.description}</span>
                  <span className="mt-4 inline-block rounded-full bg-[var(--accent)] px-3.5 py-1 text-xs font-bold text-[var(--on-accent)]">টেমপ্লেট পরীক্ষা</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AdmissionCalendar({ d, goTarget }: { d: AdmissionData; goTarget: () => void }) {
  const [search, setSearch] = useState("");
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [activeCats, setActiveCats] = useState<string[]>([...ADMISSION_CATEGORIES]);
  const today = todayKey();
  const entries = d.calendar.filter((e) =>
    activeCats.includes(e.category) &&
    (!search || e.institution.toLowerCase().includes(search.toLowerCase())));
  const grouped = new Map<string, typeof entries>();
  for (const e of entries) {
    const list = grouped.get(e.dateKey) ?? [];
    list.push(e);
    grouped.set(e.dateKey, list);
  }
  const daysUntil = (dateKey: string) =>
    Math.round((new Date(`${dateKey}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000);
  const toggleCat = (cat: string) =>
    setActiveCats(activeCats.includes(cat) ? activeCats.filter((c) => c !== cat) : [...activeCats, cat]);

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox className="min-w-56 flex-1 sm:max-w-md" value={search} onChange={setSearch}
          label="বিশ্ববিদ্যালয় খুঁজুন" placeholder="বিশ্ববিদ্যালয় খুঁজুন…" />
        <div className="relative ml-auto">
          <button type="button" onClick={() => setNoticesOpen(!noticesOpen)} aria-expanded={noticesOpen}
            aria-label="ভর্তির নোটিশ দেখুন"
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]">
            <Bell size={19} />
            {d.notices.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
                {bn(d.notices.length)}
              </span>
            )}
          </button>
          {noticesOpen && (
            <div className="absolute right-0 top-13 z-20 mt-2 w-80 max-w-[86vw] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl">
              <h3 className="font-bold">নোটিশ</h3>
              {d.notices.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো নোটিশ নেই।</p>
              ) : (
                <ul className="mt-2 space-y-2.5">
                  {d.notices.map((n) => (
                    <li key={n.id} className="rounded-xl bg-[var(--surface2)] p-3">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">{n.title} {n.isSample && <SampleBadge />}</p>
                      {n.body && <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{n.body}</p>}
                      <p className="mt-1 text-xs text-[var(--dim)]">{new Date(n.createdAt).toLocaleDateString("bn-BD")}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="ক্যাটাগরি ফিল্টার">
        {ADMISSION_CATEGORIES.map((cat) => {
          const active = activeCats.includes(cat);
          return (
            <button key={cat} type="button" onClick={() => toggleCat(cat)} aria-pressed={active}
              aria-label={`${CATEGORY_BN[cat]} ফিল্টার ${active ? "বন্ধ" : "চালু"} করুন`}
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold ${active ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded-md ${active ? "bg-black/25" : "border border-[var(--border)]"}`} aria-hidden>
                {active && <Check size={13} />}
              </span>
              {cat}
            </button>
          );
        })}
      </div>

      <button type="button" onClick={goTarget}
        className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 p-4 text-left">
        <Target size={22} className="shrink-0 text-[var(--accent)]" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">আপনি কোন কোন পরীক্ষায় আবেদন করতে পারবেন?</span>
          <span className="block text-sm text-[var(--dim)]">SSC ও HSC GPA বসিয়ে যোগ্যতার সাধারণ ধারণা নিন — “আমার টার্গেট” ট্যাবে।</span>
        </span>
        <ChevronRight size={20} className="shrink-0 text-[var(--dim)]" />
      </button>

      {entries.length === 0 ? (
        <Card className="mt-5 text-center">
          <CalendarDays size={34} className="mx-auto text-[var(--dim)]" />
          <p className="mt-2 font-bold">এই ফিল্টারে কোনো ভর্তি পরীক্ষা নেই</p>
          <p className="mt-1 text-sm text-[var(--dim)]">খোঁজ বা ক্যাটাগরি বদলে দেখুন। আসল তারিখ অ্যাডমিন ক্যালেন্ডারে যোগ করবেন।</p>
        </Card>
      ) : (
        [...grouped.entries()].map(([dateKey, list]) => {
          const diff = daysUntil(dateKey);
          return (
            <section key={dateKey} aria-label={dateLabelBn(dateKey)} className="mt-6">
              <h3 className="flex flex-wrap items-center gap-2 font-bold">
                {dateLabelBn(dateKey)}
                {diff === 0
                  ? <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">আজ</span>
                  : diff > 0
                    ? <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">আর {bn(diff)} দিন বাকি</span>
                    : <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">{bn(-diff)} দিন আগে শেষ</span>}
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {list.map((e) => (
                  <article key={e.id} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-lg font-bold" aria-hidden>
                      {e.institution.slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-bold leading-snug">
                        {e.institution} {e.isSample && <SampleBadge />}
                        {diff === 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">আজ</span>}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
                        {e.timeLabel && <span className="flex items-center gap-1"><Clock size={14} /> {e.timeLabel}</span>}
                        {e.venue && <span>📍 {e.venue}</span>}
                        {diff > 0 && <span className="font-semibold text-[var(--accent)]">⏳ {bn(diff)} দিন বাকি</span>}
                      </p>
                      {e.notice && <p className="mt-1 text-sm text-[var(--dim)]">{e.notice}</p>}
                      <p className="mt-2">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">{e.category}</span>
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })
      )}
      <p className="mt-5 text-sm text-[var(--dim)]">নমুনা তারিখগুলো উদাহরণ — অফিসিয়াল বিজ্ঞপ্তি অনুযায়ী অ্যাডমিন আসল তারিখ, সময় ও কেন্দ্র বসাবেন।</p>
    </div>
  );
}

function AdmissionTarget({ token, d, onExamName }: {
  token: string; d: AdmissionData; onExamName: (name: string) => void;
}) {
  const queryClient = useQueryClient();
  const [eligOpen, setEligOpen] = useState(true);
  const [ssc, setSsc] = useState(d.profile.sscGpa != null ? String(d.profile.sscGpa) : "");
  const [hsc, setHsc] = useState(d.profile.hscGpa != null ? String(d.profile.hscGpa) : "");
  const [modelsOpen, setModelsOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const targetMap = new Map(d.targets.map((t) => [t.key, t.enabled]));
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admissionCatalog"] });
  const saveTarget = useMutation({
    mutationFn: (args: { key: string; enabled: boolean }) =>
      api.saveAdmissionTarget({ token, key: args.key, enabled: args.enabled }),
    onSuccess: () => { setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const saveProfile = useMutation({
    mutationFn: () => api.saveAdmissionProfile({
      token,
      sscGpa: ssc.trim() ? Number(ssc) : null,
      hscGpa: hsc.trim() ? Number(hsc) : null,
    }),
    onSuccess: () => { setNotice("GPA সংরক্ষিত হয়েছে।"); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const sscNum = ssc.trim() ? Number(ssc) : null;
  const hscNum = hsc.trim() ? Number(hsc) : null;
  const total = sscNum != null && hscNum != null && !Number.isNaN(sscNum + hscNum) ? sscNum + hscNum : null;
  const eligibility = total == null ? null
    : total >= 9 ? "সাধারণ ধারণায় মেডিকেলসহ বেশিরভাগ ভর্তি পরীক্ষায় আবেদনের যোগ্যতা থাকার কথা।"
    : total >= 8 ? "সাধারণ ধারণায় ভার্সিটি ও ইঞ্জিনিয়ারিংয়ের অনেক ইউনিটে আবেদন করা যাবে; মেডিকেলে সাধারণত আরও বেশি লাগে।"
    : total >= 7 ? "সাধারণ ধারণায় কিছু ভার্সিটি ইউনিটে আবেদন করা যেতে পারে; প্রতিটি বিজ্ঞপ্তির শর্ত আলাদা করে দেখুন।"
    : "সাধারণ ধারণায় বেশিরভাগ ভর্তি পরীক্ষার ন্যূনতম GPA শর্ত পূরণ নাও হতে পারে; অফিসিয়াল বিজ্ঞপ্তি যাচাই করুন।";
  const targetCards = [
    { key: "target:medical", name: "মেডিকেল", desc: "মেডিকেল ও ডেন্টাল ভর্তি", bg: "linear-gradient(135deg,#be123c,#fb7185)" },
    { key: "target:varsity", name: "ভার্সিটি", desc: "ঢাবি, জাবি, রাবি, চবিসহ সব ভার্সিটি", bg: "linear-gradient(135deg,#7c3aed,#c4b5fd)" },
    { key: "target:engineering", name: "ইঞ্জিনিয়ারিং", desc: "বুয়েট ও গুচ্ছ ইঞ্জিনিয়ারিং", bg: "linear-gradient(135deg,#b45309,#fbbf24)" },
  ];
  const myModels = d.modelPrograms.filter((m) => targetMap.get(`program:model:${m.id}`));
  const toggle = (key: string) => saveTarget.mutate({ key, enabled: !targetMap.get(key) });

  return (
    <div className="mt-5 space-y-4">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      <Card>
        <button type="button" onClick={() => setEligOpen(!eligOpen)} aria-expanded={eligOpen}
          className="flex w-full items-center gap-2 text-left">
          <Target size={20} className="text-[var(--accent)]" />
          <span className="text-lg font-bold">যোগ্যতা যাচাই</span>
          <ChevronDown size={18} className={`ml-auto text-[var(--dim)] transition-transform ${eligOpen ? "rotate-180" : ""}`} />
        </button>
        {eligOpen && (
          <div className="mt-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="ssc-gpa" className={labelCls}>SSC GPA (৫-এর মধ্যে)</label>
                <input {...FIELDS.saveAdmissionProfile.sscGpa} id="ssc-gpa" aria-label="SSC GPA" className={inputCls}
                  inputMode="decimal" placeholder="যেমন: 5.00" value={ssc} onChange={(e) => setSsc(e.target.value)} />
              </div>
              <div>
                <label htmlFor="hsc-gpa" className={labelCls}>HSC GPA (৫-এর মধ্যে)</label>
                <input {...FIELDS.saveAdmissionProfile.hscGpa} id="hsc-gpa" aria-label="HSC GPA" className={inputCls}
                  inputMode="decimal" placeholder="যেমন: 4.83" value={hsc} onChange={(e) => setHsc(e.target.value)} />
              </div>
              <button type="button" disabled={saveProfile.isPending}
                onClick={() => {
                  if ((ssc.trim() && (Number.isNaN(Number(ssc)) || Number(ssc) < 0 || Number(ssc) > 5)) ||
                      (hsc.trim() && (Number.isNaN(Number(hsc)) || Number(hsc) < 0 || Number(hsc) > 5))) {
                    setError("GPA ০ থেকে ৫-এর মধ্যে সংখ্যায় দিন।");
                    return;
                  }
                  setError("");
                  saveProfile.mutate();
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                সংরক্ষণ করুন
              </button>
            </div>
            {eligibility ? (
              <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3.5 leading-relaxed">
                SSC + HSC মোট GPA <strong>{bn(total?.toFixed(2) ?? "")}</strong>। {eligibility}
                <span className="mt-1 block text-sm text-[var(--dim)]">এটি সাধারণ ধারণা মাত্র — চূড়ান্ত শর্ত প্রতিটি প্রতিষ্ঠানের অফিসিয়াল বিজ্ঞপ্তিতে দেখুন।</span>
              </p>
            ) : (
              <p className="mt-3 text-sm text-[var(--dim)]">দুটি GPA বসালেই যোগ্যতার সাধারণ ধারণা এখানে দেখা যাবে এবং সংরক্ষিত থাকবে।</p>
            )}
          </div>
        )}
      </Card>

      <section aria-label="আমার টার্গেট">
        <h3 className="text-lg font-bold">আমার টার্গেট</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">যেসব ভর্তি পরীক্ষা আপনার লক্ষ্য, সেগুলোতে টিক দিন — সংরক্ষিত থাকবে।</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {targetCards.map((t) => {
            const checked = Boolean(targetMap.get(t.key));
            return (
              <label key={t.key} className={`relative cursor-pointer rounded-3xl p-5 text-white shadow-sm ${checked ? "outline outline-3 outline-[var(--accent)]" : "opacity-85"}`}
                style={{ background: t.bg }}>
                <input type="checkbox" className="absolute right-4 top-4 h-6 w-6 accent-emerald-500"
                  checked={checked} onChange={() => toggle(t.key)} aria-label={`টার্গেট: ${t.name}`} />
                <span className="block pr-8 text-xl font-bold">{t.name}</span>
                <span className="mt-1 block text-sm opacity-90">{t.desc}</span>
                <span className="mt-4 inline-block rounded-full bg-black/25 px-3 py-1 text-xs font-semibold">
                  {checked ? "টার্গেটে আছে ✓" : "টার্গেটে যোগ করুন"}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <Card>
        <button type="button" onClick={() => setModelsOpen(!modelsOpen)} aria-expanded={modelsOpen}
          className="flex w-full items-center gap-2 text-left">
          <FileText size={20} className="text-[var(--accent)]" />
          <span className="text-lg font-bold">আমার মডেল টেস্ট</span>
          <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 text-sm font-bold">{bn(myModels.length)}টি</span>
          <ChevronDown size={18} className={`ml-auto text-[var(--dim)] transition-transform ${modelsOpen ? "rotate-180" : ""}`} />
        </button>
        {modelsOpen && (
          myModels.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--dim)]">নিচের প্রোগ্রাম তালিকা থেকে সুইচ চালু করলে সেই মডেল টেস্টগুলো এখানে জমবে।</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {myModels.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onExamName(m.name)} aria-label={`আমার মডেল টেস্ট: ${m.name}`}
                    className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface2)] p-3.5 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{m.name}</span>
                      <span className="block text-sm text-[var(--dim)]">{m.scheduleLabel}</span>
                    </span>
                    {m.live && <LiveBadge />}
                    <ChevronRight size={18} className="text-[var(--dim)]" />
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </Card>

      <section aria-label="প্রোগ্রাম সুইচ">
        <h3 className="text-lg font-bold">প্রোগ্রাম</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">যেসব প্রোগ্রামের মডেল টেস্ট নিয়মিত দিতে চান, সুইচ চালু রাখুন।</p>
        <div className="mt-3 space-y-2">
          {d.modelPrograms.map((m) => {
            const key = `program:model:${m.id}`;
            const on = Boolean(targetMap.get(key));
            return (
              <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold">
                    {m.name} {m.live && <LiveBadge />}
                  </p>
                  <p className="text-sm text-[var(--dim)]">{CATEGORY_BN[m.category] ?? m.category} · {m.scheduleLabel}</p>
                </div>
                <button type="button" role="switch" aria-checked={on} onClick={() => toggle(key)}
                  aria-label={`${m.name} প্রোগ্রাম ${on ? "বন্ধ" : "চালু"} করুন`}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-[var(--accent)]" : "bg-[var(--surface2)]"}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function modelStartSpec(m: ModelTestItem): StartSpec {
  return {
    title: m.name, kindLabel: m.cadence === "daily" ? "ডেইলি মডেল টেস্ট" : "উইকলি মডেল টেস্ট",
    launch: { kind: "model", refId: m.id },
    questionCount: m.questionCount, poolSize: m.poolSize, minutes: m.minutes,
    marksPerQuestion: m.marksPerQuestion, negativeMark: m.negativeMark,
    participants: m.participants, isSample: m.isSample, live: m.live,
    scheduleLabel: m.scheduleLabel,
    description: m.myBestScore != null ? `আপনার সেরা স্কোর: ${fmtNum(m.myBestScore)}` : undefined,
    pool: { ...EMPTY_POOL, title: m.name, kind: "model", refId: m.id },
  };
}
function useModelGroups(token: string) {
  return useQuery({
    queryKey: ["modelGroupCatalog", token],
    queryFn: () => api.modelGroupCatalog({ token }),
  });
}
const CATEGORY_STYLE: Record<string, string> = {
  Medical: "linear-gradient(135deg,#881337,#e11d48)",
  Varsity: "linear-gradient(135deg,#4c1d95,#7c3aed)",
  Engineering: "linear-gradient(135deg,#78350f,#d97706)",
};

function ModelGroupPage({ token, onBack, openSubgroup }: {
  token: string; onBack: () => void; openSubgroup: (subId: number) => void;
}) {
  const data = useModelGroups(token);
  const groups = data.data?.groups ?? [];
  const group = groups.find((g) => g.kind === "group");
  const subgroups = groups.filter((g) => g.kind === "subgroup" && (!group || g.parentId === group.id))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">প্রশ্নব্যাংক</button>
        <span aria-hidden> › </span><span>মডেল টেস্ট</span>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{group?.name ?? "এডমিশন মডেল টেস্ট"}</span>
      </nav>
      <button type="button" onClick={onBack} aria-label="পেছনে যান" className="mt-4 flex items-center gap-2 text-left text-2xl font-bold">
        <ChevronLeft size={24} /> {group?.name ?? "এডমিশন মডেল টেস্ট ২০২৬ বিজ্ঞান"}
        {group?.isSample && <SampleBadge />}
      </button>
      <p className="mt-1 text-sm text-[var(--dim)]">ক্যাটাগরি বেছে নিন — ভেতরে ইউনিট অনুযায়ী ডেইলি ও উইকলি মডেল টেস্ট, রুটিন ও লিডারবোর্ড পাবেন।</p>
      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">মডেল টেস্ট লোড হচ্ছে…</p>
        : data.isError ? <p role="alert" className="py-16 text-center text-red-300">{errMsg(data.error)}</p>
        : subgroups.length === 0 ? (
          <Card className="mt-5 text-center">
            <p className="font-bold">এখনো কোনো মডেল টেস্ট গ্রুপ নেই</p>
            <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্যানেলের মডেল গ্রুপ ট্যাব থেকে গ্রুপ, সাব-গ্রুপ ও ইউনিট বানানো যাবে।</p>
          </Card>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subgroups.map((sub) => (
              <button key={sub.id} type="button" onClick={() => openSubgroup(sub.id)}
                aria-label={`${sub.name} মডেল টেস্ট`}
                className="relative min-h-44 overflow-hidden rounded-3xl p-6 text-left text-white shadow-sm hover:scale-[1.01]"
                style={{ background: CATEGORY_STYLE[sub.category] ?? "linear-gradient(135deg,#14532d,#16a34a)" }}>
                {sub.liveCount > 0 && <span className="absolute right-3 top-3"><LiveBadge /></span>}
                <span className="block pr-14 text-2xl font-bold">{sub.category || sub.name}</span>
                <span className="mt-1 block text-base opacity-90">{sub.name} মডেল টেস্ট</span>
                <span className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-black/25 px-3 py-1">{bn(sub.examCount)}টি পরীক্ষা</span>
                  {sub.liveCount > 0 && <span className="rounded-full bg-black/25 px-3 py-1">{bn(sub.liveCount)}টি Live</span>}
                  {sub.isSample && <span className="rounded-full bg-black/25 px-3 py-1">নমুনা কাঠামো</span>}
                </span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}

function ModelSubgroupPage({ token, subId, onBack, openUnit }: {
  token: string; subId: number; onBack: () => void; openUnit: (unitId: number, subId: number) => void;
}) {
  const data = useModelGroups(token);
  const groups = data.data?.groups ?? [];
  const sub = groups.find((g) => g.id === subId);
  const group = groups.find((g) => g.id === sub?.parentId);
  const units = groups.filter((g) => g.kind === "unit" && g.parentId === subId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">{group?.name ?? "মডেল টেস্ট"}</button>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{sub?.name ?? ""}</span>
      </nav>
      <button type="button" onClick={onBack} aria-label="পেছনে যান" className="mt-4 flex items-center gap-2 text-left text-2xl font-bold">
        <ChevronLeft size={24} /> {sub?.category ? `${sub.category} — ` : ""}{sub?.name ?? "মডেল টেস্ট"}
        {sub?.isSample && <SampleBadge />}
      </button>
      <p className="mt-1 text-sm text-[var(--dim)]">ইউনিট বেছে নিন — প্রতিটি ইউনিটের পরীক্ষার তালিকা, রুটিন ও লিডারবোর্ড আলাদা।</p>
      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
        : units.length === 0 ? (
          <Card className="mt-5 text-center">
            <p className="font-bold">এই ক্যাটাগরিতে এখনো ইউনিট নেই</p>
            <p className="mt-1 text-sm text-[var(--dim)]">অ্যাডমিন প্যানেলের মডেল গ্রুপ ট্যাব থেকে ইউনিট যোগ করা যাবে।</p>
          </Card>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {units.map((unit) => (
              <button key={unit.id} type="button" onClick={() => openUnit(unit.id, subId)}
                aria-label={`${unit.name} ইউনিটের পরীক্ষা`}
                className="relative min-h-36 overflow-hidden rounded-3xl p-5 text-left text-white shadow-sm hover:scale-[1.01]"
                style={{ background: CATEGORY_STYLE[unit.category] ?? "linear-gradient(135deg,#14532d,#16a34a)" }}>
                {unit.liveCount > 0 && <span className="absolute right-3 top-3"><LiveBadge /></span>}
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-lg font-bold text-gray-900" aria-hidden>
                  {unit.name.slice(0, 2)}
                </span>
                <span className="mt-3 block pr-14 text-xl font-bold">{unit.name}</span>
                <span className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-black/25 px-3 py-1">{bn(unit.examCount)}টি পরীক্ষা</span>
                  {unit.liveCount > 0 && <span className="rounded-full bg-black/25 px-3 py-1">{bn(unit.liveCount)}টি Live</span>}
                </span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}

function ModelExamListPage({ token, unitId, onBack, searchQuery = "", onSelectExam }: {
  token: string; unitId: number; onBack: () => void;
  onLaunched: (attemptId: number, note: string) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  openPool: (ctx: PoolCtx) => void;
  searchQuery?: string;
  onSelectExam: (spec: StartSpec) => void;
}) {
  const [tab, setTab] = useState<"recent" | "upcoming" | "past" | "all">("recent");
  const [search, setSearch] = useState("");
  useEffect(() => { if (searchQuery) { setSearch(searchQuery); setTab("all"); } }, [searchQuery]);
  const [routineOpen, setRoutineOpen] = useState(false);
  const data = useModelGroups(token);
  const groups = data.data?.groups ?? [];
  const unit = groups.find((g) => g.id === unitId);
  const sub = groups.find((g) => g.id === unit?.parentId);
  const nowKey = `${todayKey()}T${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;
  const all = (data.data?.modelTests ?? []).filter((m) => m.unitId === unitId);
  const byTab = all.filter((m) => {
    if (tab === "all") return true;
    if (tab === "upcoming") return m.startsAt > nowKey;
    if (tab === "past") return m.endsAt !== "" && m.endsAt < nowKey;
    return m.startsAt !== "" && m.startsAt <= nowKey && (m.endsAt === "" || m.endsAt >= nowKey);
  });
  const exams = byTab.filter((m) => !search || m.name.toLowerCase().includes(search.toLowerCase()));
  const tabs = [["recent", "Recent"], ["upcoming", "Upcoming"], ["past", "Past"], ["all", "All"]] as const;
  const routineText = () => [
    `নূর এডুকেশন — ${unit?.name ?? ""} মডেল টেস্ট রুটিন`,
    ...[...all].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((m) =>
      `${m.startsAt ? `${dateLabelBn(m.startsAt.slice(0, 10))} ${timeLabelBn(m.startsAt)}` : m.scheduleLabel} — ${m.name} (${bn(Math.min(m.questionCount, m.poolSize))}টি প্রশ্ন, ${bn(m.minutes)} মিনিট)`),
  ].join("\n");

  return (
    <div className="py-6">
      <nav aria-label="ব্রেডক্রাম্ব" className="text-sm text-[var(--dim)]">
        <button type="button" onClick={onBack} className="font-medium hover:text-[var(--accent)]">{sub?.name ?? "মডেল টেস্ট"}</button>
        <span aria-hidden> › </span><span className="text-[var(--text)]">{unit?.name ?? ""}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} aria-label="পেছনে যান" className="flex items-center gap-2 text-left text-2xl font-bold">
          <ChevronLeft size={24} /> {unit?.name ?? "মডেল টেস্ট"} {unit?.isSample && <SampleBadge />}
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => setRoutineOpen(true)}
            className="flex items-center gap-2 rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">
            <CalendarDays size={17} /> রুটিন
          </button>
          <button type="button" onClick={() => downloadText(`noor-model-routine-${unitId}.txt`, routineText())}
            aria-label="রুটিন ডাউনলোড করুন"
            className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
            <Download size={17} /> ডাউনলোড
          </button>
        </div>
      </div>

      <SearchBox className="mt-4 max-w-md" value={search} onChange={setSearch}
        label="পরীক্ষা খুঁজুন" placeholder="পরীক্ষা খুঁজুন…" />
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="পরীক্ষার সময় অনুযায়ী">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`whitespace-nowrap rounded-full px-6 py-2.5 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>


      {data.isPending ? <p className="py-16 text-center text-[var(--dim)]">পরীক্ষা লোড হচ্ছে…</p>
        : exams.length === 0 ? (
          <Card className="mt-5 text-center">
            <FileText size={34} className="mx-auto text-[var(--dim)]" />
            <p className="mt-2 font-bold">
              {search ? "এই খোঁজে কোনো পরীক্ষা পাওয়া যায়নি"
                : tab === "upcoming" ? "আসন্ন কোনো পরীক্ষা নির্ধারিত নেই"
                : tab === "past" ? "আগের কোনো পরীক্ষা নেই"
                : "এই ইউনিটে এখন চলমান কোনো পরীক্ষা নেই"}
            </p>
            <p className="mt-1 text-sm text-[var(--dim)]">All ট্যাবে সব পরীক্ষা দেখুন, অথবা রুটিনে সময়সূচি দেখুন।</p>
            <button type="button" onClick={() => { setTab("all"); setSearch(""); }}
              className="mt-3 rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
              সব পরীক্ষা দেখুন
            </button>
          </Card>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {exams.map((m) => {
              const actual = Math.min(m.questionCount, m.poolSize);
              return (
                <button key={m.id} type="button" onClick={() => onSelectExam(modelStartSpec(m))}
                  aria-label={`পরীক্ষা: ${m.name}`}
                  className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left hover:border-[var(--accent)]">
                  {m.topScore != null && (
                    <span className="absolute right-0 top-4 rounded-l-full bg-amber-500 py-1 pl-3 pr-2.5 text-xs font-bold text-black">
                      🏆 সর্বোচ্চ {fmtNum(m.topScore)}
                    </span>
                  )}
                  <span className="flex flex-wrap items-center gap-2 pr-24">
                    <span className="text-lg font-bold leading-snug">{m.name}</span>
                    {m.live && <LiveBadge />}
                    {m.isSample && <SampleBadge />}
                  </span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">
                    {m.cadence === "daily" ? "ডেইলি" : "উইকলি"} · {m.scheduleLabel}
                    {m.startsAt ? ` · ${dateLabelBn(m.startsAt.slice(0, 10))} ${timeLabelBn(m.startsAt)}` : ""}
                  </span>
                  <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
                    <span className="flex items-center gap-1"><Clock size={14} className="text-red-400" /> {bn(m.minutes)} মিনিট</span>
                    <span className="flex items-center gap-1"><FileText size={14} className="text-emerald-400" /> {bn(actual)}টি প্রশ্ন</span>
                    <span className="flex items-center gap-1"><Trophy size={14} className="text-amber-400" /> মোট {fmtNum(actual * m.marksPerQuestion)} মার্কস</span>
                  </span>
                  <span className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">Practice</span>
                    <span className="flex items-center" aria-hidden>
                      {m.participantNames.map((name, i) => (
                        <span key={`${name}-${i}`} className="-ml-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[var(--surface2)] text-xs font-bold first:ml-0">
                          {name.slice(0, 1)}
                        </span>
                      ))}
                    </span>
                    <span className="text-sm text-[var(--dim)]">
                      <Users size={14} className="mr-1 inline" />{bn(m.participants)} জন দিয়েছে
                    </span>
                    <ChevronRight size={19} className="ml-auto text-[var(--dim)]" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

      {routineOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" role="dialog" aria-label="মডেল টেস্ট রুটিন">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 text-gray-900 sm:rounded-3xl">
            <div className="flex items-start gap-3">
              <div>
                <h3 className="text-xl font-bold">{unit?.name} — মডেল টেস্ট রুটিন</h3>
                <p className="text-sm text-gray-500">নূর এডুকেশন · {bn(all.length)}টি পরীক্ষা</p>
              </div>
              <button type="button" onClick={() => setRoutineOpen(false)} aria-label="রুটিন বন্ধ করুন"
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-gray-300">
                <X size={18} />
              </button>
            </div>
            {all.length === 0 ? <p className="mt-4 text-gray-500">এই ইউনিটে এখনো পরীক্ষা নির্ধারিত হয়নি।</p> : (
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-300 text-gray-500">
                    <th className="py-2 pr-3">তারিখ ও সময়</th>
                    <th className="py-2 pr-3">পরীক্ষা</th>
                    <th className="py-2">প্রশ্ন · সময়</th>
                  </tr>
                </thead>
                <tbody>
                  {[...all].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((m) => (
                    <tr key={m.id} className="border-b border-gray-200">
                      <td className="py-2.5 pr-3 font-semibold">
                        {m.startsAt ? `${dateLabelBn(m.startsAt.slice(0, 10))}, ${timeLabelBn(m.startsAt)}` : m.scheduleLabel}
                      </td>
                      <td className="py-2.5 pr-3">{m.name}{m.live ? " (Live)" : ""}</td>
                      <td className="py-2.5">{bn(Math.min(m.questionCount, m.poolSize))}টি · {bn(m.minutes)} মিনিট</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <button type="button" onClick={() => downloadText(`noor-model-routine-${unitId}.txt`, routineText())}
              className="mt-5 flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 font-bold text-white">
              <Download size={16} /> রুটিন ডাউনলোড করো
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type AdminBatch1Data = ApiResponse<typeof api, "adminBatch1Overview">;


// ---- Batch 2: gamification / friends / battles / revision / analytics UI ----
type StudentCardT = ApiResponse<typeof api, "friendsData">["friends"][number];

function useGamification(token: string) {
  return useQuery({
    queryKey: ["gamification", token],
    queryFn: () => api.gamificationData({ token, todayKey: todayKey() }),
    enabled: Boolean(token),
  });
}
function dispatchXp(amount: number, label = "") {
  if (amount > 0) window.dispatchEvent(new CustomEvent("noor-xp", { detail: { amount, label } }));
}
function badgeIcon(icon: string): LucideIcon {
  const map: Record<string, LucideIcon> = {
    footprints: Sparkles, file: FileText, target: Target, trophy: Trophy,
    flame: Flame, swords: Swords, crown: Crown, shield: Shield,
    play: Play, repeat: Repeat, star: Star, users: Users, zap: Zap,
  };
  return map[icon] ?? Medal;
}
function activityIcon(kind: string): LucideIcon {
  const map: Record<string, LucideIcon> = {
    exam: FileText, badge: Medal, streak: Flame, battle: Swords,
    lesson: PlaySquare, challenge: Zap, level: TrendingUp, friend: Users,
  };
  return map[kind] ?? Activity;
}
const LEAGUE_COLORS = ["#94a3b8", "#d97706", "#cbd5e1", "#f59e0b", "#38bdf8", "#a78bfa"];
const LEAGUE_NAMES = ["আয়রন লীগ", "ব্রোঞ্জ লীগ", "সিলভার লীগ", "গোল্ড লীগ", "ডায়মন্ড লীগ", "ইনফিনিটি লীগ"];

function BadgeGrid({ badges }: { badges: { key: string; title: string; desc: string; icon: string; unlocked: boolean }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {badges.map((b) => {
        const Icon = badgeIcon(b.icon);
        return (
          <div key={b.key} className={`rounded-2xl border p-4 text-center ${b.unlocked ? "border-amber-500/50 bg-amber-500/10" : "border-[var(--border)] bg-[var(--surface2)] opacity-60"}`}>
            <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${b.unlocked ? "bg-amber-500 text-black" : "bg-[var(--bg)] text-[var(--dim)]"}`}>
              <Icon size={24} />
            </span>
            <p className="mt-2 font-bold">{b.title}</p>
            <p className="mt-0.5 text-xs text-[var(--dim)]">{b.desc}</p>
            <p className={`mt-1 text-xs font-bold ${b.unlocked ? "text-amber-300" : "text-[var(--dim)]"}`}>
              {b.unlocked ? "✓ অর্জিত" : "🔒 লক করা"}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function MonthCalendar({ activeDays, freezeDays }: { activeDays: string[]; freezeDays: string[] }) {
  const now = new Date();
  const [offset, setOffset] = useState(0);
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const year = base.getFullYear();
  const month = base.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = (new Date(year, month, 1).getDay() + 1) % 7; // Saturday-first
  const active = new Set(activeDays);
  const frozen = new Set(freezeDays);
  const monthName = base.toLocaleDateString("bn-BD", { month: "long", year: "numeric" });
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  return (
    <div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="আগের মাস" onClick={() => setOffset(offset - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)]">
          <ChevronLeft size={16} />
        </button>
        <p className="flex-1 text-center font-bold">{monthName}</p>
        <button type="button" aria-label="পরের মাস" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset >= 0}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] disabled:opacity-40">
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-[var(--dim)]">
        {WEEK_DAYS.map((d) => <span key={d} className="py-1 font-semibold">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {cells.map((day, i) => {
          if (day == null) return <span key={`e-${i}`} />;
          const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const isActive = active.has(key);
          const isFrozen = frozen.has(key);
          const isToday = key === todayKey();
          return (
            <span key={key} title={isActive ? "প্র্যাকটিস করেছেন" : isFrozen ? "স্ট্রিক ফ্রিজ" : ""}
              className={`flex h-9 items-center justify-center rounded-full text-sm font-semibold ${
                isActive ? "bg-orange-500 text-white"
                : isFrozen ? "bg-sky-500/25 text-sky-300"
                : "bg-[var(--surface2)] text-[var(--dim)]"
              } ${isToday ? "ring-2 ring-[var(--accent)]" : ""}`}>
              {isFrozen && !isActive ? "❄" : bn(day)}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">🟠 প্র্যাকটিসের দিন · ❄️ স্ট্রিক ফ্রিজে রক্ষা পাওয়া দিন</p>
    </div>
  );
}

function FriendButton({ token, card, compact = false }: { token: string; card: StudentCardT; compact?: boolean }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const act = useMutation({
    mutationFn: (action: "send" | "accept" | "decline" | "cancel" | "unfriend") =>
      api.friendAction({ token, action, userId: card.userId }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
      queryClient.invalidateQueries({ queryKey: ["league"] });
      queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  if (card.relation === "me") return null;
  const btn = "rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-60";
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {card.relation === "none" && (
        <button type="button" disabled={act.isPending} onClick={() => act.mutate("send")}
          aria-label={`${card.name}-কে বন্ধু অনুরোধ পাঠান`}
          className={`${btn} bg-[var(--accent)] text-[var(--on-accent)]`}>
          <UserPlus size={15} className="mr-1 inline" />বন্ধু যোগ করুন
        </button>
      )}
      {card.relation === "sent" && (
        <>
          <span className="rounded-full bg-[var(--surface2)] px-3 py-1.5 text-sm font-semibold text-[var(--dim)]">অনুরোধ পাঠানো হয়েছে</span>
          {!compact && (
            <button type="button" disabled={act.isPending} onClick={() => act.mutate("cancel")}
              aria-label="বন্ধু অনুরোধ বাতিল করুন" className={`${btn} border border-[var(--border)]`}>বাতিল</button>
          )}
        </>
      )}
      {card.relation === "received" && (
        <>
          <button type="button" disabled={act.isPending} onClick={() => act.mutate("accept")}
            aria-label={`${card.name}-এর বন্ধু অনুরোধ গ্রহণ করুন`}
            className={`${btn} bg-[var(--accent)] text-[var(--on-accent)]`}>গ্রহণ করুন</button>
          <button type="button" disabled={act.isPending} onClick={() => act.mutate("decline")}
            aria-label="বন্ধু অনুরোধ প্রত্যাখ্যান করুন" className={`${btn} border border-[var(--border)]`}>প্রত্যাখ্যান</button>
        </>
      )}
      {card.relation === "friends" && (
        <>
          <span className="rounded-full bg-green-500/15 px-3 py-1.5 text-sm font-bold text-green-300">✓ বন্ধু</span>
          {!compact && (
            <button type="button" disabled={act.isPending} onClick={() => act.mutate("unfriend")}
              aria-label={`${card.name}-কে বন্ধু তালিকা থেকে সরান`} className={`${btn} border border-[var(--border)] text-[var(--dim)]`}>সরান</button>
          )}
        </>
      )}
      {error && <span role="alert" className="text-xs text-red-300">{error}</span>}
    </span>
  );
}

function StudentRow({ token, card, openProfile, children }: {
  token: string; card: StudentCardT; openProfile: (userId: number) => void; children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <button type="button" onClick={() => openProfile(card.userId)} aria-label={`${card.name}-এর প্রোফাইল দেখুন`}
        className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">
          {card.name.slice(0, 1)}
          <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--surface)] ${card.activeToday ? "bg-green-500" : "bg-gray-500"}`} aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-bold">
            {card.name}{card.isSample && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">নমুনা ছাত্র</span>}
          </span>
          <span className="block truncate text-xs text-[var(--dim)]">
            {TRACK_BN[card.track] ?? card.track}
            {card.school ? ` · ${card.school}` : ""}{card.district ? ` · ${card.district}` : ""}
            {" "}· Lv {bn(card.level)} · {card.leagueName} · 🔥 {bn(card.streak)}
            {card.activeToday ? " · আজ সক্রিয়" : ""}
          </span>
        </span>
      </button>
      <span className="font-bold">{bn(card.xp)} XP</span>
      {children ?? <FriendButton token={token} card={card} />}
    </li>
  );
}

function StreakModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [tab, setTab] = useState<"personal" | "global">("personal");
  const streak = useQuery({
    queryKey: ["streak", token],
    queryFn: () => api.streakData({ token, todayKey: todayKey() }),
  });
  const d = streak.data;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="স্ট্রিক">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl">
        <div className="flex items-center gap-2">
          <Flame size={24} className="text-orange-400" />
          <h2 className="text-xl font-bold">স্ট্রিক</h2>
          <button type="button" aria-label="স্ট্রিক বন্ধ করুন" onClick={onClose}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]">
            <X size={18} />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="স্ট্রিক ট্যাব">
          {([["personal", "ব্যক্তিগত"], ["global", "গ্লোবাল"]] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`rounded-full py-2 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
        {streak.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
          : streak.isError ? <p role="alert" className="py-6 text-center text-red-300">{errMsg(streak.error)}</p>
          : d && tab === "personal" ? (
            <div className="mt-4">
              <div className="text-center">
                <Flame size={72} className="mx-auto text-orange-400" aria-hidden />
                <p className="mt-1 text-4xl font-bold">{bn(d.streak)} দিন</p>
                <p className="text-sm text-[var(--dim)]">
                  {d.practicedToday ? "আজকের প্র্যাকটিস হয়ে গেছে — স্ট্রিক নিরাপদ! 🎉" : "আজ এখনো প্র্যাকটিস হয়নি — স্ট্রিক ধরে রাখতে একটা প্রশ্নের উত্তর দিন।"}
                </p>
              </div>
              <div className="mt-4 flex items-start gap-3 rounded-2xl bg-sky-500/10 p-4">
                <Shield size={22} className="mt-0.5 shrink-0 text-sky-300" />
                <p className="text-sm">
                  <strong>স্ট্রিক ফ্রিজ:</strong> এই মাসে {bn(d.freezesLeft)}টি ফ্রিজ বাকি আছে
                  (মাসে মোট {bn(d.freezesPerMonth)}টি)। একদিন মিস হলে ফ্রিজ নিজে থেকেই স্ট্রিক রক্ষা করবে।
                  এই মাসে ব্যবহার হয়েছে {bn(d.freezesUsedThisMonth)}টি।
                </p>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="text-xl font-bold">{bn(d.longest)}</p>
                  <p className="text-xs text-[var(--dim)]">সবচেয়ে লম্বা স্ট্রিক</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="text-xl font-bold">{bn(d.totalPracticeDays)}</p>
                  <p className="text-xs text-[var(--dim)]">মোট প্র্যাকটিসের দিন</p>
                </div>
                <div className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="text-xl font-bold">{bn(d.freezesUsedThisMonth)}</p>
                  <p className="text-xs text-[var(--dim)]">এই মাসে ফ্রিজ ব্যবহার</p>
                </div>
              </div>
              <div className="mt-5">
                <MonthCalendar activeDays={d.activeDays} freezeDays={d.freezeDays} />
              </div>
            </div>
          ) : d && (
            <div className="mt-4">
              <p className="text-sm text-[var(--dim)]">সবচেয়ে লম্বা স্ট্রিক অনুযায়ী র‍্যাংকিং (আসল প্র্যাকটিস থেকে)।</p>
              {d.global.length === 0 ? (
                <p className="py-8 text-center text-[var(--dim)]">এখনো কারো স্ট্রিক তৈরি হয়নি।</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.global.map((e) => (
                    <li key={e.userId} className={`flex items-center gap-3 rounded-2xl p-3 ${e.isMe ? "bg-[var(--accent)]/15 font-bold" : "bg-[var(--surface2)]"}`}>
                      <span className="w-8 text-center font-bold">{e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : bn(e.rank)}</span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg)] font-bold">{e.name.slice(0, 1)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{e.name}{e.isMe ? " (আপনি)" : ""}</span>
                        <span className="block text-xs text-[var(--dim)]">{TRACK_BN[e.track] ?? e.track} · বর্তমান স্ট্রিক {bn(e.streak)} দিন</span>
                      </span>
                      <span className="flex items-center gap-1 font-bold"><Flame size={16} className="text-orange-400" />{bn(e.longest)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
      </div>
    </div>
  );
}

function FriendsPage({ token, go, openProfile, searchQuery = "" }: {
  token: string; go: (v: View) => void; openProfile: (userId: number) => void;
  searchQuery?: string;
}) {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  useEffect(() => {
    if (searchQuery) { setQuery(searchQuery); setSubmittedQuery(searchQuery); }
  }, [searchQuery]);
  const [tab, setTab] = useState<"friends" | "sent">("friends");
  const friends = useQuery({
    queryKey: ["friends", token, submittedQuery],
    queryFn: () => api.friendsData({ token, todayKey: todayKey(), query: submittedQuery }),
  });
  const d = friends.data;
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Users size={26} className="text-[var(--accent)]" />
        <h2 className="text-2xl font-bold">বন্ধু</h2>
        {d && <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-sm font-semibold">{bn(d.friends.length)} বন্ধু · {bn(d.activeFriendCount)} আজ সক্রিয়</span>}
        <button type="button" onClick={() => go("battles")} className="ml-auto rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
          <Swords size={15} className="mr-1 inline" />ব্যাটল খেলুন
        </button>
        <button type="button" onClick={() => go("activities")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
          কার্যকলাপ
        </button>
      </div>
      <form className="mt-4 flex gap-2" onSubmit={(ev) => { ev.preventDefault(); setSubmittedQuery(query.trim()); }}>
        <SearchBox className="flex-1" value={query} onChange={setQuery}
          label="নাম, স্কুল/কলেজ বা জেলা দিয়ে ছাত্র খুঁজুন"
          placeholder="নাম, স্কুল/কলেজ বা জেলা দিয়ে খুঁজুন…" />
        <button type="submit" className="rounded-full bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)]">খুঁজুন</button>
        {submittedQuery && (
          <button type="button" onClick={() => { setQuery(""); setSubmittedQuery(""); }}
            className="rounded-full border border-[var(--border)] px-4 font-medium">সব দেখুন</button>
        )}
      </form>

      {friends.isPending ? <AppSkeleton />
        : friends.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(friends.error)}</p>
        : d && (
          <>
            {d.incoming.length > 0 && (
              <section aria-label="বন্ধু অনুরোধ" className="mt-6">
                <h3 className="text-lg font-bold">বন্ধু অনুরোধ <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{bn(d.incoming.length)}</span></h3>
                <ul className="mt-3 space-y-2">
                  {d.incoming.map((c) => <StudentRow key={c.userId} token={token} card={c} openProfile={openProfile} />)}
                </ul>
              </section>
            )}
            <div className="mt-6 flex gap-2" role="tablist" aria-label="বন্ধু ট্যাব">
              {([["friends", `আমার বন্ধু (${bn(d.friends.length)})`], ["sent", `পাঠানো অনুরোধ (${bn(d.sent.length)})`]] as const).map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                  className={`rounded-full px-5 py-2 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                  {label}
                </button>
              ))}
            </div>
            {tab === "friends" ? (
              d.friends.length === 0 ? (
                <Card className="mt-4 text-center">
                  <p className="font-bold">এখনো কোনো বন্ধু নেই</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">নিচের তালিকা থেকে ছাত্র খুঁজে বন্ধু অনুরোধ পাঠান — বন্ধু হলে কার্যকলাপ দেখা, লিডারবোর্ডে তুলনা আর 1v1 ব্যাটল করা যাবে।</p>
                </Card>
              ) : (
                <ul className="mt-4 space-y-2">
                  {d.friends.map((c) => <StudentRow key={c.userId} token={token} card={c} openProfile={openProfile} />)}
                </ul>
              )
            ) : d.sent.length === 0 ? (
              <Card className="mt-4 text-center"><p className="text-[var(--dim)]">পাঠানো কোনো অনুরোধ বাকি নেই।</p></Card>
            ) : (
              <ul className="mt-4 space-y-2">
                {d.sent.map((c) => <StudentRow key={c.userId} token={token} card={c} openProfile={openProfile} />)}
              </ul>
            )}
            <section aria-label="ছাত্র খুঁজুন" className="mt-8">
              <h3 className="text-lg font-bold">{submittedQuery ? `“${submittedQuery}” — ফলাফল` : "বন্ধু হতে পারে এমন ছাত্র"}</h3>
              {d.results.length === 0 ? (
                <Card className="mt-3 text-center">
                  <p className="font-bold">কাউকে পাওয়া যায়নি</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">নাম, স্কুল/কলেজ বা জেলার বানান বদলে আবার খুঁজুন। নতুন ছাত্র যোগ দিলে এখানে আসবে।</p>
                </Card>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.results.map((c) => <StudentRow key={c.userId} token={token} card={c} openProfile={openProfile} />)}
                </ul>
              )}
            </section>
          </>
        )}
    </div>
  );
}

function ActivitiesPage({ token, go, openProfile, searchQuery = "" }: {
  token: string; go: (v: View) => void; openProfile: (userId: number) => void;
  searchQuery?: string;
}) {
  const [tab, setTab] = useState<"friends" | "mine">("friends");
  const activities = useQuery({
    queryKey: ["activities", token, tab],
    queryFn: () => api.activitiesData({ token, todayKey: todayKey(), tab }),
  });
  const d = activities.data;
  const actNeedle = searchQuery.trim().toLowerCase();
  const visibleItems = (d?.items ?? []).filter((a) =>
    !actNeedle || (a.name + " " + a.title + " " + a.detail).toLowerCase().includes(actNeedle));
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Activity size={26} className="text-[var(--accent)]" />
        <h2 className="text-2xl font-bold">কার্যকলাপ</h2>
        <button type="button" onClick={() => activities.refetch()} aria-label="কার্যকলাপ রিফ্রেশ করুন"
          className="ml-auto flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold">
          <RefreshCw size={15} className={activities.isFetching ? "animate-spin" : ""} />রিফ্রেশ
        </button>
      </div>
      <div className="mt-4 flex gap-2" role="tablist" aria-label="কার্যকলাপ ট্যাব">
        {([["friends", "বন্ধুদের কার্যকলাপ"], ["mine", "আমার কার্যকলাপ"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-full px-5 py-2 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      <SearchBanner query={searchQuery} count={visibleItems.length} />
      {activities.isPending ? <AppSkeleton />
        : activities.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(activities.error)}</p>
        : d && visibleItems.length === 0 ? (
          <Card className="mt-5 text-center">
            <p className="font-bold">{tab === "friends" ? "বন্ধুদের কোনো কার্যকলাপ এখনো নেই" : "আপনার কোনো কার্যকলাপ এখনো নেই"}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {tab === "friends"
                ? d.friendCount === 0
                  ? "আগে বন্ধু যোগ করুন — বন্ধুদের পরীক্ষা, ব্যাজ, স্ট্রিক আর ব্যাটলের খবর এখানে আসবে।"
                  : "বন্ধুরা পরীক্ষা দিলে, ব্যাজ পেলে বা ব্যাটল জিতলে এখানে দেখা যাবে।"
                : "পরীক্ষা দিন, ক্লাস শেষ করুন বা ব্যাটল খেলুন — আপনার অর্জন এখানে জমা হবে।"}
            </p>
            <button type="button" onClick={() => go(tab === "friends" ? "friends" : "exam")}
              className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
              {tab === "friends" ? "বন্ধু খুঁজুন" : "পরীক্ষা দিন"}
            </button>
          </Card>
        ) : d && (
          <ul className="mt-5 space-y-2">
            {visibleItems.map((a) => {
              const Icon = activityIcon(a.kind);
              return (
                <li key={a.id} className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--accent)]">
                    <Icon size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p>
                      <button type="button" onClick={() => openProfile(a.userId)} className="font-bold hover:text-[var(--accent)]">
                        {a.isMe ? "আপনি" : a.name}
                      </button>
                      {a.isSample && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">নমুনা</span>}
                      <span className="text-[var(--dim)]"> · {new Date(a.createdAt).toLocaleString("bn-BD")}</span>
                    </p>
                    <p className="font-medium">{a.title}</p>
                    {a.detail && <p className="text-sm text-[var(--dim)]">{a.detail}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}

type BattleSummary = ApiResponse<typeof api, "battlesData">["battles"][number];
const BATTLE_STATUS_BN: Record<string, string> = {
  open: "চলমান", finished: "শেষ", expired: "সময় শেষে নির্ধারিত", cancelled: "বাতিল",
};

function BattlesPage({ token, go, initialBattleId = 0, initialOpponentId = 0, searchQuery = "" }: {
  token: string; go: (v: View) => void; initialBattleId?: number; initialOpponentId?: number;
  searchQuery?: string;
}) {
  const queryClient = useQueryClient();
  const [openBattleId, setOpenBattleId] = useState(initialBattleId);
  const [opponentChoice, setOpponentChoice] = useState<string>(initialOpponentId ? `friend:${initialOpponentId}` : "sample");
  const [subject, setSubject] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(30);
  const [error, setError] = useState("");
  const battles = useQuery({
    queryKey: ["battles", token],
    queryFn: () => api.battlesData({ token, todayKey: todayKey() }),
  });
  const create = useMutation({
    mutationFn: (vars: { opponentId: number | null; sampleOpponent: boolean; randomOpponent: boolean; subject: string; questionCount: number; secondsPerQuestion: number }) =>
      api.createBattle({ token, ...vars }),
    onSuccess: (r) => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["battles"] });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
      setOpenBattleId(r.battleId);
    },
    onError: (e) => setError(errMsg(e)),
  });
  const startCreate = () => {
    const base = { subject, questionCount, secondsPerQuestion };
    if (opponentChoice === "sample") create.mutate({ ...base, opponentId: null, sampleOpponent: true, randomOpponent: false });
    else if (opponentChoice === "random") create.mutate({ ...base, opponentId: null, sampleOpponent: false, randomOpponent: true });
    else create.mutate({ ...base, opponentId: Number(opponentChoice.replace("friend:", "")), sampleOpponent: false, randomOpponent: false });
  };
  const rematch = (b: BattleSummary) => {
    const otherId = b.iAmChallenger ? b.opponentId : b.challengerId;
    create.mutate({
      subject: b.subject, questionCount: b.questionCount, secondsPerQuestion: b.secondsPerQuestion,
      opponentId: b.isSampleOpponent ? null : otherId,
      sampleOpponent: b.isSampleOpponent, randomOpponent: false,
    });
  };
  const d = battles.data;
  const battleNeedle = searchQuery.trim().toLowerCase();
  const visibleBattles = (d?.battles ?? []).filter((b) =>
    !battleNeedle || (b.challengerName + " " + b.opponentName + " " + b.subject).toLowerCase().includes(battleNeedle));

  if (openBattleId > 0) {
    return (
      <BattlePlay token={token} battleId={openBattleId} go={go}
        onBack={() => { setOpenBattleId(0); queryClient.invalidateQueries({ queryKey: ["battles"] }); }}
        onRematch={(b) => { setOpenBattleId(0); rematch(b); }} />
    );
  }
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Swords size={26} className="text-[var(--accent)]" />
        <h2 className="text-2xl font-bold">1v1 ব্যাটল</h2>
        {d && (
          <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-sm font-semibold">
            জয় {bn(d.wins)} · হার {bn(d.losses)} · ড্র {bn(d.draws)}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        একই প্রশ্নে দুজনে খেলবেন — আপনি এখনই, প্রতিপক্ষ ২৪ ঘণ্টার মধ্যে। বেশি সঠিক উত্তর, সমান হলে কম সময়ে জয়।
        জিতলে XP ও ব্যাজের অগ্রগতি। দুজনে শেষ না করা পর্যন্ত উত্তর ও প্রতিপক্ষের স্কোর গোপন থাকবে।
      </p>

      <Card className="mt-5">
        <h3 className="font-bold">নতুন ব্যাটল শুরু করুন</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bt-opponent" className={labelCls}>প্রতিপক্ষ</label>
            <select id="bt-opponent" aria-label="প্রতিপক্ষ বেছে নিন" className={inputCls}
              value={opponentChoice} onChange={(e) => setOpponentChoice(e.target.value)}>
              <option value="sample">নমুনা প্রতিপক্ষ (সঙ্গে সঙ্গে রেজাল্ট)</option>
              <option value="random">র‍্যান্ডম ছাত্র</option>
              {(d?.friends ?? []).map((f) => (
                <option key={f.userId} value={`friend:${f.userId}`}>বন্ধু: {f.name}</option>
              ))}
            </select>
            {d && d.friends.length === 0 && (
              <p className="mt-1 text-xs text-[var(--dim)]">
                বন্ধুকে চ্যালেঞ্জ করতে আগে <button type="button" onClick={() => go("friends")} className="font-bold text-[var(--accent)]">বন্ধু যোগ করুন</button>।
              </p>
            )}
          </div>
          <div>
            <label htmlFor="bt-subject" className={labelCls}>বিষয়</label>
            <select id="bt-subject" aria-label="ব্যাটলের বিষয়" className={inputCls}
              value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">সব বিষয় মিশিয়ে</option>
              {(d?.subjects ?? []).map((s) => (
                <option key={s.subject} value={s.subject}>{s.subject} ({bn(s.count)}টি প্রশ্ন)</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bt-count" className={labelCls}>প্রশ্ন সংখ্যা</label>
            <select id="bt-count" aria-label="প্রশ্ন সংখ্যা" className={inputCls}
              value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))}>
              {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{bn(n)}টি</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bt-sec" className={labelCls}>প্রতি প্রশ্নে সময়</label>
            <select id="bt-sec" aria-label="প্রতি প্রশ্নে সময়" className={inputCls}
              value={secondsPerQuestion} onChange={(e) => setSecondsPerQuestion(Number(e.target.value))}>
              {[15, 30, 45, 60].map((n) => <option key={n} value={n}>{bn(n)} সেকেন্ড</option>)}
            </select>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
        <button type="button" disabled={create.isPending} onClick={startCreate}
          className="mt-4 rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-[var(--on-accent)] disabled:opacity-60">
          {create.isPending ? "তৈরি হচ্ছে…" : "⚔️ ব্যাটল শুরু করুন"}
        </button>
      </Card>

      <h3 className="mt-8 text-lg font-bold">আমার ব্যাটল</h3>
      <SearchBanner query={searchQuery} count={visibleBattles.length} />
      {battles.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
        : battles.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(battles.error)}</p>
        : d && visibleBattles.length === 0 ? (
          <Card className="mt-3 text-center">
            <p className="font-bold">এখনো কোনো ব্যাটল খেলেননি</p>
            <p className="mt-1 text-sm text-[var(--dim)]">উপরে থেকে নমুনা প্রতিপক্ষ বা বন্ধুর সঙ্গে প্রথম ব্যাটল শুরু করুন।</p>
          </Card>
        ) : d && (
          <ul className="mt-3 space-y-2">
            {visibleBattles.map((b) => {
              const otherName = b.iAmChallenger ? b.opponentName : b.challengerName;
              const decided = b.status === "finished" || b.status === "expired";
              const iWon = decided && b.winnerId != null && ((b.iAmChallenger && b.winnerId === b.challengerId) || (!b.iAmChallenger && b.winnerId !== b.challengerId));
              const waiting = b.status === "open" && b.myFinished && !b.opponentFinished;
              const myTurn = b.status === "open" && !b.myFinished;
              return (
                <li key={b.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">বনাম {otherName}</span>
                    {b.isSampleOpponent && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">নমুনা</span>}
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      myTurn ? "bg-red-500/20 text-red-300"
                      : waiting ? "bg-amber-500/15 text-amber-300"
                      : decided && iWon ? "bg-green-500/15 text-green-300"
                      : "bg-[var(--surface2)] text-[var(--dim)]"
                    }`}>
                      {myTurn ? "আপনার পালা — খেলুন!" : waiting ? "প্রতিপক্ষের অপেক্ষায়" : BATTLE_STATUS_BN[b.status] ?? b.status}
                    </span>
                    <span className="ml-auto text-sm text-[var(--dim)]">
                      {b.subject || "সব বিষয়"} · {bn(b.questionCount)} প্রশ্ন · প্রতি প্রশ্ন {bn(b.secondsPerQuestion)} সে.
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {decided
                      ? <>স্কোর: আপনি <strong className="text-[var(--text)]">{bn(b.myScore ?? 0)}</strong> — প্রতিপক্ষ <strong className="text-[var(--text)]">{bn(b.opponentScore ?? 0)}</strong>
                        {iWon ? ` · 🎉 জিতেছেন${b.xpAwarded ? ` (+${bn(b.xpAwarded)} XP)` : ""}` : b.sampleWon || b.winnerId != null ? " · হেরেছেন" : " · ড্র"}</>
                      : b.myFinished
                        ? <>আপনার স্কোর {bn(b.myScore ?? 0)}/{bn(b.questionCount)} · প্রতিপক্ষ খেললেই রেজাল্ট · মেয়াদ {new Date(b.expiresAt).toLocaleString("bn-BD")}</>
                        : <>মেয়াদ শেষ: {new Date(b.expiresAt).toLocaleString("bn-BD")}</>}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setOpenBattleId(b.id)}
                      aria-label={`ব্যাটল ${myTurn ? "খেলুন" : "দেখুন"}: ${otherName}`}
                      className={`rounded-full px-5 py-2 text-sm font-bold ${myTurn ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
                      {myTurn ? "এখনই খেলুন" : decided ? "রেজাল্ট ও রিভিউ" : "বিস্তারিত"}
                    </button>
                    {decided && (
                      <button type="button" disabled={create.isPending} onClick={() => rematch(b)}
                        aria-label={`${otherName}-এর সঙ্গে আবার ব্যাটল (রিম্যাচ)`}
                        className="rounded-full border border-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--accent)] disabled:opacity-60">
                        🔁 রিম্যাচ
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}

function BattlePlay({ token, battleId, go, onBack, onRematch }: {
  token: string; battleId: number; go: (v: View) => void;
  onBack: () => void; onRematch: (b: BattleSummary) => void;
}) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ["battle", token, battleId],
    queryFn: () => api.battleDetail({ token, battleId }),
  });
  const d = detail.data;
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");
  const startRef = useRef(0);
  const submittedRef = useRef(false);

  const submit = useMutation({
    mutationFn: (finalAnswers: (number | null)[]) => api.submitBattle({
      token, battleId, answers: finalAnswers,
      timeSec: Math.round((Date.now() - startRef.current) / 1000),
      dayKey: todayKey(),
    }),
    onSuccess: (r) => {
      if (r.iWon) dispatchXp(r.xpAwarded, "ব্যাটল জয়");
      queryClient.invalidateQueries({ queryKey: ["battle", token, battleId] });
      queryClient.invalidateQueries({ queryKey: ["battles"] });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
      queryClient.invalidateQueries({ queryKey: ["myData"] });
    },
    onError: (e) => { submittedRef.current = false; setError(errMsg(e)); },
  });

  const total = d?.questions.length ?? 0;
  const playing = Boolean(d && started && !d.myFinished && d.status === "open" && !submit.isSuccess);

  useEffect(() => {
    if (!playing || !d) return;
    setSecondsLeft(d.secondsPerQuestion);
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, current, battleId]);

  useEffect(() => {
    if (!playing || secondsLeft > 0) return;
    if (current + 1 < total) setCurrent(current + 1);
    else if (!submittedRef.current) {
      submittedRef.current = true;
      submit.mutate(answers.length === total ? answers : Array.from({ length: total }, (_, i) => answers[i] ?? null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, playing]);

  if (detail.isPending) return <p className="py-16 text-center text-[var(--dim)]">ব্যাটল লোড হচ্ছে…</p>;
  if (detail.isError || !d) {
    return (
      <div className="mx-auto max-w-2xl py-10 text-center">
        <p role="alert" className="text-red-300">{detail.isError ? errMsg(detail.error) : "ব্যাটল পাওয়া যায়নি।"}</p>
        <button type="button" onClick={onBack} className="mt-4 rounded-full border border-[var(--border)] px-6 py-2.5 font-bold">ব্যাটল তালিকায় ফিরুন</button>
      </div>
    );
  }
  const otherName = d.iAmChallenger ? d.opponentName : d.challengerName;
  const decided = d.status === "finished" || d.status === "expired" || d.status === "cancelled";
  const result = submit.data;
  const won = result ? result.iWon : d.winnerId != null && d.winnerId === d.myUserId;

  const pick = (idx: number) => {
    if (!playing) return;
    const next = Array.from({ length: total }, (_, i) => (i === current ? idx : answers[i] ?? null));
    setAnswers(next);
    if (current + 1 < total) setCurrent(current + 1);
    else if (!submittedRef.current) {
      submittedRef.current = true;
      submit.mutate(next);
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-6">
      <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--accent)]">← ব্যাটল তালিকা</button>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Swords size={24} className="text-[var(--accent)]" />
        <h2 className="text-2xl font-bold">বনাম {otherName}</h2>
        {d.isSampleOpponent && <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">নমুনা প্রতিপক্ষ</span>}
        <span className="text-sm text-[var(--dim)]">{d.subject || "সব বিষয়"} · {bn(total)} প্রশ্ন · প্রতি প্রশ্ন {bn(d.secondsPerQuestion)} সেকেন্ড</span>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      {!started && !d.myFinished && d.status === "open" && (
        <Card className="mt-5 text-center">
          <p className="text-lg font-bold">প্রস্তুত তো?</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
            প্রতিটি প্রশ্নে {bn(d.secondsPerQuestion)} সেকেন্ড — উত্তর দিলেই পরের প্রশ্ন, সময় শেষ হলে নিজে থেকেই এগিয়ে যাবে।
            মাঝপথে থামা যাবে না, তাই এক বসায় শেষ করুন।
          </p>
          <button type="button" onClick={() => { setStarted(true); startRef.current = Date.now(); setAnswers(Array.from({ length: total }, () => null)); }}
            className="mt-4 rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-[var(--on-accent)]">
            ⚔️ খেলা শুরু করুন
          </button>
        </Card>
      )}

      {playing && d.questions[current] && (
        <div className="mt-5">
          <div className="flex items-center gap-3">
            <p className="font-bold">প্রশ্ন {bn(current + 1)}/{bn(total)}</p>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
              <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(current / total) * 100}%` }} />
            </div>
            <span className={`flex items-center gap-1 rounded-full px-3 py-1 font-bold ${secondsLeft <= 5 ? "bg-red-500/20 text-red-300" : "bg-[var(--surface)]"}`} aria-label={`বাকি সময় ${secondsLeft} সেকেন্ড`}>
              <Timer size={16} />{bn(Math.max(0, secondsLeft))}
            </span>
          </div>
          <Card className="mt-3">
            {d.questions[current].stimulus && (
              <div className="mb-4 rounded-xl bg-[var(--surface2)] p-4 leading-relaxed">
                <p className="mb-1 text-sm font-bold text-[var(--accent)]">উদ্দীপক</p>
                <p>{d.questions[current].stimulus}</p>
              </div>
            )}
            <p className="text-xs text-[var(--dim)]">{d.questions[current].subject}{d.questions[current].chapter ? ` · ${d.questions[current].chapter}` : ""}</p>
            <p className="mt-1 text-lg font-semibold leading-relaxed">{d.questions[current].text}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {d.questions[current].options.map((opt, idx) => (
                <button key={idx} type="button" onClick={() => pick(idx)}
                  aria-label={`অপশন ${LETTERS[idx]}: ${opt}`}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left font-medium hover:border-[var(--accent)]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-sm font-bold">{LETTERS[idx]}</span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      )}

      {submit.isPending && <p className="py-10 text-center text-[var(--dim)]">স্কোর হিসাব হচ্ছে…</p>}

      {(d.myFinished || submit.isSuccess) && !decided && (
        <Card className="mt-5 text-center">
          <p className="text-4xl" aria-hidden>⏳</p>
          <p className="mt-2 text-lg font-bold">আপনার খেলা শেষ — স্কোর {bn(result?.myScore ?? d.myScore ?? 0)}/{bn(total)}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
            {otherName} খেললেই রেজাল্ট নির্ধারিত হবে (মেয়াদ: {new Date(d.expiresAt).toLocaleString("bn-BD")})।
            ততক্ষণ উত্তর ও প্রতিপক্ষের স্কোর গোপন থাকবে।
          </p>
          <button type="button" onClick={onBack} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">ব্যাটল তালিকায় যান</button>
        </Card>
      )}

      {decided && (
        <>
          <Card className="mt-5 text-center">
            <p className="text-5xl" aria-hidden>{d.status === "cancelled" ? "🚫" : won ? "🏆" : d.sampleWon || d.winnerId != null ? "😔" : "🤝"}</p>
            <p className="mt-2 text-2xl font-bold">
              {d.status === "cancelled" ? "ব্যাটল বাতিল হয়েছে"
                : won ? "আপনি জিতেছেন! 🎉"
                : d.sampleWon || d.winnerId != null ? "আপনি হেরেছেন"
                : "ড্র হয়েছে"}
            </p>
            <p className="mt-1 text-[var(--dim)]">
              আপনার স্কোর <strong className="text-[var(--text)]">{bn(d.myScore ?? 0)}/{bn(total)}</strong>
              {d.myTimeSec != null ? ` (${bn(d.myTimeSec)} সেকেন্ড)` : ""}
              {" "}— {otherName} <strong className="text-[var(--text)]">{bn(d.opponentScore ?? 0)}/{bn(total)}</strong>
              {d.opponentTimeSec != null ? ` (${bn(d.opponentTimeSec)} সেকেন্ড)` : ""}
            </p>
            {won && d.xpAwarded > 0 && <p className="mt-1 font-bold text-[var(--accent)]">⭐ +{bn(d.xpAwarded)} XP যোগ হয়েছে</p>}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => onRematch({
                id: d.id, subject: d.subject, questionCount: total, secondsPerQuestion: d.secondsPerQuestion,
                status: d.status, isSampleOpponent: d.isSampleOpponent,
                challengerId: d.challengerId, challengerName: d.challengerName,
                opponentId: d.opponentId, opponentName: d.opponentName,
                iAmChallenger: d.iAmChallenger, myFinished: true, opponentFinished: true,
                myScore: d.myScore, opponentScore: d.opponentScore,
                winnerId: d.winnerId, sampleWon: d.sampleWon, xpAwarded: d.xpAwarded,
                expiresAt: d.expiresAt, createdAt: "",
              })}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                🔁 রিম্যাচ খেলুন
              </button>
              <button type="button" onClick={() => go("leaderboard")} className="rounded-full border border-[var(--border)] px-6 py-2.5 font-bold">লিডারবোর্ড দেখুন</button>
            </div>
          </Card>
          {d.review.length > 0 && (
            <section aria-label="ব্যাটল রিভিউ" className="mt-6">
              <h3 className="text-lg font-bold">উত্তর রিভিউ</h3>
              <div className="mt-3 space-y-3">
                {d.review.map((r, i) => (
                  <Card key={r.question.id}>
                    <p className="font-semibold">{bn(i + 1)}. {r.question.text}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {r.question.options.map((opt, idx) => {
                        const isCorrect = idx === r.question.correctIndex;
                        const mine = idx === r.myChosen;
                        const theirs = idx === r.opponentChosen;
                        return (
                          <div key={idx} className={`rounded-xl border px-4 py-2.5 ${
                            isCorrect ? "border-green-500 bg-green-500/15"
                            : mine ? "border-red-500 bg-red-500/15"
                            : "border-[var(--border)] bg-[var(--bg)]"
                          }`}>
                            <span className="font-bold">{LETTERS[idx]}.</span> {opt}
                            <span className="ml-2 text-xs font-bold">
                              {isCorrect ? "✓ সঠিক" : ""}{mine ? " · আপনার উত্তর" : ""}{theirs ? ` · ${otherName}-এর উত্তর` : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {r.question.explanation && <p className="mt-3 text-sm text-[var(--dim)]"><strong className="text-[var(--accent)]">ব্যাখ্যা:</strong> {r.question.explanation}</p>}
                  </Card>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const REVISION_SOURCE_BN: Record<string, string> = {
  mistake: "প্র্যাকটিসে ভুল", examMistake: "পরীক্ষায় ভুল", saved: "সেভ করা",
};
const REVISION_STAGE_BN = ["১ দিন পর", "৩ দিন পর", "৭ দিন পর", "১৫ দিন পর", "৩০ দিন পর"];

function RevisionPage({ token, go, searchQuery = "" }: { token: string; go: (v: View) => void; searchQuery?: string }) {
  const [bookMode, setBookMode] = useState(false);
  const queryClient = useQueryClient();
  const revision = useQuery({
    queryKey: ["revision", token],
    queryFn: () => api.revisionData({ token, todayKey: todayKey() }),
  });
  const d = revision.data;
  const [session, setSession] = useState<{ ids: number[]; index: number; correct: number } | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; xpEarned: number; intervalDays: number; nextDueDayKey: string } | null>(null);
  const [error, setError] = useState("");
  const startRef = useRef(Date.now());
  const answer = useMutation({
    mutationFn: (vars: { questionId: number; chosenIndex: number }) => api.answerRevision({
      token, questionId: vars.questionId, chosenIndex: vars.chosenIndex,
      timeMs: Math.min(Date.now() - startRef.current, 3600000), dayKey: todayKey(),
    }),
    onSuccess: (r) => {
      setResult(r);
      dispatchXp(r.xpEarned, "স্মার্ট রিভিশন");
      if (session && r.correct) setSession({ ...session, correct: session.correct + 1 });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
      queryClient.invalidateQueries({ queryKey: ["myData"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const visibleDue = (d?.due ?? []).filter((item) => matchesQuestionSearch(item.question, searchQuery));
  const currentItem = session && d ? d.due.find((item) => item.question.id === session.ids[session.index]) : undefined;
  const next = () => {
    if (!session) return;
    setChosen(null); setResult(null); setError("");
    startRef.current = Date.now();
    if (session.index + 1 < session.ids.length) {
      setSession({ ...session, index: session.index + 1 });
    } else {
      setSession({ ...session, index: session.ids.length });
      queryClient.invalidateQueries({ queryKey: ["revision"] });
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Repeat size={26} className="text-[var(--accent)]" />
        <h2 className="text-2xl font-bold">স্মার্ট রিভিশন</h2>
        {d && <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-sm font-semibold">আজ বাকি {bn(d.stats.dueCount)}টি</span>}
      </div>
      <SearchBanner query={searchQuery} count={visibleDue.length} />
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      <p className="mt-1 text-sm text-[var(--dim)]">
        ভুল করা ও সেভ করা প্রশ্ন ঠিক সময়ে আবার আসে — সঠিক হলে ব্যবধান বাড়ে (১ → ৩ → ৭ → ১৫ → ৩০ দিন),
        ভুল হলে আবার ১ দিন থেকে শুরু। এভাবেই প্রশ্ন মনে গেঁথে যায়।
      </p>
      {revision.isPending ? <AppSkeleton />
        : revision.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(revision.error)}</p>
        : d && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="আজকের রিভিশন" value={`${bn(d.stats.dueCount)}টি`} />
              <Stat label="মোট কিউতে" value={`${bn(d.stats.total)}টি`} />
              <Stat label="আয়ত্ত হয়েছে" value={`${bn(d.stats.mastered)}টি`} />
              <Stat label="🔥 রিভিশন স্ট্রিক" value={`${bn(d.stats.revisionStreak)} দিন`} />
            </div>
            <p className="mt-2 text-sm text-[var(--dim)]">
              মোট রিভিশন {bn(d.stats.totalReviews)}বার · সঠিক {bn(d.stats.totalCorrect)}বার
            </p>

            {session && session.index >= session.ids.length ? (
              <Card className="mt-5 text-center">
                <p className="text-4xl" aria-hidden>🎉</p>
                <p className="mt-2 text-lg font-bold">আজকের রিভিশন শেষ!</p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {bn(session.ids.length)}টির মধ্যে {bn(session.correct)}টি সঠিক।
                  সঠিকগুলো আরও দেরিতে, ভুলগুলো আগামীকাল আবার আসবে।
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => { setSession(null); revision.refetch(); }}
                    className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">রিভিশন পেজে ফিরুন</button>
                  <button type="button" onClick={() => go("qbank")} className="rounded-full border border-[var(--border)] px-6 py-2.5 font-bold">প্রশ্নব্যাংকে যান</button>
                </div>
              </Card>
            ) : session && currentItem ? (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <p className="font-bold">রিভিশন {bn(session.index + 1)}/{bn(session.ids.length)}</p>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
                    <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(session.index / session.ids.length) * 100}%` }} />
                  </div>
                  <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-bold">
                    {REVISION_SOURCE_BN[currentItem.source] ?? currentItem.source} · ধাপ {bn(currentItem.stage + 1)}
                  </span>
                </div>
                <Card className="mt-3">
                  {currentItem.question.stimulus && (
                    <div className="mb-4 rounded-xl bg-[var(--surface2)] p-4 leading-relaxed">
                      <p className="mb-1 text-sm font-bold text-[var(--accent)]">উদ্দীপক</p>
                      <p>{currentItem.question.stimulus}</p>
                    </div>
                  )}
                  <p className="text-xs text-[var(--dim)]">
                    {currentItem.question.subject}{currentItem.question.chapter ? ` · ${currentItem.question.chapter}` : ""}
                    {currentItem.question.isSample ? " · নমুনা প্রশ্ন" : ""}
                  </p>
                  <p className="mt-1 text-lg font-semibold leading-relaxed">{currentItem.question.text}</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {currentItem.question.options.map((opt, idx) => {
                      const revealed = chosen !== null;
                      let cls = "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]";
                      if (revealed && idx === currentItem.question.correctIndex) cls = "border-green-500 bg-green-500/15 text-green-200";
                      else if (revealed && chosen === idx) cls = "border-red-500 bg-red-500/15 text-red-200";
                      else if (revealed) cls = "border-[var(--border)] bg-[var(--bg)] opacity-60";
                      return (
                        <button key={idx} type="button" disabled={revealed || answer.isPending}
                          onClick={() => { setChosen(idx); answer.mutate({ questionId: currentItem.question.id, chosenIndex: idx }); }}
                          aria-label={`অপশন ${LETTERS[idx]}: ${opt}`}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left font-medium ${cls}`}>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-sm font-bold">{LETTERS[idx]}</span>
                          <span>{opt}</span>
                          {revealed && idx === currentItem.question.correctIndex && <span className="ml-auto" aria-hidden>✓</span>}
                          {revealed && chosen === idx && idx !== currentItem.question.correctIndex && <span className="ml-auto" aria-hidden>✗</span>}
                        </button>
                      );
                    })}
                  </div>
                  {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
                  {result && (
                    <div className="mt-4 rounded-xl bg-[var(--surface2)] p-4">
                      <p className={`font-bold ${result.correct ? "text-green-300" : "text-red-300"}`}>
                        {result.correct
                          ? `🎉 সঠিক!${result.xpEarned ? ` +${bn(result.xpEarned)} XP` : ""} পরের রিভিশন ${bn(result.intervalDays)} দিন পর (${dateLabelBn(result.nextDueDayKey)})।`
                          : `ভুল হয়েছে — এই প্রশ্ন আগামীকাল আবার আসবে (${dateLabelBn(result.nextDueDayKey)})।`}
                      </p>
                      {currentItem.question.explanation && (
                        <p className="mt-2 leading-relaxed"><strong className="text-[var(--accent)]">ব্যাখ্যা:</strong> {currentItem.question.explanation}</p>
                      )}
                      {currentItem.question.videoId && (
                        <div className="mt-3">
                          <NoorPlayer youtubeId={currentItem.question.videoId} title="ব্যাখ্যার ভিডিও" />
                        </div>
                      )}
                      <button type="button" onClick={next}
                        className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                        {session.index + 1 < session.ids.length ? "পরের প্রশ্ন →" : "শেষ করুন"}
                      </button>
                    </div>
                  )}
                </Card>
              </div>
            ) : (
              <>
                {visibleDue.length === 0 ? (
                  <Card className="mt-5 text-center">
                    <p className="text-4xl" aria-hidden>✅</p>
                    <p className="mt-2 font-bold">আজকের রিভিশন বাকি নেই!</p>
                    <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
                      {d.stats.total === 0
                        ? "প্র্যাকটিসে ভুল করা বা সেভ করা প্রশ্ন এখানে জমা হবে। প্রশ্নব্যাংকে প্র্যাকটিস শুরু করুন।"
                        : "সব রিভিশন সময়মতো করা হয়েছে। পরের তারিখে আবার প্রশ্ন আসবে — নিচের সূচি দেখুন।"}
                    </p>
                    <button type="button" onClick={() => go("qbank")} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                      প্রশ্নব্যাংকে প্র্যাকটিস করুন
                    </button>
                  </Card>
                ) : (
                  <Card className="mt-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">আজ {bn(visibleDue.length)}টি প্রশ্ন রিভিশনের জন্য তৈরি</h3>
                        <p className="text-sm text-[var(--dim)]">উত্তর ঢাকা থাকবে — নিজে ভেবে উত্তর দিন, তারপর ব্যাখ্যা দেখুন।</p>
                      </div>
                      <button type="button" onClick={() => {
                        setSession({ ids: visibleDue.map((i) => i.question.id), index: 0, correct: 0 });
                        setChosen(null); setResult(null); startRef.current = Date.now();
                      }} className="rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">
                        ▶ রিভিশন শুরু করুন
                      </button>
                    </div>
                    <ul className="mt-4 space-y-2">
                      {visibleDue.slice(0, 10).map((item) => (
                        <li key={item.itemId} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-sm">
                          <span className="min-w-0 flex-1 truncate font-medium">{item.question.text}</span>
                          <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-xs">{item.question.subject}</span>
                          <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-xs">{REVISION_SOURCE_BN[item.source] ?? item.source}</span>
                          <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-xs">ধাপ {bn(item.stage + 1)} · {REVISION_STAGE_BN[item.stage] ?? ""}</span>
                          {bookMode && (
                            <span className="w-full rounded-lg bg-green-500/15 px-2.5 py-1.5 font-semibold text-green-300">
                              সঠিক উত্তর: {LETTERS[item.question.correctIndex]}. {item.question.options[item.question.correctIndex]}
                            </span>
                          )}
                        </li>
                      ))}
                      {visibleDue.length > 10 && <li className="text-sm text-[var(--dim)]">আরও {bn(visibleDue.length - 10)}টি…</li>}
                    </ul>
                  </Card>
                )}
                {d.upcoming.length > 0 && (
                  <Card className="mt-4">
                    <h3 className="font-bold">আসন্ন রিভিশন সূচি</h3>
                    <ul className="mt-3 space-y-1.5">
                      {d.upcoming.map((u) => (
                        <li key={u.dayKey} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm">
                          <CalendarDays size={16} className="text-[var(--accent)]" />
                          <span className="flex-1">{dateLabelBn(u.dayKey)}</span>
                          <span className="font-bold">{bn(u.count)}টি প্রশ্ন</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </>
            )}
          </>
        )}
    </div>
  );
}

function DonutChart({ correct, wrong, skipped }: { correct: number; wrong: number; skipped: number }) {
  const total = correct + wrong + skipped;
  const r = 52;
  const c = 2 * Math.PI * r;
  const seg = (value: number, offset: number, color: string) => {
    if (total === 0 || value === 0) return null;
    const len = (value / total) * c;
    return (
      <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="20"
        strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
        transform="rotate(-90 70 70)" />
    );
  };
  const correctLen = total ? (correct / total) * c : 0;
  const wrongLen = total ? (wrong / total) * c : 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width="140" height="140" viewBox="0 0 140 140" role="img"
        aria-label={`সঠিক ${correct}, ভুল ${wrong}, বাদ ${skipped}`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface2)" strokeWidth="20" />
        {seg(correct, 0, "#22c55e")}
        {seg(wrong, correctLen, "#ef4444")}
        {seg(skipped, correctLen + wrongLen, "#64748b")}
        <text x="70" y="66" textAnchor="middle" fill="var(--text)" fontSize="24" fontWeight="bold">
          {total ? `${Math.round((correct / total) * 100)}%` : "—"}
        </text>
        <text x="70" y="88" textAnchor="middle" fill="var(--dim)" fontSize="12">সঠিক হার</text>
      </svg>
      <ul className="space-y-2 text-sm">
        <li><span className="mr-2 inline-block h-3 w-3 rounded-full bg-green-500" aria-hidden />সঠিক: <strong>{bn(correct)}</strong></li>
        <li><span className="mr-2 inline-block h-3 w-3 rounded-full bg-red-500" aria-hidden />ভুল: <strong>{bn(wrong)}</strong></li>
        <li><span className="mr-2 inline-block h-3 w-3 rounded-full bg-slate-500" aria-hidden />পরীক্ষায় বাদ: <strong>{bn(skipped)}</strong></li>
      </ul>
    </div>
  );
}

function SubjectProgressPage({ token, subject, onBack, goPractice }: {
  token: string; subject: string; onBack: () => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
}) {
  const progress = useQuery({
    queryKey: ["subjectProgress", token, subject],
    queryFn: () => api.subjectProgress({ token, subject }),
  });
  const d = progress.data;
  const [openChapter, setOpenChapter] = useState("");
  const [bookMode, setBookMode] = useState(false);
  const paperCounts = new Map<string, number>();
  for (const q of d?.wrongQuestions ?? []) {
    const paper = q.paper || "পত্র উল্লেখ নেই";
    paperCounts.set(paper, (paperCounts.get(paper) ?? 0) + 1);
  }
  return (
    <div className="mx-auto max-w-3xl py-6">
      <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--accent)]">← প্রগ্রেসে ফিরুন</button>
      <h2 className="mt-2 text-2xl font-bold">{subject} — বিস্তারিত রিপোর্ট</h2>
      <BookModeFab bookMode={bookMode} onToggle={() => setBookMode(!bookMode)} />
      {progress.isPending ? <AppSkeleton />
        : progress.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(progress.error)}</p>
        : d && (
          <>
            <div className="mt-5 grid items-start gap-4 sm:grid-cols-2">
              <Card>
                <h3 className="font-bold">সঠিক / ভুল / বাদ</h3>
                <div className="mt-3"><DonutChart correct={d.correct} wrong={d.wrong} skipped={d.skipped} /></div>
              </Card>
              <Card>
                <h3 className="font-bold">কতটা শেষ করেছেন</h3>
                <p className="mt-2 text-3xl font-bold">{bn(d.uniqueAttempted)}<span className="text-base font-medium text-[var(--dim)]"> / {bn(d.available)}টি প্রশ্ন</span></p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]">
                  <div className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${d.available ? Math.min(100, Math.round((d.uniqueAttempted / d.available) * 100)) : 0}%` }} />
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  মোট উত্তর দিয়েছেন {bn(d.attempted)}বার · সঠিক হার {bn(d.accuracy)}%
                </p>
                <button type="button" onClick={() => goPractice({ subject }, `${subject} প্র্যাকটিস`)}
                  className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                  {subject} প্র্যাকটিস করুন
                </button>
              </Card>
            </div>
            <Card className="mt-4">
              <h3 className="font-bold">অধ্যায়ভিত্তিক অবস্থা</h3>
              {d.chapters.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">এই বিষয়ে এখনো প্র্যাকটিস হয়নি।</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.chapters.map((c) => {
                    const expanded = openChapter === c.chapter;
                    return (
                      <li key={c.chapter} className="rounded-xl bg-[var(--surface2)]">
                        <button type="button" aria-expanded={expanded}
                          aria-label={`${c.chapter} অধ্যায় ${expanded ? "বন্ধ" : "খুলুন"}`}
                          onClick={() => setOpenChapter(expanded ? "" : c.chapter)}
                          className="flex w-full items-center gap-3 p-3 text-left">
                          <span className="flex-1 font-medium">{c.chapter}</span>
                          <span className="text-sm text-[var(--dim)]">{bn(c.correct)}/{bn(c.total)}</span>
                          <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${c.accuracy >= 70 ? "bg-green-500/15 text-green-300" : c.accuracy >= 40 ? "bg-amber-500/15 text-amber-300" : "bg-red-500/15 text-red-300"}`}>
                            {bn(c.accuracy)}%
                          </span>
                          <ChevronDown size={16} className={`text-[var(--dim)] transition-transform ${expanded ? "rotate-180" : ""}`} />
                        </button>
                        <div className="px-3 pb-3">
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${c.accuracy}%` }} />
                          </div>
                          {expanded && (
                            <button type="button" onClick={() => goPractice({ subject, chapter: c.chapter }, `${subject} — ${c.chapter}`)}
                              className="mt-3 rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                              এই অধ্যায় প্র্যাকটিস করুন
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            <section aria-label="ভুল করা প্রশ্ন" className="mt-6">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold">ভুল করা প্রশ্ন ({bn(d.wrongQuestions.length)})</h3>
                {[...paperCounts.entries()].map(([paper, count]) => (
                  <span key={paper} className="rounded-full bg-[var(--surface)] px-3 py-0.5 text-xs font-bold">
                    {paper}: {bn(count)}টি
                  </span>
                ))}
              </div>
              {d.wrongQuestions.length === 0 ? (
                <Card className="mt-3 text-center"><p className="text-[var(--dim)]">এই বিষয়ে ভুল করা প্রশ্ন নেই — দারুণ! 🎉</p></Card>
              ) : (
                <div className="mt-3 space-y-3">
                  {d.wrongQuestions.map((q, i) => (
                    <QuestionCard key={q.id} q={q} token={token} canRecord
                      saved={d.savedIds.includes(q.id)} bookMode={bookMode} indexLabel={bn(i + 1)} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
    </div>
  );
}

function StudentProfilePage({ token, userId, onBack, go, challengeBattle }: {
  token: string; userId: number; onBack: () => void; go: (v: View) => void;
  challengeBattle: (userId: number) => void;
}) {
  const profile = useQuery({
    queryKey: ["publicProfile", token, userId],
    queryFn: () => api.publicProfile({ token, userId, todayKey: todayKey() }),
  });
  const d = profile.data;
  return (
    <div className="mx-auto max-w-3xl py-6">
      <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--accent)]">← ফিরুন</button>
      {profile.isPending ? <AppSkeleton />
        : profile.isError ? <p role="alert" className="py-8 text-center text-red-300">{errMsg(profile.error)}</p>
        : d && (
          <>
            <div className="mt-3 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
              <div className="h-24 bg-gradient-to-r from-emerald-700 via-teal-600 to-sky-700" aria-hidden />
              <div className="p-5">
                <div className="-mt-14 flex flex-wrap items-end gap-4">
                  <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[var(--surface)] bg-[var(--surface2)] text-3xl font-bold">
                    {d.card.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1 pb-1">
                    <h2 className="text-2xl font-bold">
                      {d.card.name}
                      {d.card.isSample && <span className="ml-2 rounded-full bg-amber-500/15 px-2.5 py-0.5 align-middle text-xs font-bold text-amber-300">নমুনা ছাত্র</span>}
                    </h2>
                    <p className="text-sm text-[var(--dim)]">
                      {TRACK_BN[d.card.track] ?? d.card.track}
                      {d.card.examYear ? ` ${bn(d.card.examYear)}` : ""}
                      {d.card.school ? ` · ${d.card.school}` : ""}
                      {d.card.district ? ` · ${d.card.district}` : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-full px-3 py-1 font-bold text-black" style={{ background: LEAGUE_COLORS[d.card.leagueIndex] ?? "#94a3b8" }}>
                    <Shield size={14} className="mr-1 inline" />{d.card.leagueName}
                  </span>
                  <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">⭐ Lv {bn(d.card.level)} · {bn(d.card.xp)} XP</span>
                  <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">🔥 {bn(d.card.streak)} দিনের স্ট্রিক</span>
                  <span className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">✓ {bn(d.stats.correctCount)} সঠিক উত্তর</span>
                  {d.card.activeToday && <span className="rounded-full bg-green-500/15 px-3 py-1 font-bold text-green-300">● আজ সক্রিয়</span>}
                </div>
                {!d.card.isMe && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <FriendButton token={token} card={d.card} />
                    <button type="button" onClick={() => challengeBattle(d.card.userId)}
                      aria-label={`${d.card.name}-কে 1v1 ব্যাটলে চ্যালেঞ্জ করুন`}
                      className="rounded-full bg-[var(--accent)] px-5 py-1.5 text-sm font-bold text-[var(--on-accent)]">
                      <Swords size={15} className="mr-1 inline" />ব্যাটলে চ্যালেঞ্জ
                    </button>
                  </div>
                )}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label="পয়েন্ট (XP)" value={bn(d.card.xp)} />
                  <Stat label="পরীক্ষা দিয়েছেন" value={`${bn(d.stats.examCount)}টি`} />
                  <Stat label="সঠিক হার" value={`${bn(d.stats.accuracy)}%`} />
                  <Stat label="বন্ধু" value={`${bn(d.stats.friendCount)}জন`} />
                </div>
              </div>
            </div>
            <Card className="mt-4">
              <h3 className="font-bold">পরীক্ষা দিয়েছেন ({bn(d.stats.examCount)}টি)</h3>
              {d.recentExams.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো পরীক্ষা জমা দেননি।</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.recentExams.map((e, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface2)] p-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{e.title}</span>
                        <span className="text-xs text-[var(--dim)]">
                          {e.submittedAt ? new Date(e.submittedAt).toLocaleString("bn-BD") : ""} · সঠিক {bn(e.correctCount)} · ভুল {bn(e.wrongCount)}
                        </span>
                      </span>
                      <span className="rounded-full bg-[var(--bg)] px-3 py-1 font-bold text-[var(--accent)]">
                        {bn(e.score)}/{bn(e.totalMarks)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {(d.mistakeTopics.length > 0 || d.recentMistakes.length > 0) && (
              <Card className="mt-4">
                <h3 className="font-bold">যেসব টপিকে ভুল বেশি</h3>
                {d.mistakeTopics.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-1.5">
                    {d.mistakeTopics.map((m, i) => (
                      <span key={i} className="rounded-full bg-red-500/12 px-3 py-1 text-sm font-semibold text-red-300">
                        {[m.subject, m.chapter, m.topic].filter(Boolean).join(" · ")} — {bn(m.count)}টি ভুল
                      </span>
                    ))}
                  </p>
                )}
                {d.recentMistakes.length > 0 && (
                  <>
                    <h4 className="mt-4 text-sm font-bold text-[var(--dim)]">সাম্প্রতিক ভুল প্রশ্ন</h4>
                    <ul className="mt-2 space-y-2">
                      {d.recentMistakes.map((m, i) => (
                        <li key={i} className="rounded-xl bg-[var(--surface2)] p-3">
                          <p className="font-medium">{m.question}</p>
                          <p className="mt-0.5 text-xs text-[var(--dim)]">{[m.subject, m.chapter, m.topic].filter(Boolean).join(" · ")}</p>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            )}
            <Card className="mt-4">
              <h3 className="font-bold">ডিসকাশন</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">
                পোস্ট {bn(d.discussion.postCount)}টি · মন্তব্য {bn(d.discussion.commentCount)}টি
              </p>
              {d.discussion.recentPosts.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {d.discussion.recentPosts.map((post, i) => (
                    <li key={i} className="rounded-xl bg-[var(--surface2)] p-3">
                      <p className="font-medium">{post.body}</p>
                      <p className="mt-0.5 text-xs text-[var(--dim)]">
                        {post.subject ? `${post.subject} · ` : ""}{post.createdAt ? new Date(post.createdAt).toLocaleString("bn-BD") : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো পোস্ট করেননি।</p>
              )}
              <button type="button" onClick={() => go("discussion")} className="mt-3 text-sm font-bold text-[var(--accent)]">
                ডিসকাশনে যান →
              </button>
            </Card>
            <Card className="mt-4">
              <h3 className="font-bold">ব্যাজ ও অর্জন</h3>
              <div className="mt-3"><BadgeGrid badges={d.badges} /></div>
            </Card>
            {d.subjects.length > 0 && (
              <Card className="mt-4">
                <h3 className="font-bold">বিষয়ভিত্তিক অগ্রগতি</h3>
                <ul className="mt-3 space-y-2">
                  {d.subjects.map((s) => (
                    <li key={s.subject} className="rounded-xl bg-[var(--surface2)] p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex-1 font-medium">{s.subject}</span>
                        <span className="text-sm text-[var(--dim)]">{bn(s.correct)}/{bn(s.total)}</span>
                        <span className="font-bold">{bn(s.accuracy)}%</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${s.accuracy}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card className="mt-4">
              <div className="flex items-center gap-2">
                <h3 className="font-bold">সাম্প্রতিক কার্যকলাপ</h3>
                <button type="button" onClick={() => go("activities")} className="ml-auto text-sm font-medium text-[var(--accent)]">সব কার্যকলাপ →</button>
              </div>
              {d.recentActivity.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">এখনো কোনো কার্যকলাপ নেই।</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {d.recentActivity.map((a) => {
                    const Icon = activityIcon(a.kind);
                    return (
                      <li key={a.id} className="flex items-start gap-3 rounded-xl bg-[var(--surface2)] p-3">
                        <Icon size={18} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                        <div className="min-w-0">
                          <p className="font-medium">{a.title}</p>
                          {a.detail && <p className="text-sm text-[var(--dim)]">{a.detail}</p>}
                          <p className="text-xs text-[var(--dim)]">{new Date(a.createdAt).toLocaleString("bn-BD")}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </>
        )}
    </div>
  );
}

type GameSettingsT = ApiResponse<typeof api, "adminGamification">["settings"];
const SETTING_FIELDS: { key: keyof Omit<GameSettingsT, "disabledBadges">; label: string; hint: string }[] = [
  { key: "practiceCorrectXp", label: "প্র্যাকটিস সঠিক XP", hint: "একই প্রশ্ন দিনে একবারই XP দেবে" },
  { key: "practiceWrongXp", label: "প্র্যাকটিস ভুল XP", hint: "সাধারণত ০" },
  { key: "examBaseXp", label: "পরীক্ষা শেষ XP", hint: "এর সঙ্গে স্কোর বোনাস (সর্বোচ্চ +১০)" },
  { key: "dailyChallengeXp", label: "ডেইলি চ্যালেঞ্জ XP", hint: "চ্যালেঞ্জ শেষের পুরস্কার" },
  { key: "weeklyChallengeXp", label: "উইকলি চ্যালেঞ্জ XP", hint: "সাপ্তাহিক পুরস্কার" },
  { key: "battleWinXp", label: "ব্যাটল জয় XP", hint: "1v1 জিতলে" },
  { key: "lessonCompleteXp", label: "ক্লাস শেষ XP", hint: "প্রতি ক্লাসে একবার" },
  { key: "revisionCorrectXp", label: "রিভিশন সঠিক XP", hint: "স্মার্ট রিভিশনে সঠিক হলে" },
  { key: "dailyXpCap", label: "দৈনিক XP সীমা", hint: "চ্যালেঞ্জ/ব্যাটল পুরস্কার সীমার বাইরে" },
  { key: "freezesPerMonth", label: "মাসে স্ট্রিক ফ্রিজ", hint: "মিস হলে নিজে থেকে ব্যবহার হবে" },
  { key: "dailyChallengeTarget", label: "ডেইলি চ্যালেঞ্জ লক্ষ্য", hint: "দিনে কয়টি প্রশ্ন সমাধান" },
  { key: "weeklyChallengeTarget", label: "উইকলি চ্যালেঞ্জ লক্ষ্য", hint: "সপ্তাহে কত XP" },
];

function AdminGamification({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({
    queryKey: ["adminGamification", token],
    queryFn: () => api.adminGamification({ token, todayKey: todayKey() }),
  });
  const d = data.data;
  const [form, setForm] = useState<GameSettingsT | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (d && !form) setForm(d.settings); }, [d, form]);
  const save = useMutation({
    mutationFn: (settings: GameSettingsT) => api.updateGameSettings({ token, settings }),
    onSuccess: () => {
      setNotice("গেম সেটিংস সংরক্ষিত হয়েছে — ছাত্রদের পেজে সঙ্গে সঙ্গে কার্যকর হবে।");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["adminGamification"] });
      queryClient.invalidateQueries({ queryKey: ["gamification"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending) return <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>;
  if (data.isError || !d) return <p role="alert" className="py-8 text-center text-red-300">{data.isError ? errMsg(data.error) : "তথ্য পাওয়া যায়নি।"}</p>;
  const maxDaily = Math.max(1, ...d.dailyCounts.map((c) => c.practice + c.exam));
  return (
    <div className="mt-4 space-y-4">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="আজ সক্রিয় ছাত্র" value={`${bn(d.activeToday)} / ${bn(d.totalStudents)}`} />
        <Stat label="এই সপ্তাহে সক্রিয়" value={bn(d.activeWeek)} />
        <Stat label="মোট ব্যাটল" value={`${bn(d.battleCounts.total)} (চলমান ${bn(d.battleCounts.open)})`} />
        <Stat label="শেষ হওয়া ব্যাটল" value={bn(d.battleCounts.finished)} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="font-bold">গত ১৪ দিনের প্র্যাকটিস ও পরীক্ষা</h3>
          <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label="দৈনিক প্র্যাকটিস ও পরীক্ষার সংখ্যার চার্ট">
            {d.dailyCounts.map((c) => (
              <div key={c.dayKey} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] font-bold text-[var(--dim)]">{bn(c.practice + c.exam)}</span>
                <div className="flex w-full flex-col justify-end" style={{ height: "84px" }}>
                  <div className="w-full rounded-t bg-amber-500" style={{ height: `${(c.exam / maxDaily) * 84}px` }} title={`পরীক্ষা ${c.exam}`} />
                  <div className="w-full bg-[var(--accent)]" style={{ height: `${Math.max(c.practice ? 3 : 0, (c.practice / maxDaily) * 84)}px` }} title={`প্র্যাকটিস ${c.practice}`} />
                </div>
                <span className="text-[10px] text-[var(--dim)]">{bn(c.dayKey.slice(8))}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">🟩 প্র্যাকটিস/রিভিশন/ব্যাটল উত্তর · 🟧 পরীক্ষার উত্তর</p>
        </Card>
        <Card>
          <h3 className="font-bold">লিগ বণ্টন</h3>
          <ul className="mt-3 space-y-2">
            {d.leagueDistribution.map((l) => (
              <li key={l.index} className="flex items-center gap-3">
                <Shield size={18} style={{ color: LEAGUE_COLORS[l.index] }} aria-hidden />
                <span className="flex-1">{l.name}</span>
                <div className="h-2.5 w-32 overflow-hidden rounded-full bg-[var(--surface2)]">
                  <div className="h-full rounded-full" style={{
                    width: `${d.totalStudents ? (l.count / d.totalStudents) * 100 : 0}%`,
                    background: LEAGUE_COLORS[l.index],
                  }} />
                </div>
                <span className="w-10 text-right font-bold">{bn(l.count)}জন</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 font-bold">দুর্বল বিষয় (সব ছাত্র মিলিয়ে)</h3>
          {d.weakSubjects.length === 0 ? <p className="mt-2 text-sm text-[var(--dim)]">এখনো প্র্যাকটিসের তথ্য নেই।</p> : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {d.weakSubjects.map((s) => (
                <li key={s.subject} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] px-3 py-2">
                  <span className="flex-1 font-medium">{s.subject}</span>
                  <span className="text-[var(--dim)]">{bn(s.correct)}/{bn(s.total)}</span>
                  <span className={`font-bold ${s.accuracy >= 70 ? "text-green-300" : s.accuracy >= 40 ? "text-amber-300" : "text-red-300"}`}>{bn(s.accuracy)}%</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card>
        <h3 className="font-bold">সবচেয়ে বেশি ভুল করা প্রশ্ন</h3>
        {d.mostMissed.length === 0 ? <p className="mt-2 text-sm text-[var(--dim)]">এখনো ভুল উত্তরের তথ্য নেই।</p> : (
          <ul className="mt-3 space-y-2">
            {d.mostMissed.map((q, i) => (
              <li key={q.questionId} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-sm">
                <span className="font-bold text-red-300">#{bn(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{q.text}</span>
                <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-xs">{q.subject}{q.chapter ? ` · ${q.chapter}` : ""}</span>
                <span className="font-bold text-red-300">ভুল {bn(q.wrong)}/{bn(q.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {form && (
        <Card>
          <h3 className="font-bold">XP, স্ট্রিক ও চ্যালেঞ্জ সেটিংস</h3>
          <p className="mt-1 text-sm text-[var(--dim)]">পরিবর্তন সঙ্গে সঙ্গে ছাত্রদের জন্য কার্যকর হবে। আগের অর্জিত XP বদলাবে না।</p>
          <form className="mt-4" onSubmit={(ev) => { ev.preventDefault(); save.mutate(form); }}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SETTING_FIELDS.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`gs-${f.key}`} className={labelCls}>{f.label}</label>
                  <input id={`gs-${f.key}`} aria-label={f.label} type="number" className={inputCls}
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })} />
                  <p className="mt-1 text-xs text-[var(--dim)]">{f.hint}</p>
                </div>
              ))}
            </div>
            <h4 className="mt-6 font-bold">ব্যাজ চালু/বন্ধ</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {d.badgeDefs.map((b) => {
                const enabled = !form.disabledBadges.includes(b.key);
                return (
                  <label key={b.key} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[var(--surface2)] p-3">
                    <input type="checkbox" checked={enabled} aria-label={`${b.title} ব্যাজ চালু রাখুন`}
                      className="mt-1 h-4 w-4 accent-emerald-500"
                      onChange={(e) => setForm({
                        ...form,
                        disabledBadges: e.target.checked
                          ? form.disabledBadges.filter((k) => k !== b.key)
                          : [...form.disabledBadges, b.key],
                      })} />
                    <span>
                      <span className="block font-semibold">{b.title}</span>
                      <span className="block text-xs text-[var(--dim)]">{b.desc}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <button type="submit" disabled={save.isPending}
              className="mt-5 rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-[var(--on-accent)] disabled:opacity-60">
              {save.isPending ? "সংরক্ষণ হচ্ছে…" : "সেটিংস সংরক্ষণ করুন"}
            </button>
          </form>
        </Card>
      )}
    </div>
  );
}

function AdminBatch1({ token, section }: {
  token: string; section: "lessons" | "explanation" | "admission" | "groups";
}) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  const data = useQuery({
    queryKey: ["adminBatch1", token],
    queryFn: () => api.adminBatch1Overview({ token }),
  });
  const d: AdminBatch1Data | undefined = data.data;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminBatch1"] });
    queryClient.invalidateQueries({ queryKey: ["lessonsCatalog"] });
    queryClient.invalidateQueries({ queryKey: ["lessonClass"] });
    queryClient.invalidateQueries({ queryKey: ["admissionCatalog"] });
    queryClient.invalidateQueries({ queryKey: ["explanationVideos"] });
    queryClient.invalidateQueries({ queryKey: ["modelGroupCatalog"] });
    queryClient.invalidateQueries({ queryKey: ["examCatalog"] });
  };
  const done = (msg: string) => { setNotice(msg); setError(""); setConfirmDelete(""); invalidate(); };
  const fail = (e: unknown) => setError(errMsg(e));

  // lesson chapter + class forms
  const [chapterForm, setChapterForm] = useState({ id: 0, subject: "", title: "", track: "HSC", sortOrder: "0", active: true });
  const saveChapter = useMutation({
    mutationFn: () => api.upsertLessonChapter({
      token,
      chapter: {
        ...(chapterForm.id ? { id: chapterForm.id } : {}),
        subject: chapterForm.subject, title: chapterForm.title, track: chapterForm.track,
        sortOrder: Number(chapterForm.sortOrder) || 0, active: chapterForm.active,
      },
    }),
    onSuccess: () => { done("অধ্যায় সংরক্ষিত হয়েছে। ছাত্রদের লেসনে এখনই দেখা যাবে।"); setChapterForm({ id: 0, subject: "", title: "", track: "HSC", sortOrder: "0", active: true }); },
    onError: fail,
  });
  const deleteChapter = useMutation({
    mutationFn: (id: number) => api.deleteLessonChapter({ token, id }),
    onSuccess: () => done("অধ্যায় ও তার ক্লাস মুছে ফেলা হয়েছে।"), onError: fail,
  });
  const emptyClassForm = { id: 0, chapterId: "", title: "", video: "", durationMin: "30", teacher: "", isFree: true, isNew: false, scheduledAt: "", sortOrder: "1", clips: "", active: true };
  const [classForm, setClassForm] = useState(emptyClassForm);
  const saveClass = useMutation({
    mutationFn: () => api.upsertLessonClass({
      token,
      lessonClass: {
        ...(classForm.id ? { id: classForm.id } : {}),
        chapterId: Number(classForm.chapterId), title: classForm.title, video: classForm.video,
        durationMin: Number(classForm.durationMin) || 30, teacher: classForm.teacher,
        isFree: classForm.isFree, isNew: classForm.isNew, scheduledAt: classForm.scheduledAt,
        sortOrder: Number(classForm.sortOrder) || 0,
        clips: classForm.clips.split("\n").map((line) => {
          const [label = "", seconds = "0"] = line.split("|").map((x) => x.trim());
          return { label, seconds: Number(seconds) || 0 };
        }).filter((c) => c.label),
        active: classForm.active,
      },
    }),
    onSuccess: () => { done("ক্লাস সংরক্ষিত হয়েছে। ছাত্ররা এখনই দেখতে পারবে।"); setClassForm(emptyClassForm); },
    onError: fail,
  });
  const deleteClass = useMutation({
    mutationFn: (id: number) => api.deleteLessonClass({ token, id }),
    onSuccess: () => done("ক্লাস মুছে ফেলা হয়েছে।"), onError: fail,
  });

  // explanation video form
  const emptyExpForm = { id: 0, title: "", subject: "", chapter: "", topic: "", subtopic: "", video: "", sources: "", questionId: "", active: true };
  const [expForm, setExpForm] = useState(emptyExpForm);
  const saveExp = useMutation({
    mutationFn: () => api.upsertExplanationVideo({
      token,
      video: {
        ...(expForm.id ? { id: expForm.id } : {}),
        title: expForm.title, subject: expForm.subject,
        chapter: expForm.chapter, topic: expForm.topic, subtopic: expForm.subtopic,
        video: expForm.video,
        sources: expForm.sources.split(",").map((x) => x.trim()).filter(Boolean),
        questionId: expForm.questionId ? Number(expForm.questionId) : null,
        active: expForm.active,
      },
    }),
    onSuccess: () => { done("ব্যাখ্যা ভিডিও সংরক্ষিত হয়েছে।"); setExpForm(emptyExpForm); },
    onError: fail,
  });
  const deleteExp = useMutation({
    mutationFn: (id: number) => api.deleteExplanationVideo({ token, id }),
    onSuccess: () => done("ব্যাখ্যা ভিডিও মুছে ফেলা হয়েছে।"), onError: fail,
  });

  // admission calendar + notice forms
  const emptyCalForm = { id: 0, institution: "", category: "Varsity", dateKey: "", timeLabel: "", venue: "", notice: "", active: true };
  const [calForm, setCalForm] = useState(emptyCalForm);
  const saveCal = useMutation({
    mutationFn: () => api.upsertCalendarEntry({
      token,
      entry: {
        ...(calForm.id ? { id: calForm.id } : {}),
        institution: calForm.institution,
        category: calForm.category as "Engineering" | "Varsity" | "Unit change" | "Medical",
        dateKey: calForm.dateKey, timeLabel: calForm.timeLabel, venue: calForm.venue,
        notice: calForm.notice, active: calForm.active,
      },
    }),
    onSuccess: () => { done("ক্যালেন্ডার এন্ট্রি সংরক্ষিত হয়েছে।"); setCalForm(emptyCalForm); },
    onError: fail,
  });
  const deleteCal = useMutation({
    mutationFn: (id: number) => api.deleteCalendarEntry({ token, id }),
    onSuccess: () => done("ক্যালেন্ডার এন্ট্রি মুছে ফেলা হয়েছে।"), onError: fail,
  });
  const emptyNoticeForm = { id: 0, title: "", body: "", active: true };
  const [noticeForm, setNoticeForm] = useState(emptyNoticeForm);
  const saveNotice = useMutation({
    mutationFn: () => api.upsertNotice({
      token,
      notice: {
        ...(noticeForm.id ? { id: noticeForm.id } : {}),
        title: noticeForm.title, body: noticeForm.body, active: noticeForm.active,
      },
    }),
    onSuccess: () => { done("নোটিশ সংরক্ষিত হয়েছে।"); setNoticeForm(emptyNoticeForm); },
    onError: fail,
  });
  const deleteNotice = useMutation({
    mutationFn: (id: number) => api.deleteNotice({ token, id }),
    onSuccess: () => done("নোটিশ মুছে ফেলা হয়েছে।"), onError: fail,
  });

  // model group + placement
  const emptyGroupForm = { id: 0, name: "", kind: "group", parentId: "", category: "", sortOrder: "0", active: true };
  const [groupForm, setGroupForm] = useState(emptyGroupForm);
  const saveGroup = useMutation({
    mutationFn: () => api.upsertModelGroup({
      token,
      group: {
        ...(groupForm.id ? { id: groupForm.id } : {}),
        name: groupForm.name, kind: groupForm.kind as "group" | "subgroup" | "unit",
        parentId: groupForm.parentId ? Number(groupForm.parentId) : null,
        category: groupForm.category, sortOrder: Number(groupForm.sortOrder) || 0,
        active: groupForm.active,
      },
    }),
    onSuccess: () => { done("গ্রুপ সংরক্ষিত হয়েছে।"); setGroupForm(emptyGroupForm); },
    onError: fail,
  });
  const deleteGroup = useMutation({
    mutationFn: (id: number) => api.deleteModelGroup({ token, id }),
    onSuccess: () => done("গ্রুপ মুছে ফেলা হয়েছে; মডেল টেস্টের লিংক সরিয়ে দেওয়া হয়েছে।"), onError: fail,
  });
  const [placement, setPlacement] = useState<Record<number, { groupId: string; unitId: string; startsAt: string; endsAt: string }>>({});
  const savePlacement = useMutation({
    mutationFn: (m: AdminBatch1Data["modelTests"][number]) => {
      const p = placement[m.id] ?? {
        groupId: m.groupId ? String(m.groupId) : "", unitId: m.unitId ? String(m.unitId) : "",
        startsAt: m.startsAt, endsAt: m.endsAt,
      };
      return api.setModelTestPlacement({
        token, id: m.id,
        groupId: p.groupId ? Number(p.groupId) : null,
        unitId: p.unitId ? Number(p.unitId) : null,
        startsAt: p.startsAt, endsAt: p.endsAt,
      });
    },
    onSuccess: () => done("মডেল টেস্টের গ্রুপ/ইউনিট ও সময় সংরক্ষিত হয়েছে।"),
    onError: fail,
  });

  const deleteButton = (key: string, label: string, onDelete: () => void) =>
    confirmDelete === key ? (
      <button type="button" onClick={onDelete} aria-label={`${label} মুছুন নিশ্চিত`}
        className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white">নিশ্চিত মুছুন</button>
    ) : (
      <button type="button" onClick={() => setConfirmDelete(key)} aria-label={`${label} মুছুন`}
        className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-semibold text-red-300">মুছুন</button>
    );

  if (data.isPending) return <AppSkeleton />;
  if (data.isError || !d) return <p role="alert" className="py-12 text-center text-red-300">{data.isError ? errMsg(data.error) : "ডেটা পাওয়া যায়নি"}</p>;

  return (
    <div className="mt-4">
      {notice && <p role="status" className="rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="mt-2 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      {section === "lessons" && (
        <div className="mt-3 space-y-6">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">{chapterForm.id ? "অধ্যায় এডিট করুন" : "নতুন অধ্যায় বানান"}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="lc-subject" className={labelCls}>বিষয়</label>
                  <input {...FIELDS.upsertLessonChapter.chapter.subject} id="lc-subject" aria-label="অধ্যায়ের বিষয়" className={inputCls}
                    value={chapterForm.subject} onChange={(e) => setChapterForm({ ...chapterForm, subject: e.target.value })}
                    placeholder="যেমন: পদার্থবিজ্ঞান" />
                </div>
                <div>
                  <label htmlFor="lc-title" className={labelCls}>অধ্যায়ের নাম</label>
                  <input {...FIELDS.upsertLessonChapter.chapter.title} id="lc-title" aria-label="অধ্যায়ের নাম" className={inputCls}
                    value={chapterForm.title} onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })}
                    placeholder="যেমন: ভেক্টর" />
                </div>
                <div>
                  <label htmlFor="lc-track" className={labelCls}>ট্র্যাক</label>
                  <select id="lc-track" aria-label="অধ্যায়ের ট্র্যাক" className={inputCls} value={chapterForm.track}
                    onChange={(e) => setChapterForm({ ...chapterForm, track: e.target.value })}>
                    {TRACKS.map((t) => <option key={t} value={t}>{TRACK_BN[t] ?? t}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lc-order" className={labelCls}>ক্রম (ছোট আগে)</label>
                  <input {...FIELDS.upsertLessonChapter.chapter.sortOrder} id="lc-order" aria-label="অধ্যায়ের ক্রম" className={inputCls}
                    value={chapterForm.sortOrder} onChange={(e) => setChapterForm({ ...chapterForm, sortOrder: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={chapterForm.active}
                    onChange={(e) => setChapterForm({ ...chapterForm, active: e.target.checked })} />
                  চালু আছে (ছাত্ররা দেখবে)
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={saveChapter.isPending}
                  onClick={() => {
                    if (!chapterForm.subject.trim() || !chapterForm.title.trim()) { setError("বিষয় ও অধ্যায়ের নাম দিন।"); return; }
                    setError(""); saveChapter.mutate();
                  }}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {chapterForm.id ? "অধ্যায় আপডেট করুন" : "অধ্যায় তৈরি করুন"}
                </button>
                {chapterForm.id > 0 && (
                  <button type="button" onClick={() => setChapterForm({ id: 0, subject: "", title: "", track: "HSC", sortOrder: "0", active: true })}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন অধ্যায়</button>
                )}
              </div>
            </Card>
            <div className="space-y-2">
              {d.chapters.map((ch) => (
                <div key={ch.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-bold">{ch.subject} — {ch.title}
                    {ch.isSample && <span className="ml-2"><SampleBadge /></span>}
                    {!ch.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">{bn(ch.classCount)}টি ক্লাস · মোট {bn(ch.totalDurationMin)} মিনিট · {TRACK_BN[ch.track] ?? ch.track}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`অধ্যায় এডিট: ${ch.title}`}
                      onClick={() => setChapterForm({ id: ch.id, subject: ch.subject, title: ch.title, track: ch.track, sortOrder: String(ch.sortOrder), active: ch.active })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    {deleteButton(`chapter-${ch.id}`, `অধ্যায় ${ch.title}`, () => deleteChapter.mutate(ch.id))}
                  </div>
                </div>
              ))}
              {d.chapters.length === 0 && <p className="text-[var(--dim)]">এখনো কোনো অধ্যায় নেই।</p>}
            </div>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">{classForm.id ? "ক্লাস এডিট করুন" : "নতুন ক্লাস যোগ করুন"}</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">নিজের YouTube চ্যানেলের ভিডিও লিংক বসান — ছাত্রদের প্লেয়ারে সেটিই চলবে। নির্ধারিত তারিখ-সময় দিলে রুটিন ও আজকের ক্লাসে আসবে।</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="lclass-chapter" className={labelCls}>অধ্যায়</label>
                  <select id="lclass-chapter" aria-label="ক্লাসের অধ্যায়" className={inputCls} value={classForm.chapterId}
                    onChange={(e) => setClassForm({ ...classForm, chapterId: e.target.value })}>
                    <option value="">অধ্যায় বেছে নিন</option>
                    {d.chapters.map((ch) => <option key={ch.id} value={ch.id}>{ch.subject} — {ch.title}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="lclass-title" className={labelCls}>ক্লাসের শিরোনাম</label>
                  <input {...FIELDS.upsertLessonClass.lessonClass.title} id="lclass-title" aria-label="ক্লাসের শিরোনাম" className={inputCls}
                    value={classForm.title} onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
                    placeholder="যেমন: ভেক্টরের যোগ-বিয়োগ" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="lclass-video" className={labelCls}>YouTube ভিডিও লিংক/ID</label>
                  <input {...FIELDS.upsertLessonClass.lessonClass.video} id="lclass-video" aria-label="YouTube ভিডিও লিংক" className={inputCls}
                    value={classForm.video} onChange={(e) => setClassForm({ ...classForm, video: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=…" />
                </div>
                <div>
                  <label htmlFor="lclass-duration" className={labelCls}>দৈর্ঘ্য (মিনিট)</label>
                  <input {...FIELDS.upsertLessonClass.lessonClass.durationMin} id="lclass-duration" aria-label="ক্লাসের দৈর্ঘ্য মিনিটে" className={inputCls}
                    value={classForm.durationMin} onChange={(e) => setClassForm({ ...classForm, durationMin: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="lclass-teacher" className={labelCls}>শিক্ষকের নাম</label>
                  <input {...FIELDS.upsertLessonClass.lessonClass.teacher} id="lclass-teacher" aria-label="শিক্ষকের নাম" className={inputCls}
                    value={classForm.teacher} onChange={(e) => setClassForm({ ...classForm, teacher: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="lclass-schedule" className={labelCls}>নির্ধারিত তারিখ ও সময় (রুটিন)</label>
                  <input id="lclass-schedule" aria-label="নির্ধারিত তারিখ ও সময়" type="datetime-local" className={inputCls}
                    value={classForm.scheduledAt} onChange={(e) => setClassForm({ ...classForm, scheduledAt: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="lclass-order" className={labelCls}>ক্রম (ছোট আগে)</label>
                  <input {...FIELDS.upsertLessonClass.lessonClass.sortOrder} id="lclass-order" aria-label="ক্লাসের ক্রম" className={inputCls}
                    value={classForm.sortOrder} onChange={(e) => setClassForm({ ...classForm, sortOrder: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="lclass-clips" className={labelCls}>ক্লিপস (প্রতি লাইনে: নাম | সেকেন্ড)</label>
                  <textarea id="lclass-clips" aria-label="ক্লিপস" className={inputCls} rows={3}
                    value={classForm.clips} onChange={(e) => setClassForm({ ...classForm, clips: e.target.value })}
                    placeholder={"মূল ধারণা | 300\nউদাহরণ ও অঙ্ক | 900"} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={classForm.isFree}
                    onChange={(e) => setClassForm({ ...classForm, isFree: e.target.checked })} />
                  উন্মুক্ত ক্লাস (সবার জন্য খোলা)
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={classForm.isNew}
                    onChange={(e) => setClassForm({ ...classForm, isNew: e.target.checked })} />
                  “নতুন ক্লাস” ব্যাজ
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={classForm.active}
                    onChange={(e) => setClassForm({ ...classForm, active: e.target.checked })} />
                  চালু আছে (ছাত্ররা দেখবে)
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={saveClass.isPending}
                  onClick={() => {
                    if (!classForm.chapterId) { setError("অধ্যায় বেছে নিন।"); return; }
                    if (!classForm.title.trim()) { setError("ক্লাসের শিরোনাম দিন।"); return; }
                    setError(""); saveClass.mutate();
                  }}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {classForm.id ? "ক্লাস আপডেট করুন" : "ক্লাস যোগ করুন"}
                </button>
                {classForm.id > 0 && (
                  <button type="button" onClick={() => setClassForm(emptyClassForm)}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন ক্লাস</button>
                )}
              </div>
            </Card>
            <div className="max-h-[720px] space-y-2 overflow-y-auto pr-1">
              {sortedClasses(d.classes).map((cls) => (
                <div key={cls.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-bold">{cls.title}
                    {cls.isSample && <span className="ml-2"><SampleBadge /></span>}
                    {!cls.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {cls.subject} · {cls.chapterTitle} · {bn(cls.durationMin)} মিনিট · {cls.isFree ? "উন্মুক্ত" : "বিশেষ"}
                    {cls.scheduledAt ? ` · ${dateLabelBn(cls.scheduledAt.slice(0, 10))} ${timeLabelBn(cls.scheduledAt)}` : ""}
                    {cls.videoId ? " · 🎬 ভিডিও আছে" : " · ভিডিও নেই"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`ক্লাস এডিট: ${cls.title}`}
                      onClick={() => setClassForm({
                        id: cls.id, chapterId: String(cls.chapterId), title: cls.title,
                        video: cls.videoId ? `https://www.youtube.com/watch?v=${cls.videoId}` : "",
                        durationMin: String(cls.durationMin), teacher: cls.teacher,
                        isFree: cls.isFree, isNew: cls.isNew, scheduledAt: cls.scheduledAt,
                        sortOrder: String(cls.sortOrder),
                        clips: cls.clips.map((c) => `${c.label} | ${c.seconds}`).join("\n"),
                        active: cls.active,
                      })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    {deleteButton(`class-${cls.id}`, `ক্লাস ${cls.title}`, () => deleteClass.mutate(cls.id))}
                  </div>
                </div>
              ))}
              {d.classes.length === 0 && <p className="text-[var(--dim)]">এখনো কোনো ক্লাস নেই।</p>}
            </div>
          </div>
        </div>
      )}

      {section === "explanation" && (
        <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <h3 className="font-bold">{expForm.id ? "ব্যাখ্যা ভিডিও এডিট করুন" : "নতুন ব্যাখ্যা ভিডিও যোগ করুন"}</h3>
            <p className="mt-1 text-sm text-[var(--dim)]">Shorts-স্টাইল প্লেয়ারে চলবে। প্রশ্নে সরাসরি ভিডিও যুক্ত করলেও তা ব্যাখ্যা ভিডিও তালিকায় আসে।</p>
            <div className="mt-3 grid gap-3">
              <div>
                <label htmlFor="exp-title" className={labelCls}>শিরোনাম / প্রশ্ন</label>
                <input {...FIELDS.upsertExplanationVideo.video.title} id="exp-title" aria-label="ব্যাখ্যা ভিডিওর শিরোনাম" className={inputCls}
                  value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} />
              </div>
              <div>
                <label htmlFor="exp-subject" className={labelCls}>বিষয়</label>
                <input {...FIELDS.upsertExplanationVideo.video.subject} id="exp-subject" aria-label="ব্যাখ্যা ভিডিওর বিষয়" className={inputCls}
                  value={expForm.subject} onChange={(e) => setExpForm({ ...expForm, subject: e.target.value })}
                  placeholder="যেমন: জীববিজ্ঞান" />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="exp-chapter" className={labelCls}>অধ্যায়</label>
                  <input {...FIELDS.upsertExplanationVideo.video.chapter} id="exp-chapter" aria-label="ব্যাখ্যা ভিডিওর অধ্যায়" className={inputCls}
                    value={expForm.chapter} onChange={(e) => setExpForm({ ...expForm, chapter: e.target.value })}
                    placeholder="যেমন: কোষ ও এর গঠন" />
                </div>
                <div>
                  <label htmlFor="exp-topic" className={labelCls}>টপিক (নির্দিষ্ট)</label>
                  <input {...FIELDS.upsertExplanationVideo.video.topic} id="exp-topic" aria-label="ব্যাখ্যা ভিডিওর টপিক" className={inputCls}
                    value={expForm.topic} onChange={(e) => setExpForm({ ...expForm, topic: e.target.value })}
                    placeholder="যেমন: মাইটোকন্ড্রিয়া" />
                </div>
                <div>
                  <label htmlFor="exp-subtopic" className={labelCls}>সাবটপিক</label>
                  <input {...FIELDS.upsertExplanationVideo.video.subtopic} id="exp-subtopic" aria-label="ব্যাখ্যা ভিডিওর সাবটপিক" className={inputCls}
                    value={expForm.subtopic} onChange={(e) => setExpForm({ ...expForm, subtopic: e.target.value })}
                    placeholder="যেমন: ATP তৈরি" />
                </div>
              </div>
              <p className="text-sm text-[var(--dim)]">টপিক/সাবটপিক দিলে ছাত্র ওই টপিকের “ব্যাখ্যা ভিডিও” বাটনে ঠিক এই ভিডিওই পাবে — এলোমেলো ভিডিও নয়।</p>
              <div>
                <label htmlFor="exp-video" className={labelCls}>YouTube লিংক/ID (Shorts-ও চলবে)</label>
                <input {...FIELDS.upsertExplanationVideo.video.video} id="exp-video" aria-label="ব্যাখ্যা ভিডিওর YouTube লিংক" className={inputCls}
                  value={expForm.video} onChange={(e) => setExpForm({ ...expForm, video: e.target.value })}
                  placeholder="https://www.youtube.com/shorts/…" />
              </div>
              <div>
                <label htmlFor="exp-sources" className={labelCls}>উৎস ট্যাগ (কমা দিয়ে)</label>
                <input id="exp-sources" aria-label="উৎস ট্যাগ" className={inputCls}
                  value={expForm.sources} onChange={(e) => setExpForm({ ...expForm, sources: e.target.value })}
                  placeholder="Medical, ঢাবি, বোর্ড" />
              </div>
              <div>
                <label htmlFor="exp-question" className={labelCls}>সংযুক্ত প্রশ্নের ID (ঐচ্ছিক)</label>
                <input {...FIELDS.upsertExplanationVideo.video.questionId} id="exp-question" aria-label="সংযুক্ত প্রশ্নের ID" className={inputCls}
                  value={expForm.questionId} onChange={(e) => setExpForm({ ...expForm, questionId: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={expForm.active}
                  onChange={(e) => setExpForm({ ...expForm, active: e.target.checked })} />
                চালু আছে (ছাত্ররা দেখবে)
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={saveExp.isPending}
                onClick={() => {
                  if (!expForm.title.trim() || !expForm.subject.trim()) { setError("শিরোনাম ও বিষয় দিন।"); return; }
                  if (!expForm.video.trim()) { setError("YouTube লিংক দিন।"); return; }
                  setError(""); saveExp.mutate();
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                {expForm.id ? "ভিডিও আপডেট করুন" : "ভিডিও যোগ করুন"}
              </button>
              {expForm.id > 0 && (
                <button type="button" onClick={() => setExpForm(emptyExpForm)}
                  className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন ভিডিও</button>
              )}
            </div>
          </Card>
          <div className="space-y-2">
            {d.explanationVideos.map((v) => (
              <div key={v.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="font-bold">{v.title}
                  {v.isSample && <span className="ml-2"><SampleBadge /></span>}
                  {!v.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {v.subject}{v.sources.length ? ` · উৎস: ${v.sources.join(", ")}` : ""}
                  {v.questionId ? ` · প্রশ্ন #${bn(v.questionId)}` : ""} · 🎬 {v.videoId ?? "ভিডিও নেই"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-label={`ব্যাখ্যা ভিডিও এডিট: ${v.title}`}
                    onClick={() => setExpForm({
                      id: v.id, title: v.title, subject: v.subject,
                      chapter: v.chapter ?? "", topic: v.topic ?? "", subtopic: v.subtopic ?? "",
                      video: v.videoId ? `https://www.youtube.com/watch?v=${v.videoId}` : "",
                      sources: v.sources.join(", "),
                      questionId: v.questionId ? String(v.questionId) : "", active: v.active,
                    })}
                    className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                  {deleteButton(`exp-${v.id}`, `ব্যাখ্যা ভিডিও ${v.title}`, () => deleteExp.mutate(v.id))}
                </div>
              </div>
            ))}
            {d.explanationVideos.length === 0 && <p className="text-[var(--dim)]">এখনো আলাদা ব্যাখ্যা ভিডিও নেই।</p>}
          </div>
        </div>
      )}

      {section === "admission" && (
        <div className="mt-3 space-y-6">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">{calForm.id ? "ক্যালেন্ডার এন্ট্রি এডিট করুন" : "নতুন ভর্তি পরীক্ষার তারিখ যোগ করুন"}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="cal-institution" className={labelCls}>প্রতিষ্ঠান / পরীক্ষার নাম</label>
                  <input {...FIELDS.upsertCalendarEntry.entry.institution} id="cal-institution" aria-label="প্রতিষ্ঠানের নাম" className={inputCls}
                    value={calForm.institution} onChange={(e) => setCalForm({ ...calForm, institution: e.target.value })}
                    placeholder="যেমন: ঢাকা বিশ্ববিদ্যালয় ক ইউনিট" />
                </div>
                <div>
                  <label htmlFor="cal-category" className={labelCls}>ক্যাটাগরি</label>
                  <select id="cal-category" aria-label="ক্যাটাগরি" className={inputCls} value={calForm.category}
                    onChange={(e) => setCalForm({ ...calForm, category: e.target.value })}>
                    {ADMISSION_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_BN[c]}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cal-date" className={labelCls}>তারিখ</label>
                  <input id="cal-date" aria-label="পরীক্ষার তারিখ" type="date" className={inputCls}
                    value={calForm.dateKey} onChange={(e) => setCalForm({ ...calForm, dateKey: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="cal-time" className={labelCls}>সময় (লেখা)</label>
                  <input {...FIELDS.upsertCalendarEntry.entry.timeLabel} id="cal-time" aria-label="পরীক্ষার সময়" className={inputCls}
                    value={calForm.timeLabel} onChange={(e) => setCalForm({ ...calForm, timeLabel: e.target.value })}
                    placeholder="সকাল ১০টা" />
                </div>
                <div>
                  <label htmlFor="cal-venue" className={labelCls}>কেন্দ্র / ভেন্যু</label>
                  <input {...FIELDS.upsertCalendarEntry.entry.venue} id="cal-venue" aria-label="কেন্দ্র" className={inputCls}
                    value={calForm.venue} onChange={(e) => setCalForm({ ...calForm, venue: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cal-notice" className={labelCls}>নোটিশ / মন্তব্য</label>
                  <textarea {...FIELDS.upsertCalendarEntry.entry.notice} id="cal-notice" aria-label="নোটিশ" className={inputCls} rows={2}
                    value={calForm.notice} onChange={(e) => setCalForm({ ...calForm, notice: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={calForm.active}
                    onChange={(e) => setCalForm({ ...calForm, active: e.target.checked })} />
                  চালু আছে (ছাত্ররা দেখবে)
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={saveCal.isPending}
                  onClick={() => {
                    if (!calForm.institution.trim()) { setError("প্রতিষ্ঠানের নাম দিন।"); return; }
                    if (!calForm.dateKey) { setError("তারিখ বেছে নিন।"); return; }
                    setError(""); saveCal.mutate();
                  }}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {calForm.id ? "এন্ট্রি আপডেট করুন" : "এন্ট্রি যোগ করুন"}
                </button>
                {calForm.id > 0 && (
                  <button type="button" onClick={() => setCalForm(emptyCalForm)}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন এন্ট্রি</button>
                )}
              </div>
            </Card>
            <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1">
              {d.calendar.map((e) => (
                <div key={e.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-bold">{e.institution}
                    {e.isSample && <span className="ml-2"><SampleBadge /></span>}
                    {!e.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {e.category} · {dateLabelBn(e.dateKey)}{e.timeLabel ? ` · ${e.timeLabel}` : ""}{e.venue ? ` · ${e.venue}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`ক্যালেন্ডার এন্ট্রি এডিট: ${e.institution}`}
                      onClick={() => setCalForm({
                        id: e.id, institution: e.institution, category: e.category, dateKey: e.dateKey,
                        timeLabel: e.timeLabel, venue: e.venue, notice: e.notice, active: e.active,
                      })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    {deleteButton(`cal-${e.id}`, `ক্যালেন্ডার এন্ট্রি ${e.institution}`, () => deleteCal.mutate(e.id))}
                  </div>
                </div>
              ))}
              {d.calendar.length === 0 && <p className="text-[var(--dim)]">ক্যালেন্ডারে এখনো কোনো এন্ট্রি নেই।</p>}
            </div>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">{noticeForm.id ? "নোটিশ এডিট করুন" : "নতুন নোটিশ দিন"}</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">ক্যালেন্ডারের বেল আইকনে ছাত্ররা এই নোটিশ দেখবে।</p>
              <div className="mt-3 grid gap-3">
                <div>
                  <label htmlFor="notice-title" className={labelCls}>নোটিশের শিরোনাম</label>
                  <input {...FIELDS.upsertNotice.notice.title} id="notice-title" aria-label="নোটিশের শিরোনাম" className={inputCls}
                    value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="notice-body" className={labelCls}>বিস্তারিত</label>
                  <textarea {...FIELDS.upsertNotice.notice.body} id="notice-body" aria-label="নোটিশের বিস্তারিত" className={inputCls} rows={3}
                    value={noticeForm.body} onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={noticeForm.active}
                    onChange={(e) => setNoticeForm({ ...noticeForm, active: e.target.checked })} />
                  চালু আছে (ছাত্ররা দেখবে)
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={saveNotice.isPending}
                  onClick={() => {
                    if (!noticeForm.title.trim()) { setError("নোটিশের শিরোনাম দিন।"); return; }
                    setError(""); saveNotice.mutate();
                  }}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {noticeForm.id ? "নোটিশ আপডেট করুন" : "নোটিশ প্রকাশ করুন"}
                </button>
                {noticeForm.id > 0 && (
                  <button type="button" onClick={() => setNoticeForm(emptyNoticeForm)}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন নোটিশ</button>
                )}
              </div>
            </Card>
            <div className="space-y-2">
              {d.notices.map((n) => (
                <div key={n.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-bold">{n.title}
                    {n.isSample && <span className="ml-2"><SampleBadge /></span>}
                    {!n.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}</p>
                  {n.body && <p className="mt-1 text-sm text-[var(--dim)]">{n.body}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`নোটিশ এডিট: ${n.title}`}
                      onClick={() => setNoticeForm({ id: n.id, title: n.title, body: n.body, active: n.active })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    {deleteButton(`notice-${n.id}`, `নোটিশ ${n.title}`, () => deleteNotice.mutate(n.id))}
                  </div>
                </div>
              ))}
              {d.notices.length === 0 && <p className="text-[var(--dim)]">এখনো কোনো নোটিশ নেই।</p>}
            </div>
          </div>
        </div>
      )}

      {section === "groups" && (
        <div className="mt-3 space-y-6">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-bold">{groupForm.id ? "গ্রুপ এডিট করুন" : "নতুন গ্রুপ / সাব-গ্রুপ / ইউনিট বানান"}</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">কাঠামো: গ্রুপ (যেমন এডমিশন মডেল টেস্ট ২০২৬) → সাব-গ্রুপ (Medical/Varsity/Engineering) → ইউনিট (ঢাবি ক, বুয়েট…)</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="group-name" className={labelCls}>নাম</label>
                  <input {...FIELDS.upsertModelGroup.group.name} id="group-name" aria-label="গ্রুপের নাম" className={inputCls}
                    value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="group-kind" className={labelCls}>ধরন</label>
                  <select id="group-kind" aria-label="গ্রুপের ধরন" className={inputCls} value={groupForm.kind}
                    onChange={(e) => setGroupForm({ ...groupForm, kind: e.target.value })}>
                    <option value="group">গ্রুপ</option>
                    <option value="subgroup">সাব-গ্রুপ</option>
                    <option value="unit">ইউনিট</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="group-parent" className={labelCls}>উপরের গ্রুপ (প্যারেন্ট)</label>
                  <select id="group-parent" aria-label="প্যারেন্ট গ্রুপ" className={inputCls} value={groupForm.parentId}
                    onChange={(e) => setGroupForm({ ...groupForm, parentId: e.target.value })}>
                    <option value="">নেই (সবার উপরে)</option>
                    {d.groups.filter((g) => g.id !== groupForm.id).map((g) => (
                      <option key={g.id} value={g.id}>{g.kind === "group" ? "গ্রুপ" : g.kind === "subgroup" ? "সাব-গ্রুপ" : "ইউনিট"}: {g.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="group-category" className={labelCls}>ক্যাটাগরি</label>
                  <select id="group-category" aria-label="ক্যাটাগরি" className={inputCls} value={groupForm.category}
                    onChange={(e) => setGroupForm({ ...groupForm, category: e.target.value })}>
                    <option value="">নেই</option>
                    <option value="Medical">Medical</option>
                    <option value="Varsity">Varsity</option>
                    <option value="Engineering">Engineering</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="group-order" className={labelCls}>ক্রম (ছোট আগে)</label>
                  <input {...FIELDS.upsertModelGroup.group.sortOrder} id="group-order" aria-label="গ্রুপের ক্রম" className={inputCls}
                    value={groupForm.sortOrder} onChange={(e) => setGroupForm({ ...groupForm, sortOrder: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={groupForm.active}
                    onChange={(e) => setGroupForm({ ...groupForm, active: e.target.checked })} />
                  চালু আছে (ছাত্ররা দেখবে)
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={saveGroup.isPending}
                  onClick={() => {
                    if (!groupForm.name.trim()) { setError("গ্রুপের নাম দিন।"); return; }
                    if (groupForm.kind !== "group" && !groupForm.parentId) { setError("সাব-গ্রুপ/ইউনিটের জন্য উপরের গ্রুপ বেছে নিন।"); return; }
                    setError(""); saveGroup.mutate();
                  }}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {groupForm.id ? "গ্রুপ আপডেট করুন" : "গ্রুপ তৈরি করুন"}
                </button>
                {groupForm.id > 0 && (
                  <button type="button" onClick={() => setGroupForm(emptyGroupForm)}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold">নতুন গ্রুপ</button>
                )}
              </div>
            </Card>
            <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1">
              {d.groups.map((g) => (
                <div key={g.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
                  style={{ marginLeft: g.kind === "unit" ? 32 : g.kind === "subgroup" ? 16 : 0 }}>
                  <p className="font-bold">
                    {g.kind === "group" ? "📁 " : g.kind === "subgroup" ? "🗂 " : "🎯 "}{g.name}
                    {g.isSample && <span className="ml-2"><SampleBadge /></span>}
                    {!g.active && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">বন্ধ</span>}
                  </p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {g.kind === "group" ? "গ্রুপ" : g.kind === "subgroup" ? "সাব-গ্রুপ" : "ইউনিট"}
                    {g.category ? ` · ${g.category}` : ""} · {bn(g.examCount)}টি পরীক্ষা যুক্ত
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label={`গ্রুপ এডিট: ${g.name}`}
                      onClick={() => setGroupForm({
                        id: g.id, name: g.name, kind: g.kind,
                        parentId: g.parentId ? String(g.parentId) : "",
                        category: g.category, sortOrder: String(g.sortOrder), active: g.active,
                      })}
                      className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">এডিট</button>
                    {deleteButton(`group-${g.id}`, `গ্রুপ ${g.name}`, () => deleteGroup.mutate(g.id))}
                  </div>
                </div>
              ))}
              {d.groups.length === 0 && <p className="text-[var(--dim)]">এখনো কোনো গ্রুপ নেই।</p>}
            </div>
          </div>

          <Card>
            <h3 className="font-bold">মডেল টেস্টকে গ্রুপ/ইউনিটে যুক্ত করুন ও সময় বসান</h3>
            <p className="mt-1 text-sm text-[var(--dim)]">
              শুরুর সময় অনুযায়ী পরীক্ষা Recent/Upcoming/Past ট্যাবে যাবে; রুটিনেও এই সময় দেখাবে।
              নতুন মডেল টেস্ট বানাতে “পরীক্ষা ব্যবস্থাপনা” ট্যাব ব্যবহার করুন।
            </p>
            <div className="mt-4 space-y-3">
              {d.modelTests.map((m) => {
                const p = placement[m.id] ?? {
                  groupId: m.groupId ? String(m.groupId) : "", unitId: m.unitId ? String(m.unitId) : "",
                  startsAt: m.startsAt, endsAt: m.endsAt,
                };
                const setP = (patch: Partial<typeof p>) => setPlacement({ ...placement, [m.id]: { ...p, ...patch } });
                const units = d.groups.filter((g) => g.kind === "unit" && (!p.groupId || g.parentId === Number(p.groupId)));
                return (
                  <div key={m.id} className="rounded-2xl bg-[var(--surface2)] p-4">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      {m.name} {m.live && <LiveBadge />}
                      <span className="text-sm font-normal text-[var(--dim)]">{m.scheduleLabel}</span>
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <div>
                        <label htmlFor={`place-sub-${m.id}`} className={labelCls}>সাব-গ্রুপ</label>
                        <select id={`place-sub-${m.id}`} aria-label={`${m.name} সাব-গ্রুপ`} className={inputCls} value={p.groupId}
                          onChange={(e) => setP({ groupId: e.target.value, unitId: "" })}>
                          <option value="">নেই</option>
                          {d.groups.filter((g) => g.kind === "subgroup").map((g) => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`place-unit-${m.id}`} className={labelCls}>ইউনিট</label>
                        <select id={`place-unit-${m.id}`} aria-label={`${m.name} ইউনিট`} className={inputCls} value={p.unitId}
                          onChange={(e) => setP({ unitId: e.target.value })}>
                          <option value="">নেই</option>
                          {units.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`place-start-${m.id}`} className={labelCls}>শুরু</label>
                        <input id={`place-start-${m.id}`} aria-label={`${m.name} শুরুর সময়`} type="datetime-local" className={inputCls}
                          value={p.startsAt} onChange={(e) => setP({ startsAt: e.target.value })} />
                      </div>
                      <div>
                        <label htmlFor={`place-end-${m.id}`} className={labelCls}>শেষ</label>
                        <input id={`place-end-${m.id}`} aria-label={`${m.name} শেষের সময়`} type="datetime-local" className={inputCls}
                          value={p.endsAt} onChange={(e) => setP({ endsAt: e.target.value })} />
                      </div>
                      <div className="flex items-end">
                        <button type="button" disabled={savePlacement.isPending}
                          onClick={() => savePlacement.mutate(m)} aria-label={`${m.name} সংরক্ষণ করুন`}
                          className="w-full rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                          সংরক্ষণ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {d.modelTests.length === 0 && <p className="text-[var(--dim)]">এখনো কোনো মডেল টেস্ট নেই।</p>}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

// ================= Video class sector (YouTube-like) =================
type VideoCatalog = ApiResponse<typeof api, "videoCatalog">;
type VcChannel = VideoCatalog["channels"][number];
type VcVideo = VideoCatalog["videos"][number];
type VcPlaylist = VideoCatalog["playlists"][number];
type VcComment = ApiResponse<typeof api, "videoCommentsList">["comments"][number];

function vcTimeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "এইমাত্র";
  if (min < 60) return `${bn(min)} মিনিট আগে`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${bn(hr)} ঘণ্টা আগে`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${bn(day)} দিন আগে`;
  if (day < 30) return `${bn(Math.floor(day / 7))} সপ্তাহ আগে`;
  if (day < 365) return `${bn(Math.floor(day / 30))} মাস আগে`;
  return `${bn(Math.floor(day / 365))} বছর আগে`;
}
function vcViews(n: number): string {
  if (n >= 100000) return `${bn((n / 100000).toFixed(1))} লাখ বার দেখা`;
  if (n >= 1000) return `${bn((n / 1000).toFixed(1))} হাজার বার দেখা`;
  return `${bn(n)} বার দেখা`;
}
function vcDurationBadge(sec: number): string {
  if (!sec) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return bn(`${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`);
}
function vcDateBn(ms: number): string {
  return new Date(ms).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
}

function VcAvatar({ channel, size = 40 }: { channel: VcChannel | undefined; size?: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: size, height: size, background: channel?.color ?? "linear-gradient(135deg,#14532d,#22c55e)",
        fontSize: Math.max(11, size * 0.36),
      }}>
      {channel?.avatarText ?? "নূ"}
    </span>
  );
}

function VcThumb({ video, channel, className = "aspect-video w-full", progressPct = 0 }: {
  video: VcVideo; channel: VcChannel | undefined; className?: string; progressPct?: number;
}) {
  return (
    <span className={`relative block overflow-hidden bg-black ${className}`}>
      {video.thumbnailUrl ? (
        <img src={video.thumbnailUrl.replace("/hqdefault.jpg", "/mqdefault.jpg")} alt="" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-white transition-transform duration-300 group-hover:scale-[1.03]"
          style={{ background: channel?.color ?? "linear-gradient(135deg,#14532d,#22c55e)" }}>
          <span className="text-3xl font-bold drop-shadow" aria-hidden>{channel?.avatarText ?? "নূ"}</span>
          <span className="line-clamp-2 text-xs font-semibold drop-shadow sm:text-sm">{video.chapter || video.subject}</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45" aria-hidden>
            <Play size={18} className="ml-0.5 fill-white" />
          </span>
        </span>
      )}
      {video.durationSec > 0 && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
          {vcDurationBadge(video.durationSec)}
        </span>
      )}

      {progressPct > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/30" aria-hidden>
          <span className="block h-full bg-red-600" style={{ width: `${Math.min(100, progressPct)}%` }} />
        </span>
      )}
    </span>
  );
}

interface VcCardActions {
  onOpen: (video: VcVideo) => void;
  onChannel: (channelId: number) => void;
  onWatchLater: (video: VcVideo) => void;
  onSave: (video: VcVideo) => void;
  onShare: (video: VcVideo) => void;
  onNotInterested: (video: VcVideo) => void;
}

function VcVideoCard({ video, channel, actions, progressPct = 0, inWatchLater = false }: {
  video: VcVideo; channel: VcChannel | undefined; actions: VcCardActions;
  progressPct?: number; inWatchLater?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="group relative min-w-0">
      <button type="button" onClick={() => actions.onOpen(video)}
        aria-label={`ভিডিও দেখুন: ${video.title}`}
        className="block w-full overflow-hidden rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-[var(--accent)]">
        <VcThumb video={video} channel={channel} progressPct={progressPct} />
      </button>
      <div className="flex gap-2.5 pt-2.5">
        <button type="button" onClick={() => channel && actions.onChannel(channel.id)}
          aria-label={`চ্যানেল: ${channel?.name ?? ""}`} className="shrink-0 rounded-full">
          <VcAvatar channel={channel} size={36} />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => actions.onOpen(video)} className="block w-full text-left">
            <span className="line-clamp-2 font-semibold leading-snug">{video.title}</span>
          </button>
          <button type="button" onClick={() => channel && actions.onChannel(channel.id)}
            className="mt-0.5 block text-left text-sm text-[var(--dim)] hover:text-[var(--text)]">
            {channel?.name ?? ""}{video.isSample ? " · নমুনা" : ""}
          </button>
          <p className="text-sm text-[var(--dim)]">{vcViews(video.views)} • {vcTimeAgo(video.createdAt)}</p>
        </div>
        <div className="relative shrink-0">
          <button type="button" aria-label={`আরও অপশন: ${video.title}`} aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)]">
            <MoreVertical size={18} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-2xl">
              {([
                [inWatchLater ? "পরে দেখুন থেকে সরান" : "পরে দেখুন", () => actions.onWatchLater(video)],
                ["প্লেলিস্টে যোগ করুন", () => actions.onSave(video)],
                ["শেয়ার করুন", () => actions.onShare(video)],
                ["আগ্রহ নেই", () => actions.onNotInterested(video)],
              ] as [string, () => void][]).map(([label, fn]) => (
                <button key={label} type="button"
                  onClick={() => { setMenuOpen(false); fn(); }}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover)]">
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function VcHorizontalCard({ video, channel, onOpen, onChannel, progressPct = 0 }: {
  video: VcVideo; channel: VcChannel | undefined;
  onOpen: (video: VcVideo) => void; onChannel?: (channelId: number) => void; progressPct?: number;
}) {
  return (
    <div className="group flex gap-2.5">
      <button type="button" onClick={() => onOpen(video)} aria-label={`ভিডিও দেখুন: ${video.title}`}
        className="w-40 shrink-0 overflow-hidden rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)] sm:w-44">
        <VcThumb video={video} channel={channel} progressPct={progressPct} />
      </button>
      <div className="min-w-0 flex-1 py-0.5">
        <button type="button" onClick={() => onOpen(video)} className="block w-full text-left">
          <span className="line-clamp-2 text-sm font-semibold leading-snug">{video.title}</span>
        </button>
        {onChannel && channel ? (
          <button type="button" onClick={() => onChannel(channel.id)}
            className="mt-1 block text-left text-xs text-[var(--dim)] hover:text-[var(--text)]">
            {channel.name}{video.isSample ? " · নমুনা" : ""}
          </button>
        ) : (
          <p className="mt-1 text-xs text-[var(--dim)]">{channel?.name ?? ""}{video.isSample ? " · নমুনা" : ""}</p>
        )}
        <p className="text-xs text-[var(--dim)]">{vcViews(video.views)} • {vcTimeAgo(video.createdAt)}</p>
      </div>
    </div>
  );
}

function VcSubscribeButton({ token, channel, subscribed, bell, onRequireLogin }: {
  token: string; channel: VcChannel; subscribed: boolean; bell: string;
  onRequireLogin?: () => void;
}) {
  const queryClient = useQueryClient();
  const [bellOpen, setBellOpen] = useState(false);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
  const toggle = useMutation({
    mutationFn: () => api.toggleSubscribe({ token, channelId: channel.id }),
    onSuccess: invalidate,
  });
  const setBell = useMutation({
    mutationFn: (b: "all" | "none") => api.setChannelBell({ token, channelId: channel.id, bell: b }),
    onSuccess: () => { setBellOpen(false); invalidate(); },
  });
  if (!subscribed) {
    return (
      <button type="button" disabled={toggle.isPending}
        onClick={() => (token ? toggle.mutate() : onRequireLogin?.())}
        aria-label={`সাবস্ক্রাইব করুন: ${channel.name}`}
        className="rounded-full bg-[var(--text)] px-4 py-2 text-sm font-bold text-[var(--bg)] disabled:opacity-60">
        সাবস্ক্রাইব
      </button>
    );
  }
  return (
    <span className="relative inline-flex items-center gap-1">
      <button type="button" disabled={toggle.isPending} onClick={() => toggle.mutate()}
        aria-label={`আনসাবস্ক্রাইব করুন: ${channel.name}`}
        className="rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold disabled:opacity-60">
        সাবস্ক্রাইব করা আছে
      </button>
      <button type="button" aria-label="নোটিফিকেশন সেটিংস" aria-expanded={bellOpen}
        onClick={() => setBellOpen(!bellOpen)}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface2)]">
        {bell === "none" ? <BellOff size={17} /> : <BellRing size={17} />}
      </button>
      {bellOpen && (
        <span className="absolute right-0 top-11 z-30 block w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-2xl">
          <button type="button" onClick={() => setBell.mutate("all")}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-[var(--hover)]">
            <BellRing size={16} /> সব নতুন ভিডিওর খবর {bell !== "none" && <Check size={15} className="ml-auto" />}
          </button>
          <button type="button" onClick={() => setBell.mutate("none")}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-[var(--hover)]">
            <BellOff size={16} /> কোনো খবর নয় {bell === "none" && <Check size={15} className="ml-auto" />}
          </button>
        </span>
      )}
    </span>
  );
}

// ---- Player: thumbnail facade -> plain YouTube iframe embed.
// Deliberately NO custom overlay and NO IFrame-API layer: the old overlay
// (pointer-events-none iframe + click layer + API handshake) left a black,
// silent player in the sandboxed shell. Now the click lands on the facade,
// then YouTube's own embed loads with its native controls, untouched.
// The "চলছে না?" help lives in the watch page's SIDE column (never over
// the player), so YouTube's own settings stay fully clickable and the
// video keeps playing while help is open. State is lifted via props.
function ytIdOf(value: string): string {
  const v = (value ?? "").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  const m = v.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? "";
}

function NoorPlayer({ youtubeId, title, poster = "", startSec = 0, mini = false,
  onProgress, onExpand, onClose,
  host: hostProp, reloadNonce: reloadProp, started: startedProp, onPlayerState }: {
  youtubeId: string; title: string; poster?: string; startSec?: number; mini?: boolean;
  related?: VcVideo[]; channelOf?: (id: number) => VcChannel | undefined;
  autoplayNext?: boolean; hasNext?: boolean; onNext?: () => void;
  onOpenRelated?: (video: VcVideo) => void;
  onProgress?: (positionSec: number, durationSec: number) => void;
  onExpand?: () => void; onClose?: () => void;
  host?: "www" | "nocookie"; reloadNonce?: number; started?: boolean;
  onPlayerState?: (s: { iframeLoaded: boolean; loadTimedOut: boolean; started: boolean }) => void;
}) {
  const vid = ytIdOf(youtubeId);
  const [startedInner, setStartedInner] = useState(mini);
  const started = startedProp ?? startedInner;
  const setStarted = (v: boolean) => { setStartedInner(v); };
  const [reloadInner] = useState(0);
  const reloadNonce = reloadProp ?? reloadInner;
  const [hostInner] = useState<"www" | "nocookie">("www");
  const host = hostProp ?? hostInner;
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const stateRef = useRef(onPlayerState);
  stateRef.current = onPlayerState;
  useEffect(() => {
    stateRef.current?.({ iframeLoaded, loadTimedOut, started });
  }, [iframeLoaded, loadTimedOut, started]);
  const startedAtRef = useRef(0);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  useEffect(() => { setStartedInner(mini); }, [vid, mini]);
  // Diagnostic: if the embed iframe never fires its load event, something
  // (network, embedding disabled, or the host app/browser blocking YouTube
  // embeds) is stopping it — say so honestly instead of spinning forever.
  useEffect(() => {
    if (!started || !vid) return;
    setIframeLoaded(false);
    setLoadTimedOut(false);
    const t = window.setTimeout(() => setLoadTimedOut(true), 12000);
    return () => window.clearTimeout(t);
  }, [started, vid, host, reloadNonce]);

  // Watch-time tracking without the IFrame API: while the embed is mounted,
  // report elapsed position every 10s (resume point + report card). Seeks
  // inside YouTube's controls can't be observed, so this is an honest
  // approximation of time spent watching, capped by the caller.
  useEffect(() => {
    if (!started || !vid) return;
    startedAtRef.current = Date.now();
    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      progressRef.current?.(Math.floor(startSec) + elapsed, 0);
    };
    const t = window.setInterval(tick, 10000);
    return () => { window.clearInterval(t); tick(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, vid, reloadNonce]);

  const embedSrc = vid
    ? `https://${host === "nocookie" ? "www.youtube-nocookie.com" : "www.youtube.com"}/embed/${vid}?autoplay=1&rel=0&playsinline=1&modestbranding=1`
      + `&start=${Math.max(0, Math.floor(startSec))}${mini ? "&mute=1" : ""}`
    : "";

  return (
    <div role="region" aria-label={`ভিডিও প্লেয়ার: ${title}`}
      className={`relative aspect-video w-full select-none overflow-hidden bg-black text-white ${mini ? "rounded-xl" : "rounded-none sm:rounded-xl"}`}>
      {!vid ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <p className="font-bold">ভিডিও লিংকটি ঠিক নেই।</p>
          <p className="max-w-md text-sm text-white/80">
            অ্যাডমিন: Noor Studio-তে সঠিক YouTube লিংক (watch / youtu.be / shorts / live) বসান।
          </p>
        </div>
      ) : !started ? (
        <button type="button" aria-label={`ভিডিও চালান: ${title}`}
          onClick={() => setStarted(true)}
          className="group absolute inset-0 block h-full w-full text-left">
          <img src={poster || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`} alt=""
            className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" aria-hidden />
          <span className="absolute inset-x-0 top-0 truncate p-3 text-sm font-semibold drop-shadow sm:p-4" aria-hidden>
            {title}
          </span>
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
            <span className="flex h-12 w-[68px] items-center justify-center rounded-xl bg-[#ff0033] shadow-2xl transition-transform group-hover:scale-105">
              <Play size={26} className="ml-0.5 fill-white text-white" />
            </span>
          </span>
          <span className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-0.5 text-xs font-semibold sm:bottom-4 sm:left-4" aria-hidden>
            ভিডিও চালাতে ক্লিক করুন
          </span>
        </button>
      ) : (
        <>
          <iframe key={`${vid}-${host}-${reloadNonce}`} title={title} src={embedSrc}
            className="absolute inset-0 h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setIframeLoaded(true)} />
        </>
      )}
      {mini && (
        <div className="absolute right-1.5 top-1.5 z-10 flex gap-1">
          <button type="button" aria-label="বড় করে দেখুন" onClick={onExpand}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70">
            <Maximize size={15} />
          </button>
          <button type="button" aria-label="মিনিপ্লেয়ার বন্ধ করুন" onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function VcSaveModal({ token, video, catalog, onClose, toast }: {
  token: string; video: VcVideo; catalog: VideoCatalog; onClose: () => void;
  toast: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
  const inWatchLater = catalog.my.watchLaterIds.includes(video.id);
  const toggleLater = useMutation({
    mutationFn: () => api.toggleWatchLater({ token, videoId: video.id }),
    onSuccess: (r) => { invalidate(); toast(r.saved ? "পরে দেখুন-এ যোগ হয়েছে" : "পরে দেখুন থেকে সরানো হয়েছে"); },
    onError: (e) => setError(errMsg(e)),
  });
  const setItem = useMutation({
    mutationFn: (args: { playlistId: number; add: boolean }) =>
      api.setPlaylistItem({ token, playlistId: args.playlistId, videoId: video.id, add: args.add }),
    onSuccess: (_r, args) => { invalidate(); toast(args.add ? "প্লেলিস্টে যোগ হয়েছে" : "প্লেলিস্ট থেকে সরানো হয়েছে"); },
    onError: (e) => setError(errMsg(e)),
  });
  const create = useMutation({
    mutationFn: async () => {
      const r = await api.upsertMyPlaylist({ token, title: newTitle.trim(), description: "", visibility: "private" });
      await api.setPlaylistItem({ token, playlistId: r.id, videoId: video.id, add: true });
      return r;
    },
    onSuccess: () => { setNewTitle(""); invalidate(); toast("নতুন প্লেলিস্ট তৈরি হয়ে ভিডিও যোগ হয়েছে"); },
    onError: (e) => setError(errMsg(e)),
  });
  const myPlaylists = catalog.playlists.filter((p) => p.ownerId !== null);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label="ভিডিও সেভ করুন">
      <div className="max-h-[86vh] w-full max-w-sm overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl">
        <div className="flex items-center gap-2">
          <h3 className="font-bold">সেভ করুন</h3>
          <button type="button" aria-label="বন্ধ করুন" onClick={onClose}
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--hover)]">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{video.title}</p>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-[var(--hover)]">
          <input type="checkbox" aria-label="পরে দেখুন-এ সেভ করুন" checked={inWatchLater} disabled={toggleLater.isPending}
            onChange={() => toggleLater.mutate()} className="h-5 w-5 accent-[var(--accent)]" />
          <span className="font-medium">পরে দেখুন</span>
          <Clock size={17} className="ml-auto text-[var(--dim)]" />
        </label>
        {myPlaylists.map((p) => {
          const inside = p.videoIds.includes(video.id);
          return (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-[var(--hover)]">
              <input type="checkbox" aria-label={`${p.title} প্লেলিস্টে সেভ করুন`} checked={inside} disabled={setItem.isPending}
                onChange={() => setItem.mutate({ playlistId: p.id, add: !inside })}
                className="h-5 w-5 accent-[var(--accent)]" />
              <span className="min-w-0 flex-1 truncate font-medium">{p.title}</span>
              <span className="text-xs text-[var(--dim)]">{p.visibility === "private" ? "ব্যক্তিগত" : "সবার জন্য"}</span>
            </label>
          );
        })}
        <form className="mt-4 border-t border-[var(--border)] pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) { setError("প্লেলিস্টের নাম দিন।"); return; }
            setError(""); create.mutate();
          }}>
          <label htmlFor="vc-new-playlist" className={labelCls}>নতুন প্লেলিস্ট বানান</label>
          <div className="flex gap-2">
            <input {...FIELDS.upsertMyPlaylist.title} id="vc-new-playlist" aria-label="নতুন প্লেলিস্টের নাম" className={inputCls}
              placeholder="যেমন: পরীক্ষার আগের রিভিশন" value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)} />
            <button type="submit" disabled={create.isPending}
              className="shrink-0 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)] disabled:opacity-60">
              তৈরি
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function VcCommentItem({ token, videoId, comment, replies, isAdmin, onChanged, toast }: {
  token: string; videoId: number; comment: VcComment; replies: VcComment[]; isAdmin: boolean;
  onChanged: () => void; toast: (msg: string) => void;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.body);
  const [showReplies, setShowReplies] = useState(false);
  const [error, setError] = useState("");
  const react = useMutation({
    mutationFn: (value: number) => api.reactVideoComment({ token, commentId: comment.id, value }),
    onSuccess: onChanged, onError: (e) => setError(errMsg(e)),
  });
  const reply = useMutation({
    mutationFn: () => api.addClassVideoComment({
      token, videoId, parentId: comment.id, body: replyText.trim(),
    }),
    onSuccess: () => { setReplyText(""); setReplyOpen(false); setShowReplies(true); onChanged(); },
    onError: (e) => setError(errMsg(e)),
  });
  const edit = useMutation({
    mutationFn: () => api.editVideoComment({ token, id: comment.id, body: editText.trim() }),
    onSuccess: () => { setEditing(false); onChanged(); },
    onError: (e) => setError(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.deleteVideoComment({ token, id: comment.id }),
    onSuccess: () => { toast("মন্তব্য মুছে ফেলা হয়েছে"); onChanged(); },
    onError: (e) => setError(errMsg(e)),
  });
  const moderate = useMutation({
    mutationFn: (action: "pin" | "unpin" | "hide") => api.moderateComment({ token, id: comment.id, action }),
    onSuccess: onChanged, onError: (e) => setError(errMsg(e)),
  });
  const isReply = comment.parentId !== null;
  return (
    <div className={isReply ? "" : "border-b border-[var(--border)]/60 pb-4"}>
      <div className="flex gap-3">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">
          {comment.authorName.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-semibold">@{comment.authorName}</span>
            {comment.isAdmin && (
              <span className="ml-1.5 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--on-accent)]">নূর এডুকেশন</span>
            )}
            <span className="ml-2 text-xs text-[var(--dim)]">{vcTimeAgo(comment.createdAt)}</span>
            {comment.pinned && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--dim)]">
                <Pin size={12} /> পিন করা মন্তব্য
              </span>
            )}
          </p>
          {editing ? (
            <form onSubmit={(e) => { e.preventDefault(); if (!editText.trim()) { setError("মন্তব্য খালি রাখা যাবে না।"); return; } setError(""); edit.mutate(); }} className="mt-2">
              <label className="sr-only" htmlFor={`vc-edit-${comment.id}`}>মন্তব্য এডিট করুন</label>
              <textarea {...FIELDS.editVideoComment.body} id={`vc-edit-${comment.id}`} className={inputCls} rows={2}
                value={editText} onChange={(e) => setEditText(e.target.value)} />
              <div className="mt-2 flex gap-2">
                <button type="submit" disabled={edit.isPending}
                  className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">সেভ</button>
                <button type="button" onClick={() => setEditing(false)}
                  className="rounded-full px-4 py-1.5 text-sm font-medium hover:bg-[var(--hover)]">বাতিল</button>
              </div>
            </form>
          ) : (
            <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed">{comment.body}</p>
          )}
          {error && <p role="alert" className="mt-1 text-sm text-red-300">{error}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-sm text-[var(--dim)]">
            <button type="button" aria-label={`মন্তব্যে লাইক (${bn(comment.likes)})`}
              aria-pressed={comment.myReaction === 1} onClick={() => { if (token) react.mutate(1); }}
              className={`flex items-center gap-1 rounded-full px-2 py-1 hover:bg-[var(--hover)] ${comment.myReaction === 1 ? "font-bold text-[var(--accent)]" : ""}`}>
              <ThumbsUp size={15} className={comment.myReaction === 1 ? "fill-current" : ""} /> {bn(comment.likes)}
            </button>
            <button type="button" aria-label="মন্তব্যে ডিসলাইক" aria-pressed={comment.myReaction === -1}
              onClick={() => { if (token) react.mutate(-1); }}
              className={`flex items-center gap-1 rounded-full px-2 py-1 hover:bg-[var(--hover)] ${comment.myReaction === -1 ? "font-bold text-red-400" : ""}`}>
              <ThumbsDown size={15} className={comment.myReaction === -1 ? "fill-current" : ""} />
            </button>
            {!isReply && (
              <button type="button" onClick={() => setReplyOpen(!replyOpen)}
                className="rounded-full px-2.5 py-1 font-semibold hover:bg-[var(--hover)]">
                উত্তর দিন
              </button>
            )}
            {comment.isMine && !editing && (
              <>
                <button type="button" onClick={() => { setEditText(comment.body); setEditing(true); }}
                  className="rounded-full px-2.5 py-1 font-semibold hover:bg-[var(--hover)]">এডিট</button>
                <button type="button" onClick={() => remove.mutate()}
                  className="rounded-full px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/10">মুছুন</button>
              </>
            )}
            {isAdmin && !comment.isMine && (
              <>
                <button type="button" onClick={() => moderate.mutate(comment.pinned ? "unpin" : "pin")}
                  className="rounded-full px-2.5 py-1 font-semibold hover:bg-[var(--hover)]">
                  {comment.pinned ? "পিন সরান" : "পিন করুন"}
                </button>
                <button type="button" onClick={() => moderate.mutate("hide")}
                  className="rounded-full px-2.5 py-1 font-semibold hover:bg-[var(--hover)]">লুকান</button>
                <button type="button" onClick={() => remove.mutate()}
                  className="rounded-full px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/10">মুছুন</button>
              </>
            )}
          </div>
          {replyOpen && (
            <form className="mt-2" onSubmit={(e) => {
              e.preventDefault();
              if (!replyText.trim()) { setError("উত্তর লিখুন।"); return; }
              reply.mutate();
            }}>
              <label className="sr-only" htmlFor={`vc-reply-${comment.id}`}>উত্তর লিখুন</label>
              <input {...FIELDS.addClassVideoComment.body} id={`vc-reply-${comment.id}`} aria-label="উত্তর লিখুন" className={inputCls}
                placeholder="উত্তর লিখুন…" value={replyText} onChange={(e) => setReplyText(e.target.value)} />
              <div className="mt-2 flex gap-2">
                <button type="submit" disabled={reply.isPending}
                  className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)]">উত্তর পাঠান</button>
                <button type="button" onClick={() => setReplyOpen(false)}
                  className="rounded-full px-4 py-1.5 text-sm font-medium hover:bg-[var(--hover)]">বাতিল</button>
              </div>
            </form>
          )}
          {replies.length > 0 && (
            <div className="mt-2">
              <button type="button" onClick={() => setShowReplies(!showReplies)} aria-expanded={showReplies}
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold text-[var(--accent)] hover:bg-[var(--hover)]">
                {showReplies ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                {bn(replies.length)}টি উত্তর
              </button>
              {showReplies && (
                <div className="mt-3 space-y-4">
                  {replies.map((r) => (
                    <VcCommentItem key={r.id} token={token} videoId={videoId} comment={r} replies={[]}
                      isAdmin={isAdmin} onChanged={onChanged} toast={toast} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function VcComments({ token, video, user, toast, onRequireLogin }: {
  token: string; video: VcVideo; user: User | null; toast: (msg: string) => void;
  onRequireLogin?: () => void;
}) {
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<"top" | "new">("top");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const q = useQuery({
    queryKey: ["videoComments", video.id, sort],
    queryFn: () => api.videoCommentsList({ token, videoId: video.id, sort }),
  });
  const onChanged = () => {
    queryClient.invalidateQueries({ queryKey: ["videoComments", video.id] });
    queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
  };
  const add = useMutation({
    mutationFn: () => api.addClassVideoComment({ token, videoId: video.id, parentId: null, body: text.trim() }),
    onSuccess: () => { setText(""); onChanged(); },
    onError: (e) => setError(errMsg(e)),
  });
  const comments = q.data?.comments ?? [];
  const topLevel = comments.filter((c) => c.parentId === null);
  const repliesOf = (id: number) => comments.filter((c) => c.parentId === id)
    .sort((a, b) => a.createdAt - b.createdAt);
  return (
    <section aria-label="মন্তব্য" className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-bold">{bn(comments.length)}টি মন্তব্য</h3>
        <div className="flex gap-1" role="group" aria-label="মন্তব্য সাজান">
          {([["top", "সেরা মন্তব্য"], ["new", "নতুন আগে"]] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={sort === v} onClick={() => setSort(v)}
              className={`rounded-full px-3 py-1 text-sm font-medium ${sort === v ? "bg-[var(--text)] font-bold text-[var(--bg)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {!user ? (
        <button type="button" onClick={onRequireLogin}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-[var(--surface)] p-4 text-left hover:bg-[var(--hover)]">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">?</span>
          <span>
            <span className="block font-bold">মন্তব্য করতে সাইন ইন করুন</span>
            <span className="block text-sm text-[var(--dim)]">Gmail/ইমেইল বা ফোন নম্বর ও পাসওয়ার্ড দিয়েই অ্যাকাউন্ট খোলা যায়।</span>
          </span>
        </button>
      ) : (
      <form className="mt-4 flex gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) { setError("মন্তব্য লিখুন।"); return; }
        setError(""); add.mutate();
      }}>
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-bold text-[var(--on-accent)]">
          {user.name.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="vc-comment-input">মন্তব্য যোগ করুন</label>
          <input {...FIELDS.addClassVideoComment.body} id="vc-comment-input" aria-label="মন্তব্য যোগ করুন"
            className="w-full border-b border-[var(--border)] bg-transparent py-2 outline-none focus:border-[var(--accent)]"
            placeholder="মন্তব্য যোগ করুন…" value={text} onChange={(e) => setText(e.target.value)} />
          {error && <p role="alert" className="mt-1 text-sm text-red-300">{error}</p>}
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setText("")}
              className="rounded-full px-4 py-1.5 text-sm font-medium hover:bg-[var(--hover)]">বাতিল</button>
            <button type="submit" disabled={add.isPending}
              className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-60">
              মন্তব্য করুন
            </button>
          </div>
        </div>
      </form>
      )}
      {q.isPending ? (
        <p className="py-8 text-center text-[var(--dim)]">মন্তব্য লোড হচ্ছে…</p>
      ) : topLevel.length === 0 ? (
        <p className="py-8 text-center text-[var(--dim)]">এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!</p>
      ) : (
        <div className="mt-4 space-y-4">
          {topLevel.map((c) => (
            <VcCommentItem key={c.id} token={token} videoId={video.id} comment={c} replies={repliesOf(c.id)}
              isAdmin={user?.role === "admin"} onChanged={onChanged} toast={toast} />
          ))}
        </div>
      )}
    </section>
  );
}

function linkifyText(text: string): React.ReactNode[] {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer"
        className="break-all font-medium text-sky-400 underline underline-offset-2">
        {part}
      </a>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function VcWatch({ token, user, video, catalog, playlist, queueIds, autoplay, setAutoplay,
  channelOf, actions, onOpenVideo, onOpenPlaylist, goPractice, goPremium, onMini, toast, onRequireLogin }: {
  token: string; user: User | null; video: VcVideo; catalog: VideoCatalog;
  onRequireLogin?: () => void;
  playlist: VcPlaylist | null; queueIds: number[]; autoplay: boolean;
  setAutoplay: (v: boolean) => void;
  channelOf: (id: number) => VcChannel | undefined;
  actions: VcCardActions;
  onOpenVideo: (video: VcVideo, playlistId?: number | null) => void;
  onOpenPlaylist: (playlistId: number) => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  goPremium: () => void;
  onMini: (video: VcVideo) => void;
  toast: (msg: string) => void;
}) {
  const practiceFacets = useQuery({
    queryKey: ["questions", token, "vcPractice", video.subject],
    queryFn: () => api.listQuestions({ token, ...EMPTY_FILTERS, subject: video.subject, kind: "mcq", limit: 1 }),
    enabled: Boolean(video.subject) && Boolean(token),
  });
  const practiceCount = (() => {
    const taxonomy = practiceFacets.data?.facets.taxonomy ?? [];
    const chapterHit = taxonomy.some((t) => t.chapter === video.chapter);
    const topicHit = !chapterHit && taxonomy.some((t) => t.topic === video.chapter);
    return taxonomy
      .filter((t) => chapterHit ? t.chapter === video.chapter : topicHit ? t.topic === video.chapter : true)
      .reduce((sum, t) => sum + t.count, 0);
  })();
  const queryClient = useQueryClient();
  const channel = channelOf(video.channelId);
  const [descOpen, setDescOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  // "চলছে না?" help state — panel renders in the side column, never over
  // the player, so YouTube settings stay clickable and playback continues.
  const [helpOpen, setHelpOpen] = useState(false);
  const [playerHost, setPlayerHost] = useState<"www" | "nocookie">("www");
  const [playerReload, setPlayerReload] = useState(0);
  const [playerStarted, setPlayerStarted] = useState(false);
  const [playerState, setPlayerState] = useState({ iframeLoaded: false, loadTimedOut: false, started: false });
  const [views, setViews] = useState(video.views);
  const historyEntry = catalog.my.history.find((h) => h.videoId === video.id);
  const startSec = historyEntry && historyEntry.durationSec > 0
    && historyEntry.positionSec < historyEntry.durationSec - 10
    ? historyEntry.positionSec : 0;
  const myReaction = catalog.my.reactions.find((r) => r.videoId === video.id)?.value ?? 0;
  const sub = catalog.my.subscriptions.find((s) => s.channelId === video.channelId);
  // Completely free platform: no Premium lock on any class.
  const locked = false;

  const record = useMutation({
    mutationFn: () => api.recordWatch({ token, videoId: video.id }),
    onSuccess: (r) => {
      setViews(r.views);
      queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
    },
  });
  useEffect(() => { if (token) record.mutate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [video.id]);
  const lastPosRef = useRef<number | null>(null);
  const saveProgress = (positionSec: number, _durationSec: number) => {
    if (!token) return;
    void api.saveWatchProgress({
      token, videoId: video.id, positionSec,
      durationSec: video.durationSec || _durationSec,
    }).catch(() => undefined);
    // Watch-time tracking for the report card: count only real played
    // intervals (progress ticks arrive ~every 10s of playback); seeks
    // produce out-of-range deltas and are ignored.
    const last = lastPosRef.current;
    lastPosRef.current = positionSec;
    if (last != null) {
      const delta = positionSec - last;
      if (delta > 0 && delta <= 30) {
        void api.trackStudy({
          token, kind: "video", refId: video.id,
          label: video.title, subject: video.subject,
          seconds: Math.round(delta), dayKey: todayKey(),
        }).catch(() => undefined);
      }
    }
  };
  const react = useMutation({
    mutationFn: (value: number) => api.reactVideo({ token, videoId: video.id, value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["videoCatalog"] }),
    onError: (e) => toast(errMsg(e)),
  });

  const queue = queueIds
    .map((id) => catalog.videos.find((v) => v.id === id))
    .filter((v): v is VcVideo => Boolean(v));
  const queueIndex = queue.findIndex((v) => v.id === video.id);
  const nextInQueue = queueIndex >= 0 ? queue[queueIndex + 1] : undefined;
  const relatedAll = catalog.videos.filter((v) => v.id !== video.id);
  const related = [
    ...relatedAll.filter((v) => v.chapter && v.chapter === video.chapter),
    ...relatedAll.filter((v) => v.channelId === video.channelId && v.chapter !== video.chapter),
    ...relatedAll.filter((v) => v.subject === video.subject && v.channelId !== video.channelId),
    ...[...relatedAll].sort((a, b) => b.views - a.views),
  ].filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i).slice(0, 15);
  const nextVideo = nextInQueue ?? related[0];
  const channelPlaylists = catalog.playlists.filter((p) => p.channelId === video.channelId);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_402px]">
      <div className="min-w-0">
        {locked ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
            <VcThumb video={video} channel={channel} className="absolute inset-0 h-full w-full opacity-40" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500 text-black">
                <Lock size={26} />
              </span>
              <p className="text-lg font-bold">Premium ক্লাস</p>
              <p className="max-w-sm text-sm text-white/80">এই ক্লাসটি Premium ছাত্রদের জন্য। Premium নিলে সব ক্লাস, প্রশ্নব্যাংক ও মডেল টেস্ট খুলে যাবে।</p>
              <button type="button" onClick={goPremium}
                className="mt-1 rounded-full bg-amber-500 px-6 py-2.5 font-bold text-black">
                Premium দেখুন
              </button>
            </div>
          </div>
        ) : (
          <NoorPlayer key={video.id} youtubeId={video.youtubeId} title={video.title}
            poster={video.thumbnailUrl}
            startSec={startSec}
            host={playerHost} reloadNonce={playerReload}
            started={playerStarted || undefined}
            onPlayerState={setPlayerState}
            onProgress={saveProgress} />
        )}
        <h2 className="mt-3 text-[16px] font-medium leading-snug sm:text-[20px]">{video.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => channel && actions.onChannel(channel.id)}
            aria-label={`চ্যানেল: ${channel?.name ?? ""}`} className="flex items-center gap-2.5 text-left">
            <VcAvatar channel={channel} size={40} />
            <span className="leading-tight">
              <span className="block font-bold">{channel?.name ?? ""}{video.isSample ? " · নমুনা" : ""}</span>
              <span className="block text-xs text-[var(--dim)]">{bn(channel?.subscribers ?? 0)} সাবস্ক্রাইবার</span>
            </span>
          </button>
          {channel && (user ? (
            <VcSubscribeButton token={token} channel={channel} onRequireLogin={onRequireLogin}
              subscribed={Boolean(sub)} bell={sub?.bell ?? "all"} />
          ) : (
            <button type="button" onClick={onRequireLogin}
              aria-label={`সাবস্ক্রাইব করতে সাইন ইন করুন: ${channel.name}`}
              className="rounded-full bg-[var(--text)] px-4 py-2 text-sm font-bold text-[var(--bg)]">
              সাবস্ক্রাইব
            </button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="flex items-center overflow-hidden rounded-full bg-[var(--surface2)]">
              <button type="button" aria-label={`লাইক (${bn(video.likes)})`} aria-pressed={myReaction === 1}
                onClick={() => (user ? react.mutate(1) : onRequireLogin?.())}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold hover:bg-[var(--active)] ${myReaction === 1 ? "text-[var(--accent)]" : ""}`}>
                <ThumbsUp size={17} className={myReaction === 1 ? "fill-current" : ""} /> {bn(video.likes)}
              </button>
              <span className="h-5 w-px bg-[var(--border)]" aria-hidden />
              <button type="button" aria-label="ডিসলাইক" aria-pressed={myReaction === -1}
                onClick={() => (user ? react.mutate(-1) : onRequireLogin?.())}
                className={`px-3 py-2 hover:bg-[var(--active)] ${myReaction === -1 ? "text-red-400" : ""}`}>
                <ThumbsDown size={17} className={myReaction === -1 ? "fill-current" : ""} />
              </button>
            </span>
            <button type="button" onClick={() => actions.onShare(video)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--active)]">
              <Share2 size={16} /> শেয়ার
            </button>
            <button type="button" onClick={() => (user ? setSaveOpen(true) : onRequireLogin?.())}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--active)]">
              <Bookmark size={16} /> সেভ
            </button>
            <button type="button" onClick={() => onMini(video)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--active)]">
              <MonitorPlay size={16} /> মিনিপ্লেয়ার
            </button>
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-[var(--surface)] p-3.5 text-sm">
          <p className="font-semibold">
            {vcViews(views)} • {vcDateBn(video.createdAt)}
            {video.chapter && <span className="text-[var(--dim)]"> • {video.subject} · {video.chapter}</span>}
          </p>
          <p className={`mt-1.5 whitespace-pre-wrap leading-relaxed ${descOpen ? "" : "line-clamp-2"}`}>
            {linkifyText(video.description || "এই ক্লাসের বিবরণ এখনো দেওয়া হয়নি।")}
          </p>
          {descOpen && (
            <div className="mt-2 space-y-2">
              {video.tags.length > 0 && (
                <p className="flex flex-wrap gap-1.5">
                  {video.tags.map((t) => (
                    <span key={t} className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-xs font-medium">#{t}</span>
                  ))}
                </p>
              )}
              <p className="text-xs text-[var(--dim)]">ভিডিও সোর্স: YouTube · নূর এডুকেশনের প্লেয়ারে চলছে</p>
            </div>
          )}
          <button type="button" onClick={() => setDescOpen(!descOpen)} aria-expanded={descOpen}
            className="mt-1 font-bold hover:text-[var(--accent)]">
            {descOpen ? "কম দেখুন" : "আরও দেখুন"}
          </button>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button"
              onClick={() => {
                const taxonomy = practiceFacets.data?.facets.taxonomy ?? [];
                const chapterHit = taxonomy.some((t) => t.chapter === video.chapter);
                const topicHit = !chapterHit && taxonomy.some((t) => t.topic === video.chapter);
                const count = taxonomy
                  .filter((t) => chapterHit ? t.chapter === video.chapter : topicHit ? t.topic === video.chapter : true)
                  .reduce((sum, t) => sum + t.count, 0);
                goPractice(
                  {
                    subject: video.subject,
                    chapter: chapterHit ? video.chapter : "",
                    topic: topicHit ? video.chapter : "",
                  },
                  `${video.subject}${video.chapter ? ` · ${video.chapter}` : ""} — প্রশ্ন প্র্যাকটিস${count ? ` (${bn(count)}টি প্রশ্ন)` : ""}`,
                );
              }}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
              এই অধ্যায়ের প্রশ্ন প্র্যাকটিস করো
              {practiceCount > 0 ? ` (${bn(practiceCount)}টি)` : ""}
            </button>
            {channelPlaylists.map((p) => (
              <button key={p.id} type="button" onClick={() => onOpenPlaylist(p.id)}
                className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2.5 font-semibold hover:border-[var(--accent)]">
                <ListVideo size={16} /> {p.title}
              </button>
            ))}
          </div>
        </div>

        <VcComments token={token} video={video} user={user} toast={toast} onRequireLogin={onRequireLogin} />
      </div>

      <aside className="min-w-0" aria-label="সম্পর্কিত ভিডিও">
        <div className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <button type="button" aria-expanded={helpOpen}
            aria-label="ভিডিও চলছে না, সাহায্য দেখুন"
            onClick={() => setHelpOpen(!helpOpen)}
            className="flex w-full items-center gap-2 text-left font-bold">
            <span aria-hidden>🛠️</span> ভিডিও চলছে না?
            <span className="ml-auto text-sm text-[var(--dim)]">{helpOpen ? "বন্ধ করুন ▲" : "সাহায্য দেখুন ▼"}</span>
          </button>
          {playerState.started && playerState.loadTimedOut && !playerState.iframeLoaded && !helpOpen && (
            <p role="status" className="mt-2 text-sm text-amber-300">
              প্লেয়ার লোড হচ্ছে না — উপরের “সাহায্য দেখুন”-এ চাপ দিয়ে অন্য পদ্ধতিতে চালান।
            </p>
          )}
          {helpOpen && (
            <div className="mt-3" role="region" aria-label="ভিডিও চলছে না — সাহায্য">
              <p className="text-sm text-[var(--dim)]">
                সাহায্য এখানে পাশেই খুলল — ভিডিও বন্ধ হবে না, YouTube-এর নিজের সেটিংসও
                প্লেয়ারের নিচে আগের মতোই কাজ করবে।
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--dim)]">
                <li>ইন্টারনেট সংযোগ ধীর বা বন্ধ — সংযোগ ঠিক করে আবার চেষ্টা করুন।</li>
                <li>ভিডিওটি YouTube-এ প্রাইভেট করা হয়েছে বা মুছে ফেলা হয়েছে।</li>
                <li>ভিডিওর মালিক embed বন্ধ রেখেছেন — নিজের ভিডিও হলে YouTube Studio-তে Public করে “Allow embedding” চালু করুন।</li>
                <li>প্লেয়ার লোড হলেও অটোপ্লে আটকালে প্লেয়ারের মাঝখানের ▶ বাটনে চাপ দিন।</li>
              </ul>
              <p className="mt-3 rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm" role="status">
                যাচাই: ভিডিও ID {ytIdOf(video.youtubeId)} · পদ্ধতি {playerHost === "www" ? "youtube.com" : "youtube-nocookie.com"} ·
                প্লেয়ার লোড {playerState.iframeLoaded ? "হয়েছে ✓" : "এখনো হয়নি ✗"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button"
                  onClick={() => { setPlayerStarted(true); setPlayerReload((n) => n + 1); }}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                  আবার চেষ্টা করুন
                </button>
                <button type="button"
                  onClick={() => { setPlayerStarted(true); setPlayerHost(playerHost === "www" ? "nocookie" : "www"); setPlayerReload((n) => n + 1); }}
                  className="rounded-full bg-[var(--surface2)] px-5 py-2.5 font-bold">
                  অন্য পদ্ধতিতে চালান
                </button>
                <a href={`https://www.youtube.com/watch?v=${ytIdOf(video.youtubeId)}`} target="_blank" rel="noreferrer"
                  className="rounded-full bg-[#ff0033] px-5 py-2.5 font-bold text-white">
                  YouTube-এ খুলুন
                </a>
                {nextVideo && (
                  <button type="button" onClick={() => onOpenVideo(nextVideo, playlist?.id ?? null)}
                    className="rounded-full bg-[var(--surface2)] px-5 py-2.5 font-bold">
                    পরের ভিডিও
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        {playlist && queue.length > 0 && (
          <div className="mb-4 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] p-3.5">
              <button type="button" onClick={() => onOpenPlaylist(playlist.id)}
                className="text-left font-bold leading-snug hover:text-[var(--accent)]">
                {playlist.title}
              </button>
              <p className="mt-0.5 text-xs text-[var(--dim)]">
                {channelOf(playlist.channelId ?? 0)?.name ?? "আমার প্লেলিস্ট"} • {bn(queueIndex + 1)}/{bn(queue.length)}
              </p>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" aria-label="অটোপ্লে: পরের ভিডিও নিজে চলবে" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)}
                  className="h-4.5 w-4.5 accent-[var(--accent)]" />
                অটোপ্লে: পরের ভিডিও নিজে চলবে
              </label>
            </div>
            <ol className="max-h-96 overflow-y-auto py-1">
              {queue.map((v, i) => (
                <li key={v.id}>
                  <button type="button" onClick={() => onOpenVideo(v, playlist.id)}
                    aria-current={v.id === video.id ? "true" : undefined}
                    aria-label={`${bn(i + 1)}. ${v.title}`}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--hover)] ${v.id === video.id ? "bg-[var(--surface2)]" : ""}`}>
                    <span className="w-6 shrink-0 text-center text-sm font-semibold text-[var(--dim)]">
                      {v.id === video.id ? <Play size={14} className="mx-auto fill-[var(--accent)] text-[var(--accent)]" /> : bn(i + 1)}
                    </span>
                    <span className="group block w-24 shrink-0 overflow-hidden rounded-md">
                      <VcThumb video={v} channel={channelOf(v.channelId)} />
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug">{v.title}</span>
                      <span className="text-xs text-[var(--dim)]">{channelOf(v.channelId)?.name ?? ""}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="mb-3 flex items-center gap-2">
          <h3 className="font-bold">এরপর দেখুন</h3>
          {!playlist && (
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--dim)]">
              অটোপ্লে
              <input type="checkbox" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)}
                aria-label="অটোপ্লে চালু বা বন্ধ" className="h-4.5 w-4.5 accent-[var(--accent)]" />
            </label>
          )}
        </div>
        <div className="space-y-3">
          {related.map((v) => (
            <VcHorizontalCard key={v.id} video={v} channel={channelOf(v.channelId)}
              onOpen={(vid) => onOpenVideo(vid, null)} onChannel={actions.onChannel} />
          ))}
          {related.length === 0 && <p className="text-sm text-[var(--dim)]">সম্পর্কিত ভিডিও নেই।</p>}
        </div>
      </aside>
      {saveOpen && (
        <VcSaveModal token={token} video={video} catalog={catalog}
          onClose={() => setSaveOpen(false)} toast={toast} />
      )}
    </div>
  );
}

function VcPlaylistCard({ playlist, catalog, channelOf, onOpen, onPlayAll }: {
  playlist: VcPlaylist; catalog: VideoCatalog;
  channelOf: (id: number) => VcChannel | undefined;
  onOpen: (playlistId: number) => void;
  onPlayAll: (playlist: VcPlaylist) => void;
}) {
  const first = catalog.videos.find((v) => v.id === playlist.videoIds[0]);
  const channel = playlist.channelId ? channelOf(playlist.channelId) : undefined;
  return (
    <div className="group relative min-w-0">
      <button type="button" onClick={() => onOpen(playlist.id)}
        aria-label={`প্লেলিস্ট: ${playlist.title}`}
        className="block w-full text-left focus:outline-none focus:ring-2 focus:ring-[var(--accent)]">
        <span className="relative block">
          <span className="absolute inset-x-2 -top-1.5 h-full rounded-xl bg-[var(--surface2)]" aria-hidden />
          {first ? (
            <VcThumb video={first} channel={channel} className="relative aspect-video w-full rounded-xl" />
          ) : (
            <span className="relative flex aspect-video w-full items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
              <ListVideo size={36} />
            </span>
          )}
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
            <ListVideo size={12} /> {bn(playlist.videoIds.length)}টি ভিডিও
          </span>
          <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/0 font-bold text-white opacity-0 transition group-hover:bg-black/45 group-hover:opacity-100" aria-hidden>
            ▶ সব চালান
          </span>
        </span>
        <span className="mt-2.5 line-clamp-2 block text-[16px] font-medium leading-snug">{playlist.title}</span>
        <span className="mt-0.5 block text-sm text-[var(--dim)]">
          {channel?.name ?? "আমার প্লেলিস্ট"}{playlist.isSample ? " · নমুনা" : ""} • প্লেলিস্ট
        </span>
      </button>
      <button type="button" onClick={() => onPlayAll(playlist)} disabled={playlist.videoIds.length === 0}
        aria-label={`সব চালান: ${playlist.title}`}
        className="mt-1 text-sm font-bold text-[var(--accent)] disabled:opacity-40">
        সব চালান →
      </button>
    </div>
  );
}

function VcChannelPage({ token, channel, catalog, channelOf, actions, onOpenVideo, onOpenPlaylist, onPlayAll, toast, onRequireLogin }: {
  token: string; channel: VcChannel; catalog: VideoCatalog;
  channelOf: (id: number) => VcChannel | undefined;
  actions: VcCardActions;
  onOpenVideo: (video: VcVideo, playlistId?: number | null) => void;
  onOpenPlaylist: (playlistId: number) => void;
  onPlayAll: (playlist: VcPlaylist) => void;
  toast: (msg: string) => void;
  onRequireLogin?: () => void;
}) {
  const [tab, setTab] = useState<"home" | "videos" | "playlists" | "about">("home");
  const [sort, setSort] = useState<"new" | "popular">("new");
  const [query, setQuery] = useState("");
  const sub = catalog.my.subscriptions.find((s) => s.channelId === channel.id);
  const channelVideos = catalog.videos.filter((v) => v.channelId === channel.id);
  const sorted = [...channelVideos].sort((a, b) =>
    sort === "popular" ? b.views - a.views : b.createdAt - a.createdAt);
  const searched = query.trim()
    ? sorted.filter((v) => (v.title + v.chapter + v.tags.join(" ")).toLowerCase().includes(query.trim().toLowerCase()))
    : sorted;
  const playlists = catalog.playlists.filter((p) => p.channelId === channel.id);
  const featured = [...channelVideos].sort((a, b) => b.views - a.views || b.createdAt - a.createdAt)[0];
  const progressOf = (v: VcVideo) => {
    const h = catalog.my.history.find((x) => x.videoId === v.id);
    return h && h.durationSec > 0 ? (h.positionSec / h.durationSec) * 100 : 0;
  };
  const grid = (list: VcVideo[]) => (
    list.length === 0 ? (
      <p className="py-10 text-center text-[var(--dim)]">এই চ্যানেলে এখনো ভিডিও নেই। অ্যাডমিন Noor Studio থেকে ভিডিও সিঙ্ক করলে এখানে দেখা যাবে।</p>
    ) : (
      <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {list.map((v) => (
          <VcVideoCard key={v.id} video={v} channel={channel} actions={actions}
            progressPct={progressOf(v)} inWatchLater={catalog.my.watchLaterIds.includes(v.id)} />
        ))}
      </div>
    )
  );
  return (
    <div>
      <div className="h-28 w-full rounded-2xl sm:h-40" style={{ background: channel.bannerColor }} aria-hidden>
        <div className="flex h-full items-center justify-center px-4 text-center">
          <p className="text-2xl font-bold text-white drop-shadow sm:text-4xl">{channel.name}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <VcAvatar channel={channel} size={96} />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold">{channel.name}{channel.isSample && <span className="ml-2 align-middle"><SampleBadge /></span>}</h2>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            <span className="font-semibold text-[var(--text)]">{channel.handle}</span>
            {" • "}{bn(channel.subscribers)} সাবস্ক্রাইবার • {bn(channel.videoCount)}টি ভিডিও
          </p>
          <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-[var(--dim)]">{channel.description}</p>
          <div className="mt-3">
            <VcSubscribeButton token={token} channel={channel} onRequireLogin={onRequireLogin}
              subscribed={Boolean(sub)} bell={sub?.bell ?? "all"} />
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-1 border-b border-[var(--border)]" role="tablist" aria-label="চ্যানেলের ট্যাব">
        {([["home", "হোম"], ["videos", "ভিডিও"], ["playlists", "প্লেলিস্ট"], ["about", "সম্পর্কে"]] as const).map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
            className={`px-4 py-2.5 font-semibold ${tab === v ? "border-b-2 border-[var(--text)]" : "text-[var(--dim)] hover:text-[var(--text)]"}`}>
            {label}
          </button>
        ))}
        <span className="ml-auto flex h-[52px] items-center gap-3 rounded-full border-2 border-[var(--border)] bg-[var(--surface)] pl-4 pr-5 focus-within:border-[var(--accent)]">
          <Search size={26} strokeWidth={2.4} className="shrink-0 text-[var(--dim)]" aria-hidden />
          <input aria-label="চ্যানেলের ভিতরে খুঁজুন" placeholder="চ্যানেলে খুঁজুন"
            className="h-full w-36 bg-transparent text-lg outline-none sm:w-48"
            value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value) setTab("videos"); }} />
        </span>
      </div>
      <div className="mt-5">
        {tab === "home" && (
          <div className="space-y-8">
            {featured && (
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <button type="button" onClick={() => onOpenVideo(featured, null)}
                  aria-label={`ফিচার্ড ভিডিও: ${featured.title}`}
                  className="group block overflow-hidden rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-[var(--accent)]">
                  <VcThumb video={featured} channel={channel} progressPct={progressOf(featured)} />
                </button>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">ফিচার্ড ক্লাস</p>
                  <button type="button" onClick={() => onOpenVideo(featured, null)} className="mt-1 block text-left">
                    <span className="text-lg font-bold leading-snug">{featured.title}</span>
                  </button>
                  <p className="mt-1 text-sm text-[var(--dim)]">{vcViews(featured.views)} • {vcTimeAgo(featured.createdAt)}</p>
                  <p className="mt-2 line-clamp-3 text-sm text-[var(--dim)]">{featured.description}</p>
                </div>
              </div>
            )}
            {playlists.length > 0 && (
              <section aria-label="চ্যানেলের প্লেলিস্ট">
                <h3 className="mb-3 font-bold">অধ্যায়ভিত্তিক প্লেলিস্ট</h3>
                <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                  {playlists.map((p) => (
                    <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                      onOpen={onOpenPlaylist} onPlayAll={onPlayAll} />
                  ))}
                </div>
              </section>
            )}
            <section aria-label="সব ভিডিও">
              <h3 className="mb-3 font-bold">সব ভিডিও</h3>
              {grid(sorted)}
            </section>
          </div>
        )}
        {tab === "videos" && (
          <div>
            <div className="mb-4 flex gap-2" role="group" aria-label="ভিডিও সাজান">
              {([["new", "নতুন আগে"], ["popular", "জনপ্রিয়"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={sort === v} onClick={() => setSort(v)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${sort === v ? "bg-[var(--text)] font-bold text-[var(--bg)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                  {label}
                </button>
              ))}
            </div>
            {grid(searched)}
          </div>
        )}
        {tab === "playlists" && (
          playlists.length === 0
            ? <p className="py-10 text-center text-[var(--dim)]">এই চ্যানেলে এখনো প্লেলিস্ট নেই।</p>
            : (
              <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {playlists.map((p) => (
                  <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                    onOpen={onOpenPlaylist} onPlayAll={onPlayAll} />
                ))}
              </div>
            )
        )}
        {tab === "about" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_280px]">
            <Card>
              <h3 className="font-bold">চ্যানেল সম্পর্কে</h3>
              <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--dim)]">{channel.description}</p>
              <p className="mt-3 text-sm text-[var(--dim)]">
                বিষয়: {channel.subject}{channel.paper ? ` · ${channel.paper}` : ""} · হ্যান্ডেল: {channel.handle}
              </p>
            </Card>
            <Card>
              <h3 className="font-bold">পরিসংখ্যান</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-[var(--dim)]">
                <li>{bn(channel.subscribers)} সাবস্ক্রাইবার</li>
                <li>{bn(channel.videoCount)}টি ভিডিও</li>
                <li>{vcViews(channelVideos.reduce((a, v) => a + v.views, 0))}</li>
                <li>চ্যানেল খোলা: {vcDateBn(channel.createdAt)}</li>
              </ul>
              <button type="button" onClick={() => toast("চ্যানেলের তথ্য কপি করার জন্য শেয়ার বোতাম ব্যবহার করুন")}
                className="mt-3 flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold">
                <Share2 size={15} /> চ্যানেল শেয়ার
              </button>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function VcPlaylistPage({ token, user, playlist, catalog, channelOf, onOpenVideo, onChannel, toast }: {
  token: string; user: User | null; playlist: VcPlaylist; catalog: VideoCatalog;
  channelOf: (id: number) => VcChannel | undefined;
  onOpenVideo: (video: VcVideo, playlistId?: number | null, queueIds?: number[]) => void;
  onChannel: (channelId: number) => void;
  toast: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [visibility, setVisibility] = useState(playlist.visibility);
  const [error, setError] = useState("");
  const videos = playlist.videoIds
    .map((id) => catalog.videos.find((v) => v.id === id))
    .filter((v): v is VcVideo => Boolean(v));
  const channel = playlist.channelId ? channelOf(playlist.channelId) : undefined;
  const first = videos[0];
  const totalSec = videos.reduce((a, v) => a + v.durationSec, 0);
  const canEdit = Boolean(user) && (playlist.ownerId === user?.id || user?.role === "admin");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
  const save = useMutation({
    mutationFn: async () => {
      if (user?.role === "admin" && playlist.ownerId === null) {
        return api.studioUpsertPlaylist({
          token, id: playlist.id, title: title.trim(), description,
          channelId: playlist.channelId, visibility: visibility as "public" | "private", videoIds: null,
        });
      }
      return api.upsertMyPlaylist({
        token, id: playlist.id, title: title.trim(), description,
        visibility: visibility as "public" | "private",
      });
    },
    onSuccess: () => { setEditing(false); invalidate(); toast("প্লেলিস্ট আপডেট হয়েছে"); },
    onError: (e) => setError(errMsg(e)),
  });
  const removePlaylist = useMutation({
    mutationFn: () => api.deleteMyPlaylist({ token, id: playlist.id }),
    onSuccess: () => { invalidate(); toast("প্লেলিস্ট মুছে ফেলা হয়েছে"); },
    onError: (e) => setError(errMsg(e)),
  });
  const removeItem = useMutation({
    mutationFn: (videoId: number) => api.setPlaylistItem({ token, playlistId: playlist.id, videoId, add: false }),
    onSuccess: invalidate, onError: (e) => setError(errMsg(e)),
  });
  const move = useMutation({
    mutationFn: (ids: number[]) => api.reorderPlaylist({ token, playlistId: playlist.id, videoIds: ids }),
    onSuccess: invalidate, onError: (e) => setError(errMsg(e)),
  });
  const moveItem = (index: number, dir: -1 | 1) => {
    const ids = [...playlist.videoIds];
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    const [item] = ids.splice(index, 1);
    if (item === undefined) return;
    ids.splice(target, 0, item);
    move.mutate(ids);
  };
  const shufflePlay = () => {
    if (videos.length === 0) return;
    const ids = [...playlist.videoIds].sort(() => Math.random() - 0.5);
    const firstId = ids[0];
    const v = catalog.videos.find((x) => x.id === firstId);
    if (v) onOpenVideo(v, playlist.id, ids);
  };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl p-5 text-white"
        style={{ background: channel?.bannerColor ?? "linear-gradient(160deg,#0a1628,#14532d)" }}>
        {first && (
          <button type="button" onClick={() => onOpenVideo(first, playlist.id)}
            aria-label={`প্লেলিস্ট চালান: ${playlist.title}`} className="group block w-full overflow-hidden rounded-xl">
            <VcThumb video={first} channel={channel} />
          </button>
        )}
        <h2 className="mt-4 text-xl font-bold leading-snug">{playlist.title}</h2>
        {channel ? (
          <button type="button" onClick={() => onChannel(channel.id)}
            className="mt-1.5 flex items-center gap-2 text-sm font-semibold hover:underline">
            <VcAvatar channel={channel} size={24} /> {channel.name}
          </button>
        ) : (
          <p className="mt-1.5 text-sm text-white/80">আমার প্লেলিস্ট · {playlist.visibility === "private" ? "ব্যক্তিগত" : "সবার জন্য"}</p>
        )}
        <p className="mt-1 text-sm text-white/80">
          {bn(videos.length)}টি ভিডিও{totalSec > 0 ? ` • মোট ${fmtDuration(totalSec)}` : ""}
          {playlist.isSample ? " • নমুনা" : ""}
        </p>
        {playlist.description && <p className="mt-2 text-sm leading-relaxed text-white/85">{playlist.description}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={!first} onClick={() => first && onOpenVideo(first, playlist.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white py-2.5 font-bold text-black disabled:opacity-50">
            <Play size={17} className="fill-black" /> সব চালান
          </button>
          <button type="button" disabled={videos.length === 0} onClick={shufflePlay}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/20 py-2.5 font-bold disabled:opacity-50">
            <Shuffle size={16} /> শাফল
          </button>
        </div>
        {canEdit && (
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setEditing(!editing)}
              className="flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold">
              <Pencil size={14} /> এডিট
            </button>
            <button type="button" onClick={() => removePlaylist.mutate()}
              className="flex items-center gap-1.5 rounded-full bg-red-500/25 px-4 py-2 text-sm font-semibold">
              <Trash2 size={14} /> প্লেলিস্ট মুছুন
            </button>
          </div>
        )}
        {editing && (
          <form className="mt-4 space-y-3 rounded-xl bg-black/30 p-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) { setError("প্লেলিস্টের নাম দিন।"); return; }
              setError(""); save.mutate();
            }}>
            <div>
              <label htmlFor="vc-pl-title" className="mb-1 block text-sm font-medium text-white/85">নাম</label>
              <input {...FIELDS.upsertMyPlaylist.title} id="vc-pl-title" aria-label="প্লেলিস্টের নাম" className={inputCls}
                value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label htmlFor="vc-pl-desc" className="mb-1 block text-sm font-medium text-white/85">বিবরণ</label>
              <textarea {...FIELDS.upsertMyPlaylist.description} id="vc-pl-desc" aria-label="প্লেলিস্টের বিবরণ" className={inputCls} rows={2}
                value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label htmlFor="vc-pl-vis" className="mb-1 block text-sm font-medium text-white/85">দৃশ্যমানতা</label>
              <select id="vc-pl-vis" aria-label="প্লেলিস্টের দৃশ্যমানতা" className={inputCls}
                value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                <option value="public">সবার জন্য (পাবলিক)</option>
                <option value="private">ব্যক্তিগত (প্রাইভেট)</option>
              </select>
            </div>
            <button type="submit" disabled={save.isPending}
              className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)] disabled:opacity-60">
              সেভ করুন
            </button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/20 px-3 py-2 text-sm">{error}</p>}
      </div>
      <ol className="min-w-0">
        {videos.map((v, i) => (
          <li key={v.id} className="flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-[var(--surface)]">
            <span className="w-7 shrink-0 text-center font-semibold text-[var(--dim)]">{bn(i + 1)}</span>
            <div className="min-w-0 flex-1">
              <VcHorizontalCard video={v} channel={channelOf(v.channelId)}
                onOpen={(vid) => onOpenVideo(vid, playlist.id)} onChannel={onChannel} />
            </div>
            {canEdit && (
              <span className="flex shrink-0 flex-col">
                <button type="button" aria-label={`উপরে নিন: ${v.title}`} disabled={i === 0}
                  onClick={() => moveItem(i, -1)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)] disabled:opacity-30">
                  <ChevronUp size={16} />
                </button>
                <button type="button" aria-label={`নিচে নিন: ${v.title}`} disabled={i === videos.length - 1}
                  onClick={() => moveItem(i, 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)] disabled:opacity-30">
                  <ChevronDown size={16} />
                </button>
                <button type="button" aria-label={`প্লেলিস্ট থেকে সরান: ${v.title}`}
                  onClick={() => removeItem.mutate(v.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-red-300 hover:bg-red-500/10">
                  <X size={15} />
                </button>
              </span>
            )}
          </li>
        ))}
        {videos.length === 0 && (
          <li className="py-12 text-center text-[var(--dim)]">
            এই প্লেলিস্টে এখনো ভিডিও নেই। ভিডিওর ⋮ মেনু থেকে “প্লেলিস্টে যোগ করুন” বেছে নিন।
          </li>
        )}
      </ol>
    </div>
  );
}

type VcPage = "home" | "subs" | "library" | "history" | "watchLater" | "liked"
  | "playlists" | "search" | "channel" | "watch" | "playlist" | "study";

function WatchMissing({ videoId, refetch, fetching }: {
  videoId: number; refetch: () => void; fetching: boolean;
}) {
  // A just-created watch row (lesson/explanation click) may not be in the
  // cached catalog yet — refetch once instead of showing "not found".
  const tried = useRef(0);
  useEffect(() => {
    if (videoId > 0 && tried.current !== videoId) { tried.current = videoId; refetch(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);
  return (
    <p className="py-12 text-center text-[var(--dim)]">
      {fetching ? "ভিডিও লোড হচ্ছে…" : "ভিডিও পাওয়া যায়নি।"}
    </p>
  );
}

function VideoSector({ token, user, initialVideoId, initialNonce, initialSearch, onRequireLogin, goPractice, goPremium, goView, openLessonChapter, openLessonClass, pageRequest, channelRequest, onPageChange }: {
  token: string; user: User | null; initialVideoId: number; initialNonce: number;
  initialSearch?: { q: string; nonce: number };
  onRequireLogin?: () => void;
  goPractice: (f: Partial<Filters>, title?: string) => void;
  goPremium: () => void;
  goView?: (v: View) => void;
  openLessonChapter: (chapterId: number) => void;
  openLessonClass: (classId: number) => void;
  pageRequest?: { page: VideoPageKey; nonce: number };
  channelRequest?: { id: number; nonce: number };
  onPageChange?: (page: string) => void;
}) {
  const requireLogin = (): boolean => {
    if (user) return false;
    onRequireLogin?.();
    return true;
  };
  const queryClient = useQueryClient();
  const [page, setPage] = useState<VcPage>("home");
  const [channelId, setChannelId] = useState(0);
  const [videoId, setVideoId] = useState(0);
  const [playlistId, setPlaylistId] = useState<number | null>(null);
  const [queueIds, setQueueIds] = useState<number[]>([]);
  const [autoplay, setAutoplay] = useState(true);
  const [chip, setChip] = useState("সব");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<"all" | "videos" | "channels" | "playlists">("all");
  const [saveVideo, setSaveVideo] = useState<VcVideo | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const [miniVideo, setMiniVideo] = useState<VcVideo | null>(null);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState("");
  const [vcStack, setVcStack] = useState<{ page: VcPage; channelId: number; videoId: number; playlistId: number | null; searchQuery: string }[]>([]);

  const catalogQ = useQuery({
    queryKey: ["videoCatalog", token],
    queryFn: () => api.videoCatalog({ token }),
  });
  const shortsQ = useQuery({
    queryKey: ["explanationVideos", token],
    queryFn: () => api.explanationVideos({ token }),
    enabled: page === "home" && Boolean(token),
  });
  const catalog = catalogQ.data;
  const myPostsQ = useQuery({
    queryKey: ["discussionFeed", token, "mine"],
    queryFn: () => api.discussionFeed({ token, filter: "mine", groupId: null, search: "" }),
    enabled: page === "library" && Boolean(user && token),
  });

  // Navigation intents carry Date.now() nonces; only the newest one wins.
  // On remount all four effects fire together, so without this a stale
  // page/search request would override a fresh "open this video" and dump
  // the student on the home feed instead of the watch page.
  const intentNonce = {
    video: initialNonce,
    search: initialSearch?.nonce ?? 0,
    page: pageRequest?.nonce ?? 0,
    channel: channelRequest?.nonce ?? 0,
  };
  const isNewestIntent = (mine: number) =>
    mine > 0 && mine >= Math.max(intentNonce.video, intentNonce.search, intentNonce.page, intentNonce.channel);

  useEffect(() => {
    if (initialVideoId > 0 && isNewestIntent(initialNonce)) {
      setVideoId(initialVideoId);
      setPlaylistId(null);
      setQueueIds([]);
      setPage("watch");
      window.scrollTo({ top: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialNonce]);

  useEffect(() => {
    if (initialSearch && isNewestIntent(initialSearch.nonce)) {
      setSearchQuery(initialSearch.q);
      setSearchFilter("all");
      setPage(initialSearch.q ? "search" : "home");
      window.scrollTo({ top: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearch?.nonce]);

  // The one merged app sidebar drives these pages; Home also clears search.
  useEffect(() => {
    if (!pageRequest || !isNewestIntent(pageRequest.nonce)) return;
    const target = pageRequest.page;
    if (!user && target !== "home") { onRequireLogin?.(); return; }
    if (target === "home") { setSearchQuery(""); setChip("সব"); }
    setPage(target);
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageRequest?.nonce]);
  useEffect(() => {
    if (!channelRequest || channelRequest.id <= 0 || !isNewestIntent(channelRequest.nonce)) return;
    setChannelId(channelRequest.id);
    setPage("channel");
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelRequest?.nonce]);
  useEffect(() => { onPageChange?.(page); }, [page, onPageChange]);

  const toast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(""), 3200);
  };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });

  const watchLaterMut = useMutation({
    mutationFn: (v: VcVideo) => api.toggleWatchLater({ token, videoId: v.id }),
    onSuccess: (r) => { invalidate(); toast(r.saved ? "পরে দেখুন-এ যোগ হয়েছে" : "পরে দেখুন থেকে সরানো হয়েছে"); },
    onError: (e) => toast(errMsg(e)),
  });
  const notInterestedMut = useMutation({
    mutationFn: (v: VcVideo) => api.setNotInterested({ token, videoId: v.id, hidden: true }),
    onSuccess: () => { invalidate(); toast("ঠিক আছে, এই ভিডিও আর ফিডে দেখাব না"); },
    onError: (e) => toast(errMsg(e)),
  });
  const clearHistoryMut = useMutation({
    mutationFn: (vid: number | null) => api.clearVideoHistory({ token, videoId: vid }),
    onSuccess: () => { invalidate(); toast("হিস্ট্রি পরিষ্কার হয়েছে"); },
    onError: (e) => toast(errMsg(e)),
  });
  const pauseHistoryMut = useMutation({
    mutationFn: (paused: boolean) => api.setHistoryPaused({ token, paused }),
    onSuccess: (r) => { invalidate(); toast(r.paused ? "হিস্ট্রি রাখা বন্ধ হয়েছে" : "হিস্ট্রি রাখা চালু হয়েছে"); },
    onError: (e) => toast(errMsg(e)),
  });
  const createPlaylistMut = useMutation({
    mutationFn: () => api.upsertMyPlaylist({ token, title: newPlaylistTitle.trim(), description: "", visibility: "private" }),
    onSuccess: () => { setNewPlaylistTitle(""); invalidate(); toast("প্লেলিস্ট তৈরি হয়েছে"); },
    onError: (e) => toast(errMsg(e)),
  });
  if (catalogQ.isPending) return <AppSkeleton label="ভিডিও ক্লাস লোড হচ্ছে" />;
  if (!catalog) {
    return (
      <div className="py-16 text-center">
        <p className="font-bold">ভিডিও ক্লাস লোড করা যায়নি।</p>
        <button type="button" onClick={() => catalogQ.refetch()}
          className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
          আবার চেষ্টা করুন
        </button>
      </div>
    );
  }
  const channelOf = (id: number) => catalog.channels.find((c) => c.id === id);
  const videoOf = (id: number) => catalog.videos.find((v) => v.id === id);
  const progressOf = (v: VcVideo) => {
    const h = catalog.my.history.find((x) => x.videoId === v.id);
    return h && h.durationSec > 0 ? (h.positionSec / h.durationSec) * 100 : 0;
  };
  const pushVc = () => setVcStack((prev) => [...prev.slice(-30), { page, channelId, videoId, playlistId, searchQuery }]);
  const vcBack = () => {
    setVcStack((prev) => {
      const last = prev[prev.length - 1];
      if (last) {
        setPage(last.page); setChannelId(last.channelId); setVideoId(last.videoId);
        setPlaylistId(last.playlistId); setSearchQuery(last.searchQuery);
        window.scrollTo({ top: 0 });
      }
      return prev.slice(0, -1);
    });
  };
  const openVideo = (video: VcVideo, plId: number | null = null, queue?: number[]) => {
    if (!(page === "watch" && videoId === video.id)) pushVc();
    setMiniVideo(null);
    setVideoId(video.id);
    setPlaylistId(plId);
    if (queue) setQueueIds(queue);
    else if (plId) {
      const pl = catalog.playlists.find((p) => p.id === plId);
      setQueueIds(pl?.videoIds ?? []);
    } else setQueueIds([]);
    setPage("watch");
    window.scrollTo({ top: 0 });
  };
  const openChannel = (id: number) => { pushVc(); setChannelId(id); setPage("channel"); window.scrollTo({ top: 0 }); };
  const openPlaylist = (id: number) => { pushVc(); setPlaylistId(id); setPage("playlist"); window.scrollTo({ top: 0 }); };
  const playAll = (pl: VcPlaylist) => {
    const first = videoOf(pl.videoIds[0] ?? 0);
    if (first) openVideo(first, pl.id);
  };
  const share = (video: VcVideo) => {
    const text = `নূর এডুকেশন ভিডিও ক্লাস: ${video.title} — ${channelOf(video.channelId)?.name ?? ""}`;
    if (navigator.share) {
      void navigator.share({ title: video.title, text }).catch(() => undefined);
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(text)
        .then(() => toast("শেয়ারের লেখা কপি হয়েছে"))
        .catch(() => toast(text));
    } else toast(text);
  };
  const actions: VcCardActions = {
    onOpen: (v) => openVideo(v, null),
    onChannel: openChannel,
    onWatchLater: (v) => { if (!requireLogin()) watchLaterMut.mutate(v); },
    onSave: (v) => { if (!requireLogin()) setSaveVideo(v); },
    onShare: share,
    onNotInterested: (v) => { if (!requireLogin()) notInterestedMut.mutate(v); },
  };
  const feedVideos = catalog.videos.filter((v) => !catalog.my.notInterestedIds.includes(v.id));
  const subjects = [...new Set(catalog.channels.map((c) => c.subject).filter(Boolean))];
  const chips = ["সব", "নতুন", "জনপ্রিয়", ...subjects];
  const chipped = chip === "সব" ? feedVideos
    : chip === "নতুন" ? [...feedVideos].sort((a, b) => b.createdAt - a.createdAt)
    : chip === "জনপ্রিয়" ? [...feedVideos].sort((a, b) => b.views - a.views || b.likes - a.likes)
    : feedVideos.filter((v) => v.subject === chip);
  const subscribedChannels = catalog.my.subscriptions
    .map((s) => channelOf(s.channelId))
    .filter((c): c is VcChannel => Boolean(c));
  const historyVideos = catalog.my.history
    .map((h) => videoOf(h.videoId))
    .filter((v): v is VcVideo => Boolean(v));
  const watchLaterVideos = catalog.my.watchLaterIds
    .map((id) => videoOf(id)).filter((v): v is VcVideo => Boolean(v));
  const likedVideos = catalog.my.reactions.filter((r) => r.value > 0)
    .map((r) => videoOf(r.videoId)).filter((v): v is VcVideo => Boolean(v));
  const myPlaylists = catalog.playlists.filter((p) => p.ownerId !== null);
  const officialPlaylists = catalog.playlists.filter((p) => p.ownerId === null);
  const currentVideo = videoOf(videoId);
  const currentChannel = channelOf(channelId);
  const currentPlaylist = playlistId ? catalog.playlists.find((p) => p.id === playlistId) ?? null : null;

  const goPage = (p: VcPage) => {
    if (!user && ["subs", "library", "history", "watchLater", "liked", "playlists", "study"].includes(p)) {
      requireLogin();
      return;
    }
    if (p !== page) pushVc();
    setPage(p);
    window.scrollTo({ top: 0 });
  };
  const grid = (list: VcVideo[], emptyText: string) => (
    list.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="font-bold">{emptyText}</p>
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {list.map((v) => (
          <VcVideoCard key={v.id} video={v} channel={channelOf(v.channelId)} actions={actions}
            progressPct={progressOf(v)} inWatchLater={catalog.my.watchLaterIds.includes(v.id)} />
        ))}
      </div>
    )
  );
  const horizontalList = (list: VcVideo[], emptyText: string, removable = false) => (
    list.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="font-bold">{emptyText}</p>
      </div>
    ) : (
      <div className="space-y-3">
        {list.map((v) => (
          <div key={v.id} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <VcHorizontalCard video={v} channel={channelOf(v.channelId)}
                onOpen={(vid) => openVideo(vid, null)} onChannel={openChannel}
                progressPct={progressOf(v)} />
            </div>
            {removable && (
              <button type="button" aria-label={`হিস্ট্রি থেকে সরান: ${v.title}`}
                onClick={() => clearHistoryMut.mutate(v.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)]">
                <X size={16} />
              </button>
            )}
          </div>
        ))}
      </div>
    )
  );

  const searchLower = searchQuery.trim().toLowerCase();
  const searchVideos = feedVideos.filter((v) =>
    (v.title + " " + v.chapter + " " + v.subject + " " + v.tags.join(" ") + " " + (channelOf(v.channelId)?.name ?? ""))
      .toLowerCase().includes(searchLower));
  const searchChannels = catalog.channels.filter((c) =>
    (c.name + " " + c.handle + " " + c.subject).toLowerCase().includes(searchLower));
  const searchPlaylists = catalog.playlists.filter((p) =>
    (p.title + " " + p.description).toLowerCase().includes(searchLower));
  return (
    <div className="py-3">
      {vcStack.length > 0 && page !== "home" && (
        <button type="button" onClick={vcBack} aria-label="আগের ভিডিও পেজে ফিরুন"
          className="mb-1.5 inline-flex h-8 items-center gap-0.5 rounded-full pl-1 pr-2.5 text-[13px] font-medium text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
          <ChevronLeft size={16} /> ব্যাক
        </button>
      )}

      <div className="mt-2 flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {page === "home" && (
            <div>
              <div className="no-scrollbar sticky top-[6.75rem] sm:top-14 z-20 -mx-1 flex gap-2 overflow-x-auto bg-[var(--bg)]/97 px-1 py-2 backdrop-blur" role="group" aria-label="ভিডিওর ধরন বাছুন">
                {chips.map((c) => (
                  <button key={c} type="button" aria-pressed={chip === c} onClick={() => setChip(c)}
                    className={`shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-medium ${chip === c ? "bg-[var(--text)] font-bold text-[var(--bg)]" : "bg-[var(--surface2)] text-[var(--dim)] hover:text-[var(--text)]"}`}>
                    {c}
                  </button>
                ))}
              </div>
              {historyVideos.length > 0 && chip === "সব" && (
                <section aria-label="দেখা শেষ করুন" className="mt-5">
                  <h3 className="mb-3 font-bold">দেখা শেষ করুন</h3>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                    {historyVideos.slice(0, 3).map((v) => (
                      <VcVideoCard key={v.id} video={v} channel={channelOf(v.channelId)} actions={actions}
                        progressPct={progressOf(v)} inWatchLater={catalog.my.watchLaterIds.includes(v.id)} />
                    ))}
                  </div>
                </section>
              )}
              <section aria-label="ভিডিও ফিড" className="mt-6">
                {grid(chipped.slice(0, 9), "এখনো কোনো ভিডিও নেই। অ্যাডমিন Noor Studio থেকে YouTube ভিডিও সিঙ্ক করলে এখানে দেখা যাবে।")}
              </section>
              {(shortsQ.data?.videos.length ?? 0) > 0 && chip === "সব" && (
                <section aria-label="ব্যাখ্যা শর্টস" className="mt-9">
                  <h3 className="mb-3 flex items-center gap-2 font-bold">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white">
                      <Zap size={15} className="fill-white" />
                    </span>
                    ব্যাখ্যা শর্টস
                  </h3>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {(shortsQ.data?.videos ?? []).slice(0, 10).map((s) => (
                      <button key={s.key} type="button"
                        onClick={() => s.videoId && window.dispatchEvent(new CustomEvent("noor-open-video", {
                          detail: { url: s.videoId, title: s.title, subject: s.subject, chapter: "", description: s.questionText || s.title },
                        }))}
                        aria-label={`ব্যাখ্যা শর্টস: ${s.title}`}
                        className="group w-36 shrink-0 text-left sm:w-40">
                        <span className="flex aspect-[9/16] w-full flex-col items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#1e3a8a] to-[#0a1628] p-3 text-center text-white">
                          <Play size={30} className="fill-white" aria-hidden />
                          <span className="line-clamp-4 text-sm font-semibold leading-snug">{s.title}</span>
                          <span className="text-xs text-white/70">{s.subject}{s.isSample ? " · নমুনা" : ""}</span>
                        </span>
                        <span className="mt-1.5 line-clamp-2 block text-sm font-medium leading-snug">{s.title}</span>
                        <span className="text-xs text-[var(--dim)]">{vcViews(s.viewCount)}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {officialPlaylists.length > 0 && chip === "সব" && (
                <section aria-label="অধ্যায়ভিত্তিক প্লেলিস্ট" className="mt-9">
                  <h3 className="mb-3 font-bold">অধ্যায়ভিত্তিক প্লেলিস্ট</h3>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                    {officialPlaylists.slice(0, 6).map((p) => (
                      <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                        onOpen={openPlaylist} onPlayAll={playAll} />
                    ))}
                  </div>
                </section>
              )}
              {chipped.length > 9 && (
                <section aria-label="আরও ভিডিও" className="mt-9">
                  <h3 className="mb-3 font-bold">আরও ক্লাস</h3>
                  {grid(chipped.slice(9), "")}
                </section>
              )}
            </div>
          )}

          {page === "subs" && (
            <div>
              <h2 className="text-xl font-bold">সাবস্ক্রিপশন</h2>
              {subscribedChannels.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                  <p className="font-bold">এখনো কোনো চ্যানেল সাবস্ক্রাইব করেননি</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">পছন্দের বিষয়ের চ্যানেল সাবস্ক্রাইব করলে নতুন ক্লাস এখানে সবার আগে দেখবেন।</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {catalog.channels.slice(0, 6).map((c) => (
                      <button key={c.id} type="button" onClick={() => openChannel(c.id)}
                        className="flex items-center gap-2 rounded-full bg-[var(--surface2)] py-1.5 pl-1.5 pr-4 font-medium">
                        <VcAvatar channel={c} size={28} /> {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
                    {subscribedChannels.map((c) => (
                      <button key={c.id} type="button" onClick={() => openChannel(c.id)}
                        aria-label={`চ্যানেল: ${c.name}`}
                        className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center">
                        <VcAvatar channel={c} size={56} />
                        <span className="line-clamp-2 text-xs font-medium leading-tight">{c.name}</span>
                      </button>
                    ))}
                  </div>
                  <h3 className="mb-3 mt-6 font-bold">সর্বশেষ ক্লাস</h3>
                  {grid(
                    feedVideos.filter((v) => subscribedChannels.some((c) => c.id === v.channelId)),
                    "সাবস্ক্রাইব করা চ্যানেলে এখনো ভিডিও নেই।",
                  )}
                </>
              )}
            </div>
          )}

          {page === "library" && (
            <div className="space-y-9">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-3xl font-bold text-[var(--on-accent)]" aria-hidden>
                  {(user?.name ?? "আ").slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-bold">You</h2>
                  <p className="mt-0.5 text-sm text-[var(--dim)]">
                    {user ? `${user.name} · ${TRACK_BN[user.track] ?? user.track}${user.examYear ? ` ${bn(user.examYear)}` : ""}` : "আপনার দেখা ভিডিও, পছন্দ আর পোস্ট — সব এখানে"}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button type="button" onClick={() => goView?.("profile")}
                      className="rounded-full bg-[var(--surface2)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--active)]">
                      প্রোফাইল দেখুন
                    </button>
                    <button type="button" onClick={() => goView?.("myDashboard")}
                      className="rounded-full bg-[var(--surface2)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--active)]">
                      আমার ড্যাশবোর্ড
                    </button>
                    <button type="button" onClick={() => goPage("study")}
                      className="rounded-full bg-[var(--surface2)] px-4 py-1.5 text-sm font-semibold hover:bg-[var(--active)]">
                      রুটিন ও প্রগ্রেস
                    </button>
                  </div>
                </div>
              </div>
              <section aria-label="আমার পড়াশোনা">
                <h3 className="mb-3 font-bold">আমার পড়াশোনা</h3>
                <div className="flex flex-wrap gap-2">
                  {([
                    ["ভুলের খাতা", () => goView?.("mistakes")],
                    ["পরীক্ষায় ভুল", () => goView?.("examMistakes")],
                    ["সেভ করা প্রশ্ন", () => goView?.("saved")],
                    ["স্মার্ট রিভিশন", () => goView?.("revision")],
                    ["প্রগ্রেস ও রিপোর্ট", () => goView?.("progress")],
                  ] as [string, () => void][]).map(([label, action]) => (
                    <button key={label} type="button" onClick={action}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent)]">
                      {label}
                    </button>
                  ))}
                </div>
              </section>
              <section aria-label="হিস্ট্রি">
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><History size={18} /> হিস্ট্রি</h3>
                  <button type="button" onClick={() => goPage("history")}
                    className="ml-auto text-sm font-bold text-[var(--accent)]">সব দেখুন →</button>
                </div>
                {historyVideos.length === 0
                  ? <p className="text-sm text-[var(--dim)]">যে ক্লাস দেখবেন, তা এখানে জমা হবে।</p>
                  : (
                    <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                      {historyVideos.slice(0, 3).map((v) => (
                        <VcVideoCard key={v.id} video={v} channel={channelOf(v.channelId)} actions={actions}
                          progressPct={progressOf(v)} inWatchLater={catalog.my.watchLaterIds.includes(v.id)} />
                      ))}
                    </div>
                  )}
              </section>
              <section aria-label="পরে দেখুন">
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><Clock size={18} /> পরে দেখুন</h3>
                  <button type="button" onClick={() => goPage("watchLater")}
                    className="ml-auto text-sm font-bold text-[var(--accent)]">সব দেখুন →</button>
                </div>
                {watchLaterVideos.length === 0
                  ? <p className="text-sm text-[var(--dim)]">ভিডিওর ⋮ মেনু থেকে “পরে দেখুন” বেছে নিলে এখানে থাকবে।</p>
                  : grid(watchLaterVideos.slice(0, 3), "")}
              </section>
              <section aria-label="পছন্দের ভিডিও">
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><ThumbsUp size={18} /> পছন্দের ভিডিও</h3>
                  <button type="button" onClick={() => goPage("liked")}
                    className="ml-auto text-sm font-bold text-[var(--accent)]">সব দেখুন →</button>
                </div>
                {likedVideos.length === 0
                  ? <p className="text-sm text-[var(--dim)]">লাইক করা ক্লাস এখানে দেখা যাবে।</p>
                  : grid(likedVideos.slice(0, 3), "")}
              </section>
              <section aria-label="আমার প্লেলিস্ট">
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><ListVideo size={18} /> প্লেলিস্ট</h3>
                  <button type="button" onClick={() => goPage("playlists")}
                    className="ml-auto text-sm font-bold text-[var(--accent)]">সব দেখুন →</button>
                </div>
                {myPlaylists.length === 0 && officialPlaylists.length === 0
                  ? <p className="text-sm text-[var(--dim)]">নিজের প্লেলিস্ট বানিয়ে ক্লাস সাজিয়ে রাখুন।</p>
                  : (
                    <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                      {[...myPlaylists, ...officialPlaylists].slice(0, 3).map((p) => (
                        <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                          onOpen={openPlaylist} onPlayAll={playAll} />
                      ))}
                    </div>
                  )}
              </section>
              <section aria-label="আমার পোস্ট">
                <div className="mb-3 flex items-center gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><MessagesSquare size={18} /> আমার পোস্ট</h3>
                  <button type="button" onClick={() => goView?.("discussion")}
                    className="ml-auto text-sm font-bold text-[var(--accent)]">ডিসকাশনে যান →</button>
                </div>
                {(myPostsQ.data?.posts.length ?? 0) === 0
                  ? <p className="text-sm text-[var(--dim)]">ডিসকাশনে পোস্ট করলে তা এখানে দেখা যাবে।</p>
                  : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {(myPostsQ.data?.posts ?? []).slice(0, 3).map((post) => (
                        <button key={post.id} type="button" onClick={() => goView?.("discussion")}
                          aria-label={`আমার পোস্ট: ${post.body.slice(0, 60)}`}
                          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                          <span className="line-clamp-3 block leading-snug">{post.body || "(ছবি পোস্ট)"}</span>
                          <span className="mt-2 block text-xs text-[var(--dim)]">
                            {post.subject}{post.chapter ? ` · ${post.chapter}` : ""} · 💬 {bn(post.commentCount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
              </section>
              <section aria-label="সাবস্ক্রিপশন">
                <h3 className="mb-3 flex items-center gap-2 font-bold"><Users size={18} /> সাবস্ক্রিপশন</h3>
                {subscribedChannels.length === 0
                  ? <p className="text-sm text-[var(--dim)]">এখনো কোনো চ্যানেল সাবস্ক্রাইব করেননি।</p>
                  : (
                    <div className="flex flex-wrap gap-2">
                      {subscribedChannels.map((c) => (
                        <button key={c.id} type="button" onClick={() => openChannel(c.id)}
                          className="flex items-center gap-2 rounded-full bg-[var(--surface)] py-1.5 pl-1.5 pr-4 font-medium">
                          <VcAvatar channel={c} size={28} /> {c.name}
                        </button>
                      ))}
                    </div>
                  )}
              </section>
            </div>
          )}

          {page === "history" && (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold">দেখার হিস্ট্রি</h2>
                <span className="ml-auto flex flex-wrap gap-2">
                  <button type="button" disabled={historyVideos.length === 0}
                    onClick={() => clearHistoryMut.mutate(null)}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold disabled:opacity-40">
                    <Trash2 size={15} /> সব হিস্ট্রি মুছুন
                  </button>
                  <button type="button" onClick={() => pauseHistoryMut.mutate(!catalog.my.historyPaused)}
                    aria-pressed={catalog.my.historyPaused}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold">
                    {catalog.my.historyPaused ? <Play size={15} /> : <Pause size={15} />}
                    {catalog.my.historyPaused ? "হিস্ট্রি রাখা চালু করুন" : "হিস্ট্রি রাখা বন্ধ করুন"}
                  </button>
                </span>
              </div>
              {catalog.my.historyPaused && (
                <p className="mt-3 rounded-xl bg-amber-500/10 px-4 py-2.5 text-sm text-amber-300">
                  হিস্ট্রি রাখা বন্ধ আছে — এখন যে ক্লাস দেখবেন তা হিস্ট্রিতে জমা হবে না।
                </p>
              )}
              <div className="mt-5 max-w-3xl">
                {horizontalList(historyVideos, "এখনো কোনো ক্লাস দেখেননি। হোম থেকে ক্লাস দেখা শুরু করুন!", true)}
              </div>
            </div>
          )}

          {page === "watchLater" && (
            <div>
              <h2 className="mb-4 text-xl font-bold">পরে দেখুন</h2>
              {grid(watchLaterVideos, "পরে দেখার জন্য কোনো ভিডিও সেভ করা নেই।")}
            </div>
          )}

          {page === "liked" && (
            <div>
              <h2 className="mb-4 text-xl font-bold">পছন্দের ভিডিও</h2>
              {grid(likedVideos, "এখনো কোনো ভিডিওতে লাইক দেননি।")}
            </div>
          )}

          {page === "playlists" && (
            <div>
              <h2 className="text-xl font-bold">প্লেলিস্ট</h2>
              <form className="mt-4 flex max-w-lg gap-2" onSubmit={(e) => {
                e.preventDefault();
                if (!newPlaylistTitle.trim()) { toast("প্লেলিস্টের নাম দিন"); return; }
                createPlaylistMut.mutate();
              }}>
                <label className="sr-only" htmlFor="vc-create-playlist">নতুন প্লেলিস্টের নাম</label>
                <input {...FIELDS.upsertMyPlaylist.title} id="vc-create-playlist" aria-label="নতুন প্লেলিস্টের নাম" className={inputCls}
                  placeholder="নতুন প্লেলিস্টের নাম…" value={newPlaylistTitle}
                  onChange={(e) => setNewPlaylistTitle(e.target.value)} />
                <button type="submit" disabled={createPlaylistMut.isPending}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)] disabled:opacity-60">
                  <Plus size={17} /> তৈরি
                </button>
              </form>
              {myPlaylists.length > 0 && (
                <section aria-label="আমার প্লেলিস্ট" className="mt-7">
                  <h3 className="mb-3 font-bold">আমার প্লেলিস্ট</h3>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                    {myPlaylists.map((p) => (
                      <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                        onOpen={openPlaylist} onPlayAll={playAll} />
                    ))}
                  </div>
                </section>
              )}
              <section aria-label="অধ্যায়ভিত্তিক প্লেলিস্ট" className="mt-8">
                <h3 className="mb-3 font-bold">অধ্যায়ভিত্তিক প্লেলিস্ট (নূর এডুকেশন)</h3>
                {officialPlaylists.length === 0
                  ? <p className="text-sm text-[var(--dim)]">এখনো অফিসিয়াল প্লেলিস্ট নেই।</p>
                  : (
                    <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                      {officialPlaylists.map((p) => (
                        <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                          onOpen={openPlaylist} onPlayAll={playAll} />
                      ))}
                    </div>
                  )}
              </section>
            </div>
          )}

          {page === "search" && (
            <div>
              <h2 className="text-lg font-bold">“{searchQuery}” এর ফলাফল</h2>
              <div className="mt-3 flex gap-2" role="group" aria-label="ফলাফলের ধরন">
                {([["all", "সব"], ["videos", "ভিডিও"], ["channels", "চ্যানেল"], ["playlists", "প্লেলিস্ট"]] as const).map(([v, label]) => (
                  <button key={v} type="button" aria-pressed={searchFilter === v}
                    onClick={() => setSearchFilter(v)}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${searchFilter === v ? "bg-[var(--text)] font-bold text-[var(--bg)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-5 max-w-3xl space-y-5">
                {(searchFilter === "all" || searchFilter === "channels") && searchChannels.map((c) => (
                  <div key={c.id} className="flex items-center gap-4">
                    <button type="button" onClick={() => openChannel(c.id)} aria-label={`চ্যানেল: ${c.name}`}>
                      <VcAvatar channel={c} size={72} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => openChannel(c.id)} className="block text-left font-bold hover:text-[var(--accent)]">
                        {c.name}
                      </button>
                      <p className="text-sm text-[var(--dim)]">{c.handle} • {bn(c.subscribers)} সাবস্ক্রাইবার • {bn(c.videoCount)}টি ভিডিও</p>
                      <p className="mt-0.5 line-clamp-2 text-sm text-[var(--dim)]">{c.description}</p>
                    </div>
                    <VcSubscribeButton token={token} channel={c} onRequireLogin={onRequireLogin}
                      subscribed={catalog.my.subscriptions.some((s) => s.channelId === c.id)}
                      bell={catalog.my.subscriptions.find((s) => s.channelId === c.id)?.bell ?? "all"} />
                  </div>
                ))}
                {(searchFilter === "all" || searchFilter === "videos") && searchVideos.map((v) => (
                  <div key={v.id} className="flex gap-3.5">
                    <button type="button" onClick={() => openVideo(v, null)}
                      aria-label={`ভিডিও দেখুন: ${v.title}`}
                      className="group w-44 shrink-0 overflow-hidden rounded-xl sm:w-64">
                      <VcThumb video={v} channel={channelOf(v.channelId)} progressPct={progressOf(v)} />
                    </button>
                    <div className="min-w-0">
                      <button type="button" onClick={() => openVideo(v, null)} className="block text-left">
                        <span className="line-clamp-2 font-semibold leading-snug">{v.title}</span>
                      </button>
                      <p className="mt-1 text-sm text-[var(--dim)]">{vcViews(v.views)} • {vcTimeAgo(v.createdAt)}</p>
                      <button type="button" onClick={() => openChannel(v.channelId)}
                        className="mt-1.5 flex items-center gap-2 text-sm text-[var(--dim)] hover:text-[var(--text)]">
                        <VcAvatar channel={channelOf(v.channelId)} size={24} />
                        {channelOf(v.channelId)?.name ?? ""}
                      </button>
                      <p className="mt-1.5 line-clamp-2 hidden text-sm text-[var(--dim)] sm:block">{v.description}</p>
                    </div>
                  </div>
                ))}
                {(searchFilter === "all" || searchFilter === "playlists") && searchPlaylists.length > 0 && (
                  <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
                    {searchPlaylists.map((p) => (
                      <VcPlaylistCard key={p.id} playlist={p} catalog={catalog} channelOf={channelOf}
                        onOpen={openPlaylist} onPlayAll={playAll} />
                    ))}
                  </div>
                )}
                {searchVideos.length === 0 && searchChannels.length === 0 && searchPlaylists.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                    <p className="font-bold">কিছু পাওয়া যায়নি</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">অন্য শব্দ দিয়ে খুঁজুন — যেমন অধ্যায়ের নাম বা বিষয়ের নাম।</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {page === "channel" && currentChannel && (
            <VcChannelPage token={token} channel={currentChannel} catalog={catalog}
              channelOf={channelOf} actions={actions} onOpenVideo={openVideo}
              onOpenPlaylist={openPlaylist} onPlayAll={playAll} toast={toast} onRequireLogin={onRequireLogin} />
          )}
          {page === "channel" && !currentChannel && (
            <p className="py-12 text-center text-[var(--dim)]">চ্যানেল পাওয়া যায়নি।</p>
          )}

          {page === "study" && (
            <div>
              <h3 className="text-xl font-bold">রুটিন ও প্রগ্রেস</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">লেসন রুটিন, অধ্যায় আর শেখার প্রগ্রেস — ক্লাসে ক্লিক করলেই এই ভিডিও ক্লাসের ওয়াচ পেজে খুলবে।</p>
              <LessonsHome token={token} openChapter={openLessonChapter} openClass={openLessonClass}
                goExam={() => goPractice({}, "প্রশ্ন প্র্যাকটিস")} />
            </div>
          )}
          {page === "watch" && currentVideo && (
            <VcWatch key={currentVideo.id} token={token} user={user} video={currentVideo}
              catalog={catalog} playlist={currentPlaylist} queueIds={queueIds}
              autoplay={autoplay} setAutoplay={setAutoplay} channelOf={channelOf}
              actions={actions} onOpenVideo={openVideo} onOpenPlaylist={openPlaylist}
              goPractice={goPractice} goPremium={goPremium}
              onMini={(v) => { setMiniVideo(v); goPage("home"); }}
              toast={toast} onRequireLogin={onRequireLogin} />
          )}
          {page === "watch" && !currentVideo && (
            <WatchMissing videoId={videoId} refetch={() => void catalogQ.refetch()} fetching={catalogQ.isFetching} />
          )}

          {page === "playlist" && currentPlaylist && (
            <VcPlaylistPage token={token} user={user} playlist={currentPlaylist} catalog={catalog}
              channelOf={channelOf} onOpenVideo={openVideo} onChannel={openChannel} toast={toast} />
          )}
          {page === "playlist" && !currentPlaylist && (
            <div className="py-12 text-center">
              <p className="font-bold">প্লেলিস্ট পাওয়া যায়নি বা মুছে ফেলা হয়েছে।</p>
              <button type="button" onClick={() => goPage("playlists")}
                className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                সব প্লেলিস্ট দেখুন
              </button>
            </div>
          )}
        </div>
      </div>

      {miniVideo && (
        <div className="fixed bottom-20 right-3 z-40 w-72 max-w-[80vw] shadow-2xl md:bottom-6">
          <NoorPlayer key={`mini-${miniVideo.id}`} youtubeId={miniVideo.youtubeId}
            title={miniVideo.title} poster={miniVideo.thumbnailUrl} mini
            startSec={(() => {
              const h = catalog.my.history.find((x) => x.videoId === miniVideo.id);
              return h && h.durationSec > 0 && h.positionSec < h.durationSec - 10 ? h.positionSec : 0;
            })()}
            onProgress={(pos, dur) => {
              void api.saveWatchProgress({ token, videoId: miniVideo.id, positionSec: pos, durationSec: dur })
                .catch(() => undefined);
            }}
            onExpand={() => openVideo(miniVideo, null)}
            onClose={() => setMiniVideo(null)} />
          <button type="button" onClick={() => openVideo(miniVideo, null)}
            className="block w-full truncate rounded-b-xl bg-[var(--surface)] px-3 py-2 text-left text-sm font-semibold">
            {miniVideo.title}
          </button>
        </div>
      )}
      {saveVideo && (
        <VcSaveModal token={token} video={saveVideo} catalog={catalog}
          onClose={() => setSaveVideo(null)} toast={toast} />
      )}
      {toastMsg && (
        <div role="status" aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--text)] px-5 py-2.5 font-semibold text-[var(--bg)] shadow-2xl md:bottom-10">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

// ================= Noor Studio (admin, YouTube Studio-like) =================
type StudioData = ApiResponse<typeof api, "studioOverview">;
const VC_GRADIENTS: [string, string][] = [
  ["সবুজ", "linear-gradient(135deg,#14532d,#22c55e)"],
  ["নীল", "linear-gradient(135deg,#1e3a8a,#2563eb)"],
  ["বেগুনি", "linear-gradient(135deg,#581c87,#a21caf)"],
  ["লাল", "linear-gradient(135deg,#7f1d1d,#dc2626)"],
  ["কমলা", "linear-gradient(135deg,#9a3412,#ea580c)"],
  ["সোনালি", "linear-gradient(135deg,#a16207,#eab308)"],
  ["টিল", "linear-gradient(135deg,#134e4a,#14b8a6)"],
  ["গোলাপি", "linear-gradient(135deg,#831843,#ec4899)"],
];
const VC_VIS_BN: Record<string, string> = { public: "পাবলিক", premium: "Premium", unlisted: "আনলিস্টেড" };

function AdminStudio({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"dashboard" | "content" | "sync" | "channels" | "playlists" | "comments">("dashboard");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const studio = useQuery({ queryKey: ["studio", token], queryFn: () => api.studioOverview({ token }) });
  const d: StudioData | undefined = studio.data;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["studio"] });
    queryClient.invalidateQueries({ queryKey: ["videoCatalog"] });
  };
  const done = (msg: string) => { setNotice(msg); setError(""); invalidate(); };
  const fail = (e: unknown) => setError(errMsg(e));

  // --- sync / video form ---
  const emptyVideoForm = {
    id: 0, channelId: 0, url: "", title: "", description: "", subject: "", chapter: "",
    tags: "", durationMin: "", thumbnailUrl: "", thumbnailBlobKey: "", thumbnailPreview: "",
    visibility: "public", publishAt: "", playlistIds: [] as number[],
  };
  const [vf, setVf] = useState(emptyVideoForm);
  const [metaInfo, setMetaInfo] = useState<{ youtubeId: string; embeddable: boolean; warning: string; startSec: number } | null>(null);
  const [metaAck, setMetaAck] = useState(false);
  const fetchMeta = useMutation({
    mutationFn: () => api.fetchYouTubeMeta({ token, url: vf.url.trim() }),
    onSuccess: (r) => {
      setVf((prev) => ({
        ...prev,
        title: prev.title || r.title,
        thumbnailUrl: prev.thumbnailUrl || r.thumbnailUrl,
        thumbnailPreview: r.thumbnailUrl || prev.thumbnailPreview,
        description: prev.description || (r.author ? `মূল চ্যানেল: ${r.author}` : ""),
      }));
      setMetaInfo({ youtubeId: r.youtubeId, embeddable: r.embeddable, warning: r.warning, startSec: r.startSec });
      setMetaAck(false);
      if (r.found) { setNotice(`YouTube থেকে তথ্য এসেছে: ${r.title}`); setError(""); }
      else setError(r.warning || "oEmbed থেকে শিরোনাম পাওয়া যায়নি — শিরোনাম নিজে লিখুন।");
    },
    onError: fail,
  });
  const uploadThumb = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return api.uploadThumbnail({ token, dataBase64, mimeType });
    },
    onSuccess: (r) => {
      setVf((prev) => ({ ...prev, thumbnailBlobKey: r.blobKey, thumbnailPreview: r.url }));
      setNotice("থাম্বনেইল আপলোড হয়েছে।");
    },
    onError: fail,
  });
  const saveVideo = useMutation({
    mutationFn: () => api.upsertVideo({
      token,
      video: {
        ...(vf.id ? { id: vf.id } : {}),
        channelId: vf.channelId || (d?.channels[0]?.id ?? 0),
        url: vf.url.trim(), title: vf.title.trim(), description: vf.description,
        subject: vf.subject.trim(), chapter: vf.chapter.trim(),
        tags: vf.tags.split(",").map((t) => t.trim()).filter(Boolean),
        durationMin: vf.durationMin ? Number(vf.durationMin) : 0,
        thumbnailUrl: vf.thumbnailUrl.trim(), thumbnailBlobKey: vf.thumbnailBlobKey,
        visibility: vf.visibility as "public" | "premium" | "unlisted",
        publishAt: vf.publishAt, playlistIds: vf.playlistIds,
      },
    }),
    onSuccess: (r) => {
      done(vf.id ? `ভিডিও আপডেট হয়েছে: ${r.title}` : `ভিডিও সিঙ্ক হয়েছে: ${r.title} — ছাত্রদের ফিডে এখনই দেখা যাবে।`);
      setVf(emptyVideoForm);
      setTab("content");
    },
    onError: fail,
  });
  const editVideo = (v: StudioData["videos"][number]) => {
    setVf({
      id: v.id, channelId: v.channelId, url: `https://www.youtube.com/watch?v=${v.youtubeId}`,
      title: v.title, description: v.description, subject: v.subject, chapter: v.chapter,
      tags: v.tags.join(", "), durationMin: v.durationSec ? String(Math.round(v.durationSec / 60)) : "",
      thumbnailUrl: "", thumbnailBlobKey: "", thumbnailPreview: v.thumbnailUrl,
      visibility: v.visibility, publishAt: v.publishAt, playlistIds: [],
    });
    setTab("sync");
    window.scrollTo({ top: 0 });
  };

  // --- bulk import ---
  const [bulkText, setBulkText] = useState("");
  const [bulkChannelId, setBulkChannelId] = useState(0);
  const [bulkChapter, setBulkChapter] = useState("");
  const [bulkVisibility, setBulkVisibility] = useState("public");
  const [bulkPlaylistId, setBulkPlaylistId] = useState(0);
  const [bulkResult, setBulkResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [channelSyncUrl, setChannelSyncUrl] = useState(() => localStorage.getItem("noor_channel_sync_url") ?? "");
  const [channelSyncDest, setChannelSyncDest] = useState(0);
  const [channelSyncChapter, setChannelSyncChapter] = useState("");
  const [channelSyncVis, setChannelSyncVis] = useState("public");
  const [channelSyncResult, setChannelSyncResult] = useState<null | {
    imported: number; skipped: number; errors: string[];
    resolvedChannelId: string; channelTitle: string; feedCount: number;
  }>(null);
  const brandingQ = useQuery({
    queryKey: ["adminControl", token], queryFn: () => api.adminControlData({ token }),
  });
  useEffect(() => {
    const site = brandingQ.data?.site;
    if (site && !channelSyncUrl) {
      const prefill = site.channelUrl || site.channelHandle || site.channelId;
      if (prefill) setChannelSyncUrl(prefill);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandingQ.data]);
  const channelSync = useMutation({
    mutationFn: () => api.syncYouTubeChannel({
      token, input: channelSyncUrl.trim(),
      channelId: channelSyncDest || (d?.channels[0]?.id ?? 0),
      chapter: channelSyncChapter.trim(),
      visibility: channelSyncVis as "public" | "premium" | "unlisted",
      limit: 15,
    }),
    onSuccess: (r) => {
      setChannelSyncResult(r);
      localStorage.setItem("noor_channel_sync_url", channelSyncUrl.trim());
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["adminControl"] });
      done(`চ্যানেল সিঙ্ক শেষ: ${bn(r.imported)}টি নতুন ভিডিও এসেছে, ${bn(r.skipped)}টি আগেই ছিল বলে বাদ গেছে।`);
    },
    onError: fail,
  });
  const bulkImport = useMutation({
    mutationFn: () => api.bulkImportVideos({
      token, text: bulkText,
      channelId: bulkChannelId || (d?.channels[0]?.id ?? 0),
      chapter: bulkChapter.trim(),
      visibility: bulkVisibility as "public" | "premium" | "unlisted",
      playlistId: bulkPlaylistId || null,
    }),
    onSuccess: (r) => {
      setBulkResult(r);
      done(`${bn(r.imported)}টি ভিডিও সিঙ্ক হয়েছে।`);
    },
    onError: fail,
  });

  // --- content table ---
  const [contentSearch, setContentSearch] = useState("");
  const [contentChannel, setContentChannel] = useState(0);
  const [contentVis, setContentVis] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [attachVideoId, setAttachVideoId] = useState(0);
  const [attachQuestionId, setAttachQuestionId] = useState(0);
  const [attachSearch, setAttachSearch] = useState("");
  const deleteVideos = useMutation({
    mutationFn: (ids: number[]) => api.deleteVideos({ token, ids }),
    onSuccess: (r) => { setSelected([]); done(`${bn(r.deleted)}টি ভিডিও মুছে ফেলা হয়েছে।`); },
    onError: fail,
  });
  const attach = useMutation({
    mutationFn: () => api.attachVideoToQuestion({ token, questionId: attachQuestionId, videoRowId: attachVideoId }),
    onSuccess: () => { setAttachVideoId(0); setAttachQuestionId(0); done("ভিডিওটি প্রশ্নের ব্যাখ্যা ভিডিও হিসেবে যুক্ত হয়েছে।"); },
    onError: fail,
  });

  // --- channels ---
  const emptyChannelForm = {
    id: 0, name: "", handle: "", subject: "", paper: "", description: "",
    avatarText: "", color: VC_GRADIENTS[0]?.[1] ?? "", bannerColor: "", sortOrder: "0", active: true,
  };
  const [cf, setCf] = useState(emptyChannelForm);
  const saveChannel = useMutation({
    mutationFn: () => api.upsertChannel({
      token,
      channel: {
        ...(cf.id ? { id: cf.id } : {}),
        name: cf.name.trim(), handle: cf.handle.trim(), subject: cf.subject.trim(),
        paper: cf.paper.trim(), description: cf.description,
        avatarText: cf.avatarText.trim() || cf.name.trim().slice(0, 1),
        color: cf.color, bannerColor: cf.bannerColor, sortOrder: Number(cf.sortOrder) || 0,
        active: cf.active,
      },
    }),
    onSuccess: () => { setCf(emptyChannelForm); done("চ্যানেল সংরক্ষিত হয়েছে।"); },
    onError: fail,
  });
  const deleteChannel = useMutation({
    mutationFn: (id: number) => api.deleteChannel({ token, id }),
    onSuccess: () => done("চ্যানেল ও তার সব ভিডিও মুছে ফেলা হয়েছে।"),
    onError: fail,
  });

  // --- playlists ---
  const [pf, setPf] = useState({ id: 0, title: "", description: "", channelId: 0, visibility: "public", videoIds: [] as number[] });
  const savePlaylist = useMutation({
    mutationFn: () => api.studioUpsertPlaylist({
      token, ...(pf.id ? { id: pf.id } : {}),
      title: pf.title.trim(), description: pf.description,
      channelId: pf.channelId || null,
      visibility: pf.visibility as "public" | "private",
      videoIds: pf.videoIds,
    }),
    onSuccess: () => {
      setPf({ id: 0, title: "", description: "", channelId: 0, visibility: "public", videoIds: [] });
      done("প্লেলিস্ট সংরক্ষিত হয়েছে।");
    },
    onError: fail,
  });
  const deletePlaylist = useMutation({
    mutationFn: (id: number) => api.deleteMyPlaylist({ token, id }),
    onSuccess: () => done("প্লেলিস্ট মুছে ফেলা হয়েছে।"),
    onError: fail,
  });

  // --- comments moderation ---
  const moderate = useMutation({
    mutationFn: (args: { id: number; action: "pin" | "unpin" | "hide" | "show" | "delete" }) =>
      api.moderateComment({ token, id: args.id, action: args.action }),
    onSuccess: () => done("মন্তব্যের অবস্থা আপডেট হয়েছে।"),
    onError: fail,
  });

  if (studio.isPending) return <p className="py-12 text-center text-[var(--dim)]">Noor Studio লোড হচ্ছে…</p>;
  if (!d) return <p className="py-12 text-center text-red-300">Studio লোড করা যায়নি। আবার চেষ্টা করুন।</p>;
  const channelName = (id: number) => d.channels.find((c) => c.id === id)?.name ?? "";
  const contentVideos = d.videos.filter((v) =>
    (!contentSearch || (v.title + v.chapter + v.subject).toLowerCase().includes(contentSearch.toLowerCase()))
    && (!contentChannel || v.channelId === contentChannel)
    && (!contentVis || v.visibility === contentVis));
  const officialPlaylists = d.playlists.filter((p) => p.ownerId === null);
  const tabs = [
    ["dashboard", "ড্যাশবোর্ড"], ["content", "কনটেন্ট"], ["sync", "ভিডিও সিঙ্ক"],
    ["channels", "চ্যানেল"], ["playlists", "প্লেলিস্ট"], ["comments", "মন্তব্য"],
  ] as const;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-600 text-white">
          <Clapperboard size={22} />
        </span>
        <div>
          <h3 className="text-xl font-bold">Noor Studio</h3>
          <p className="text-sm text-[var(--dim)]">YouTube ভিডিও সিঙ্ক, থাম্বনেইল, চ্যানেল, প্লেলিস্ট ও মন্তব্য — সব এখান থেকে।</p>
        </div>
      </div>
      {notice && <p role="status" className="mt-4 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}
      <div className="mt-4 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Noor Studio ট্যাব">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${tab === key ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "dashboard" && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <Stat label="মোট ভিডিও" value={bn(d.stats.videos)} />
            <Stat label="মোট ভিউ" value={bn(d.stats.views)} />
            <Stat label="লাইক" value={bn(d.stats.likes)} />
            <Stat label="মন্তব্য" value={bn(d.stats.comments)} />
            <Stat label="সাবস্ক্রাইবার" value={bn(d.stats.subscribers)} />
            <Stat label="চ্যানেল" value={bn(d.stats.channels)} />
            <Stat label="প্লেলিস্ট" value={bn(d.stats.playlists)} />
          </div>
          <Card className="mt-4">
            <h4 className="font-bold">দ্রুত কাজ</h4>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setVf(emptyVideoForm); setTab("sync"); }}
                className="rounded-full bg-red-600 px-5 py-2.5 font-bold text-white">+ YouTube ভিডিও সিঙ্ক করুন</button>
              <button type="button" onClick={() => setTab("content")}
                className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">সব কনটেন্ট</button>
              <button type="button" onClick={() => setTab("channels")}
                className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)]">চ্যানেল ব্যবস্থাপনা</button>
              <button type="button" onClick={() => setTab("comments")}
                className="rounded-full border border-[var(--border)] px-5 py-2.5 font-medium">মন্তব্য মডারেশন</button>
            </div>
            <p className="mt-3 text-sm text-[var(--dim)]">
              নমুনা ভিডিওগুলোতে প্লেসহোল্ডার এমবেড আছে। “ভিডিও সিঙ্ক” থেকে নিজের YouTube লিংক বসালেই আসল ক্লাস চলবে —
              শিরোনাম ও থাম্বনেইল YouTube থেকে নিজে নিজে আসবে, চাইলে কাস্টম থাম্বনেইলও দেওয়া যাবে।
            </p>
          </Card>
          <Card className="mt-4">
            <h4 className="font-bold">সাম্প্রতিক ভিডিও</h4>
            <ul className="mt-3 space-y-2">
              {d.videos.slice(0, 8).map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3">
                  <span className="group block w-28 shrink-0 overflow-hidden rounded-lg">
                    <VcThumb video={v} channel={d.channels.find((c) => c.id === v.channelId)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-medium">{v.title}</span>
                    <span className="text-xs text-[var(--dim)]">
                      {channelName(v.channelId)} · {VC_VIS_BN[v.visibility] ?? v.visibility} · {vcViews(v.views)} · {bn(v.likes)} লাইক · {bn(v.commentCount)} মন্তব্য
                    </span>
                  </span>
                  <button type="button" onClick={() => editVideo(v)}
                    className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                    এডিট
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "content" && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            <SearchBox className="max-w-sm flex-1" value={contentSearch} onChange={setContentSearch}
              label="ভিডিও খুঁজুন" placeholder="শিরোনাম, অধ্যায় বা টপিক খুঁজুন…" />
            <select aria-label="চ্যানেল অনুযায়ী" className={`${inputCls} w-auto`}
              value={contentChannel} onChange={(e) => setContentChannel(Number(e.target.value))}>
              <option value={0}>সব চ্যানেল</option>
              {d.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select aria-label="দৃশ্যমানতা অনুযায়ী" className={`${inputCls} w-auto`}
              value={contentVis} onChange={(e) => setContentVis(e.target.value)}>
              <option value="">সব দৃশ্যমানতা</option>
              <option value="public">পাবলিক</option>
              <option value="premium">Premium</option>
              <option value="unlisted">আনলিস্টেড</option>
            </select>
            {selected.length > 0 && (
              <button type="button" onClick={() => deleteVideos.mutate(selected)}
                className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white">
                বাছাই করা {bn(selected.length)}টি মুছুন
              </button>
            )}
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">{bn(contentVideos.length)}টি ভিডিও</p>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--dim)]">
                  <th className="px-3 py-2.5 font-medium">
                    <span className="sr-only">বাছাই</span>
                  </th>
                  <th className="px-3 py-2.5 font-medium">ভিডিও</th>
                  <th className="px-3 py-2.5 font-medium">দৃশ্যমানতা</th>
                  <th className="px-3 py-2.5 font-medium">তারিখ</th>
                  <th className="px-3 py-2.5 font-medium">ভিউ</th>
                  <th className="px-3 py-2.5 font-medium">মন্তব্য</th>
                  <th className="px-3 py-2.5 font-medium">লাইক</th>
                  <th className="px-3 py-2.5 font-medium">কাজ</th>
                </tr>
              </thead>
              <tbody>
                {contentVideos.map((v) => (
                  <tr key={v.id} className="border-b border-[var(--border)]/60 last:border-0">
                    <td className="px-3 py-2.5">
                      <input type="checkbox" aria-label={`বাছাই করুন: ${v.title}`}
                        checked={selected.includes(v.id)}
                        onChange={(e) => setSelected(e.target.checked
                          ? [...selected, v.id] : selected.filter((id) => id !== v.id))}
                        className="h-4.5 w-4.5 accent-[var(--accent)]" />
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-3">
                        <span className="group block w-24 shrink-0 overflow-hidden rounded-md">
                          <VcThumb video={v} channel={d.channels.find((c) => c.id === v.channelId)} />
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 font-medium leading-snug">{v.title}</span>
                          <span className="text-xs text-[var(--dim)]">
                            {channelName(v.channelId)}{v.chapter ? ` · ${v.chapter}` : ""}{v.isSample ? " · নমুনা" : ""}
                            {v.publishAt && Date.parse(v.publishAt) > Date.now() ? ` · নির্ধারিত: ${v.publishAt.replace("T", " ")}` : ""}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${v.visibility === "premium" ? "bg-amber-500/15 text-amber-300" : v.visibility === "unlisted" ? "bg-[var(--surface2)] text-[var(--dim)]" : "bg-green-500/10 text-green-300"}`}>
                        {VC_VIS_BN[v.visibility] ?? v.visibility}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--dim)]">{vcDateBn(v.createdAt)}</td>
                    <td className="px-3 py-2.5">{bn(v.views)}</td>
                    <td className="px-3 py-2.5">{bn(v.commentCount)}</td>
                    <td className="px-3 py-2.5">{bn(v.likes)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <button type="button" onClick={() => editVideo(v)} aria-label={`এডিট: ${v.title}`}
                        className="mr-1 rounded-full border border-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--accent)]">এডিট</button>
                      <button type="button" onClick={() => { setAttachVideoId(v.id); setAttachQuestionId(0); }}
                        aria-label={`প্রশ্নের ব্যাখ্যায় যুক্ত করুন: ${v.title}`}
                        className="mr-1 rounded-full border border-[var(--border)] px-3 py-1 text-xs font-bold">প্রশ্নে যুক্ত</button>
                      <button type="button" onClick={() => deleteVideos.mutate([v.id])} aria-label={`মুছুন: ${v.title}`}
                        className="rounded-full border border-red-500/60 px-3 py-1 text-xs font-bold text-red-300">মুছুন</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {contentVideos.length === 0 && <p className="py-8 text-center text-[var(--dim)]">কোনো ভিডিও পাওয়া যায়নি।</p>}
          </div>
          {attachVideoId > 0 && (
            <Card className="mt-4">
              <h4 className="font-bold">প্রশ্নের ব্যাখ্যা ভিডিও হিসেবে যুক্ত করুন</h4>
              <p className="mt-1 text-sm text-[var(--dim)]">
                ভিডিও: {d.videos.find((v) => v.id === attachVideoId)?.title ?? ""}
              </p>
              <SearchBox className="mt-3" value={attachSearch} onChange={setAttachSearch}
                label="প্রশ্ন খুঁজুন" placeholder="প্রশ্ন খুঁজুন…" />
              <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
                {d.questions
                  .filter((q) => !attachSearch || (q.text + q.subject + q.chapter).toLowerCase().includes(attachSearch.toLowerCase()))
                  .slice(0, 30)
                  .map((q) => (
                    <li key={q.id}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 hover:bg-[var(--hover)]">
                        <input type="radio" name="attach-question" checked={attachQuestionId === q.id}
                          onChange={() => setAttachQuestionId(q.id)} className="mt-1 accent-[var(--accent)]" />
                        <span className="min-w-0">
                          <span className="line-clamp-2 font-medium leading-snug">{q.text}</span>
                          <span className="text-xs text-[var(--dim)]">{q.subject}{q.chapter ? ` · ${q.chapter}` : ""}{q.videoId ? " · 🎬 ভিডিও আছে" : ""}</span>
                        </span>
                      </label>
                    </li>
                  ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={!attachQuestionId || attach.isPending}
                  onClick={() => attach.mutate()}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  যুক্ত করুন
                </button>
                <button type="button" onClick={() => setAttachVideoId(0)}
                  className="rounded-full px-5 py-2.5 font-medium hover:bg-[var(--hover)]">বাতিল</button>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "sync" && (
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
          <Card>
            <h4 className="font-bold">{vf.id ? "ভিডিও এডিট করুন" : "YouTube ভিডিও সিঙ্ক করুন"}</h4>
            <form className="mt-4 space-y-4" onSubmit={(e) => {
              e.preventDefault();
              if (!vf.url.trim()) { setError("YouTube ভিডিওর লিংক দিন।"); return; }
              if (metaInfo?.warning && !metaAck) {
                setError("ভিডিওটি এমবেড নাও হতে পারে। প্রিভিউতে চলছে কিনা দেখুন, তারপর সতর্কতা মেনে প্রকাশ করুন।");
                return;
              }
              setError(""); saveVideo.mutate();
            }}>
              <div>
                <label htmlFor="studio-url" className={labelCls}>YouTube ভিডিও লিংক / ID *</label>
                <div className="flex gap-2">
                  <input {...FIELDS.upsertVideo.video.url} id="studio-url" aria-label="YouTube ভিডিও লিংক" className={inputCls}
                    placeholder="https://www.youtube.com/watch?v=…" value={vf.url}
                    onChange={(e) => setVf({ ...vf, url: e.target.value })} />
                  <button type="button" disabled={!vf.url.trim() || fetchMeta.isPending}
                    onClick={() => fetchMeta.mutate()}
                    className="shrink-0 rounded-xl border border-[var(--accent)] px-4 font-bold text-[var(--accent)] disabled:opacity-50">
                    {fetchMeta.isPending ? "আনছি…" : "তথ্য আনুন"}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[var(--dim)]">
                  watch, youtu.be, shorts, live, embed — যেকোনো YouTube লিংক চলবে। “তথ্য আনুন” চাপলে শিরোনাম,
                  থাম্বনেইল ও এমবেড যাচাই আসবে, নিচে প্রিভিউতে চালিয়ে দেখতে পারবেন।
                </p>
                {metaInfo && (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm">
                      ভিডিও ID: <strong>{metaInfo.youtubeId}</strong>
                      {metaInfo.startSec > 0 ? ` · শুরু ${bn(metaInfo.startSec)} সেকেন্ড থেকে` : ""}
                      {metaInfo.embeddable
                        ? <span className="ml-2 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-300">এমবেড করা যাবে</span>
                        : <span className="ml-2 rounded-full bg-red-500/15 px-2.5 py-0.5 font-semibold text-red-300">এমবেডে সমস্যা হতে পারে</span>}
                    </p>
                    {metaInfo.warning && (
                      <div className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                        <p>{metaInfo.warning}</p>
                        <label className="mt-2 flex items-start gap-2 font-semibold">
                          <input type="checkbox" checked={metaAck} onChange={(e) => setMetaAck(e.target.checked)}
                            aria-label="সতর্কতা বুঝে প্রকাশ করুন" className="mt-1 h-4 w-4" />
                          প্রিভিউতে যাচাই করেছি, তবু প্রকাশ করুন
                        </label>
                      </div>
                    )}
                    <div>
                      <p className="mb-2 text-sm font-bold">প্রিভিউ — প্রকাশের আগে চালিয়ে দেখুন</p>
                      <NoorPlayer key={metaInfo.youtubeId} youtubeId={metaInfo.youtubeId}
                        title={vf.title || "প্রিভিউ"} poster={vf.thumbnailUrl}
                        startSec={metaInfo.startSec} />
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="studio-title" className={labelCls}>শিরোনাম</label>
                <input {...FIELDS.upsertVideo.video.title} id="studio-title" aria-label="ভিডিওর শিরোনাম" className={inputCls}
                  placeholder="খালি রাখলে YouTube-এর শিরোনাম বসবে" value={vf.title}
                  onChange={(e) => setVf({ ...vf, title: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="studio-channel" className={labelCls}>বিষয়ের চ্যানেল *</label>
                  <select id="studio-channel" aria-label="বিষয়ের চ্যানেল" className={inputCls}
                    value={vf.channelId || (d.channels[0]?.id ?? 0)}
                    onChange={(e) => setVf({ ...vf, channelId: Number(e.target.value) })}>
                    {d.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="studio-chapter" className={labelCls}>অধ্যায়</label>
                  <input {...FIELDS.upsertVideo.video.chapter} id="studio-chapter" aria-label="অধ্যায়" className={inputCls}
                    placeholder="যেমন: গতিবিদ্যা" value={vf.chapter}
                    onChange={(e) => setVf({ ...vf, chapter: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-subject" className={labelCls}>বিষয় (প্রশ্ন প্র্যাকটিসের জন্য)</label>
                  <input {...FIELDS.upsertVideo.video.subject} id="studio-subject" aria-label="বিষয়" className={inputCls}
                    placeholder="খালি রাখলে চ্যানেলের বিষয়" value={vf.subject}
                    onChange={(e) => setVf({ ...vf, subject: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-duration" className={labelCls}>দৈর্ঘ্য (মিনিট)</label>
                  <input {...FIELDS.upsertVideo.video.durationMin} id="studio-duration" aria-label="দৈর্ঘ্য মিনিটে" className={inputCls}
                    placeholder="যেমন: 32" value={vf.durationMin}
                    onChange={(e) => setVf({ ...vf, durationMin: e.target.value })} />
                </div>
              </div>
              <div>
                <label htmlFor="studio-desc" className={labelCls}>বিবরণ</label>
                <textarea {...FIELDS.upsertVideo.video.description} id="studio-desc" aria-label="ভিডিওর বিবরণ" className={inputCls} rows={3}
                  value={vf.description} onChange={(e) => setVf({ ...vf, description: e.target.value })} />
              </div>
              <div>
                <label htmlFor="studio-tags" className={labelCls}>ট্যাগ (কমা দিয়ে আলাদা)</label>
                <input id="studio-tags" aria-label="ট্যাগ" className={inputCls}
                  placeholder="HSC, বোর্ড, MCQ" value={vf.tags}
                  onChange={(e) => setVf({ ...vf, tags: e.target.value })} />
              </div>
              <div>
                <span className={labelCls}>থাম্বনেইল</span>
                <div className="flex flex-wrap items-start gap-3">
                  {vf.thumbnailPreview ? (
                    <img src={vf.thumbnailPreview} alt="থাম্বনেইল প্রিভিউ"
                      className="aspect-video w-44 rounded-lg object-cover" />
                  ) : (
                    <span className="flex aspect-video w-44 items-center justify-center rounded-lg bg-[var(--surface2)] text-sm text-[var(--dim)]">
                      থাম্বনেইল প্রিভিউ
                    </span>
                  )}
                  <div className="min-w-56 flex-1 space-y-2">
                    <input {...FIELDS.upsertVideo.video.thumbnailUrl} aria-label="থাম্বনেইলের লিংক (URL)" className={inputCls}
                      placeholder="থাম্বনেইলের লিংক (URL) — ঐচ্ছিক" value={vf.thumbnailUrl}
                      onChange={(e) => setVf({ ...vf, thumbnailUrl: e.target.value, thumbnailPreview: e.target.value })} />
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--border)] px-4 py-2.5 font-medium hover:border-[var(--accent)]">
                      <Upload size={17} /> কাস্টম থাম্বনেইল আপলোড (JPG/PNG/WebP)
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                        aria-label="কাস্টম থাম্বনেইল আপলোড"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadThumb.mutate(file);
                        }} />
                    </label>
                    <p className="text-xs text-[var(--dim)]">কিছু না দিলে YouTube-এর থাম্বনেইলই বসবে; তাও না থাকলে চ্যানেলের রঙের কার্ড দেখাবে।</p>
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className={labelCls}>দৃশ্যমানতা</span>
                  <div className="flex flex-wrap gap-2">
                    {([["public", "পাবলিক"], ["premium", "Premium"], ["unlisted", "আনলিস্টেড"]] as const).map(([v, label]) => (
                      <button key={v} type="button" aria-pressed={vf.visibility === v}
                        onClick={() => setVf({ ...vf, visibility: v })}
                        className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${vf.visibility === v ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="studio-publish" className={labelCls}>নির্ধারিত প্রকাশ (ঐচ্ছিক)</label>
                  <input id="studio-publish" aria-label="নির্ধারিত প্রকাশের সময়" type="datetime-local"
                    className={inputCls} value={vf.publishAt}
                    onChange={(e) => setVf({ ...vf, publishAt: e.target.value })} />
                </div>
              </div>
              {officialPlaylists.length > 0 && (
                <div>
                  <span className={labelCls}>প্লেলিস্টে যোগ করুন</span>
                  <div className="flex flex-wrap gap-2">
                    {officialPlaylists.map((p) => {
                      const inside = vf.playlistIds.includes(p.id);
                      return (
                        <button key={p.id} type="button" aria-pressed={inside}
                          onClick={() => setVf({
                            ...vf,
                            playlistIds: inside
                              ? vf.playlistIds.filter((id) => id !== p.id)
                              : [...vf.playlistIds, p.id],
                          })}
                          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${inside ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                          {inside ? "✓ " : ""}{p.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <button type="submit" disabled={saveVideo.isPending}
                  className="rounded-full bg-red-600 px-6 py-2.5 font-bold text-white disabled:opacity-60">
                  {vf.id ? "আপডেট করুন" : "সিঙ্ক ও প্রকাশ করুন"}
                </button>
                {vf.id > 0 && (
                  <button type="button" onClick={() => setVf(emptyVideoForm)}
                    className="rounded-full px-5 py-2.5 font-medium hover:bg-[var(--hover)]">বাতিল</button>
                )}
              </div>
            </form>
          </Card>

          <div className="space-y-4">
            <Card>
              <h4 className="font-bold">বাল্ক সিঙ্ক (একসঙ্গে অনেক ভিডিও)</h4>
              <p className="mt-1 text-sm text-[var(--dim)]">
                প্রতি লাইনে একটি করে YouTube ভিডিও লিংক দিন। প্লেলিস্টের লিংক দিলে তার ভিডিওগুলো আনার চেষ্টা করা হবে
                (API key ছাড়া সব প্লেলিস্ট পড়া যায় না — না হলে ভিডিও লিংকগুলো আলাদা লাইনে দিন)।
              </p>
              <form className="mt-4 space-y-4" onSubmit={(e) => {
                e.preventDefault();
                if (!bulkText.trim()) { setError("অন্তত একটি ভিডিও লিংক দিন।"); return; }
                setError(""); bulkImport.mutate();
              }}>
                <div>
                  <label htmlFor="studio-bulk" className={labelCls}>ভিডিও / প্লেলিস্ট লিংক (প্রতি লাইনে একটি)</label>
                  <textarea {...FIELDS.bulkImportVideos.text} id="studio-bulk" aria-label="বাল্ক ভিডিও লিংক" className={inputCls} rows={6}
                    placeholder={"https://www.youtube.com/watch?v=…\nhttps://youtu.be/…\nhttps://www.youtube.com/playlist?list=…"}
                    value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="studio-bulk-channel" className={labelCls}>চ্যানেল</label>
                    <select id="studio-bulk-channel" aria-label="বাল্ক সিঙ্কের চ্যানেল" className={inputCls}
                      value={bulkChannelId || (d.channels[0]?.id ?? 0)}
                      onChange={(e) => setBulkChannelId(Number(e.target.value))}>
                      {d.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="studio-bulk-chapter" className={labelCls}>অধ্যায় (সবার জন্য)</label>
                    <input {...FIELDS.bulkImportVideos.chapter} id="studio-bulk-chapter" aria-label="বাল্ক সিঙ্কের অধ্যায়" className={inputCls}
                      value={bulkChapter} onChange={(e) => setBulkChapter(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="studio-bulk-vis" className={labelCls}>দৃশ্যমানতা</label>
                    <select id="studio-bulk-vis" aria-label="বাল্ক সিঙ্কের দৃশ্যমানতা" className={inputCls}
                      value={bulkVisibility} onChange={(e) => setBulkVisibility(e.target.value)}>
                      <option value="public">পাবলিক</option>
                      <option value="premium">Premium</option>
                      <option value="unlisted">আনলিস্টেড</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="studio-bulk-playlist" className={labelCls}>প্লেলিস্টে যোগ (ঐচ্ছিক)</label>
                    <select id="studio-bulk-playlist" aria-label="বাল্ক সিঙ্কের প্লেলিস্ট" className={inputCls}
                      value={bulkPlaylistId} onChange={(e) => setBulkPlaylistId(Number(e.target.value))}>
                      <option value={0}>কোনো প্লেলিস্ট নয়</option>
                      {officialPlaylists.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                    </select>
                  </div>
                </div>
                <button type="submit" disabled={bulkImport.isPending}
                  className="rounded-full bg-red-600 px-6 py-2.5 font-bold text-white disabled:opacity-60">
                  {bulkImport.isPending ? "সিঙ্ক হচ্ছে…" : "সব সিঙ্ক করুন"}
                </button>
                {bulkResult && (
                  <div className="rounded-xl bg-[var(--surface2)] p-3.5 text-sm">
                    <p className="font-bold">{bn(bulkResult.imported)}টি ভিডিও সিঙ্ক হয়েছে।</p>
                    {bulkResult.errors.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[var(--dim)]">
                        {bulkResult.errors.map((err, i) => <li key={i}>{err}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </form>
            </Card>
            <Card>
              <h4 className="font-bold">YouTube চ্যানেল সিঙ্ক (API key ছাড়াই)</h4>
              <p className="mt-1 text-sm text-[var(--dim)]">
                আপনার চ্যানেলের লিংক, @হ্যান্ডল বা চ্যানেল ID দিলেই সর্বশেষ পাবলিক ভিডিওগুলো
                অটোমেটিক এই অ্যাপে চলে আসবে। প্লেলিস্টের লিংক দিলেও হবে।
              </p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
                <li>YouTube-এ আপনার চ্যানেলের পেজ খুলে লিংকটি কপি করুন — অথবা শুধু <strong>@হ্যান্ডল</strong> লিখলেও হবে (যেমন @NoorEducation)।</li>
                <li>চ্যানেল ID দিতে চাইলে: YouTube Studio → Settings → Channel → Advanced settings → Channel ID (UC দিয়ে শুরু)।</li>
                <li>নিচে লিংক বসান, কোন বিষয়ের চ্যানেলে ভিডিও যাবে তা বেছে নিন, তারপর <strong>“চ্যানেল সিঙ্ক করুন”</strong> চাপুন।</li>
                <li>সর্বশেষ আপলোডগুলো আসবে; আগেই থাকা ভিডিও ডুপ্লিকেট হবে না — বাদ যাবে।</li>
                <li>অনেক পুরনো ভিডিও আনতে সেই ভিডিওগুলোর <strong>প্লেলিস্ট লিংক</strong> দিন, অথবা উপরের বাল্ক সিঙ্কে লিংকগুলো লাইন ধরে দিন।</li>
                <li>ভিডিও অ্যাপের ভেতরে চলতে হলে YouTube-এ ভিডিওটি <strong>Public</strong> থাকতে হবে এবং embedding বন্ধ করা যাবে না (Studio → ভিডিও → Show more → “Allow embedding” চালু রাখুন)।</li>
              </ol>
              <form className="mt-4 space-y-4" onSubmit={(e) => {
                e.preventDefault();
                if (!channelSyncUrl.trim()) { setError("চ্যানেলের লিংক, @হ্যান্ডল বা চ্যানেল ID দিন।"); return; }
                setError(""); setChannelSyncResult(null); channelSync.mutate();
              }}>
                <div>
                  <label htmlFor="studio-channel-sync" className={labelCls}>চ্যানেল লিংক / @হ্যান্ডল / চ্যানেল ID / প্লেলিস্ট লিংক</label>
                  <input {...FIELDS.syncYouTubeChannel.input} id="studio-channel-sync"
                    aria-label="YouTube চ্যানেলের লিংক, হ্যান্ডল বা ID" className={inputCls}
                    placeholder="https://www.youtube.com/@NoorEducation"
                    value={channelSyncUrl} onChange={(e) => setChannelSyncUrl(e.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="studio-channel-dest" className={labelCls}>কোন Noor চ্যানেলে যাবে</label>
                    <select id="studio-channel-dest" aria-label="সিঙ্কের গন্তব্য চ্যানেল" className={inputCls}
                      value={channelSyncDest || (d.channels[0]?.id ?? 0)}
                      onChange={(e) => setChannelSyncDest(Number(e.target.value))}>
                      {d.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="studio-channel-chapter" className={labelCls}>অধ্যায় (ঐচ্ছিক)</label>
                    <input {...FIELDS.syncYouTubeChannel.chapter} id="studio-channel-chapter" aria-label="সিঙ্ক করা ভিডিওর অধ্যায়" className={inputCls}
                      value={channelSyncChapter} onChange={(e) => setChannelSyncChapter(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="studio-channel-vis" className={labelCls}>দৃশ্যমানতা</label>
                    <select id="studio-channel-vis" aria-label="সিঙ্ক করা ভিডিওর দৃশ্যমানতা" className={inputCls}
                      value={channelSyncVis} onChange={(e) => setChannelSyncVis(e.target.value)}>
                      <option value="public">পাবলিক</option>
                      <option value="unlisted">আনলিস্টেড</option>
                    </select>
                  </div>
                </div>
                <button type="submit" disabled={channelSync.isPending}
                  className="rounded-full bg-red-600 px-6 py-2.5 font-bold text-white disabled:opacity-60">
                  {channelSync.isPending ? "সিঙ্ক হচ্ছে…" : "চ্যানেল সিঙ্ক করুন"}
                </button>
                {channelSyncResult && (
                  <div className="rounded-xl bg-[var(--surface2)] p-3.5 text-sm" role="status">
                    <p className="font-bold">
                      {channelSyncResult.channelTitle ? `“${channelSyncResult.channelTitle}” — ` : ""}
                      {bn(channelSyncResult.imported)}টি নতুন ভিডিও এসেছে, {bn(channelSyncResult.skipped)}টি আগেই ছিল।
                    </p>
                    <p className="mt-1 text-[var(--dim)]">
                      ফিডে পাওয়া গেছে {bn(channelSyncResult.feedCount)}টি ভিডিও
                      {channelSyncResult.resolvedChannelId ? ` · চ্যানেল ID: ${channelSyncResult.resolvedChannelId}` : ""}।
                      নতুন ভিডিও আপলোডের পর আবার সিঙ্ক চাপলেই সেগুলোও আসবে।
                    </p>
                    {channelSyncResult.errors.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[var(--dim)]">
                        {channelSyncResult.errors.map((err, i) => <li key={i}>{err}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </form>
            </Card>
          </div>
        </div>
      )}

      {tab === "channels" && (
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
          <Card>
            <h4 className="font-bold">{cf.id ? "চ্যানেল এডিট করুন" : "নতুন চ্যানেল বানান"}</h4>
            <form className="mt-4 space-y-4" onSubmit={(e) => {
              e.preventDefault();
              if (!cf.name.trim()) { setError("চ্যানেলের নাম দিন।"); return; }
              setError(""); saveChannel.mutate();
            }}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="studio-ch-name" className={labelCls}>চ্যানেলের নাম *</label>
                  <input {...FIELDS.upsertChannel.channel.name} id="studio-ch-name" aria-label="চ্যানেলের নাম" className={inputCls}
                    placeholder="যেমন: বাংলা ১ম পত্র" value={cf.name}
                    onChange={(e) => setCf({ ...cf, name: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-ch-handle" className={labelCls}>হ্যান্ডেল</label>
                  <input {...FIELDS.upsertChannel.channel.handle} id="studio-ch-handle" aria-label="চ্যানেলের হ্যান্ডেল" className={inputCls}
                    placeholder="@bangla-1st" value={cf.handle}
                    onChange={(e) => setCf({ ...cf, handle: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-ch-subject" className={labelCls}>বিষয়</label>
                  <input {...FIELDS.upsertChannel.channel.subject} id="studio-ch-subject" aria-label="চ্যানেলের বিষয়" className={inputCls}
                    placeholder="যেমন: বাংলা" value={cf.subject}
                    onChange={(e) => setCf({ ...cf, subject: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-ch-paper" className={labelCls}>পত্র</label>
                  <input {...FIELDS.upsertChannel.channel.paper} id="studio-ch-paper" aria-label="চ্যানেলের পত্র" className={inputCls}
                    placeholder="১ম পত্র / ২য় পত্র" value={cf.paper}
                    onChange={(e) => setCf({ ...cf, paper: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-ch-avatar" className={labelCls}>অ্যাভাটারের অক্ষর</label>
                  <input {...FIELDS.upsertChannel.channel.avatarText} id="studio-ch-avatar" aria-label="অ্যাভাটারের অক্ষর" className={inputCls}
                    placeholder="অ" value={cf.avatarText}
                    onChange={(e) => setCf({ ...cf, avatarText: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="studio-ch-order" className={labelCls}>ক্রম</label>
                  <input {...FIELDS.upsertChannel.channel.sortOrder} id="studio-ch-order" aria-label="চ্যানেলের ক্রম" className={inputCls}
                    value={cf.sortOrder} onChange={(e) => setCf({ ...cf, sortOrder: e.target.value })} />
                </div>
              </div>
              <div>
                <span className={labelCls}>অ্যাভাটার ও কার্ডের রঙ</span>
                <div className="flex flex-wrap gap-2">
                  {VC_GRADIENTS.map(([label, gradient]) => (
                    <button key={gradient} type="button" aria-label={`রঙ: ${label}`}
                      aria-pressed={cf.color === gradient}
                      onClick={() => setCf({ ...cf, color: gradient, bannerColor: gradient })}
                      className={`h-10 w-10 rounded-full ${cf.color === gradient ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]" : ""}`}
                      style={{ background: gradient }} />
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="studio-ch-desc" className={labelCls}>চ্যানেলের বিবরণ</label>
                <textarea {...FIELDS.upsertChannel.channel.description} id="studio-ch-desc" aria-label="চ্যানেলের বিবরণ" className={inputCls} rows={3}
                  value={cf.description} onChange={(e) => setCf({ ...cf, description: e.target.value })} />
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" checked={cf.active}
                  onChange={(e) => setCf({ ...cf, active: e.target.checked })}
                  className="h-5 w-5 accent-[var(--accent)]" />
                চ্যানেলটি ছাত্রদের কাছে দেখা যাবে
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={saveChannel.isPending}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
                  {cf.id ? "আপডেট করুন" : "চ্যানেল বানান"}
                </button>
                {cf.id > 0 && (
                  <button type="button" onClick={() => setCf(emptyChannelForm)}
                    className="rounded-full px-5 py-2.5 font-medium hover:bg-[var(--hover)]">বাতিল</button>
                )}
              </div>
            </form>
          </Card>
          <Card>
            <h4 className="font-bold">সব চ্যানেল ({bn(d.channels.length)})</h4>
            <ul className="mt-3 space-y-2">
              {d.channels.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--hover)]">
                  <VcAvatar channel={c} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{c.name}{c.isSample ? " · নমুনা" : ""}{!c.active ? " · লুকানো" : ""}</span>
                    <span className="text-xs text-[var(--dim)]">
                      {c.handle} · {bn(c.videoCount)}টি ভিডিও · {bn(c.subscribers)} সাবস্ক্রাইবার
                    </span>
                  </span>
                  <button type="button" aria-label={`এডিট: ${c.name}`}
                    onClick={() => setCf({
                      id: c.id, name: c.name, handle: c.handle, subject: c.subject, paper: c.paper,
                      description: c.description, avatarText: c.avatarText, color: c.color,
                      bannerColor: c.bannerColor, sortOrder: "0", active: c.active,
                    })}
                    className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                    এডিট
                  </button>
                  <button type="button" aria-label={`মুছুন: ${c.name}`}
                    onClick={() => deleteChannel.mutate(c.id)}
                    className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-bold text-red-300">
                    মুছুন
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "playlists" && (
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
          <Card>
            <h4 className="font-bold">{pf.id ? "প্লেলিস্ট এডিট করুন" : "অফিসিয়াল প্লেলিস্ট বানান"}</h4>
            <form className="mt-4 space-y-4" onSubmit={(e) => {
              e.preventDefault();
              if (!pf.title.trim()) { setError("প্লেলিস্টের নাম দিন।"); return; }
              setError(""); savePlaylist.mutate();
            }}>
              <div>
                <label htmlFor="studio-pl-title" className={labelCls}>নাম *</label>
                <input {...FIELDS.studioUpsertPlaylist.title} id="studio-pl-title" aria-label="প্লেলিস্টের নাম" className={inputCls}
                  placeholder="যেমন: পদার্থবিজ্ঞান ১ম পত্র — অধ্যায়ভিত্তিক" value={pf.title}
                  onChange={(e) => setPf({ ...pf, title: e.target.value })} />
              </div>
              <div>
                <label htmlFor="studio-pl-desc" className={labelCls}>বিবরণ</label>
                <textarea {...FIELDS.studioUpsertPlaylist.description} id="studio-pl-desc" aria-label="প্লেলিস্টের বিবরণ" className={inputCls} rows={2}
                  value={pf.description} onChange={(e) => setPf({ ...pf, description: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="studio-pl-channel" className={labelCls}>চ্যানেল</label>
                  <select id="studio-pl-channel" aria-label="প্লেলিস্টের চ্যানেল" className={inputCls}
                    value={pf.channelId} onChange={(e) => setPf({ ...pf, channelId: Number(e.target.value) })}>
                    <option value={0}>কোনো চ্যানেল নয়</option>
                    {d.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="studio-pl-vis" className={labelCls}>দৃশ্যমানতা</label>
                  <select id="studio-pl-vis" aria-label="প্লেলিস্টের দৃশ্যমানতা" className={inputCls}
                    value={pf.visibility} onChange={(e) => setPf({ ...pf, visibility: e.target.value })}>
                    <option value="public">পাবলিক</option>
                    <option value="private">ব্যক্তিগত</option>
                  </select>
                </div>
              </div>
              <div>
                <span className={labelCls}>ভিডিও বাছুন (বাছাইয়ের ক্রমেই সাজবে) — {bn(pf.videoIds.length)}টি বাছাই</span>
                <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-[var(--border)] p-2">
                  {d.videos
                    .filter((v) => !pf.channelId || v.channelId === pf.channelId)
                    .map((v) => {
                      const idx = pf.videoIds.indexOf(v.id);
                      return (
                        <li key={v.id}>
                          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--hover)]">
                            <input type="checkbox" checked={idx >= 0}
                              onChange={(e) => setPf({
                                ...pf,
                                videoIds: e.target.checked
                                  ? [...pf.videoIds, v.id]
                                  : pf.videoIds.filter((id) => id !== v.id),
                              })}
                              className="h-4.5 w-4.5 shrink-0 accent-[var(--accent)]" />
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-1 font-medium">{v.title}</span>
                              <span className="text-xs text-[var(--dim)]">{channelName(v.channelId)}{v.chapter ? ` · ${v.chapter}` : ""}</span>
                            </span>
                            {idx >= 0 && (
                              <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--on-accent)]">
                                {bn(idx + 1)}
                              </span>
                            )}
                          </label>
                        </li>
                      );
                    })}
                </ul>
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={savePlaylist.isPending}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
                  {pf.id ? "আপডেট করুন" : "প্লেলিস্ট বানান"}
                </button>
                {pf.id > 0 && (
                  <button type="button"
                    onClick={() => setPf({ id: 0, title: "", description: "", channelId: 0, visibility: "public", videoIds: [] })}
                    className="rounded-full px-5 py-2.5 font-medium hover:bg-[var(--hover)]">বাতিল</button>
                )}
              </div>
            </form>
          </Card>
          <Card>
            <h4 className="font-bold">অফিসিয়াল প্লেলিস্ট ({bn(officialPlaylists.length)})</h4>
            <ul className="mt-3 space-y-2">
              {officialPlaylists.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--hover)]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)]">
                    <ListVideo size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.title}{p.isSample ? " · নমুনা" : ""}</span>
                    <span className="text-xs text-[var(--dim)]">
                      {p.channelId ? channelName(p.channelId) : "সাধারণ"} · {bn(p.videoIds.length)}টি ভিডিও · {p.visibility === "public" ? "পাবলিক" : "ব্যক্তিগত"}
                    </span>
                  </span>
                  <button type="button" aria-label={`এডিট: ${p.title}`}
                    onClick={() => setPf({
                      id: p.id, title: p.title, description: p.description,
                      channelId: p.channelId ?? 0, visibility: p.visibility, videoIds: [...p.videoIds],
                    })}
                    className="rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
                    এডিট
                  </button>
                  <button type="button" aria-label={`মুছুন: ${p.title}`}
                    onClick={() => deletePlaylist.mutate(p.id)}
                    className="rounded-full border border-red-500/60 px-4 py-1.5 text-sm font-bold text-red-300">
                    মুছুন
                  </button>
                </li>
              ))}
              {officialPlaylists.length === 0 && <li className="py-6 text-center text-[var(--dim)]">এখনো অফিসিয়াল প্লেলিস্ট নেই।</li>}
            </ul>
          </Card>
        </div>
      )}

      {tab === "comments" && (
        <Card className="mt-4">
          <h4 className="font-bold">মন্তব্য মডারেশন</h4>
          <p className="mt-1 text-sm text-[var(--dim)]">পিন করলে মন্তব্য সবার উপরে থাকবে; লুকালে ছাত্ররা দেখতে পাবে না।</p>
          <ul className="mt-4 space-y-3">
            {d.comments.map((c) => (
              <li key={c.id} className={`rounded-xl border border-[var(--border)] p-3.5 ${c.hidden ? "opacity-55" : ""}`}>
                <p className="text-sm">
                  <span className="font-semibold">@{c.authorName}</span>
                  <span className="ml-2 text-xs text-[var(--dim)]">{vcTimeAgo(c.createdAt)} · {c.videoTitle}</span>
                  {c.pinned && <span className="ml-2 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-[11px] font-bold">পিন করা</span>}
                  {c.hidden && <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-bold text-red-300">লুকানো</span>}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => moderate.mutate({ id: c.id, action: c.pinned ? "unpin" : "pin" })}
                    className="flex items-center gap-1 rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-sm font-semibold">
                    <Pin size={14} /> {c.pinned ? "পিন সরান" : "পিন করুন"}
                  </button>
                  <button type="button" onClick={() => moderate.mutate({ id: c.id, action: c.hidden ? "show" : "hide" })}
                    className="flex items-center gap-1 rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-sm font-semibold">
                    <EyeOff size={14} /> {c.hidden ? "দেখান" : "লুকান"}
                  </button>
                  <button type="button" onClick={() => moderate.mutate({ id: c.id, action: "delete" })}
                    className="flex items-center gap-1 rounded-full bg-red-500/10 px-3.5 py-1.5 text-sm font-semibold text-red-300">
                    <Trash2 size={14} /> মুছুন
                  </button>
                </div>
              </li>
            ))}
            {d.comments.length === 0 && <li className="py-8 text-center text-[var(--dim)]">এখনো কোনো মন্তব্য নেই।</li>}
          </ul>
        </Card>
      )}
    </div>
  );
}
