// "নোট" learning-note sector: own short-technique topic notes.
// Each note links book page, video, practice (filtered question bank)
// and exam, with target tags একাডেমিক/মেডিকেল/বিশ্ববিদ্যালয়/ইঞ্জিনিয়ারিং.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, ChevronLeft, ClipboardList, FileText, MonitorPlay,
  NotebookPen, Pencil, Plus, Search, Trash2, X,
} from "lucide-react";
import { api } from "./api";

export interface LearningNote {
  id: number; title: string; subject: string; track: string;
  chapter: string; topic: string; subtopic: string; targets: string[];
  body: string; videoUrl: string; bookId: number; bookPage: number;
  practiceSubject: string; practiceChapter: string; practiceTopic: string;
  examLabel: string; published: number; createdAt: number;
}
export const NOTE_TARGETS = ["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়", "ইঞ্জিনিয়ারিং"];
const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);
const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm";
const labelCls = "mb-1 block text-sm font-semibold";

/** Tiny safe markdown: ## headings, - bullets, **bold**, blank-line paras. */
function NoteBody({ body }: { body: string }) {
  const blocks = body.split(/\n{2,}/).filter((b) => b.trim());
  const inline = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>);
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split("\n").filter((l) => l.trim());
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}>{inline(l.trim().slice(2))}</li>)}
            </ul>
          );
        }
        return (
          <div key={i} className="space-y-1.5">
            {lines.map((l, j) => {
              const t = l.trim();
              if (t.startsWith("## ")) return <h4 key={j} className="pt-1 text-base font-bold">{inline(t.slice(3))}</h4>;
              if (t.startsWith("# ")) return <h3 key={j} className="pt-1 text-lg font-bold">{inline(t.slice(2))}</h3>;
              if (t.startsWith("- ")) return <p key={j} className="pl-4">• {inline(t.slice(2))}</p>;
              return <p key={j}>{inline(t)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

function crumb(n: LearningNote) {
  return [n.subject, n.chapter, n.topic, n.subtopic].filter(Boolean).join(" › ");
}

export function NotesPage({ token, initialSubject = "", initialChapter = "",
  onPractice, onExam }: {
  token: string; initialSubject?: string; initialChapter?: string;
  onPractice: (n: LearningNote) => void; onExam: (n: LearningNote) => void;
}) {
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState("");
  const [subject, setSubject] = useState(initialSubject);
  const [openId, setOpenId] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ["learningNotes", token],
    queryFn: () => api.listLearningNotes({ token }),
  });
  const notes: LearningNote[] = q.data?.notes ?? [];
  const subjects = useMemo(
    () => [...new Set(notes.map((n) => n.subject).filter(Boolean))], [notes]);
  const shown = notes.filter((n) =>
    (!subject || n.subject === subject)
    && (!initialChapter || n.chapter === initialChapter || !n.chapter)
    && (!target || n.targets.includes(target))
    && (!search || `${n.title} ${crumb(n)} ${n.body}`.toLowerCase()
      .includes(search.toLowerCase())));
  const open = notes.find((n) => n.id === openId) ?? null;

  const openBook = (n: LearningNote) => {
    window.dispatchEvent(new CustomEvent("noor-open-book", {
      detail: { bookId: n.bookId, page: n.bookPage || 1 },
    }));
  };
  const openVideo = (n: LearningNote) => {
    window.dispatchEvent(new CustomEvent("noor-open-video", {
      detail: {
        url: n.videoUrl, title: n.title, subject: n.subject,
        chapter: n.chapter, topic: n.topic, subtopic: n.subtopic,
      },
    }));
  };

  if (open) {
    return (
      <div className="mx-auto max-w-3xl py-4">
        <button type="button" onClick={() => setOpenId(null)}
          className="mb-3 flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1.5 text-sm font-bold hover:bg-[var(--hover)]">
          <ChevronLeft size={16} /> সব নোট
        </button>
        <article className="rounded-3xl bg-[var(--surface)] p-5 sm:p-7">
          <p className="text-sm font-semibold text-[var(--dim)]">{crumb(open)}</p>
          <h2 className="mt-1 text-2xl font-bold">{open.title}</h2>
          {open.targets.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {open.targets.map((t) => (
                <span key={t} className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-bold text-[var(--accent)]">{t}</span>
              ))}
            </div>
          )}
          <div className="mt-5"><NoteBody body={open.body} /></div>
          <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
            {open.bookId > 0 && (
              <button type="button" onClick={() => openBook(open)}
                className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-bold hover:bg-[var(--hover)]">
                <BookOpen size={16} /> বইয়ে দেখুন{open.bookPage ? ` (পৃষ্ঠা ${bn(open.bookPage)})` : ""}
              </button>
            )}
            {open.videoUrl && (
              <button type="button" onClick={() => openVideo(open)}
                className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-bold hover:bg-[var(--hover)]">
                <MonitorPlay size={16} /> ভিডিও ক্লাস
              </button>
            )}
            <button type="button" onClick={() => onPractice(open)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
              <ClipboardList size={16} /> প্র্যাকটিস করুন
            </button>
            <button type="button" onClick={() => onExam(open)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-bold hover:bg-[var(--hover)]">
              <FileText size={16} /> {open.examLabel || "পরীক্ষা দিন"}
            </button>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl py-4">
      <h2 className="flex items-center gap-2 text-2xl font-bold">
        <NotebookPen /> নোট
      </h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        নিজস্ব শর্ট টেকনিকের নোট — বই পড়ার আগে/পরে দেখে নিন, তারপর প্র্যাকটিস ও পরীক্ষা।
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="flex min-w-52 flex-1 items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2">
          <Search size={16} className="shrink-0 text-[var(--dim)]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="নোট খুঁজুন…" aria-label="নোট খুঁজুন"
            className="w-full bg-transparent text-sm outline-none" />
        </label>
        {["", ...subjects].map((s) => (
          <button key={s || "all"} type="button" onClick={() => setSubject(s)}
            aria-pressed={subject === s}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${subject === s ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface)] hover:bg-[var(--hover)]"}`}>
            {s || "সব বিষয়"}
          </button>
        ))}
        {["", ...NOTE_TARGETS].map((t) => (
          <button key={t || "allT"} type="button" onClick={() => setTarget(t)}
            aria-pressed={target === t}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${target === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] hover:bg-[var(--hover)]"}`}>
            {t || "সব লক্ষ্য"}
          </button>
        ))}
      </div>
      {q.isPending ? (
        <p className="py-12 text-center text-[var(--dim)]">নোট লোড হচ্ছে…</p>
      ) : shown.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-[var(--surface)] p-8 text-center">
          <NotebookPen size={36} className="mx-auto text-[var(--dim)]" />
          <p className="mt-3 font-bold">এখনো কোনো নোট নেই</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--dim)]">
            অধ্যায়ভিত্তিক শর্ট টেকনিকের নোট এখানে আসবে — বই, ভিডিও, প্র্যাকটিস ও পরীক্ষার লিংকসহ।
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {shown.map((n) => (
            <button key={n.id} type="button" onClick={() => setOpenId(n.id)}
              className="rounded-3xl bg-[var(--surface)] p-5 text-left transition hover:bg-[var(--hover)]">
              <p className="text-xs font-semibold text-[var(--dim)]">{crumb(n)}</p>
              <p className="mt-1 text-lg font-bold leading-snug">{n.title}</p>
              <p className="mt-2 line-clamp-3 text-sm text-[var(--dim)]">
                {n.body.replace(/[#*-]/g, "").slice(0, 180)}
              </p>
              {n.targets.length > 0 && (
                <span className="mt-3 flex flex-wrap gap-1.5">
                  {n.targets.map((t) => (
                    <span key={t} className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">{t}</span>
                  ))}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const EMPTY = {
  title: "", subject: "", track: "HSC", chapter: "", topic: "", subtopic: "",
  targets: [] as string[], body: "", videoUrl: "", bookId: 0, bookPage: 0,
  practiceSubject: "", practiceChapter: "", practiceTopic: "",
  examLabel: "", published: 1,
};

export function AdminNotes({ token }: { token: string }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({ ...EMPTY });
  const [msg, setMsg] = useState("");
  const q = useQuery({
    queryKey: ["learningNotesAdmin", token],
    queryFn: () => api.listLearningNotes({ token, includeDrafts: true }),
  });
  const booksQ = useQuery({
    queryKey: ["books", token],
    queryFn: () => api.listBooks({ token }),
  });
  const notes: LearningNote[] = q.data?.notes ?? [];
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["learningNotesAdmin"] });
    void qc.invalidateQueries({ queryKey: ["learningNotes"] });
  };
  const save = useMutation({
    mutationFn: () => api.upsertLearningNote({
      token, ...form,
      bookId: Number(form.bookId) || 0, bookPage: Number(form.bookPage) || 0,
      published: form.published ? 1 : 0,
      practiceSubject: form.practiceSubject || form.subject,
      practiceChapter: form.practiceChapter || form.chapter,
      practiceTopic: form.practiceTopic || form.topic,
    }),
    onSuccess: () => { setMsg("নোট সেভ হয়েছে ✓"); setForm({ ...EMPTY }); invalidate(); },
    onError: (e: any) => setMsg(e?.message || "সেভ হয়নি।"),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteLearningNote({ token, id }),
    onSuccess: invalidate,
  });
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const toggleTarget = (t: string) => set("targets",
    form.targets.includes(t)
      ? form.targets.filter((x: string) => x !== t)
      : [...form.targets, t]);

  return (
    <div className="mt-4 space-y-4">
      <form className="rounded-3xl bg-[var(--surface)] p-5"
        onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <h3 className="flex items-center gap-2 font-bold">
          <NotebookPen size={18} /> {form.id ? "নোট এডিট" : "নতুন নোট (শর্ট টেকনিক)"}
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          বিষয়/অধ্যায়/টপিক অনুযায়ী নোট বানান। লেখায় ## শিরোনাম, - বুলেট, **গুরুত্বপূর্ণ** চলবে।
          বই+পৃষ্ঠা, ভিডিও, প্র্যাকটিস ও পরীক্ষার লিংক ছাত্র নোট থেকেই পাবে।
        </p>
        {msg && <p role="status" className="mt-3 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{msg}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="note-title">নোটের শিরোনাম *</label>
            <input id="note-title" required className={inputCls} value={form.title}
              onChange={(e) => set("title", e.target.value)} placeholder="যেমন: কোষ ও এর গঠন — ১০ মিনিটে পুরো অধ্যায়" />
          </div>
          {([["subject", "বিষয় *"], ["chapter", "অধ্যায়"], ["topic", "টপিক"], ["subtopic", "সাবটপিক"]] as const).map(([k, label]) => (
            <div key={k}>
              <label className={labelCls} htmlFor={`note-${k}`}>{label}</label>
              <input id={`note-${k}`} required={k === "subject"} className={inputCls}
                value={form[k]} onChange={(e) => set(k, e.target.value)} />
            </div>
          ))}
          <div>
            <span className={labelCls}>কার জন্য (লক্ষ্য)</span>
            <div className="flex flex-wrap gap-1.5">
              {NOTE_TARGETS.map((t) => (
                <button key={t} type="button" aria-pressed={form.targets.includes(t)}
                  onClick={() => toggleTarget(t)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ${form.targets.includes(t) ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="note-track">ট্র্যাক</label>
            <select id="note-track" className={inputCls} value={form.track}
              onChange={(e) => set("track", e.target.value)}>
              {["SSC", "HSC", "Admission"].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="note-body">নোটের লেখা</label>
            <textarea id="note-body" rows={10} className={inputCls} value={form.body}
              onChange={(e) => set("body", e.target.value)}
              placeholder={"## মনে রাখার টেকনিক\n- **মাইটোকন্ড্রিয়া** = শক্তিঘর\n- রাইবোসোম = প্রোটিন কারখানা"} />
          </div>
          <div>
            <label className={labelCls} htmlFor="note-video">ভিডিও লিংক (YouTube)</label>
            <input id="note-video" className={inputCls} value={form.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)} placeholder="https://youtube.com/watch?v=…" />
          </div>
          <div>
            <label className={labelCls} htmlFor="note-book">বই</label>
            <select id="note-book" className={inputCls} value={form.bookId}
              onChange={(e) => set("bookId", Number(e.target.value))}>
              <option value={0}>— বই নেই —</option>
              {(booksQ.data?.books ?? []).map((b: any) => (
                <option key={b.id} value={b.id}>{b.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="note-page">বইয়ের পৃষ্ঠা</label>
            <input id="note-page" type="number" min={0} className={inputCls}
              value={form.bookPage} onChange={(e) => set("bookPage", e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="note-exam">পরীক্ষা বাটনের লেখা</label>
            <input id="note-exam" className={inputCls} value={form.examLabel}
              onChange={(e) => set("examLabel", e.target.value)} placeholder="যেমন: অধ্যায় পরীক্ষা দিন" />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={Boolean(form.published)}
              onChange={(e) => set("published", e.target.checked ? 1 : 0)} />
            প্রকাশিত (ছাত্ররা দেখবে)
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={save.isPending}
            className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            <Plus size={16} /> {form.id ? "আপডেট করুন" : "নোট যোগ করুন"}
          </button>
          {form.id && (
            <button type="button" onClick={() => setForm({ ...EMPTY })}
              className="flex items-center gap-1 rounded-full bg-[var(--surface2)] px-4 py-2.5 font-semibold">
              <X size={15} /> বাতিল
            </button>
          )}
        </div>
      </form>
      <div className="rounded-3xl bg-[var(--surface)] p-5">
        <h3 className="font-bold">সব নোট ({bn(notes.length)})</h3>
        {notes.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">এখনো নোট নেই।</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="flex items-center gap-2 rounded-2xl bg-[var(--bg)] p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{n.title}
                    {n.published !== 1 && <span className="ml-2 text-xs text-amber-300">খসড়া</span>}
                  </p>
                  <p className="truncate text-xs text-[var(--dim)]">{crumb(n)} · {n.targets.join(", ")}</p>
                </div>
                <button type="button" aria-label="এডিট" title="এডিট"
                  onClick={() => setForm({ ...n })}
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--hover)]">
                  <Pencil size={15} />
                </button>
                <button type="button" aria-label="মুছুন" title="মুছুন"
                  onClick={() => { if (window.confirm("নোটটি মুছে ফেলবেন?")) del.mutate(n.id); }}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-red-300 hover:bg-red-500/10">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
