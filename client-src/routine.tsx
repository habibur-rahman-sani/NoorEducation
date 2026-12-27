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

// ---- ACS-based plan (inventory verified 2026-12-27, user's course) ----
// 181 live classes: Physics 1st 43, Physics 2nd 40, Chemistry 1st 17,
// Chemistry 2nd 19, Biology 1st 24, Biology 2nd 23, English 15.
// Honest triage: concept classes at 1.5–1.75x speed, "100 MCQ / Compact"
// classes used as practice blocks, easy Biology chapters MCQ-only,
// Vector fast-tracked. Chapter coverage is complete even where not
// every single class is watched full-length.
interface Unit { subject: string; type: BlockType; title: string }
const U = (subject: string, type: BlockType, title: string): Unit => ({ subject, type, title });

const CHEM: Unit[] = [
  U("রসায়ন", "class", "রসায়ন ১ম · ল্যাবরেটরি নিরাপত্তা — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "class", "রসায়ন ১ম · গুণগত রসায়ন — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "practice", "রসায়ন ১ম · গুণগত রসায়ন — Class 3+4 MCQ প্র্যাকটিস ব্লক"),
  U("রসায়ন", "class", "রসায়ন ১ম · মৌলের পর্যায়বৃত্ত ধর্ম ও বন্ধন — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "practice", "রসায়ন ১ম · পর্যায়বৃত্ত ধর্ম ও বন্ধন — Class 3+4 MCQ প্র্যাকটিস ব্লক"),
  U("রসায়ন", "class", "রসায়ন ১ম · রাসায়নিক পরিবর্তন — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "practice", "রসায়ন ১ম · রাসায়নিক পরিবর্তন Class 3 + কর্মমুখী রসায়ন Class 1+2 প্র্যাকটিস"),
  U("রসায়ন", "practice", "রসায়ন ১ম · Hand Calculation Class 1+2 — হাতে হিসাব প্র্যাকটিস ব্লক"),
  U("রসায়ন", "class", "রসায়ন ২য় · পরিবেশ রসায়ন — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "practice", "রসায়ন ২য় · পরিবেশ রসায়ন — Class 3+4+5 MCQ প্র্যাকটিস ব্লক"),
  U("রসায়ন", "class", "রসায়ন ২য় · জৈব রসায়ন — Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "class", "রসায়ন ২য় · জৈব রসায়ন — Class 3+4 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "class", "রসায়ন ২য় · জৈব রসায়ন — Class 5+6 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "practice", "রসায়ন ২য় · জৈব রসায়ন — Class 7+8+9 MCQ প্র্যাকটিস ব্লক"),
  U("রসায়ন", "class", "রসায়ন ২য় · পরিমাণগত রসায়ন Class 1+2 (1.5x) + ৩০ মিনিট MCQ"),
  U("রসায়ন", "class", "রসায়ন ২য় · তড়িৎ রসায়ন Class 1+2 + অর্থনৈতিক রসায়ন (1.5x) + MCQ"),
  U("রসায়ন", "practice", "রসায়ন ১ম+২য় · সব অধ্যায়ের দুর্বল জায়গা — মিশ্র MCQ প্র্যাকটিস ব্লক"),
  U("রসায়ন", "practice", "রসায়ন · বিগত বছরের প্রশ্ন (CU/RU/GST) — সময় ধরে প্র্যাকটিস"),
];
const PHYS_CH: [string, string, number][] = [
  // [paper, chapter, live classes]
  ["১ম", "অধ্যায় ২ · ভেক্টর", 10], ["১ম", "অধ্যায় ৩ · গতিবিদ্যা", 4],
  ["১ম", "অধ্যায় ৪ · নিউটনীয় বলবিদ্যা", 4], ["১ম", "অধ্যায় ৫ · কাজ, শক্তি ও ক্ষমতা", 5],
  ["১ম", "অধ্যায় ৬ · মহাকর্ষ ও অভিকর্ষ", 3], ["১ম", "অধ্যায় ৭ · পদার্থের গাঠনিক ধর্ম", 4],
  ["১ম", "অধ্যায় ৮ · পর্যায়বৃত্ত গতি", 3], ["১ম", "অধ্যায় ৯ · তরঙ্গ", 4],
  ["১ম", "অধ্যায় ১০ · আদর্শ গ্যাস", 3], ["১ম", "অধ্যায় ১ · ভৌত জগৎ ও পরিমাপ", 3],
  ["২য়", "অধ্যায় ১ · তাপগতিবিদ্যা", 4], ["২য়", "অধ্যায় ২ · স্থির তড়িৎ", 4],
  ["২য়", "অধ্যায় ৩ · চল তড়িৎ", 4], ["২য়", "অধ্যায় ৪ · তড়িৎ প্রবাহের চৌম্বক ক্রিয়া", 4],
  ["২য়", "অধ্যায় ৫ · তাড়িতচৌম্বক আবেশ", 3], ["২য়", "অধ্যায় ৬ · জ্যামিতিক আলোকবিজ্ঞান", 4],
  ["২য়", "অধ্যায় ৭ · ভৌত আলোকবিজ্ঞান", 3], ["২য়", "অধ্যায় ৮ · আধুনিক পদার্থবিজ্ঞান", 4],
  ["২য়", "অধ্যায় ৯ · পরমাণুর মডেল ও নিউক্লিয়ার", 4], ["২য়", "অধ্যায় ১০ · সেমিকন্ডাক্টর", 3],
  ["২য়", "অধ্যায় ১১ · জ্যোতির্বিজ্ঞান", 3],
];
const PHYS: Unit[] = PHYS_CH.flatMap(([paper, ch, n]) => {
  if (ch.includes("ভেক্টর")) return [
    U("পদার্থবিজ্ঞান", "class", `পদার্থ ${paper} · ${ch} — Fast-track: Class 1–5 (2x, জানা অংশ skip) + MCQ`),
    U("পদার্থবিজ্ঞান", "practice", `পদার্থ ${paper} · ${ch} — Fast-track: Class 6–10 MCQ/Compact প্র্যাকটিস ব্লক`),
  ];
  if (n <= 3 && !ch.includes("মহাকর্ষ")) return [
    U("পদার্থবিজ্ঞান", "class", `পদার্থ ${paper} · ${ch} — Concept ক্লাস (1.75x) + 100 MCQ প্র্যাকটিস একই ব্লকে`),
  ];
  return [
    U("পদার্থবিজ্ঞান", "class", `পদার্থ ${paper} · ${ch} — Concept Class 1+2 (1.5–1.75x) + ৩০ মিনিট MCQ`),
    U("পদার্থবিজ্ঞান", "practice", `পদার্থ ${paper} · ${ch} — 100 MCQ / Compact ক্লাস প্র্যাকটিস ব্লক (${bn(n)}টা ক্লাসের বাকি অংশ)`),
  ];
});
const BIO1 = ["কোষ ও এর গঠন","কোষ বিভাজন","কোষ রসায়ন","অণুজীব","শৈবাল ও ছত্রাক","ব্রায়োফাইটা ও টেরিডোফাইটা","নগ্নবীজী ও আবৃতবীজী","টিস্যু ও টিস্যুতন্ত্র","উদ্ভিদ শারীরতত্ত্ব","উদ্ভিদ প্রজনন","জীবপ্রযুক্তি","জীবের পরিবেশ ও সংরক্ষণ"];
const BIO2 = ["প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস","প্রাণীর পরিচিতি","মানব শারীরস্থান: পরিপাক ও শোষণ","রক্ত ও সঞ্চালন","শ্বাসক্রিয়া ও শ্বসন","বর্জ্য ও নিষ্কাশন","চলন ও অঙ্গচালনা","সমন্বয় ও নিয়ন্ত্রণ","মানবদেহের প্রতিরক্ষা","জিনতত্ত্ব ও বিবর্তন","জীবের পরিবেশ ও বিস্তার","জীববৈচিত্র্য ও সংরক্ষণ"];
const BIO_ALL: [string, number, string][] = [
  ...BIO1.map((c, i): [string, number, string] => ["১ম", i + 1, c]),
  ...BIO2.map((c, i): [string, number, string] => ["২য়", i + 1, c]),
];
const BIO: Unit[] = [
  ...Array.from({ length: 8 }, (_, k) => {
    const a = BIO_ALL[k * 2]!, b = BIO_ALL[k * 2 + 1]!;
    return U("জীববিজ্ঞান", k % 3 === 2 ? "practice" : "class",
      `জীববিজ্ঞান ${a[0]} · অধ্যায় ${bn(a[1])} ${a[2]} + অধ্যায় ${bn(b[1])} ${b[2]} — ${k % 3 === 2 ? "MCQ প্র্যাকটিস ব্লক (ক্লাস নয়)" : "ক্লাস (1.75x) + বইয়ের লাইন + MCQ"}`);
  }),
  ...BIO_ALL.slice(16).map(([paper, n, c], i) => U("জীববিজ্ঞান", i % 3 === 1 ? "practice" : "class",
    `জীববিজ্ঞান ${paper} · অধ্যায় ${bn(n)} ${c} — ${i % 3 === 1 ? "MCQ প্র্যাকটিস ব্লক (ক্লাস নয়)" : "ক্লাস (1.75x) + বইয়ের লাইন + MCQ"}`)),
];
const ENG_TOPICS = ["Synonym/Antonym 1","Synonym/Antonym 2","Appropriate Preposition 1","Appropriate Preposition 2","Right Form of Verb","Correction","Narration","Completing Sentence","Analogy","Translation","Spelling","Sentence Completion","Pin Point Error","Literature","Comprehension"];
const ENG: Unit[] = ENG_TOPICS.map((t) =>
  U("English", "english", `English · ${t} — লাইভ ক্লাস + ৩০ মিনিট প্র্যাকটিস + Vocabulary`));

const SLOT4 = ["সকাল ৭:০০ – ৯:১৫", "সকাল ৯:৩০ – ১১:৪৫", "দুপুর ২:৩০ – বিকেল ৪:৪৫", "সন্ধ্যা ৫:৩০ – রাত ৭:৪৫"];
// Exam catch-up blocks in phase 1 (slot 4 replaced): weekly 01–10 two
// at a time (math skipped), paper finals in their 28 Dec–5 Jan window.
const EXAM_BLOCKS: Record<string, string> = {
  "2026-12-29": "Paper Final পরীক্ষা (ACS, ২৮ ডিসে–৫ জানু উইন্ডো) — গণিতের অংশ বাদ + ভুল দেখা",
  "2027-01-01": "Weekly Exam 01+02 catch-up — গণিত বাদ, বাকি সব + ভুলের খাতা",
  "2027-01-03": "Paper Final পরীক্ষা (ACS) — গণিতের অংশ বাদ + ভুল দেখা",
  "2027-01-05": "Weekly Exam 03+04 catch-up — গণিত বাদ, বাকি সব + ভুলের খাতা",
  "2027-01-08": "Weekly Exam 05+06 catch-up — গণিত বাদ, বাকি সব + ভুলের খাতা",
  "2027-01-12": "Weekly Exam 07+08 catch-up — গণিত বাদ, বাকি সব + ভুলের খাতা",
  "2027-01-15": "Weekly Exam 09+10 catch-up — গণিত বাদ, বাকি সব + ভুলের খাতা",
};

function buildPlan(): Day[] {
  const days: Day[] = [];
  const queues: Record<string, Unit[]> = {
    "রসায়ন": [...CHEM], "পদার্থবিজ্ঞান": [...PHYS],
    "জীববিজ্ঞান": [...BIO], "English": [...ENG],
  };
  const start = new Date("2026-12-27T12:00:00");
  for (let i = 0; i < 34; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const date = dateKey(d);
    const phase = date <= "2027-01-18" ? 1 : date <= "2027-01-24" ? 2 : date <= "2027-01-28" ? 3 : 4;
    const blocks: Block[] = [];
    let seq = 0;
    const add = (time: string, subject: string, type: BlockType, title: string) => {
      blocks.push({ id: `${date}#${seq++}`, date, time, subject, type, title });
    };
    const take = (time: string, subject: string) => {
      const u = queues[subject]!.shift();
      if (u) add(time, u.subject, u.type, u.title);
      else add(time, subject, "practice", `${subject} · দুর্বল অধ্যায় MCQ প্র্যাকটিস ব্লক`);
    };

    if (date === "2026-12-27") {
      take("মাগরিবের পর ৫:৩০ – রাত ৭:৪৫", "রসায়ন");
      take("রাত ৮:০০ – ১০:০০", "English");
    } else if (phase === 1) {
      // 4 mixed blocks/day: Chemistry daily (restoration), English
      // daily until its 15 live classes end (~11 Jan) then archived
      // grammar/vocab, Physics + Biology fill the rest by remaining load.
      const subjects: string[] = [];
      if (queues["রসায়ন"]!.length) subjects.push("রসায়ন");
      subjects.push("পদার্থবিজ্ঞান");
      if (date <= "2027-01-11" && queues["English"]!.length) subjects.push("English");
      while (subjects.length < 4) {
        const rest = ["পদার্থবিজ্ঞান", "জীববিজ্ঞান", "রসায়ন"]
          .filter((s) => queues[s]!.length)
          .sort((a, b) => queues[b]!.length - queues[a]!.length);
        subjects.push(rest[0] ?? "জীববিজ্ঞান");
      }
      // Interleave so same subject is not back-to-back where possible.
      const order = [subjects[0]!, subjects[2] ?? subjects[1]!, subjects[1]!, subjects[3] ?? subjects[0]!];
      order.forEach((s, slot) => {
        if (slot === 3 && EXAM_BLOCKS[date]) {
          add(SLOT4[slot]!, "সব বিষয়", "weekly", EXAM_BLOCKS[date]!);
        } else take(SLOT4[slot]!, s);
      });
      if (date > "2027-01-11") {
        add("রাত ৮:০০ – ৯:০০", "English", "english",
          "English ১ ঘণ্টা — Archived Grammar-এর দুর্বল টপিক + Vocabulary ঝালাই");
      }
      add("রাত ৯:১৫ – ৯:৪৫", "সব বিষয়", "revision",
        "দিনের ভুলগুলো ভুলের খাতায় লেখা + কালকের অধ্যায় দেখে রাখা (৩০ মিনিট)");
    } else if (phase === 2) {
      const pairs: [string, string][] = [
        ["রসায়ন", "পদার্থবিজ্ঞান"], ["জীববিজ্ঞান", "English"], ["রসায়ন", "জীববিজ্ঞান"],
        ["পদার্থবিজ্ঞান", "English"], ["রসায়ন", "পদার্থবিজ্ঞান"], ["জীববিজ্ঞান", "রসায়ন"],
      ];
      const idx = Math.min(5, Math.round((d.getTime() - new Date("2027-01-19T12:00:00").getTime()) / 86400000));
      const [a, b] = pairs[idx]!;
      add(SLOT4[0]!, a, "revision", `${a} রিভিশন-১ — অধ্যায় ধরে ফর্মুলা/নোট ঝালাই + বিগত বছরের MCQ`);
      add(SLOT4[1]!, b, "revision", `${b} রিভিশন-১ — অধ্যায় ধরে ফর্মুলা/নোট ঝালাই + বিগত বছরের MCQ`);
      add(SLOT4[2]!, "সব বিষয়", "model",
        idx % 2 === 0
          ? "ACS Model Test (DU/GST, ১০–২৪ জানু উইন্ডো) — গণিত বাদ, CU প্যাটার্নে সময় ধরে"
          : "ফুল মডেল টেস্ট — চট্টগ্রাম প্যাটার্ন (English + পদার্থ + রসায়ন + জীববিজ্ঞান)");
      add(SLOT4[3]!, "সব বিষয়", "revision", "মডেল টেস্টের ভুল দেখা + ভুলের খাতা হালনাগাদ + দুর্বল অধ্যায়");
    } else if (phase === 3) {
      add(SLOT4[0]!, "রসায়ন", "revision", "রসায়ন রিভিশন-২ — শুধু দুর্বল অধ্যায় + ফর্মুলা শিট");
      add(SLOT4[1]!, "পদার্থবিজ্ঞান", "revision", "পদার্থবিজ্ঞান রিভিশন-২ — দুর্বল অধ্যায় + ফর্মুলা শিট");
      add(SLOT4[2]!, "সব বিষয়", "model", "ফুল মডেল টেস্ট — চট্টগ্রাম বিগত বছরের প্রশ্ন, পরীক্ষার সময় ধরে");
      add(SLOT4[3]!, "জীববিজ্ঞান", "revision", "জীববিজ্ঞান বইয়ের লাইন ঝালাই + English Vocabulary + ভুলের খাতা");
    } else {
      add("সকাল ৯:০০ – ১১:০০", "সব বিষয়", "revision", "হালকা রিভিশন — সব বিষয়ের ফর্মুলা শিট একবার চোখ বুলানো");
      add("দুপুর ১২:০০ – ১:০০", "সব বিষয়", "revision", "ভুলের খাতা শেষবার পড়া (১ ঘণ্টা)");
      add("বিকেল ৪:০০ – ৫:০০", "নিজের কাজ", "other", "পরীক্ষার প্রস্তুতি — প্রবেশপত্র, কলম, কেন্দ্রে যাওয়ার পথ ঠিক করে রাখা");
      add("রাত ৯:৩০-এর মধ্যে", "নিজের কাজ", "other", "তাড়াতাড়ি ঘুম — কাল ৩০ জানুয়ারি চট্টগ্রাম বিশ্ববিদ্যালয়ের পরীক্ষা 🎯");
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
          <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">routine-cu-v2</span>
        </h1>
        <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
          লক্ষ্য: <strong className="text-[var(--text)]">৩০ জানুয়ারি ২০২৭, চট্টগ্রাম বিশ্ববিদ্যালয় A ইউনিট</strong>
          {stats.examIn > 0 ? <> — আর <strong className="text-[var(--text)]">{bn(stats.examIn)} দিন</strong> বাকি</> : null}।
          বিষয়: পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, English (উচ্চতর গণিত ও লিখিত নেই)।
          ACS-এর মোট ১৮১টা লাইভ ক্লাস (পদার্থ ১ম ৪৩ + ২য় ৪০, রসায়ন ১ম ১৭ + ২য় ১৯,
          জীববিজ্ঞান ১ম ২৪ + ২য় ২৩, English ১৫)। সব ক্লাস পুরো গতিতে দেখা যাবে না বলে
          Concept ক্লাস 1.5–1.75x গতিতে, 100 MCQ/Compact ক্লাস প্র্যাকটিস ব্লক হিসেবে,
          ভেক্টর fast-track। প্রতিদিন ৪টা মিশ্র ব্লক, রসায়ন প্রতিদিন, English প্রতিদিন।
          Weekly 01–10 ও Paper Final পরীক্ষার ব্লকে (গণিত বাদ)। ১৮ জানুয়ারির মধ্যে
          সিলেবাস শেষ, তারপর দুইবার রিভিশন।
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
