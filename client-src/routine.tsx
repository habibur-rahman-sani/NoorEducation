// "আমার রুটিন" — personal varsity-admission study tracker.
// Plan: 27 Dec 2026 (from Maghrib) → 29 Jan 2027, Chattogram exam
// 30 Jan 2027. Subjects: Physics, Chemistry, Biology, English
// (no Higher Math, no written). Phase 1 finish syllabus, then two
// revisions. The plan is generated deterministically here; each
// logged-in user's ticks / renamed titles / own blocks persist in
// MongoDB via getRoutineState/saveRoutineState. Guests keep the same
// state in localStorage and are prompted to sign in to save it safely.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, Flame, Pencil,
  Plus, Target, Trash2, X,
} from "lucide-react";
import { api } from "./api";

const bn = (n: number | string) =>
  String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);

type BlockType = "class" | "practice" | "english" | "weekly" | "model" | "revision" | "other";
interface Block { id: string; date: string; time: string; subject: string; type: BlockType; title: string }
interface Day { date: string; phase: number; blocks: Block[] }
interface RoutineState {
  v: 1;
  status: Record<string, "done" | "failed">;
  titles: Record<string, string>;
  custom: Block[];
  deleted: string[];
}
const EMPTY: RoutineState = { v: 1, status: {}, titles: {}, custom: [], deleted: [] };

const TYPE_BN: Record<BlockType, string> = {
  class: "ক্লাস", practice: "প্র্যাকটিস", english: "English",
  weekly: "উইকলি পরীক্ষা", model: "মডেল টেস্ট", revision: "রিভিশন", other: "কাজ",
};
const SUBJECT_COLOR: Record<string, string> = {
  "রসায়ন": "#f59e0b", "পদার্থবিজ্ঞান": "#3ea6ff", "জীববিজ্ঞান": "#22c55e",
  "English": "#a78bfa", "সব বিষয়": "#f472b6", "নিজের কাজ": "#94a3b8",
};
export const PHASES = [
  { n: 1, name: "ধাপ ১ · সিলেবাস শেষ", range: "২৭ ডিসেম্বর – ১৮ জানুয়ারি", start: "2026-12-27" },
  { n: 2, name: "ধাপ ২ · রিভিশন ১", range: "১৯ – ২৪ জানুয়ারি", start: "2027-01-19" },
  { n: 3, name: "ধাপ ৩ · রিভিশন ২", range: "২৫ – ২৮ জানুয়ারি", start: "2027-01-25" },
  { n: 4, name: "পরীক্ষার আগের দিন", range: "২৯ জানুয়ারি", start: "2027-01-29" },
];

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayDhaka(): string {
  // Asia/Dhaka calendar date regardless of device timezone.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}
const BN_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const BN_DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
function prettyDate(key: string): string {
  const d = new Date(`${key}T12:00:00`);
  return `${BN_DAYS[d.getDay()]}, ${bn(d.getDate())} ${BN_MONTHS[d.getMonth()]}`;
}

// ---- deterministic plan generation ----
const SLOT_TIMES = [
  ["সকাল ৭:০০ – ৯:৩০", "সকাল ৯:৩০ – ১০:১৫"],
  ["সকাল ১০:৩০ – দুপুর ১:০০", "দুপুর ২:০০ – ২:৪৫"],
  ["দুপুর ৩:০০ – বিকেল ৫:৩০", "সন্ধ্যা ৬:০০ – ৬:৪৫"],
] as const;

function buildPlan(): Day[] {
  const days: Day[] = [];
  const classNo: Record<string, number> = {};
  const start = new Date("2026-12-27T12:00:00");
  let phase1Index = 0;
  for (let i = 0; i < 34; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const date = dateKey(d);
    const phase = date <= "2027-01-18" ? 1 : date <= "2027-01-24" ? 2 : date <= "2027-01-28" ? 3 : 4;
    const blocks: Block[] = [];
    let seq = 0;
    const add = (time: string, subject: string, type: BlockType, title: string) => {
      blocks.push({ id: `${date}#${seq++}`, date, time, subject, type, title });
    };
    const classBlock = (slot: number, subject: string) => {
      classNo[subject] = (classNo[subject] ?? 0) + 1;
      add(SLOT_TIMES[slot]![0], subject, subject === "English" ? "english" : "class",
        `${subject} ক্লাস ${bn(classNo[subject])} — পরের অধ্যায় (অধ্যায়ের নাম লিখে নিন)`);
      add(SLOT_TIMES[slot]![1], subject, "practice",
        `${subject} প্র্যাকটিস — ক্লাসের অধ্যায়ের MCQ + বইয়ের অনুশীলনী (৪৫ মিনিট)`);
    };

    if (date === "2026-12-27") {
      // First evening, from Maghrib.
      classNo["রসায়ন"] = 1;
      add("মাগরিবের পর ৫:৩০ – রাত ৮:০০", "রসায়ন", "class",
        "রসায়ন ক্লাস ১ — পরের অধ্যায় (অধ্যায়ের নাম লিখে নিন)");
      add("রাত ৮:০০ – ৮:৪৫", "রসায়ন", "practice",
        "রসায়ন প্র্যাকটিস — ক্লাসের অধ্যায়ের MCQ (৪৫ মিনিট)");
      add("রাত ৯:০০ – ১০:০০", "English", "english",
        "English ১ ঘণ্টা — Grammar (parts of speech / tense) + ২০টা Vocabulary");
      phase1Index++;
    } else if (phase === 1) {
      const isFriday = d.getDay() === 5;
      if (isFriday) {
        // Weekly exam day: one class in the morning, exam in the afternoon.
        classBlock(0, "রসায়ন");
        add("দুপুর ২:৩০ – বিকেল ৪:৩০", "সব বিষয়", "weekly",
          "উইকলি পরীক্ষা — পুরোটা দাও (গণিতের প্রশ্ন থাকলে সেগুলো বাদ, বাকি সব উত্তর করো)");
        add("বিকেল ৪:৩০ – ৫:৩০", "সব বিষয়", "revision",
          "উইকলি পরীক্ষার ভুল দেখা — ভুলগুলো ভুলের খাতায় লিখে রাখো (১ ঘণ্টা)");
        add("সন্ধ্যা ৬:০০ – ৭:০০", "English", "english",
          "English ১ ঘণ্টা — Grammar + Vocabulary + Synonym/Antonym");
        add("রাত ৭:১৫ – ৮:০০", "জীববিজ্ঞান", "practice",
          "জীববিজ্ঞান MCQ প্র্যাকটিস — এক অধ্যায়ের প্রশ্ন (৪৫ মিনিট)");
      } else {
        // 4-day rotation: Chemistry every day (restoration subject),
        // Biology lighter (already fluent), English class every 4th day
        // replaces one slot; other days English 1h in the evening.
        const pattern = phase1Index % 4;
        if (pattern === 0) { classBlock(0, "রসায়ন"); classBlock(1, "পদার্থবিজ্ঞান"); classBlock(2, "জীববিজ্ঞান"); }
        else if (pattern === 1) { classBlock(0, "পদার্থবিজ্ঞান"); classBlock(1, "রসায়ন"); classBlock(2, "English"); }
        else if (pattern === 2) {
          classBlock(0, "রসায়ন");
          add(SLOT_TIMES[1]![0], "জীববিজ্ঞান", "practice",
            "জীববিজ্ঞান MCQ প্র্যাকটিস — দুই অধ্যায়ের প্রশ্নব্যাংক + বইয়ের লাইন (ক্লাস নয়, শুধু প্র্যাকটিস)");
          add(SLOT_TIMES[1]![1], "জীববিজ্ঞান", "revision",
            "জীববিজ্ঞান ভুলগুলো দেখা + কঠিন তথ্য নোট করা (৪৫ মিনিট)");
          classBlock(2, "পদার্থবিজ্ঞান");
        } else { classBlock(0, "জীববিজ্ঞান"); classBlock(1, "রসায়ন"); classBlock(2, "পদার্থবিজ্ঞান"); }
        if (pattern !== 1) {
          add("রাত ৭:০০ – ৮:০০", "English", "english",
            "English ১ ঘণ্টা — Grammar + Vocabulary + Preposition");
        } else {
          add("রাত ৭:০০ – ৭:৩০", "English", "english",
            "English Vocabulary ঝালাই — আজকের ক্লাসের শব্দগুলো (৩০ মিনিট)");
        }
      }
      phase1Index++;
    } else if (phase === 2) {
      const pairs: [string, string][] = [
        ["রসায়ন", "পদার্থবিজ্ঞান"], ["জীববিজ্ঞান", "English"], ["রসায়ন", "জীববিজ্ঞান"],
        ["পদার্থবিজ্ঞান", "English"], ["রসায়ন", "পদার্থবিজ্ঞান"], ["জীববিজ্ঞান", "রসায়ন"],
      ];
      const idx = Math.min(5, Math.round((d.getTime() - new Date("2027-01-19T12:00:00").getTime()) / 86400000));
      const [a, b] = pairs[idx]!;
      add("সকাল ৭:০০ – ৯:৩০", a, "revision",
        `${a} রিভিশন — অধ্যায় ধরে ফর্মুলা/নোট ঝালাই + বিগত বছরের MCQ`);
      add("সকাল ১০:০০ – দুপুর ১২:৩০", b, "revision",
        `${b} রিভিশন — অধ্যায় ধরে ফর্মুলা/নোট ঝালাই + বিগত বছরের MCQ`);
      add("দুপুর ২:০০ – ৩:৩০", "সব বিষয়", "model",
        "ফুল মডেল টেস্ট — চট্টগ্রাম প্যাটার্ন (English + পদার্থ + রসায়ন + জীববিজ্ঞান), সময় ধরে");
      add("বিকেল ৪:০০ – ৫:০০", "সব বিষয়", "revision",
        "মডেল টেস্টের ভুল দেখা — ভুলের খাতা হালনাগাদ (১ ঘণ্টা)");
      add("সন্ধ্যা ৬:০০ – ৭:০০", "English", "english",
        "English ১ ঘণ্টা — Vocabulary + Grammar-এর দুর্বল জায়গা");
      add("রাত ৭:১৫ – ৮:০০", "রসায়ন", "practice",
        "রসায়ন MCQ প্র্যাকটিস — দুর্বল অধ্যায় (৪৫ মিনিট)");
    } else if (phase === 3) {
      add("সকাল ৭:০০ – ৯:০০", "রসায়ন", "revision",
        "রসায়ন দুর্বল অধ্যায় রিভিশন — শুধু যেখানে ভুল বেশি হয়েছে");
      add("সকাল ৯:৩০ – ১১:৩০", "পদার্থবিজ্ঞান", "revision",
        "পদার্থবিজ্ঞান দুর্বল অধ্যায় + ফর্মুলা শিট রিভিশন");
      add("দুপুর ১২:০০ – ১:৩০", "সব বিষয়", "model",
        "ফুল মডেল টেস্ট — চট্টগ্রাম বিগত বছরের প্রশ্ন, পরীক্ষার সময় ধরে");
      add("দুপুর ২:৩০ – ৩:৩০", "সব বিষয়", "revision",
        "ভুলের খাতা পুরোটা পড়া — একই ভুল যেন আর না হয় (১ ঘণ্টা)");
      add("বিকেল ৪:০০ – ৫:৩০", "জীববিজ্ঞান", "revision",
        "জীববিজ্ঞান — বইয়ের লাইন ধরে দ্রুত ঝালাই (তথ্যভিত্তিক প্রশ্ন)");
      add("সন্ধ্যা ৬:০০ – ৭:০০", "English", "english",
        "English ১ ঘণ্টা — Synonym/Antonym + Preposition + Vocabulary");
    } else {
      add("সকাল ৯:০০ – ১১:০০", "সব বিষয়", "revision",
        "হালকা রিভিশন — সব বিষয়ের ফর্মুলা শিট একবার চোখ বুলানো");
      add("দুপুর ১২:০০ – ১:০০", "সব বিষয়", "revision",
        "ভুলের খাতা শেষবার পড়া (১ ঘণ্টা)");
      add("বিকেল ৪:০০ – ৫:০০", "নিজের কাজ", "other",
        "পরীক্ষার প্রস্তুতি — প্রবেশপত্র, কলম, কেন্দ্রে যাওয়ার পথ ঠিক করে রাখা");
      add("রাত ৯:৩০-এর মধ্যে", "নিজের কাজ", "other",
        "তাড়াতাড়ি ঘুম — কাল ৩০ জানুয়ারি চট্টগ্রাম বিশ্ববিদ্যালয়ের পরীক্ষা 🎯");
    }
    days.push({ date, phase, blocks });
  }
  return days;
}
const PLAN = buildPlan();
const ALL_BLOCKS = PLAN.flatMap((d) => d.blocks);

function parseState(raw: string | null): RoutineState {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw);
    return {
      v: 1,
      status: v.status ?? {}, titles: v.titles ?? {},
      custom: Array.isArray(v.custom) ? v.custom : [],
      deleted: Array.isArray(v.deleted) ? v.deleted : [],
    };
  } catch { return EMPTY; }
}

export function RoutinePage({ token, onBack, onRequireLogin }: {
  token: string; onBack: () => void; onRequireLogin: () => void;
}) {
  const today = todayDhaka();
  const initialDate = PLAN.some((d) => d.date === today) ? today
    : today < PLAN[0]!.date ? PLAN[0]!.date : PLAN[PLAN.length - 1]!.date;
  const [date, setDate] = useState(initialDate);
  const [state, setState] = useState<RoutineState>(() =>
    parseState(localStorage.getItem("noor_routine_state")));
  const [loaded, setLoaded] = useState(!token);
  const [saveMsg, setSaveMsg] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("");
  const saveTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Load server state when logged in; if server is empty but this device
  // has guest ticks, carry them up so nothing is lost.
  useEffect(() => {
    if (!token) { setLoaded(true); return; }
    let alive = true;
    (async () => {
      try {
        const r = await api.getRoutineState({ token });
        if (!alive) return;
        const server = parseState(r?.data ?? null);
        const local = parseState(localStorage.getItem("noor_routine_state"));
        const serverEmpty = !Object.keys(server.status).length && !server.custom.length;
        const localHas = Object.keys(local.status).length || local.custom.length;
        if (serverEmpty && localHas) {
          setState(local);
          await api.saveRoutineState({ token, data: JSON.stringify(local) }).catch(() => {});
        } else {
          setState(server);
          localStorage.setItem("noor_routine_state", JSON.stringify(server));
        }
      } catch { /* keep local copy */ }
      if (alive) setLoaded(true);
    })();
    return () => { alive = false; };
  }, [token]);

  const persist = (next: RoutineState) => {
    setState(next);
    localStorage.setItem("noor_routine_state", JSON.stringify(next));
    if (!token) { setSaveMsg("এই ডিভাইসে সেভ হয়েছে — সব জায়গায় রাখতে সাইন ইন করুন"); return; }
    setSaveMsg("সেভ হচ্ছে…");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      try {
        await api.saveRoutineState({ token, data: JSON.stringify(stateRef.current) });
        setSaveMsg("সেভ হয়েছে ✓");
      } catch { setSaveMsg("সার্ভারে সেভ হয়নি — ইন্টারনেট দেখে আবার টিক দিন"); }
    }, 500);
  };

  const dayBlocks = (d: Day): Block[] => [
    ...d.blocks.filter((b) => !state.deleted.includes(b.id)),
    ...state.custom.filter((b) => b.date === d.date),
  ];
  const titleOf = (b: Block) => state.titles[b.id] ?? b.title;
  const dayPct = (d: Day) => {
    const bs = dayBlocks(d);
    if (!bs.length) return 0;
    return Math.round((bs.filter((b) => state.status[b.id] === "done").length / bs.length) * 100);
  };

  const stats = useMemo(() => {
    const phasePct = PHASES.map((p) => {
      const bs = PLAN.filter((d) => d.phase === p.n).flatMap(dayBlocks);
      const done = bs.filter((b) => state.status[b.id] === "done").length;
      return { ...p, pct: bs.length ? Math.round((done / bs.length) * 100) : 0, done, total: bs.length };
    });
    // Streak: consecutive fully-done days ending today (or yesterday if
    // today is not finished yet).
    let streak = 0;
    const past = PLAN.filter((d) => d.date <= today);
    for (let i = past.length - 1; i >= 0; i--) {
      const d = past[i]!;
      if (dayPct(d) === 100) streak++;
      else if (d.date === today) continue;
      else break;
    }
    const examIn = Math.round(
      (new Date("2027-01-30T12:00:00").getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);
    return { phasePct, streak, examIn };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, today]);

  const day = PLAN.find((d) => d.date === date) ?? PLAN[0]!;
  const blocks = dayBlocks(day);
  const doneCount = blocks.filter((b) => state.status[b.id] === "done").length;
  const failedCount = blocks.filter((b) => state.status[b.id] === "failed").length;
  const dayIndex = PLAN.findIndex((d) => d.date === date);

  const setStatus = (id: string, s: "done" | "failed") => {
    const status = { ...state.status };
    if (status[id] === s) delete status[id]; else status[id] = s;
    persist({ ...state, status });
  };
  const saveTitle = (id: string) => {
    const t = editText.trim();
    if (t) persist({ ...state, titles: { ...state.titles, [id]: t } });
    setEditing(null);
  };
  const deleteBlock = (b: Block) => {
    if (state.custom.some((c) => c.id === b.id)) {
      persist({ ...state, custom: state.custom.filter((c) => c.id !== b.id) });
    } else {
      persist({ ...state, deleted: [...state.deleted, b.id] });
    }
  };
  const addBlock = () => {
    const t = newTitle.trim();
    if (!t) return;
    const b: Block = {
      id: `custom-${Date.now()}`, date, time: newTime.trim() || "নিজের সময়",
      subject: "নিজের কাজ", type: "other", title: t,
    };
    persist({ ...state, custom: [...state.custom, b] });
    setNewTitle(""); setNewTime(""); setAdding(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl pb-10 pt-4">
      <button type="button" onClick={onBack}
        className="mb-3 flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
        <ChevronLeft size={18} /> পেছনে
      </button>

      <div className="study-card rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <CalendarDays className="text-[var(--accent)]" /> আমার রুটিন
          <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">routine-cu-v1</span>
        </h1>
        <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
          লক্ষ্য: <strong className="text-[var(--text)]">৩০ জানুয়ারি ২০২৭, চট্টগ্রাম বিশ্ববিদ্যালয় A ইউনিট</strong>
          {stats.examIn > 0 ? <> — আর <strong className="text-[var(--text)]">{bn(stats.examIn)} দিন</strong> বাকি</> : null}।
          বিষয়: পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, English (উচ্চতর গণিত ও লিখিত নেই)।
          প্রতিদিন ৩টা ক্লাস (প্রতিটা আড়াই ঘণ্টা) + ক্লাসের পরপরই ৪৫ মিনিট প্র্যাকটিস + English ১ ঘণ্টা।
          শুক্রবার উইকলি পরীক্ষা (গণিতের অংশ বাদ)। ১৮ জানুয়ারির মধ্যে সিলেবাস শেষ, তারপর দুইবার রিভিশন।
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.phasePct.map((p) => (
            <button key={p.n} type="button" onClick={() => setDate(p.start)}
              className={`rounded-2xl border p-3 text-left transition hover:border-[var(--accent)] ${day.phase === p.n ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)] bg-[var(--surface2)]"}`}>
              <span className="block text-[13px] font-bold leading-snug">{p.name}</span>
              <span className="block text-xs text-[var(--dim)]">{p.range}</span>
              <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[var(--border)]">
                <span className="block h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${p.pct}%` }} />
              </span>
              <span className="mt-1 block text-xs font-semibold text-[var(--dim)]">
                {bn(p.pct)}% · {bn(p.done)}/{bn(p.total)} ব্লক
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
          <span className="flex items-center gap-1.5">
            <Flame size={17} className="text-amber-500" />
            টানা সম্পূর্ণ দিন: {bn(stats.streak)} দিন
          </span>
          <span className="flex items-center gap-1.5 text-[var(--dim)]">
            <Target size={16} /> আজ: {prettyDate(today)}
          </span>
          {saveMsg && <span className="text-[var(--dim)]" role="status">{saveMsg}</span>}
        </p>
        {!token && (
          <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm leading-relaxed">
            টিকগুলো এখন এই ডিভাইসেই সেভ হচ্ছে।{" "}
            <button type="button" onClick={onRequireLogin}
              className="font-bold text-[var(--accent)] underline underline-offset-2">সাইন ইন করলে</button>{" "}
            টিক অ্যাকাউন্টে সেভ থাকবে — মোবাইল/কম্পিউটার সব জায়গা থেকে দেখা যাবে, রিফ্রেশেও হারাবে না।
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button type="button" aria-label="আগের দিন" disabled={dayIndex <= 0}
          onClick={() => setDate(PLAN[dayIndex - 1]!.date)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40">
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-lg font-bold">
            {prettyDate(date)}{date === today ? " · আজ" : ""}
          </p>
          <p className="text-sm text-[var(--dim)]">
            {PHASES[day.phase - 1]!.name} · দিন {bn(dayIndex + 1)}/{bn(PLAN.length)} ·
            {" "}হয়েছে {bn(doneCount)} · হয়নি {bn(failedCount)} · বাকি {bn(blocks.length - doneCount - failedCount)}
            {" "}({bn(dayPct(day))}%)
          </p>
        </div>
        <button type="button" aria-label="পরের দিন" disabled={dayIndex >= PLAN.length - 1}
          onClick={() => setDate(PLAN[dayIndex + 1]!.date)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40">
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${dayPct(day)}%` }} />
      </div>
      {date !== today && PLAN.some((d) => d.date === today) && (
        <button type="button" onClick={() => setDate(today)}
          className="mt-3 rounded-full border border-[var(--accent)] px-4 py-1.5 text-sm font-bold text-[var(--accent)]">
          আজকের দিনে ফিরুন
        </button>
      )}

      {!loaded ? (
        <p className="mt-8 text-center text-[var(--dim)]" role="status">রুটিন লোড হচ্ছে…</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {blocks.map((b) => {
            const st = state.status[b.id];
            const color = SUBJECT_COLOR[b.subject] ?? "#94a3b8";
            return (
              <li key={b.id}
                className={`study-card rounded-2xl border bg-[var(--surface)] p-4 ${st === "done" ? "border-emerald-500/60" : st === "failed" ? "border-red-500/50" : "border-[var(--border)]"}`}>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="rounded-full px-2.5 py-0.5 font-bold text-black" style={{ background: color }}>
                    {b.subject}
                  </span>
                  <span className="rounded-full bg-[var(--surface2)] px-2.5 py-0.5 font-semibold text-[var(--dim)]">
                    {TYPE_BN[b.type]}
                  </span>
                  <span className="font-semibold text-[var(--dim)]">{b.time}</span>
                  <span className="ml-auto flex gap-1">
                    <button type="button" aria-label="নাম বদলান"
                      onClick={() => { setEditing(b.id); setEditText(titleOf(b)); }}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)] hover:text-[var(--text)]">
                      <Pencil size={15} />
                    </button>
                    <button type="button" aria-label="ব্লক মুছুন" onClick={() => deleteBlock(b)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--hover)] hover:text-red-500">
                      <Trash2 size={15} />
                    </button>
                  </span>
                </div>
                {editing === b.id ? (
                  <div className="mt-2.5 flex gap-2">
                    <input value={editText} onChange={(e) => setEditText(e.target.value)}
                      aria-label="ব্লকের নতুন নাম" autoFocus
                      onKeyDown={(e) => { if (e.key === "Enter") saveTitle(b.id); }}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[15px] outline-none focus:border-[var(--accent)]" />
                    <button type="button" onClick={() => saveTitle(b.id)}
                      className="shrink-0 rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)]">সেভ</button>
                  </div>
                ) : (
                  <p className={`mt-2 text-[16px] font-medium leading-relaxed ${st === "done" ? "text-[var(--dim)] line-through decoration-emerald-500/70" : ""}`}>
                    {titleOf(b)}
                  </p>
                )}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setStatus(b.id, "done")} aria-pressed={st === "done"}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold transition ${st === "done" ? "bg-emerald-500 text-white" : "bg-[var(--surface2)] hover:bg-emerald-500/20"}`}>
                    <Check size={18} /> হয়েছে
                  </button>
                  <button type="button" onClick={() => setStatus(b.id, "failed")} aria-pressed={st === "failed"}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold transition ${st === "failed" ? "bg-red-500 text-white" : "bg-[var(--surface2)] hover:bg-red-500/20"}`}>
                    <X size={18} /> হয়নি
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <div className="study-card mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <label className="mb-1 block text-sm font-semibold" htmlFor="routine-new-title">নিজের ব্লক যোগ করুন</label>
          <input id="routine-new-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
            placeholder="কী করবেন? যেমন: রসায়ন অধ্যায় ৩-এর বাকি MCQ" autoFocus
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]" />
          <input value={newTime} onChange={(e) => setNewTime(e.target.value)}
            placeholder="সময় (ঐচ্ছিক) — যেমন: রাত ৮:৩০ – ৯:১৫" aria-label="ব্লকের সময়"
            className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]" />
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={addBlock}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">যোগ করুন</button>
            <button type="button" onClick={() => setAdding(false)}
              className="rounded-full bg-[var(--surface2)] px-5 py-2.5 font-bold">বাদ দিন</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border)] py-3.5 font-bold text-[var(--dim)] hover:border-[var(--accent)] hover:text-[var(--accent)]">
          <Plus size={18} /> এই দিনে নিজের ব্লক যোগ করুন
        </button>
      )}

      <p className="mt-5 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm leading-relaxed text-[var(--dim)]">
        নিয়ম: ক্লাস শেষ হলেই সঙ্গে সঙ্গে সেই অধ্যায়ের প্র্যাকটিস — পরে নয়। কোনো ব্লক না হলে
        সৎভাবে “হয়নি” টিক দিন, পরের দিনের ফাঁকে সেটা আগে শেষ করুন। অধ্যায়ের নাম জানা থাকলে
        ✏️ দিয়ে ব্লকের নামে লিখে রাখুন। নামাজ ও খাওয়ার বিরতি সময়ের ফাঁকে ফাঁকে ধরা আছে —
        নিজের সুবিধামতো আধা ঘণ্টা এদিক-ওদিক করা যাবে, কিন্তু দিনের মোট কাজ বাদ দেওয়া যাবে না।
      </p>
    </div>
  );
}
