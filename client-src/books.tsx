// বই (Books) sector: Drive-PDF book library + in-app reader with
// per-user highlight/draw/text-note annotations saved in the database.
// pdf.js is lazy-loaded only when a book is opened, so home stays fast.
//
// Contracts with the rest of the app:
// - Books may carry chapter/topic/subtopic taxonomy fields (older rows may
//   not — everything below tolerates them being absent/empty).
// - The reader may be opened with localStorage "noor_book_page" set to the
//   page to jump to; it is read once and cleared on open, and it wins over
//   saved reading progress.
// - `token` is the real user token, or "" for a guest. Guests can read;
//   annotation tools prompt them to sign in via onRequireLogin.
import {
  memo, useCallback, useEffect, useMemo, useRef, useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Check, ChevronLeft, ChevronRight, Eraser, Hand, Highlighter,
  LayoutGrid, LoaderCircle, NotebookPen, NotebookText, PanelLeft,
  PenLine, RefreshCw, Search, StickyNote, Trash2, TriangleAlert, Undo2,
  X, ZoomIn, ZoomOut,
} from "lucide-react";
import { api } from "./api";

function bn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)] ?? d);
}
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।";
}
// Small non-cryptographic fingerprint so a persisted unsaved-annotation
// queue is only ever restored for the same account on this device.
function ownerKey(token: string): string {
  let h = 5381;
  for (let i = 0; i < token.length; i++) h = ((h << 5) + h + token.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export interface Book {
  id: number; title: string; subject: string; track: string; classLabel: string;
  chapter?: string; topic?: string; subtopic?: string;
  coverColor: string; coverEmoji: string; coverUrl: string;
  driveUrl: string; driveId: string; description: string; pages: number;
}
type TaxBook = Book & { chapter: string; topic: string; subtopic: string };
function tax(b: Book): TaxBook {
  return { ...b, chapter: b.chapter?.trim() ?? "", topic: b.topic?.trim() ?? "", subtopic: b.subtopic?.trim() ?? "" };
}
function breadcrumb(b: TaxBook): string {
  return [b.subject, b.chapter, b.topic, b.subtopic].filter(Boolean).join(" › ");
}
interface Annotation {
  id: number; page: number; kind: "stroke" | "highlight" | "note";
  color: string; width: number; points: number[][]; text: string; x: number; y: number;
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "mb-1.5 block text-sm font-semibold text-[var(--dim)]";
const TRACK_ORDER = ["SSC", "HSC", "Admission", "Class 6-8", "BCS & Jobs"];

function countOptions(values: string[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const v of values) if (v) map.set(v, (map.get(v) ?? 0) + 1);
  return [...map.entries()].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "bn"));
}

function ChipRow({ label, options, value, allLabel, onChange }: {
  label: string;
  options: { name: string; count: number }[];
  value: string; allLabel: string;
  onChange: (v: string) => void;
}) {
  if (options.length === 0) return null;
  const chip = (v: string, text: string, count?: number) => (
    <button key={v || "__all"} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
        value === v
          ? "bg-[var(--text)] text-[var(--bg)]"
          : "bg-[var(--surface2)] text-[var(--text)] hover:bg-[var(--border)]"}`}>
      {text}{count !== undefined ? <span className="opacity-60"> · {bn(count)}</span> : null}
    </button>
  );
  const total = options.reduce((s, o) => s + o.count, 0);
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-sm font-bold text-[var(--dim)]">{label}</span>
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-0.5" role="group" aria-label={label}>
        {chip("", allLabel, total)}
        {options.map((o) => chip(o.name, o.name, o.count))}
      </div>
    </div>
  );
}

function TaxSelect({ label, value, allLabel, options, onChange }: {
  label: string; value: string; allLabel: string;
  options: { name: string; count: number }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="min-w-0 flex-1">
      <span className={labelCls}>{label}</span>
      <select value={value} disabled={options.length === 0} aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} truncate py-2.5 disabled:opacity-50`}>
        <option value="">{options.length === 0 ? `${allLabel} (নেই)` : allLabel}</option>
        {options.map((o) => (
          <option key={o.name} value={o.name}>{o.name} ({bn(o.count)}টি)</option>
        ))}
      </select>
    </label>
  );
}

// ---------------- Library ----------------
export function BooksPage({ token, onOpenBook }: {
  token: string; onOpenBook: (book: Book) => void;
}) {
  const [q, setQ] = useState("");
  const [track, setTrack] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const booksQ = useQuery({
    queryKey: ["books", token],
    queryFn: () => api.listBooks({ token }),
  });
  const books: TaxBook[] = useMemo(
    () => ((booksQ.data?.books ?? []) as Book[]).map(tax),
    [booksQ.data],
  );
  const progress = useMemo(() => new Map<number, number>(
    (booksQ.data?.progress ?? []).map((p: any) => [p.bookId, p.lastPage]),
  ), [booksQ.data]);

  // Cascading taxonomy, derived from the books themselves (like the
  // question bank): track → subject → chapter → topic → subtopic.
  const trackOptions = useMemo(() => {
    const opts = countOptions(books.map((b) => b.track));
    return opts.sort((a, b) => {
      const ia = TRACK_ORDER.indexOf(a.name); const ib = TRACK_ORDER.indexOf(b.name);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.name.localeCompare(b.name, "bn");
    });
  }, [books]);
  const inTrack = books.filter((b) => !track || b.track === track);
  const subjectOptions = countOptions(inTrack.map((b) => b.subject));
  const inSubject = inTrack.filter((b) => !subject || b.subject === subject);
  const chapterOptions = countOptions(inSubject.map((b) => b.chapter));
  const inChapter = inSubject.filter((b) => !chapter || b.chapter === chapter);
  const topicOptions = countOptions(inChapter.map((b) => b.topic));
  const inTopic = inChapter.filter((b) => !topic || b.topic === topic);
  const subtopicOptions = countOptions(inTopic.map((b) => b.subtopic));
  const needle = q.trim().toLowerCase();
  const filtered = inTopic
    .filter((b) => !subtopic || b.subtopic === subtopic)
    .filter((b) => !needle || (
      `${b.title} ${b.subject} ${b.classLabel} ${b.chapter} ${b.topic} ${b.subtopic} ${b.description} ${b.track}`
    ).toLowerCase().includes(needle));

  const hasFilters = Boolean(track || subject || chapter || topic || subtopic || needle);
  const clearFilters = () => {
    setQ(""); setTrack(""); setSubject(""); setChapter(""); setTopic(""); setSubtopic("");
  };

  // Group subject → chapter; unclassified books fall under "সাধারণ".
  const groups = useMemo(() => {
    const bySubject = new Map<string, Map<string, TaxBook[]>>();
    for (const b of filtered) {
      const s = b.subject || "অন্যান্য";
      const c = b.chapter || "সাধারণ";
      if (!bySubject.has(s)) bySubject.set(s, new Map());
      const byChapter = bySubject.get(s)!;
      if (!byChapter.has(c)) byChapter.set(c, []);
      byChapter.get(c)!.push(b);
    }
    const byName = (a: string, b: string) =>
      (a === "সাধারণ" ? 1 : 0) - (b === "সাধারণ" ? 1 : 0) || a.localeCompare(b, "bn");
    return [...bySubject.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "bn"))
      .map(([s, byChapter]) => ({
        subject: s,
        total: [...byChapter.values()].reduce((n, arr) => n + arr.length, 0),
        chapters: [...byChapter.entries()].sort(([a], [b]) => byName(a, b))
          .map(([c, arr]) => ({
            chapter: c,
            books: [...arr].sort((x, y) => x.title.localeCompare(y.title, "bn")),
          })),
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booksQ.data, track, subject, chapter, topic, subtopic, needle]);

  const continueReading = useMemo(() => books
    .map((b) => ({ book: b, last: progress.get(b.id) ?? 0 }))
    .filter(({ last }) => last > 1)
    .sort((a, b) => (b.last / Math.max(1, b.book.pages)) - (a.last / Math.max(1, a.book.pages)))
    .slice(0, 8), [books, progress]);

  return (
    <div className="py-6">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-2xl font-bold"><BookOpen /> বই</h2>
        {books.length > 0 && (
          <p className="pb-1 text-sm text-[var(--dim)]">
            মোট {bn(books.length)}টি বই · {bn(subjectOptions.length)}টি বিষয়
            {hasFilters ? ` · এই ফিল্টারে ${bn(filtered.length)}টি` : ""}
          </p>
        )}
      </div>
      <p className="mt-1 max-w-2xl text-[var(--dim)]">
        পুরো বই এখানেই পড়ুন — পেজ উল্টে বা স্ক্রল করে, দাগ দিয়ে, হাইলাইট করে,
        নিজের নোট লিখে। আপনার দাগানো ও নোট শুধু আপনার অ্যাকাউন্টেই থাকবে।
      </p>

      <div className="mt-5 space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <label className="relative block">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="বই খুঁজুন"
            placeholder="বই খুঁজুন — নাম, বিষয়, অধ্যায়, টপিক…"
            className={`${inputCls} bg-[var(--bg)] pl-10`} />
          {q && (
            <button type="button" aria-label="খোঁজ মুছুন" onClick={() => setQ("")}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--surface2)]">
              <X size={16} />
            </button>
          )}
        </label>
        <ChipRow label="স্তর" allLabel="সব স্তর" options={trackOptions} value={track}
          onChange={(v) => { setTrack(v); setSubject(""); setChapter(""); setTopic(""); setSubtopic(""); }} />
        <ChipRow label="বিষয়" allLabel="সব বিষয়" options={subjectOptions} value={subject}
          onChange={(v) => { setSubject(v); setChapter(""); setTopic(""); setSubtopic(""); }} />
        <div className="flex flex-col gap-3 sm:flex-row">
          <TaxSelect label="অধ্যায়" allLabel="সব অধ্যায়" options={chapterOptions} value={chapter}
            onChange={(v) => { setChapter(v); setTopic(""); setSubtopic(""); }} />
          <TaxSelect label="টপিক" allLabel="সব টপিক" options={topicOptions} value={topic}
            onChange={(v) => { setTopic(v); setSubtopic(""); }} />
          <TaxSelect label="সাবটপিক" allLabel="সব সাবটপিক" options={subtopicOptions} value={subtopic}
            onChange={setSubtopic} />
        </div>
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-[var(--dim)]">চলমান ফিল্টার:</span>
            {[track, subject, chapter, topic, subtopic, needle ? `“${q.trim()}”` : ""]
              .filter(Boolean).map((f) => (
                <span key={f} className="rounded-full bg-[var(--surface2)] px-3 py-1 font-semibold">{f}</span>
              ))}
            <button type="button" onClick={clearFilters}
              className="rounded-full bg-[var(--accent)] px-3.5 py-1 font-bold text-[var(--on-accent)]">
              সব ফিল্টার মুছুন
            </button>
          </div>
        )}
      </div>

      {!hasFilters && continueReading.length > 0 && (
        <section aria-label="পড়া চালিয়ে যান" className="mt-8">
          <h3 className="text-lg font-bold">পড়া চালিয়ে যান</h3>
          <div className="no-scrollbar -mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-1">
            {continueReading.map(({ book: b, last }) => {
              const pct = b.pages > 0 ? Math.min(100, Math.round((last / b.pages) * 100)) : 0;
              return (
                <button key={b.id} type="button" onClick={() => onOpenBook(b)}
                  aria-label={`${b.title} — ${bn(last)} নম্বর পৃষ্ঠা থেকে আবার পড়ুন`}
                  className="flex w-72 shrink-0 items-stretch gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition hover:border-[var(--accent)]">
                  <Cover book={b} className="w-14 shrink-0" compact />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-semibold leading-snug">{b.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-[var(--dim)]">{breadcrumb(b)}</span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                      <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct || 4}%` }} />
                    </span>
                    <span className="mt-1 block text-xs font-semibold text-[var(--accent)]">
                      {bn(last)} নম্বর পৃষ্ঠা থেকে আবার পড়ুন{pct ? ` · ${bn(pct)}% পড়া হয়েছে` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {booksQ.isPending ? (
        <div aria-busy="true" className="mt-8">
          <p className="text-[var(--dim)]">বই লোড হচ্ছে…</p>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] rounded-xl bg-[var(--surface2)]" />
                <div className="mt-2 h-4 rounded bg-[var(--surface2)]" />
                <div className="mt-1.5 h-3 w-2/3 rounded bg-[var(--surface2)]" />
              </div>
            ))}
          </div>
        </div>
      ) : booksQ.isError ? (
        <div role="alert" className="mt-8 rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-center">
          <TriangleAlert className="mx-auto text-red-300" />
          <p className="mt-2 font-semibold">বইয়ের তালিকা লোড করা যায়নি</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">{errMsg(booksQ.error)}</p>
          <button type="button" onClick={() => void booksQ.refetch()}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
            <RefreshCw size={16} /> আবার চেষ্টা করুন
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <BookOpen size={40} className="mx-auto text-[var(--dim)]" aria-hidden />
          <h3 className="mt-3 text-lg font-bold">
            {books.length ? "এই ফিল্টারে কোনো বই নেই" : "এখনো কোনো বই যোগ হয়নি"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
            {books.length
              ? "অন্য নাম, বিষয় বা অধ্যায় দিয়ে খুঁজে দেখুন — অথবা সব ফিল্টার মুছে পুরো তালিকা দেখুন।"
              : "অ্যাডমিন প্যানেলের “বই ব্যবস্থাপনা” থেকে Google Drive-এর PDF লিংক যোগ করলেই বই এখানে আসবে, আর সবাই এখানেই পড়তে পারবে।"}
          </p>
          {books.length > 0 && (
            <button type="button" onClick={clearFilters}
              className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
              সব ফিল্টার মুছুন
            </button>
          )}
        </div>
      ) : groups.map((g) => (
        <section key={g.subject} aria-label={`${g.subject} বই`} className="mt-9">
          <div className="flex items-baseline gap-2 border-b border-[var(--border)] pb-2">
            <h3 className="text-xl font-bold">{g.subject}</h3>
            <span className="text-sm text-[var(--dim)]">{bn(g.total)}টি বই</span>
          </div>
          {g.chapters.map((c) => (
            <div key={`${g.subject}-${c.chapter}`} className="mt-5">
              <h4 className="flex items-baseline gap-2 font-bold text-[var(--dim)]">
                {c.chapter}
                <span className="text-xs font-semibold">{bn(c.books.length)}টি</span>
              </h4>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {c.books.map((b) => (
                  <BookCard key={b.id} book={b} last={progress.get(b.id) ?? 0}
                    onOpen={() => onOpenBook(b)} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

// Typographic cover (Google Books-like) unless a cover image is set.
function Cover({ book: b, className = "", compact = false }: {
  book: TaxBook; className?: string; compact?: boolean;
}) {
  return (
    <span className={`relative block aspect-[3/4] overflow-hidden rounded-md shadow-lg ring-1 ring-black/20 ${className}`}
      style={{ background: `linear-gradient(155deg, ${b.coverColor || "#14532d"} 0%, #111827 135%)` }}>
      {b.coverUrl ? (
        <img src={b.coverUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className={`absolute inset-0 flex flex-col text-white ${compact ? "p-1.5" : "p-3.5"}`}>
          <span className={`font-bold uppercase tracking-wider opacity-75 ${compact ? "text-[8px]" : "text-[11px]"}`}>
            {b.subject}{b.track ? ` · ${b.track}` : ""}
          </span>
          <span className={`mt-1 font-bold leading-snug ${compact ? "line-clamp-3 text-[10px]" : "line-clamp-4 text-lg"}`}>
            {b.title}
          </span>
          <span className="mt-auto">
            {!compact && b.chapter && (
              <span className="line-clamp-2 text-xs font-medium opacity-85">{b.chapter}</span>
            )}
            {!compact && b.classLabel && (
              <span className="block text-xs opacity-70">{b.classLabel}</span>
            )}
            <span className={`mt-1 block h-0.5 rounded bg-white/50 ${compact ? "w-4" : "w-8"}`} aria-hidden />
          </span>
        </span>
      )}
      <span className="absolute inset-y-0 left-0 w-[5px] bg-black/30" aria-hidden />
      <span className="absolute inset-y-0 left-[5px] w-px bg-white/25" aria-hidden />
    </span>
  );
}

function BookCard({ book: b, last, onOpen }: { book: TaxBook; last: number; onOpen: () => void }) {
  const pct = b.pages > 0 && last > 1 ? Math.min(100, Math.round((last / b.pages) * 100)) : 0;
  return (
    <button type="button" onClick={onOpen} aria-label={`বই পড়ুন: ${b.title}`}
      className="group min-w-0 text-left">
      <span className="block transition duration-200 group-hover:-translate-y-0.5">
        <Cover book={b} />
      </span>
      <span className="mt-2.5 line-clamp-2 block font-semibold leading-snug">{b.title}</span>
      <span className="mt-0.5 block truncate text-xs font-medium text-[var(--dim)]" title={breadcrumb(b)}>
        {breadcrumb(b)}
      </span>
      <span className="block text-sm text-[var(--dim)]">
        {b.track}{b.classLabel ? ` · ${b.classLabel}` : ""}{b.pages ? ` · ${bn(b.pages)} পৃষ্ঠা` : ""}
      </span>
      {last > 1 && (
        <span className="mt-1.5 block">
          <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]">
            <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct || 4}%` }} />
          </span>
          <span className="text-xs font-semibold text-[var(--accent)]">
            {bn(last)} নম্বর পৃষ্ঠা থেকে আবার পড়ুন{pct ? ` (${bn(pct)}%)` : ""}
          </span>
        </span>
      )}
    </button>
  );
}

// ---------------- Admin ----------------
const EMPTY_BOOK = {
  id: 0, title: "", subject: "", track: "HSC", classLabel: "",
  chapter: "", topic: "", subtopic: "",
  coverColor: "#14532d", coverEmoji: "📗", coverUrl: "", driveUrl: "", description: "",
};
export function AdminBooks({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ ...EMPTY_BOOK });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const booksQ = useQuery({ queryKey: ["books", token], queryFn: () => api.listBooks({ token }) });
  const books: TaxBook[] = ((booksQ.data?.books ?? []) as Book[]).map(tax);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["books"] });
  const save = useMutation({
    mutationFn: () => api.upsertBook({ token, ...form, id: form.id || undefined, pages: 0 }),
    onSuccess: () => { setForm({ ...EMPTY_BOOK }); setMsg("বই সেভ হয়েছে — ছাত্ররা “বই” সেক্টরে পড়তে পারবে।"); setError(""); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteBook({ token, id }),
    onSuccess: () => { setMsg("বই মুছে ফেলা হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const suggestions = (pick: (b: TaxBook) => string) =>
    [...new Set(books.map(pick).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));

  return (
    <div className="mt-4">
      <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 p-4 text-sm leading-relaxed">
        <p className="font-bold">Google Drive থেকে বই যোগ করার নিয়ম</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li>বইয়ের PDF Google Drive-এ আপলোড করুন।</li>
          <li>ফাইলে ডান-ক্লিক → <strong>Share</strong> → General access-এ <strong>“Anyone with the link”</strong> করে দিন।</li>
          <li><strong>Copy link</strong> করে নিচের “Drive PDF লিংক” ঘরে বসান, বইয়ের নাম-বিষয়-অধ্যায় দিয়ে সেভ করুন।</li>
          <li>ব্যাস — ছাত্ররা “বই” সেক্টরে পুরো বই পড়তে, দাগাতে ও নোট লিখতে পারবে। সরাসরি PDF লিংকও চলবে।</li>
        </ol>
      </div>
      {msg && <p role="status" className="mt-3 rounded-xl bg-green-500/10 px-4 py-2 text-sm text-green-300">{msg}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>}

      <form className="mt-4 grid gap-3 rounded-2xl bg-[var(--surface)] p-4 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <h3 className="font-bold sm:col-span-2">{form.id ? "বই এডিট করুন" : "নতুন বই যোগ করুন"}</h3>
        <label><span className={labelCls}>বইয়ের নাম *</span>
          <input required value={form.title} onChange={(e) => set("title", e.target.value)}
            placeholder="যেমন: রসায়ন ১ম পত্র — হাজারী ও নাগ" className={inputCls} /></label>
        <label><span className={labelCls}>বিষয় *</span>
          <input required value={form.subject} onChange={(e) => set("subject", e.target.value)}
            placeholder="যেমন: রসায়ন" list="book-subjects" className={inputCls} /></label>
        <datalist id="book-subjects">{suggestions((b) => b.subject).map((s) => <option key={s} value={s} />)}</datalist>
        <label className="sm:col-span-2"><span className={labelCls}>Drive PDF লিংক *</span>
          <input required value={form.driveUrl} onChange={(e) => set("driveUrl", e.target.value)}
            placeholder="https://drive.google.com/file/d/…/view?usp=sharing" className={inputCls} /></label>
        <label><span className={labelCls}>স্তর</span>
          <select value={form.track} onChange={(e) => set("track", e.target.value)} className={inputCls}>
            {TRACK_ORDER.map((t) => <option key={t}>{t}</option>)}
          </select></label>
        <label><span className={labelCls}>ক্লাস/পত্র</span>
          <input value={form.classLabel} onChange={(e) => set("classLabel", e.target.value)}
            placeholder="যেমন: ১ম পত্র · একাদশ" className={inputCls} /></label>
        <label><span className={labelCls}>অধ্যায়</span>
          <input value={form.chapter} onChange={(e) => set("chapter", e.target.value)}
            placeholder="যেমন: ল্যাবরেটরির নিরাপদ ব্যবহার" list="book-chapters" className={inputCls} /></label>
        <label><span className={labelCls}>টপিক</span>
          <input value={form.topic} onChange={(e) => set("topic", e.target.value)}
            placeholder="যেমন: ল্যাবরেটরি সামগ্রী" list="book-topics" className={inputCls} /></label>
        <label><span className={labelCls}>সাবটপিক</span>
          <input value={form.subtopic} onChange={(e) => set("subtopic", e.target.value)}
            placeholder="যেমন: বিকারক বোতল" list="book-subtopics" className={inputCls} /></label>
        <datalist id="book-chapters">{suggestions((b) => b.chapter).map((s) => <option key={s} value={s} />)}</datalist>
        <datalist id="book-topics">{suggestions((b) => b.topic).map((s) => <option key={s} value={s} />)}</datalist>
        <datalist id="book-subtopics">{suggestions((b) => b.subtopic).map((s) => <option key={s} value={s} />)}</datalist>
        <label><span className={labelCls}>কভারের রঙ</span>
          <input type="color" value={form.coverColor} onChange={(e) => set("coverColor", e.target.value)}
            className="h-12 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2" /></label>
        <label><span className={labelCls}>কভারের চিহ্ন (ঐচ্ছিক)</span>
          <input value={form.coverEmoji} onChange={(e) => set("coverEmoji", e.target.value)} maxLength={8} className={inputCls} /></label>
        <label className="sm:col-span-2"><span className={labelCls}>কভার ছবির লিংক (ঐচ্ছিক)</span>
          <input value={form.coverUrl} onChange={(e) => set("coverUrl", e.target.value)}
            placeholder="https://… (না দিলে রঙের উপর বইয়ের নাম দিয়ে কভার হবে)" className={inputCls} /></label>
        <label className="sm:col-span-2"><span className={labelCls}>বিবরণ (ঐচ্ছিক)</span>
          <input value={form.description} onChange={(e) => set("description", e.target.value)} className={inputCls} /></label>
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={save.isPending}
            className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-60">
            {save.isPending ? "সেভ হচ্ছে…" : form.id ? "পরিবর্তন সেভ করুন" : "বই যোগ করুন"}
          </button>
          {form.id > 0 && (
            <button type="button" onClick={() => setForm({ ...EMPTY_BOOK })}
              className="rounded-full bg-[var(--surface2)] px-5 py-2.5 font-semibold">বাতিল</button>
          )}
        </div>
      </form>

      <h3 className="mt-6 font-bold">সব বই ({bn(books.length)})</h3>
      <div className="mt-2 space-y-2">
        {books.map((b) => (
          <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3">
            <Cover book={b} className="w-10 shrink-0" compact />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{b.title}</span>
              <span className="block truncate text-xs text-[var(--dim)]">
                {breadcrumb(b)} · {b.track}{b.pages ? ` · ${bn(b.pages)} পৃষ্ঠা` : ""} · {b.driveId ? "Drive লিংক ঠিক আছে ✓" : "সরাসরি PDF লিংক"}
              </span>
            </span>
            <button type="button" onClick={() => setForm({
              id: b.id, title: b.title, subject: b.subject, track: b.track,
              classLabel: b.classLabel, chapter: b.chapter, topic: b.topic, subtopic: b.subtopic,
              coverColor: b.coverColor, coverEmoji: b.coverEmoji,
              coverUrl: b.coverUrl, driveUrl: b.driveUrl, description: b.description,
            })} className="rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold">এডিট</button>
            <button type="button" aria-label={`বই মুছুন: ${b.title}`}
              onClick={() => { if (window.confirm(`“${b.title}” মুছে ফেলবেন? ছাত্রদের দাগানো/নোটও মুছে যাবে।`)) del.mutate(b.id); }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-red-500/10 text-red-300">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {books.length === 0 && !booksQ.isPending && (
          <p className="text-sm text-[var(--dim)]">এখনো কোনো বই নেই। উপরের ফর্মে Drive লিংক দিয়ে প্রথম বই যোগ করুন।</p>
        )}
      </div>
    </div>
  );
}

// ---------------- Reader ----------------
type Tool = "read" | "pen" | "highlight" | "note" | "eraser";
type Panel = "none" | "thumbs" | "notes";
const COLORS = ["#facc15", "#4ade80", "#f472b6", "#38bdf8", "#f87171", "#111827", "#ffffff"];
const WIDTHS = [
  { value: 2, label: "সরু", dot: 4 },
  { value: 3.5, label: "মাঝারি", dot: 7 },
  { value: 6, label: "মোটা", dot: 11 },
];
const KIND_BN: Record<Annotation["kind"], string> = {
  note: "নোট", highlight: "হাইলাইট", stroke: "কলমের দাগ",
};

interface QueuedSave {
  key: number; // temp id (<0) for new annotations, real id for edits
  payload: Omit<Annotation, "id"> & { id?: number };
  status: "pending" | "failed";
  error?: string;
}
interface FailedDelete { annotation: Annotation; error: string }

function drawStroke(ctx: CanvasRenderingContext2D, a: Annotation, w: number, h: number) {
  if (a.points.length < 1) return;
  ctx.save();
  ctx.strokeStyle = a.color;
  ctx.lineWidth = Math.max(1, a.width * (w / 800));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (a.kind === "highlight") ctx.globalAlpha = 0.35;
  const pts = a.points;
  ctx.beginPath();
  ctx.moveTo(pts[0]![0]! * w, pts[0]![1]! * h);
  if (pts.length === 1) {
    ctx.lineTo(pts[0]![0]! * w + 0.1, pts[0]![1]! * h + 0.1);
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i]![0]! + pts[i + 1]![0]!) / 2) * w;
      const my = ((pts[i]![1]! + pts[i + 1]![1]!) / 2) * h;
      ctx.quadraticCurveTo(pts[i]![0]! * w, pts[i]![1]! * h, mx, my);
    }
    const last = pts[pts.length - 1]!;
    ctx.lineTo(last[0]! * w, last[1]! * h);
  }
  ctx.stroke();
  ctx.restore();
}

export function BookReader({ token, book, onBack, onRequireLogin }: {
  token: string; book: Book; onBack: () => void; onRequireLogin: () => void;
}) {
  const bookTax = useMemo(() => tax(book), [book]);
  const [pdf, setPdf] = useState<any>(null);
  const [numPages, setNumPages] = useState(book.pages || 0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [mode, setMode] = useState<"page" | "scroll">("page");
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<"width" | "page">("width");
  const [tool, setTool] = useState<Tool>("read");
  const [color, setColor] = useState("#facc15");
  const [width, setWidth] = useState(3.5);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noteDraft, setNoteDraft] = useState<
    { id?: number; page: number; x: number; y: number; text: string } | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pageRatio, setPageRatio] = useState(1.414);
  const [visible, setVisible] = useState<Set<number>>(new Set([1, 2]));
  const [chrome, setChrome] = useState(true);
  const [panel, setPanel] = useState<Panel>("none");
  const [noteFilter, setNoteFilter] = useState<"all" | Annotation["kind"]>("all");
  const [queue, setQueue] = useState<QueuedSave[]>([]);
  const [failedDeletes, setFailedDeletes] = useState<FailedDelete[]>([]);
  const [savingCount, setSavingCount] = useState(0);
  const [saveBanner, setSaveBanner] = useState<
    { kind: "saved" | "error"; msg: string } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef(new Map<number, HTMLDivElement>());
  const thumbRefs = useRef(new Map<number, HTMLDivElement>());
  const pageInputRef = useRef<HTMLInputElement>(null);
  const annotationsRef = useRef<Annotation[]>([]);
  const queueRef = useRef<QueuedSave[]>([]);
  const deletedIdsRef = useRef(new Set<number>());
  const jumpTargetRef = useRef<number | null>(null);
  const openHandledRef = useRef(false);
  const resumeKeyRef = useRef("");
  const progressReadyRef = useRef(false);
  const pendingScrollRef = useRef<number | null>(null);
  const chromeTimerRef = useRef<number | undefined>(undefined);
  const chromeHoverRef = useRef(false);
  const chromeFocusRef = useRef(false);
  const noteDraftRef = useRef(false);
  const lastActivityRef = useRef(0);
  const localIdsRef = useRef(new Set<number>());
  const failedDeletesRef = useRef<FailedDelete[]>([]);
  const drawingRef = useRef(false);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const tempCounterRef = useRef(0);
  const queueRestoredKeyRef = useRef("");
  const scrollRafRef = useRef(0);
  const queryClient = useQueryClient();

  useEffect(() => { annotationsRef.current = annotations; }, [annotations]);
  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { failedDeletesRef.current = failedDeletes; }, [failedDeletes]);
  useEffect(() => {
    if (document.activeElement !== pageInputRef.current) setPageInput(String(page));
  }, [page]);

  const annByPage = useMemo(() => {
    const map = new Map<number, Annotation[]>();
    for (const a of annotations) {
      if (!map.has(a.page)) map.set(a.page, []);
      map.get(a.page)!.push(a);
    }
    return map;
  }, [annotations]);
  const sortedAnnotations = useMemo(
    () => [...annotations].sort((a, b) => a.page - b.page || a.id - b.id),
    [annotations],
  );
  const failedCount = queue.filter((q) => q.status === "failed").length + failedDeletes.length;

  // ---- floating chrome: show on activity, auto-hide after 3s idle ----
  const scheduleHide = useCallback(() => {
    window.clearTimeout(chromeTimerRef.current);
    chromeTimerRef.current = window.setTimeout(() => {
      if (chromeHoverRef.current || chromeFocusRef.current || noteDraftRef.current) {
        scheduleHide();
        return;
      }
      setChrome(false);
    }, 3000);
  }, []);
  const showChrome = useCallback(() => {
    setChrome(true);
    // Mousemove fires constantly; resetting the idle timer at most
    // twice a second is plenty.
    const now = Date.now();
    if (now - lastActivityRef.current < 500) return;
    lastActivityRef.current = now;
    scheduleHide();
  }, [scheduleHide]);
  useEffect(() => {
    showChrome();
    return () => window.clearTimeout(chromeTimerRef.current);
  }, [showChrome]);
  useEffect(() => {
    // Keep chrome up while a note is being written.
    noteDraftRef.current = Boolean(noteDraft);
    if (noteDraft) {
      setChrome(true);
      window.clearTimeout(chromeTimerRef.current);
    } else {
      scheduleHide();
    }
  }, [noteDraft, scheduleHide]);
  const chromeProps = {
    onMouseEnter: () => { chromeHoverRef.current = true; setChrome(true); },
    onMouseLeave: () => { chromeHoverRef.current = false; scheduleHide(); },
    onFocus: () => { chromeFocusRef.current = true; setChrome(true); },
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        chromeFocusRef.current = false;
        scheduleHide();
      }
    },
  };
  const chromeCls = (hiddenCls: string) =>
    `transition-all duration-300 ${chrome ? "opacity-100" : `pointer-events-none opacity-0 ${hiddenCls}`}`;

  // ---- opening page: noor_book_page jump > saved progress ----
  useEffect(() => {
    if (openHandledRef.current) return;
    openHandledRef.current = true;
    try {
      const raw = window.localStorage.getItem("noor_book_page");
      if (raw !== null) window.localStorage.removeItem("noor_book_page");
      const target = raw ? Number.parseInt(raw, 10) : NaN;
      if (Number.isFinite(target) && target > 0) {
        jumpTargetRef.current = target;
        setPage(book.pages > 0 ? Math.min(target, book.pages) : target);
        progressReadyRef.current = true;
        return;
      }
    } catch { /* localStorage unavailable — fall through to progress */ }
    if (!token) {
      try {
        const saved = Number(window.localStorage.getItem(`noor_book_progress_${book.id}`));
        if (saved > 1) setPage(book.pages > 0 ? Math.min(saved, book.pages) : saved);
      } catch { /* ignore */ }
      progressReadyRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const annQ = useQuery({
    queryKey: ["bookAnnotations", token, book.id],
    queryFn: () => api.getAnnotations({ token, bookId: book.id }),
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (!annQ.data) return;
    const server: Annotation[] = annQ.data.annotations ?? [];
    // Merge instead of overwrite: local unsaved ink (temp ids / queued
    // edits) and optimistic deletes must survive a refetch.
    const local = annotationsRef.current;
    const queuedKeys = new Set(queueRef.current.map((q) => q.key));
    const merged = server
      .filter((a) => !deletedIdsRef.current.has(a.id))
      .map((a) => (queuedKeys.has(a.id) ? local.find((x) => x.id === a.id) ?? a : a));
    const serverIds = new Set(server.map((a) => a.id));
    for (const a of local) {
      if (!serverIds.has(a.id)
        && (a.id < 0 || queuedKeys.has(a.id) || localIdsRef.current.has(a.id))) {
        merged.push(a);
      }
    }
    setAnnotations(merged);
    const key = `${token}:${book.id}`;
    if (resumeKeyRef.current !== key) {
      resumeKeyRef.current = key;
      if (jumpTargetRef.current === null && annQ.data.lastPage > 1) {
        const target = book.pages > 0
          ? Math.min(annQ.data.lastPage, book.pages) : annQ.data.lastPage;
        setPage(target);
        if (mode === "scroll") {
          pendingScrollRef.current = target;
          window.setTimeout(() => {
            const el = pageRefs.current.get(target);
            const boxEl = scrollRef.current;
            if (el && boxEl) boxEl.scrollTo({ top: Math.max(0, el.offsetTop - 12) });
          }, 90);
        }
      }
      progressReadyRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annQ.data]);
  useEffect(() => {
    if (annQ.isError && token) {
      progressReadyRef.current = true;
      setNotice("আপনার আগের দাগানো ও নোট লোড করা যায়নি। পড়া চালিয়ে যান — নতুন দাগ সেভ হবে।");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annQ.isError]);

  // ---- annotation saving with a durable retry queue ----
  const queueStorageKey = token
    ? `noor_book_unsaved_${book.id}_${ownerKey(token)}`
    : `noor_book_unsaved_${book.id}_guest`;
  const showSaved = useCallback((msg = "সেভ হয়েছে ✓") => {
    setSaveBanner({ kind: "saved", msg });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setSaveBanner((b) => (b?.kind === "saved" ? null : b));
    }, 2600);
  }, []);

  const saveAnnotation = useCallback(async (item: QueuedSave): Promise<boolean> => {
    setQueue((prev) => {
      const rest = prev.filter((q) => q.key !== item.key);
      return [...rest, { ...item, status: "pending" as const, error: undefined }];
    });
    setSavingCount((n) => n + 1);
    try {
      const r = await api.saveAnnotation({ token, bookId: book.id, ...item.payload });
      const realId = typeof r?.id === "number" ? r.id : item.payload.id ?? item.key;
      localIdsRef.current.add(realId);
      setAnnotations((prev) => prev.map((a) =>
        a.id === item.key ? { ...item.payload, id: realId } : a));
      setQueue((prev) => prev.filter((q) => q.key !== item.key));
      showSaved();
      return true;
    } catch (e) {
      const message = errMsg(e);
      setQueue((prev) => prev.map((q) =>
        q.key === item.key ? { ...q, status: "failed" as const, error: message } : q));
      setSaveBanner({
        kind: "error",
        msg: `সেভ হয়নি — আপনার দাগ এই পেজেই আছে, হারায়নি। (${message})`,
      });
      return false;
    } finally {
      setSavingCount((n) => Math.max(0, n - 1));
    }
  }, [token, book.id, showSaved]);

  // Restore unsaved ink from a previous session (same account only),
  // show it on the page, and retry saving it once.
  useEffect(() => {
    if (!token) return;
    const key = `${ownerKey(token)}:${book.id}`;
    if (queueRestoredKeyRef.current === key) return;
    queueRestoredKeyRef.current = key;
    let items: QueuedSave[] = [];
    try {
      const raw = window.localStorage.getItem(queueStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.owner === ownerKey(token) && Array.isArray(parsed.items)) {
          items = parsed.items
            .filter((i: any) => i && typeof i.key === "number" && i.payload)
            .map((i: any) => ({
              key: i.key, payload: i.payload,
              status: "failed" as const, error: "আগেরবার সেভ হয়নি",
            }));
        }
      }
    } catch { items = []; }
    if (items.length === 0) return;
    for (const item of items) localIdsRef.current.add(item.payload.id ?? item.key);
    setAnnotations((prev) => {
      const next = [...prev];
      for (const item of items) {
        const localId = item.payload.id ?? item.key;
        const idx = next.findIndex((a) => a.id === localId);
        const ann = { ...item.payload, id: localId };
        if (idx >= 0) next[idx] = ann; else next.push(ann);
      }
      return next;
    });
    setQueue((prev) => {
      const keys = new Set(prev.map((q) => q.key));
      return [...prev, ...items.filter((i) => !keys.has(i.key))];
    });
    setSaveBanner({
      kind: "error",
      msg: `আগের ${bn(items.length)}টি দাগ/নোট সেভ হয়নি — সেগুলো পেজে ফিরিয়ে আনা হয়েছে, আবার সেভের চেষ্টা হচ্ছে।`,
    });
    const t = window.setTimeout(() => {
      void (async () => {
        for (const item of items) await saveAnnotation(item);
      })();
    }, 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, book.id]);

  // Persist the queue so ink survives a reload/crash before it saves.
  useEffect(() => {
    if (!token || queueRestoredKeyRef.current !== `${ownerKey(token)}:${book.id}`) return;
    try {
      if (queue.length === 0) window.localStorage.removeItem(queueStorageKey);
      else {
        window.localStorage.setItem(queueStorageKey, JSON.stringify({
          owner: ownerKey(token),
          items: queue.map(({ key, payload }) => ({ key, payload })),
        }));
      }
    } catch { /* quota/unavailable — in-session queue still works */ }
  }, [queue, token, book.id, queueStorageKey]);

  useEffect(() => {
    if (queue.length === 0 && failedDeletes.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [queue.length, failedDeletes.length]);

  const retryFailed = useCallback(async () => {
    const items = queueRef.current.filter((q) => q.status === "failed");
    for (const item of items) await saveAnnotation(item);
    for (const fd of failedDeletesRef.current) {
      void api.deleteAnnotation({ token, id: fd.annotation.id })
        .then(() => {
          setFailedDeletes((p) => p.filter((x) => x.annotation.id !== fd.annotation.id));
          showSaved("মুছে ফেলা হয়েছে ✓");
        })
        .catch(() => undefined);
    }
  }, [saveAnnotation, token, showSaved]);

  const addStroke = useCallback((a: Omit<Annotation, "id">) => {
    if (!token) return;
    tempCounterRef.current += 1;
    const tempId = -Date.now() - tempCounterRef.current;
    localIdsRef.current.add(tempId);
    setAnnotations((prev) => [...prev, { ...a, id: tempId }]);
    void saveAnnotation({ key: tempId, payload: a, status: "pending" });
  }, [token, saveAnnotation]);

  const removeAnn = useCallback((id: number) => {
    const target = annotationsRef.current.find((a) => a.id === id);
    if (!target) return;
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    // Deleting supersedes any queued save/edit for the same annotation.
    setQueue((prev) => prev.filter((q) => q.key !== id));
    if (id < 0 || !token) return; // never reached the server
    deletedIdsRef.current.add(id);
    void api.deleteAnnotation({ token, id })
      .then(() => showSaved("মুছে ফেলা হয়েছে ✓"))
      .catch((e) => {
        // Put it back — a failed delete must not silently eat ink either.
        deletedIdsRef.current.delete(id);
        setAnnotations((prev) =>
          prev.some((a) => a.id === id) ? prev : [...prev, target]);
        setFailedDeletes((prev) => [...prev, { annotation: target, error: errMsg(e) }]);
        setSaveBanner({
          kind: "error",
          msg: `মুছে ফেলা সেভ হয়নি — দাগটি ফিরিয়ে আনা হয়েছে। (${errMsg(e)})`,
        });
      });
  }, [token, showSaved]);

  const undo = useCallback(() => {
    const mine = annotationsRef.current.filter((a) => a.kind !== "note");
    const last = mine[mine.length - 1];
    if (last) removeAnn(last.id);
  }, [removeAnn]);
  const clearPage = useCallback(() => {
    const onPage = annotationsRef.current.filter((a) => a.page === page);
    if (!onPage.length) return;
    if (!window.confirm(`${bn(page)} নম্বর পৃষ্ঠার সব দাগ ও নোট মুছে ফেলবেন?`)) return;
    onPage.forEach((a) => removeAnn(a.id));
  }, [page, removeAnn]);

  // Load pdf.js lazily (reader only) and open the book via range requests.
  useEffect(() => {
    let cancelled = false;
    let task: any = null;
    (async () => {
      try {
        const pdfjs: any = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc =
          `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
        task = pdfjs.getDocument({
          url: `/api/pdf?bookId=${book.id}`,
          rangeChunkSize: 262144,
          disableAutoFetch: true,
          disableStream: false,
        });
        const doc = await task.promise;
        if (cancelled) { void doc.destroy(); return; }
        setPdf(doc);
        setNumPages(doc.numPages);
        // Clamp the opening page now that the real page count is known.
        setPage((p) => Math.max(1, Math.min(doc.numPages, jumpTargetRef.current ?? p)));
        try {
          const first = await doc.getPage(1);
          const vp = first.getViewport({ scale: 1 });
          if (!cancelled && vp.width > 0) setPageRatio(vp.height / vp.width);
        } catch { /* ratio arrives with the first rendered page */ }
      } catch {
        if (!cancelled) setError("বইটি খোলা যাচ্ছে না। Drive ফাইলের শেয়ারিং “Anyone with the link” করা আছে কিনা অ্যাডমিনকে যাচাই করতে বলুন, অথবা নিচের Drive প্রিভিউতে পড়ুন।");
      }
    })();
    return () => { cancelled = true; try { task?.destroy(); } catch { /* noop */ } };
  }, [book.id]);

  // Measure the reading area so the page can fill the screen.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setBox((prev) => {
      const w = el.clientWidth; const h = el.clientHeight;
      return Math.abs(prev.w - w) > 1 || Math.abs(prev.h - h) > 1 ? { w, h } : prev;
    });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Save reading progress (debounced) + flush on leave.
  const latestRef = useRef({ page, numPages, token, bookId: book.id });
  latestRef.current = { page, numPages, token, bookId: book.id };
  const flushProgress = useCallback(() => {
    const { page: p, numPages: n, token: t, bookId } = latestRef.current;
    if (!progressReadyRef.current || !n) return;
    if (!t) {
      try { window.localStorage.setItem(`noor_book_progress_${bookId}`, String(p)); } catch { /* ignore */ }
      return;
    }
    void api.saveBookProgress({ token: t, bookId, lastPage: p, pages: n })
      .then(() => queryClient.invalidateQueries({ queryKey: ["books"] }))
      .catch(() => undefined);
  }, [queryClient]);
  useEffect(() => {
    if (!numPages || !progressReadyRef.current) return;
    const t = window.setTimeout(() => {
      if (!token) {
        try { window.localStorage.setItem(`noor_book_progress_${book.id}`, String(page)); } catch { /* ignore */ }
      } else {
        void api.saveBookProgress({ token, bookId: book.id, lastPage: page, pages: numPages })
          .catch(() => undefined);
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [page, numPages, token, book.id]);
  useEffect(() => {
    const onHide = () => flushProgress();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flushProgress();
    };
  }, [flushProgress]);

  const jumpTo = useCallback((p: number) => {
    const target = Math.max(1, Math.min(numPages || p, Math.round(p) || 1));
    setPage(target);
    if (mode === "scroll") {
      pendingScrollRef.current = target;
      const el = pageRefs.current.get(target);
      const boxEl = scrollRef.current;
      if (el && boxEl) {
        boxEl.scrollTo({ top: Math.max(0, el.offsetTop - 12) });
        pendingScrollRef.current = null;
      }
    } else {
      scrollRef.current?.scrollTo({ top: 0, left: 0 });
    }
  }, [mode, numPages]);

  // After switching to scroll mode (or opening there), land on the page.
  useEffect(() => {
    if (mode !== "scroll" || !pdf || pendingScrollRef.current === null) return;
    const target = pendingScrollRef.current;
    const t = window.setTimeout(() => {
      const el = pageRefs.current.get(target);
      const boxEl = scrollRef.current;
      if (el && boxEl) boxEl.scrollTo({ top: Math.max(0, el.offsetTop - 12) });
      if (pendingScrollRef.current === target) pendingScrollRef.current = null;
    }, 90);
    return () => window.clearTimeout(t);
  }, [mode, pdf, numPages]);

  // Scroll mode: render only pages near the viewport.
  useEffect(() => {
    if (mode !== "scroll" || !pdf) return;
    const boxEl = scrollRef.current;
    if (!boxEl) return;
    const io = new IntersectionObserver((entries) => {
      setVisible((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const en of entries) {
          const p = Number((en.target as HTMLElement).dataset.page);
          if (en.isIntersecting && !next.has(p)) { next.add(p); changed = true; }
          if (!en.isIntersecting && next.has(p)) { next.delete(p); changed = true; }
        }
        return changed ? next : prev;
      });
    }, { root: boxEl, rootMargin: "900px 0px" });
    pageRefs.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [mode, pdf, numPages]);

  const onScrollBox = () => {
    if (mode !== "scroll" || scrollRafRef.current) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = 0;
      const boxEl = scrollRef.current;
      if (!boxEl) return;
      const y = boxEl.scrollTop + boxEl.clientHeight * 0.35;
      let best = 1;
      pageRefs.current.forEach((el, p) => {
        if (el.offsetTop <= y && p > best) best = p;
      });
      setPage((prev) => (prev === best ? prev : best));
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (e.key === "Escape") {
        if (noteDraft) setNoteDraft(null);
        else if (panel !== "none") setPanel("none");
        return;
      }
      if (typing || noteDraft) return;
      showChrome();
      if (mode === "page" && (e.key === "ArrowRight" || e.key === "PageDown")) jumpTo(page + 1);
      else if (mode === "page" && (e.key === "ArrowLeft" || e.key === "PageUp")) jumpTo(page - 1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)));
      else if (e.key === "-") setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)));
      else if (e.key === "0") setZoom(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, page, jumpTo, noteDraft, panel, showChrome]);

  // Bring the current thumbnail into view when the panel opens.
  useEffect(() => {
    if (panel !== "thumbs") return;
    const t = window.setTimeout(() => {
      thumbRefs.current.get(page)?.scrollIntoView({ block: "center" });
    }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);

  const pickTool = (t: Tool) => {
    showChrome();
    if (t !== "read" && !token) {
      setNotice("দাগাতে বা নোট লিখতে সাইন ইন করুন — তাহলে আপনার দাগানো শুধু আপনার অ্যাকাউন্টে সেভ থাকবে।");
      return;
    }
    setTool(t);
    if (t === "highlight" && (color === "#111827" || color === "#ffffff")) setColor("#facc15");
    if (t === "pen" && color === "#facc15") setColor("#f87171");
  };
  const requireLoginForTools = () => {
    setNotice("দাগাতে বা নোট লিখতে সাইন ইন করুন — তাহলে আপনার দাগানো শুধু আপনার অ্যাকাউন্টে সেভ থাকবে।");
    showChrome();
  };

  const onRatio = useCallback((_p: number, ratio: number) => {
    setPageRatio((prev) => (Math.abs(prev - ratio) > 0.005 ? ratio : prev));
  }, []);
  const onDrawingChange = useCallback((drawing: boolean) => {
    drawingRef.current = drawing;
    if (!drawing) scheduleHide();
  }, [scheduleHide]);
  const onNoteTap = useCallback((p: number, x: number, y: number) => {
    setNoteDraft({ page: p, x, y, text: "" });
  }, []);
  const onNoteOpen = useCallback((a: Annotation) => {
    setColor(a.color);
    setNoteDraft({ id: a.id, page: a.page, x: a.x, y: a.y, text: a.text });
  }, []);

  // Page fills the available screen in page mode; scroll mode uses the
  // full column width (capped for readability on very wide screens).
  const availW = Math.max(280, (box.w || 820) - 8);
  // Fit-page reserves room for the floating bars so the whole page
  // (top AND bottom, incl. highlights) is visible without clipping.
  const availH = Math.max(320, (box.h || 1100) - 118);
  const fitW = mode === "page" && fitMode === "page"
    ? Math.min(availW, availH / pageRatio)
    : Math.min(availW, 1180);
  const pageWidth = Math.max(260, Math.round(fitW * zoom));
  const strokeWidth = tool === "highlight" ? Math.max(12, width * 4) : width;

  const renderPage = (p: number, active: boolean) => (
    <PdfPage key={p} pdf={pdf} pageNum={p} width={pageWidth} active={active}
      defaultRatio={pageRatio}
      annotations={annByPage.get(p) ?? EMPTY_ANN}
      tool={tool} color={color} widthPx={strokeWidth}
      onStroke={addStroke}
      onErase={removeAnn}
      onNoteTap={onNoteTap}
      onNoteOpen={onNoteOpen}
      onRatio={onRatio}
      onDrawingChange={onDrawingChange} />
  );

  const toolDefs: { t: Tool; label: string; Icon: any }[] = [
    { t: "read", label: "পড়ুন", Icon: Hand },
    { t: "pen", label: "কলম", Icon: PenLine },
    { t: "highlight", label: "হাইলাইট", Icon: Highlighter },
    { t: "note", label: "নোট", Icon: NotebookPen },
    { t: "eraser", label: "মুছুন", Icon: Eraser },
  ];
  const colorsAndWidths = (vertical: boolean) => (
    <>
      <span className={vertical ? "my-1 h-px w-6 bg-[var(--border)]" : "mx-1 h-6 w-px bg-[var(--border)]"} aria-hidden />
      <div className={`flex ${vertical ? "flex-col" : "flex-row"} items-center gap-1.5`}
        role="group" aria-label="রঙ">
        {COLORS.map((c) => (
          <button key={c} type="button" aria-label={`রঙ ${c}`} aria-pressed={color === c}
            title="রঙ"
            onClick={() => { if (!token) { requireLoginForTools(); return; } setColor(c); showChrome(); }}
            className={`h-5 w-5 shrink-0 rounded-full border-2 transition ${
              color === c ? "scale-110 border-[var(--accent)]" : "border-black/25 hover:scale-105"}`}
            style={{ background: c }} />
        ))}
      </div>
      <div className={`flex ${vertical ? "flex-col" : "flex-row"} items-center gap-1`}
        role="group" aria-label="দাগের মোটা">
        {WIDTHS.map((w) => (
          <button key={w.value} type="button" aria-label={`${w.label} দাগ`} aria-pressed={width === w.value}
            title={`${w.label} দাগ`}
            onClick={() => { if (!token) { requireLoginForTools(); return; } setWidth(w.value); showChrome(); }}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              width === w.value ? "bg-[var(--accent)]/20 ring-1 ring-[var(--accent)]" : "hover:bg-[var(--surface2)]"}`}>
            <span className="rounded-full bg-[var(--text)]"
              style={{ width: w.dot, height: w.dot }} aria-hidden />
          </button>
        ))}
      </div>
    </>
  );
  const undoClear = (vertical: boolean) => (
    <>
      <span className={vertical ? "my-1 h-px w-6 bg-[var(--border)]" : "mx-1 h-6 w-px bg-[var(--border)]"} aria-hidden />
      <button type="button" onClick={() => { undo(); showChrome(); }} title="শেষ দাগ ফিরিয়ে নিন"
        aria-label="শেষ দাগ ফিরিয়ে নিন"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
        <Undo2 size={15} />
      </button>
      <button type="button" onClick={() => { clearPage(); showChrome(); }} title="এই পৃষ্ঠা পরিষ্কার করুন"
        aria-label="এই পৃষ্ঠা পরিষ্কার করুন"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
        <Trash2 size={15} />
      </button>
    </>
  );

  const jumpAndMaybeClose = useCallback((p: number) => {
    jumpTo(p);
    if (window.innerWidth < 768) setPanel("none");
    showChrome();
  }, [jumpTo, showChrome]);

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-neutral-800 text-[var(--text)]"
      onMouseMove={() => { if (!drawingRef.current) showChrome(); }}
      onTouchStart={showChrome}>
      {/* Reading area — the page fills the screen; chrome floats above it. */}
      <div ref={scrollRef} onScroll={onScrollBox}
        className="absolute inset-0 overflow-auto">
        {error ? (
          <div className="mx-auto max-w-3xl px-3 pb-28 pt-20">
            <p role="alert" className="rounded-2xl bg-red-500/15 px-4 py-3 text-red-200">{error}</p>
            {book.driveId && (
              <iframe title={`${book.title} — Drive প্রিভিউ`}
                src={`https://drive.google.com/file/d/${book.driveId}/preview`}
                className="mt-3 h-[68dvh] w-full rounded-2xl border border-black/30 bg-white"
                allow="autoplay" />
            )}
            <a href={book.driveUrl} target="_blank" rel="noreferrer"
              className="mt-3 inline-block rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
              Google Drive-এ খুলুন
            </a>
          </div>
        ) : !pdf ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-4 px-4 py-16"
            aria-busy="true">
            <div className="w-[min(88vw,520px)] animate-pulse rounded-md bg-white/90 shadow-2xl"
              style={{ aspectRatio: `1 / ${pageRatio}` }} aria-hidden />
            <p className="flex items-center gap-2 font-medium text-neutral-200">
              <LoaderCircle size={18} className="animate-spin" />
              বই খুলছে… প্রথম পৃষ্ঠা আসতে কয়েক সেকেন্ড লাগতে পারে।
            </p>
          </div>
        ) : mode === "page" ? (
          <div className={`flex min-h-full min-w-full ${fitMode === "width" ? "px-1 pb-16 pt-14" : "p-1 pt-14"}`}
            onTouchStart={(e) => {
              const t = e.touches[0];
              (e.currentTarget as any)._swipe = t
                ? { x: t.clientX, y: t.clientY, at: Date.now(), n: e.touches.length }
                : null;
            }}
            onTouchEnd={(e) => {
              // Swipe turns pages in read mode only — drawing and
              // zoomed-in panning are never hijacked.
              if (tool !== "read" || zoom > 1.01) return;
              const s = (e.currentTarget as any)._swipe;
              const t = e.changedTouches[0];
              if (!s || !t || s.n > 1 || Date.now() - s.at > 700) return;
              const dx = t.clientX - s.x;
              const dy = t.clientY - s.y;
              if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                jumpTo(dx < 0 ? page + 1 : page - 1);
              }
            }}>
            <div className="m-auto">{renderPage(page, true)}</div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 px-1 pb-16 pt-14">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <div key={p} data-page={p}
                ref={(el) => { if (el) pageRefs.current.set(p, el); else pageRefs.current.delete(p); }}
                className="relative">
                {renderPage(p, visible.has(p) || Math.abs(p - page) <= 1)}
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {bn(p)} / {bn(numPages)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating slim top toolbar (auto-hides). */}
      <header {...chromeProps}
        className={`absolute inset-x-2 top-1.5 z-30 mx-auto flex max-w-3xl items-center gap-1 rounded-full border border-black/20 bg-[var(--surface)]/92 py-1 pl-1 pr-1.5 shadow-xl backdrop-blur-md ${chromeCls("-translate-y-[140%]")}`}>
        <button type="button" onClick={onBack} aria-label="বইয়ের তালিকায় ফিরুন"
          className="flex shrink-0 items-center gap-0.5 rounded-full bg-[var(--surface2)] py-1.5 pl-1.5 pr-2.5 text-[13px] font-bold hover:bg-[var(--border)]">
          <ChevronLeft size={15} /> বই
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-bold">{book.title}</p>
          <p className="truncate text-[11px] leading-tight text-[var(--dim)]">
            {breadcrumb(bookTax)}{book.classLabel ? ` · ${book.classLabel}` : ""}
          </p>
        </div>
        {savingCount > 0 ? (
          <span role="status" className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-bold">
            <LoaderCircle size={14} className="animate-spin" />
            <span className="hidden sm:inline">সেভ হচ্ছে…</span>
          </span>
        ) : failedCount > 0 ? (
          <button type="button" onClick={() => void retryFailed()}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300"
            aria-label={`${bn(failedCount)}টি সেভ হয়নি — আবার চেষ্টা করুন`}>
            <TriangleAlert size={14} /> {bn(failedCount)}টি
            <span className="hidden sm:inline">সেভ হয়নি · আবার চেষ্টা</span>
          </button>
        ) : null}
        <button type="button" aria-label="পৃষ্ঠার ছবি (থাম্বনেইল)" aria-pressed={panel === "thumbs"}
          title="পৃষ্ঠাসমূহ"
          onClick={() => { setPanel((p) => (p === "thumbs" ? "none" : "thumbs")); showChrome(); }}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            panel === "thumbs" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "hover:bg-[var(--surface2)]"}`}>
          <LayoutGrid size={16} />
        </button>
        <button type="button" aria-label="আমার নোট ও দাগ" aria-pressed={panel === "notes"}
          title="আমার নোট ও দাগ"
          onClick={() => { setPanel((p) => (p === "notes" ? "none" : "notes")); showChrome(); }}
          className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            panel === "notes" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "hover:bg-[var(--surface2)]"}`}>
          <NotebookText size={16} />
          {annotations.length > 0 && (
            <span className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${
              failedCount > 0 ? "bg-red-500 text-white" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
              {bn(annotations.length)}
            </span>
          )}
        </button>
        <button type="button" title="এই অধ্যায়ের নোট"
          onClick={() => window.dispatchEvent(new CustomEvent("noor-open-notes", {
            detail: { subject: book.subject, chapter: bookTax.chapter },
          }))}
          className="hidden shrink-0 items-center gap-1 rounded-full bg-[var(--surface2)] px-2.5 py-1.5 text-[11px] font-bold hover:bg-[var(--border)] sm:flex">
          <NotebookPen size={13} /> নোট
        </button>
        <div className="flex shrink-0 overflow-hidden rounded-full bg-[var(--surface2)]"
          role="group" aria-label="পড়ার ধরন">
          <button type="button" aria-pressed={mode === "page"}
            onClick={() => { setMode("page"); showChrome(); }}
            className={`px-2.5 py-1 text-xs font-semibold ${mode === "page" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}>
            পেজ
          </button>
          <button type="button" aria-pressed={mode === "scroll"}
            onClick={() => {
              pendingScrollRef.current = page;
              setVisible(new Set([page - 1, page, page + 1]));
              setMode("scroll");
              showChrome();
            }}
            className={`px-2.5 py-1 text-xs font-semibold ${mode === "scroll" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}>
            স্ক্রল
          </button>
        </div>
      </header>

      {notice && (
        <div role="status"
          className="absolute inset-x-2 top-[68px] z-30 mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-amber-500/40 bg-[var(--surface)] px-4 py-2.5 text-sm font-medium shadow-2xl">
          <span className="flex-1">{notice}</span>
          {!token && (
            <button type="button" onClick={onRequireLogin}
              className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--on-accent)]">
              সাইন ইন
            </button>
          )}
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setNotice("")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Desktop: floating tool rail on the side. */}
      <div {...chromeProps} aria-label="দাগানোর সরঞ্জাম"
        className={`absolute right-2 top-1/2 z-30 hidden max-h-[92dvh] -translate-y-1/2 flex-col items-center gap-0.5 overflow-y-auto rounded-full border border-black/20 bg-[var(--surface)]/92 px-1 py-1.5 shadow-xl backdrop-blur-md md:flex ${chromeCls("translate-x-[160%]")}`}
        style={{ transform: chrome ? "translateY(-50%)" : "translate(160%, -50%)" }}>
        {toolDefs.map(({ t, label, Icon }) => (
          <button key={t} type="button" onClick={() => pickTool(t)} aria-pressed={tool === t}
            aria-label={label} title={label}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
              tool === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "hover:bg-[var(--surface2)]"}`}>
            <Icon size={16} />
          </button>
        ))}
        {colorsAndWidths(true)}
        {undoClear(true)}
      </div>

      {/* Mobile: floating tool dock above the page bar. */}
      <div {...chromeProps} aria-label="দাগানোর সরঞ্জাম"
        className={`absolute bottom-[62px] left-1/2 z-30 max-w-[calc(100%-16px)] -translate-x-1/2 rounded-full border border-black/20 bg-[var(--surface)]/92 shadow-2xl backdrop-blur-md md:hidden ${chromeCls("translate-y-[180%]")}`}
        style={{ transform: chrome ? "translateX(-50%)" : "translate(-50%, 180%)" }}>
        <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto px-1.5 py-1">
          {toolDefs.map(({ t, label, Icon }) => (
            <button key={t} type="button" onClick={() => pickTool(t)} aria-pressed={tool === t}
              aria-label={label} title={label}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                tool === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "hover:bg-[var(--surface2)]"}`}>
              <Icon size={16} /> {label}
            </button>
          ))}
          {colorsAndWidths(false)}
          {undoClear(false)}
        </div>
      </div>

      {/* Floating bottom page bar: prev / slider / jump / next / zoom. */}
      <footer {...chromeProps}
        className={`absolute inset-x-2 bottom-1.5 z-30 mx-auto max-w-2xl rounded-full border border-black/20 bg-[var(--surface)]/92 px-1.5 py-1 shadow-xl backdrop-blur-md ${chromeCls("translate-y-[160%]")}`}>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => jumpTo(page - 1)} disabled={page <= 1}
            aria-label="আগের পৃষ্ঠা"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)] disabled:opacity-40">
            <ChevronLeft size={17} />
          </button>
          <input type="range" min={1} max={Math.max(1, numPages)} value={page}
            aria-label="পৃষ্ঠায় টেনে যান"
            onChange={(e) => jumpTo(Number(e.target.value))}
            className="min-w-0 flex-1 accent-[var(--accent)]" />
          <form className="flex shrink-0 items-center gap-1 text-sm font-semibold"
            onSubmit={(e) => {
              e.preventDefault();
              const v = Number.parseInt(pageInput, 10);
              if (Number.isFinite(v) && v > 0) jumpTo(v); else setPageInput(String(page));
              pageInputRef.current?.blur();
            }}>
            <input ref={pageInputRef} type="number" inputMode="numeric"
              min={1} max={numPages || 1} value={pageInput} aria-label="পৃষ্ঠা নম্বর"
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const v = Number.parseInt(pageInput, 10);
                if (Number.isFinite(v) && v > 0 && v !== page) jumpTo(v);
                else setPageInput(String(page));
              }}
              className="w-11 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-1 py-1 text-center text-[13px]" />
            <span className="text-[var(--dim)]">/ {bn(numPages || "…")}</span>
          </form>
          <button type="button" onClick={() => jumpTo(page + 1)}
            disabled={numPages > 0 && page >= numPages} aria-label="পরের পৃষ্ঠা"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)] disabled:opacity-40">
            <ChevronRight size={17} />
          </button>
          <span className="mx-0.5 hidden h-6 w-px bg-[var(--border)] sm:block" aria-hidden />
          <button type="button" aria-label="ছোট করুন" title="ছোট করুন"
            onClick={() => { setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2))); showChrome(); }}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)] sm:flex">
            <ZoomOut size={15} />
          </button>
          <button type="button" onClick={() => { setZoom(1); showChrome(); }}
            aria-label="পর্দায় ফিট করুন" title="পর্দায় ফিট করুন"
            className="hidden shrink-0 rounded-full px-1.5 py-1.5 text-[11px] font-bold hover:bg-[var(--surface2)] sm:block">
            {bn(Math.round(zoom * 100))}%
          </button>
          <button type="button" aria-pressed={fitMode === "page"}
            onClick={() => { setFitMode((m) => (m === "width" ? "page" : "width")); setZoom(1); scrollRef.current?.scrollTo({ top: 0 }); showChrome(); }}
            aria-label={fitMode === "width" ? "পুরো পৃষ্ঠা একবারে দেখুন" : "প্রস্থ বড় করে পড়ুন"}
            title={fitMode === "width" ? "পুরো পৃষ্ঠা ফিট" : "প্রস্থে ফিট"}
            className={`shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-bold ${fitMode === "page" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] hover:bg-[var(--border)]"}`}>
            {fitMode === "width" ? "পৃষ্ঠা ফিট" : "প্রস্থ ফিট"}
          </button>
          <button type="button" aria-label="বড় করুন" title="বড় করুন"
            onClick={() => { setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2))); showChrome(); }}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)] sm:flex">
            <ZoomIn size={15} />
          </button>
        </div>
      </footer>

      {/* Mobile zoom, kept reachable without crowding the page bar. */}
      <div {...chromeProps}
        className={`absolute right-2 top-[68px] z-30 flex flex-col overflow-hidden rounded-full border border-black/20 bg-[var(--surface)]/92 shadow-2xl backdrop-blur-md sm:hidden ${chromeCls("translate-x-[160%]")}`}>
        <button type="button" aria-label="বড় করুন"
          onClick={() => { setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2))); showChrome(); }}
          className="flex h-10 w-10 items-center justify-center hover:bg-[var(--surface2)]">
          <ZoomIn size={17} />
        </button>
        <button type="button" aria-label="পর্দায় ফিট করুন"
          onClick={() => { setZoom(1); showChrome(); }}
          className="px-1 py-1 text-[11px] font-bold hover:bg-[var(--surface2)]">
          {bn(Math.round(zoom * 100))}%
        </button>
        <button type="button" aria-label="ছোট করুন"
          onClick={() => { setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2))); showChrome(); }}
          className="flex h-10 w-10 items-center justify-center hover:bg-[var(--surface2)]">
          <ZoomOut size={17} />
        </button>
      </div>

      {/* Saved / save-failed toast — ink never vanishes silently. */}
      {saveBanner && (
        <div role={saveBanner.kind === "error" ? "alert" : "status"}
          className={`absolute bottom-[152px] left-1/2 z-50 flex w-[calc(100%-24px)] max-w-md -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl md:bottom-24 ${
            saveBanner.kind === "saved"
              ? "bg-emerald-600 text-white"
              : "border border-red-500/50 bg-[var(--surface)] text-[var(--text)]"}`}>
          {saveBanner.kind === "saved"
            ? <Check size={17} className="shrink-0" aria-hidden />
            : <TriangleAlert size={17} className="shrink-0 text-red-400" aria-hidden />}
          <span className="flex-1">{saveBanner.msg}</span>
          {saveBanner.kind === "error" && failedCount > 0 && (
            <button type="button" onClick={() => void retryFailed()}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 font-bold text-[var(--on-accent)]">
              <RefreshCw size={14} /> আবার সেভ করুন
            </button>
          )}
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setSaveBanner(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/15">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Small edge toggles: panels stay hidden until asked (or edge hover). */}
      {panel === "none" && (
        <>
          <div aria-hidden className="absolute bottom-0 left-0 top-0 z-20 hidden w-2.5 md:block"
            onMouseEnter={() => { if (window.matchMedia("(pointer:fine)").matches) setPanel("thumbs"); }} />
          <div aria-hidden className="absolute bottom-0 right-0 top-0 z-20 hidden w-2.5 md:block"
            onMouseEnter={() => { if (window.matchMedia("(pointer:fine)").matches) setPanel("notes"); }} />
          <button type="button" aria-label="পৃষ্ঠাসমূহ খুলুন" title="পৃষ্ঠাসমূহ"
            onClick={() => { setPanel("thumbs"); showChrome(); }}
            className="absolute left-0 top-1/2 z-30 flex h-14 w-6 -translate-y-1/2 items-center justify-center rounded-r-full bg-[var(--surface)]/85 shadow-lg backdrop-blur-md transition hover:w-8 hover:bg-[var(--surface)]">
            <LayoutGrid size={13} />
          </button>
          <button type="button" aria-label="আমার নোট ও দাগ খুলুন" title="আমার নোট ও দাগ"
            onClick={() => { setPanel("notes"); showChrome(); }}
            className="absolute right-0 top-1/2 z-30 flex h-14 w-6 -translate-y-1/2 items-center justify-center rounded-l-full bg-[var(--surface)]/85 shadow-lg backdrop-blur-md transition hover:w-8 hover:bg-[var(--surface)]">
            <NotebookText size={13} />
          </button>
        </>
      )}

      {/* Thumbnail panel (left). */}
      {panel === "thumbs" && (
        <aside aria-label="পৃষ্ঠাসমূহ"
          className="absolute bottom-0 left-0 top-0 z-40 flex w-[228px] max-w-[86vw] flex-col bg-[var(--surface)] shadow-2xl max-md:inset-x-0 max-md:top-auto max-md:h-[62dvh] max-md:w-full max-md:max-w-none max-md:rounded-t-3xl">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2 pt-safe">
            <PanelLeft size={18} aria-hidden />
            <h3 className="font-bold">পৃষ্ঠাসমূহ</h3>
            <span className="text-sm text-[var(--dim)]">
              {numPages ? `${bn(page)} / ${bn(numPages)}` : "লোড হচ্ছে…"}
            </span>
            <button type="button" aria-label="প্যানেল বন্ধ করুন" onClick={() => setPanel("none")}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
              <X size={17} />
            </button>
          </div>
          <div className="grid flex-1 grid-cols-3 content-start gap-2 overflow-y-auto p-2">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <div key={p}
                ref={(el) => { if (el) thumbRefs.current.set(p, el); else thumbRefs.current.delete(p); }}>
                <PdfThumb pdf={pdf} pageNum={p} ratio={pageRatio}
                  current={p === page}
                  hasAnnotations={(annByPage.get(p)?.length ?? 0) > 0}
                  onJump={jumpAndMaybeClose} />
              </div>
            ))}
            {numPages === 0 && (
              <p className="col-span-3 py-10 text-center text-sm text-[var(--dim)]">
                বই খুললেই পৃষ্ঠার ছবি এখানে আসবে।
              </p>
            )}
          </div>
        </aside>
      )}

      {/* Notes & highlights panel (right). */}
      {panel === "notes" && (
        <aside aria-label="আমার নোট ও দাগ"
          className="absolute bottom-0 right-0 top-0 z-40 flex w-[264px] max-w-[88vw] flex-col bg-[var(--surface)] shadow-2xl max-md:inset-x-0 max-md:top-auto max-md:h-[62dvh] max-md:w-full max-md:max-w-none max-md:rounded-t-3xl">
          <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2 pt-safe">
            <NotebookText size={18} aria-hidden />
            <h3 className="font-bold">আমার নোট ও দাগ</h3>
            <span className="text-sm text-[var(--dim)]">{bn(annotations.length)}টি</span>
            <button type="button" aria-label="প্যানেল বন্ধ করুন" onClick={() => setPanel("none")}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
              <X size={17} />
            </button>
          </div>
          {!token ? (
            <div className="p-5 text-center">
              <NotebookText size={36} className="mx-auto text-[var(--dim)]" aria-hidden />
              <p className="mt-3 font-semibold">নোট ও দাগ আপনার অ্যাকাউন্টে থাকে</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-[var(--dim)]">
                অতিথি হিসেবে পুরো বই পড়তে পারবেন। দাগাতে, হাইলাইট করতে ও নোট লিখতে
                সাইন ইন করুন — তাহলে সেগুলো শুধু আপনার অ্যাকাউন্টে সেভ থাকবে।
              </p>
              <button type="button" onClick={onRequireLogin}
                className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">
                সাইন ইন করুন
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--border)] px-3 py-2.5"
                role="group" aria-label="ধরন অনুযায়ী দেখুন">
                {([
                  ["all", "সব"], ["note", "নোট"], ["highlight", "হাইলাইট"], ["stroke", "কলমের দাগ"],
                ] as const).map(([v, label]) => {
                  const count = v === "all"
                    ? annotations.length
                    : annotations.filter((a) => a.kind === v).length;
                  return (
                    <button key={v} type="button" aria-pressed={noteFilter === v}
                      onClick={() => setNoteFilter(v)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
                        noteFilter === v
                          ? "bg-[var(--text)] text-[var(--bg)]"
                          : "bg-[var(--surface2)] hover:bg-[var(--border)]"}`}>
                      {label} · {bn(count)}
                    </button>
                  );
                })}
              </div>
              {failedCount > 0 && (
                <div role="alert" className="flex items-center gap-2 border-b border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold">
                  <TriangleAlert size={16} className="shrink-0 text-red-300" aria-hidden />
                  <span className="flex-1">{bn(failedCount)}টি সেভ হয়নি — দাগ পেজেই আছে।</span>
                  <button type="button" onClick={() => void retryFailed()}
                    className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1 font-bold text-[var(--on-accent)]">
                    আবার সেভ করুন
                  </button>
                </div>
              )}
              <div className="flex-1 overflow-y-auto p-3">
                {sortedAnnotations.filter((a) => noteFilter === "all" || a.kind === noteFilter).length === 0 ? (
                  <div className="px-2 py-10 text-center">
                    <StickyNote size={34} className="mx-auto text-[var(--dim)]" aria-hidden />
                    <p className="mt-3 font-semibold">
                      {annotations.length === 0 ? "এই বইয়ে এখনো কোনো নোট বা দাগ নেই" : "এই ধরনের কিছু নেই"}
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-sm text-[var(--dim)]">
                      কলম বা হাইলাইট দিয়ে দাগান, কিংবা নোট সরঞ্জামে পেজে ট্যাপ করে নোট লিখুন —
                      সব এখানে পৃষ্ঠা অনুযায়ী সাজানো থাকবে।
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {sortedAnnotations
                      .filter((a) => noteFilter === "all" || a.kind === noteFilter)
                      .map((a) => {
                        const queued = queue.find((q) => q.key === a.id);
                        const avgY = a.kind === "note"
                          ? a.y
                          : a.points.reduce((s, p) => s + (p[1] ?? 0), 0) / Math.max(1, a.points.length);
                        const where = avgY < 0.34 ? "পৃষ্ঠার উপরের অংশে"
                          : avgY > 0.67 ? "পৃষ্ঠার নিচের অংশে" : "পৃষ্ঠার মাঝের অংশে";
                        return (
                          <li key={a.id}
                            className={`flex items-start gap-2 rounded-2xl border p-3 ${
                              a.page === page
                                ? "border-[var(--accent)]/60 bg-[var(--accent)]/8"
                                : "border-[var(--border)] bg-[var(--bg)]"}`}>
                            <span className="mt-1 h-4 w-4 shrink-0 rounded-full border border-black/25"
                              style={{ background: a.color }} aria-hidden />
                            <button type="button" onClick={() => jumpAndMaybeClose(a.page)}
                              aria-label={`${bn(a.page)} নম্বর পৃষ্ঠায় যান — ${KIND_BN[a.kind]}`}
                              className="min-w-0 flex-1 text-left">
                              <span className="flex flex-wrap items-center gap-x-2 text-xs font-bold text-[var(--dim)]">
                                <span>{KIND_BN[a.kind]}</span>
                                <span className="text-[var(--accent)]">পৃষ্ঠা {bn(a.page)}</span>
                                {queued?.status === "pending" && <span>সেভ হচ্ছে…</span>}
                                {queued?.status === "failed" && (
                                  <span className="text-red-300">সেভ হয়নি</span>
                                )}
                              </span>
                              <span className="mt-0.5 line-clamp-3 block text-sm leading-snug">
                                {a.kind === "note" ? a.text : `${where} ${KIND_BN[a.kind]}`}
                              </span>
                            </button>
                            {a.kind === "note" && (
                              <button type="button" aria-label="নোট এডিট করুন" title="নোট এডিট করুন"
                                onClick={() => { jumpTo(a.page); setPanel("none"); onNoteOpen(a); }}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
                                <PenLine size={15} />
                              </button>
                            )}
                            {queued?.status === "failed" && (
                              <button type="button" aria-label="আবার সেভ করুন" title="আবার সেভ করুন"
                                onClick={() => void saveAnnotation(queued)}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                                <RefreshCw size={15} />
                              </button>
                            )}
                            <button type="button" aria-label={`${KIND_BN[a.kind]} মুছুন`} title="মুছুন"
                              onClick={() => removeAnn(a.id)}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-300 hover:bg-red-500/10">
                              <Trash2 size={15} />
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            </>
          )}
        </aside>
      )}

      {noteDraft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label="নোট লিখুন">
          <div className="w-full max-w-md rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl">
            <div className="flex items-center gap-2">
              <StickyNote size={18} aria-hidden />
              <h3 className="font-bold">{bn(noteDraft.page)} নম্বর পৃষ্ঠার নোট</h3>
              <span className="h-4 w-4 rounded-full border border-black/25"
                style={{ background: color }} aria-hidden />
              <button type="button" aria-label="বন্ধ করুন" onClick={() => setNoteDraft(null)}
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--surface2)]">
                <X size={17} />
              </button>
            </div>
            <textarea autoFocus value={noteDraft.text} rows={4}
              onChange={(e) => setNoteDraft({ ...noteDraft, text: e.target.value })}
              placeholder="এখানে আপনার প্রশ্ন বা নোট লিখুন…"
              className={`${inputCls} mt-3`} />
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={!noteDraft.text.trim()}
                onClick={() => {
                  if (!token) { setNoteDraft(null); requireLoginForTools(); return; }
                  const payload = {
                    page: noteDraft.page, kind: "note" as const,
                    color, width: 3, points: [], text: noteDraft.text.trim(),
                    x: noteDraft.x, y: noteDraft.y,
                  };
                  if (noteDraft.id) {
                    localIdsRef.current.add(noteDraft.id);
                    setAnnotations((prev) => prev.map((x) =>
                      x.id === noteDraft.id ? { ...x, ...payload } : x));
                    void saveAnnotation({
                      key: noteDraft.id,
                      payload: { ...payload, id: noteDraft.id },
                      status: "pending",
                    });
                  } else {
                    addStroke(payload);
                  }
                  setNoteDraft(null);
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                নোট সেভ করুন
              </button>
              {noteDraft.id ? (
                <button type="button" onClick={() => { removeAnn(noteDraft.id!); setNoteDraft(null); }}
                  className="rounded-full bg-red-500/10 px-5 py-2.5 font-semibold text-red-300">
                  নোট মুছুন
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const EMPTY_ANN: Annotation[] = [];

// One page thumbnail: renders a small canvas only while it is near the
// panel's viewport, and frees it again when scrolled far away.
const PdfThumb = memo(function PdfThumb({ pdf, pageNum, ratio, current, hasAnnotations, onJump }: {
  pdf: any; pageNum: number; ratio: number; current: boolean;
  hasAnnotations: boolean; onJump: (page: number) => void;
}) {
  const wrapRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setNear(entries.some((en) => en.isIntersecting)),
      { rootMargin: "260px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !near) {
      setRendered(false);
      const canvas = canvasRef.current;
      if (canvas) { canvas.width = 0; canvas.height = 0; }
      return;
    }
    let cancelled = false;
    let renderTask: any = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageNum);
        const base = page.getViewport({ scale: 1 });
        const targetW = 110 * Math.min(2, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: targetW / base.width });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        renderTask = page.render({ canvasContext: canvas.getContext("2d"), viewport });
        await renderTask.promise;
        if (!cancelled) setRendered(true);
      } catch { /* cancelled render */ }
    })();
    return () => { cancelled = true; try { renderTask?.cancel(); } catch { /* noop */ } };
  }, [pdf, pageNum, near]);

  return (
    <button ref={wrapRef} type="button" onClick={() => onJump(pageNum)}
      aria-label={`${bn(pageNum)} নম্বর পৃষ্ঠায় যান`} aria-current={current ? "page" : undefined}
      className="group block w-full text-center">
      <span className={`relative block overflow-hidden rounded-md bg-white shadow transition ${
        current
          ? "ring-[3px] ring-[var(--accent)]"
          : "ring-1 ring-black/25 group-hover:ring-2 group-hover:ring-[var(--dim)]"}`}
        style={{ aspectRatio: `1 / ${ratio}` }}>
        <canvas ref={canvasRef}
          className={`absolute inset-0 h-full w-full ${rendered ? "" : "invisible"}`} />
        {!rendered && (
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-neutral-400">
            {bn(pageNum)}
          </span>
        )}
        {hasAnnotations && (
          <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-2 ring-white"
            title="এই পৃষ্ঠায় আপনার নোট/দাগ আছে" aria-hidden />
        )}
      </span>
      <span className={`mt-1 block text-xs font-bold ${
        current ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
        {bn(pageNum)}
      </span>
    </button>
  );
});

// One PDF page: rendered canvas + annotation overlay canvas.
const PdfPage = memo(function PdfPage({ pdf, pageNum, width, active, defaultRatio,
  annotations, tool, color, widthPx,
  onStroke, onErase, onNoteTap, onNoteOpen, onRatio, onDrawingChange }: {
  pdf: any; pageNum: number; width: number; active: boolean; defaultRatio: number;
  annotations: Annotation[]; tool: Tool; color: string; widthPx: number;
  onStroke: (a: Omit<Annotation, "id">) => void;
  onErase: (id: number) => void;
  onNoteTap: (page: number, x: number, y: number) => void;
  onNoteOpen: (a: Annotation) => void;
  onRatio: (page: number, ratio: number) => void;
  onDrawingChange: (drawing: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(defaultRatio);
  const measuredRef = useRef(false);
  const drawing = useRef<{
    points: number[][]; pointerId: number; kind: "stroke" | "highlight" | "eraser";
  } | null>(null);
  const liveRafRef = useRef(0);
  const height = Math.round(width * ratio);

  // Follow the book's typical page shape until this page is measured,
  // so scroll-mode placeholders have (nearly) the right height.
  useEffect(() => {
    if (!measuredRef.current) setRatio(defaultRatio);
  }, [defaultRatio]);

  useEffect(() => {
    if (!pdf || !active) return;
    let cancelled = false;
    let renderTask: any = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageNum);
        const base = page.getViewport({ scale: 1 });
        if (!cancelled && base.width > 0) {
          measuredRef.current = true;
          const r = base.height / base.width;
          setRatio((prev) => (Math.abs(prev - r) > 0.001 ? r : prev));
          onRatio(pageNum, r);
        }
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const scale = (width / base.width) * dpr;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        renderTask = page.render({ canvasContext: canvas.getContext("2d"), viewport });
        await renderTask.promise;
      } catch { /* cancelled render */ }
    })();
    return () => { cancelled = true; try { renderTask?.cancel(); } catch { /* noop */ } };
  }, [pdf, pageNum, width, active, onRatio]);

  // Redraw all ink from scratch. Runs on annotation/zoom/mode/active
  // changes, and (via rAF) for the in-progress stroke while drawing, so
  // highlight alpha never doubles up at segment joints.
  const redraw = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    if (!active) {
      // Far off-screen in scroll mode: free the bitmap. Ink is redrawn
      // the moment the page becomes active again.
      if (canvas.width !== 0) { canvas.width = 0; canvas.height = 0; }
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const a of annotations) {
      if (a.kind !== "note") drawStroke(ctx, a, width, height);
    }
    const live = drawing.current;
    if (live && live.kind !== "eraser" && live.points.length > 0) {
      drawStroke(ctx, {
        id: 0, page: pageNum, kind: live.kind, color, width: widthPx,
        points: live.points, text: "", x: 0, y: 0,
      }, width, height);
    }
  }, [active, annotations, width, height, pageNum, color, widthPx]);

  useEffect(() => { redraw(); }, [redraw]);
  useEffect(() => () => {
    if (liveRafRef.current) cancelAnimationFrame(liveRafRef.current);
  }, []);
  const scheduleLiveRedraw = () => {
    if (liveRafRef.current) return;
    liveRafRef.current = requestAnimationFrame(() => {
      liveRafRef.current = 0;
      redraw();
    });
  };

  const posOf = (clientX: number, clientY: number, rect: DOMRect): [number, number] => [
    Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
    Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
  ];

  const eraseAt = (x: number, y: number) => {
    let best: Annotation | null = null;
    let bestDist = 0.035;
    for (const a of annotations) {
      if (a.kind === "note") continue;
      for (const p of a.points) {
        const d = Math.hypot(p[0]! - x, (p[1]! - y) * ratio);
        if (d < bestDist) { bestDist = d; best = a; }
      }
    }
    if (best) onErase(best.id);
  };

  const finishStroke = () => {
    const live = drawing.current;
    drawing.current = null;
    onDrawingChange(false);
    if (live && live.kind !== "eraser" && live.points.length > 0) {
      onStroke({
        page: pageNum, kind: live.kind, color, width: widthPx,
        points: live.points, text: "", x: 0, y: 0,
      });
    } else {
      redraw();
    }
  };

  return (
    <div className="relative shrink-0 overflow-hidden rounded-md bg-white shadow-2xl"
      style={{ width, height }}>
      {active ? (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full"
          aria-label={`${bn(pageNum)} নম্বর পৃষ্ঠা`} />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-neutral-400">
          পৃষ্ঠা {bn(pageNum)}
        </div>
      )}
      <canvas ref={overlayRef}
        className="absolute inset-0 h-full w-full"
        style={{
          // Read mode: touches scroll/swipe the book, never the overlay.
          touchAction: tool === "read" ? "auto" : "none",
          cursor: tool === "read" ? "default" : tool === "note" ? "pointer" : "crosshair",
          pointerEvents: tool === "read" ? "none" : "auto",
        }}
        onContextMenu={(e) => { if (tool !== "read") e.preventDefault(); }}
        onPointerDown={(e: ReactPointerEvent<HTMLCanvasElement>) => {
          if (tool === "read" || !e.isPrimary) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const [x, y] = posOf(e.clientX, e.clientY, rect);
          if (tool === "note") { onNoteTap(pageNum, x, y); return; }
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }
          onDrawingChange(true);
          if (tool === "eraser") {
            drawing.current = { points: [], pointerId: e.pointerId, kind: "eraser" };
            eraseAt(x, y);
            return;
          }
          drawing.current = {
            points: [[x, y]], pointerId: e.pointerId,
            kind: tool === "highlight" ? "highlight" : "stroke",
          };
          scheduleLiveRedraw();
        }}
        onPointerMove={(e: ReactPointerEvent<HTMLCanvasElement>) => {
          const live = drawing.current;
          if (!live || live.pointerId !== e.pointerId) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          if (live.kind === "eraser") {
            const [x, y] = posOf(e.clientX, e.clientY, rect);
            eraseAt(x, y);
            return;
          }
          // Coalesced events keep fast pen/finger strokes smooth.
          const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
          for (const ev of events) {
            const [x, y] = posOf(ev.clientX, ev.clientY, rect);
            const prev = live.points[live.points.length - 1]!;
            if (Math.hypot(x - prev[0]!, (y - prev[1]!) * ratio) < 0.0012) continue;
            live.points.push([x, y]);
          }
          scheduleLiveRedraw();
        }}
        onPointerUp={(e: ReactPointerEvent<HTMLCanvasElement>) => {
          if (drawing.current?.pointerId === e.pointerId) finishStroke();
        }}
        onPointerCancel={(e: ReactPointerEvent<HTMLCanvasElement>) => {
          // Even a cancelled gesture keeps its ink.
          if (drawing.current?.pointerId === e.pointerId) finishStroke();
        }}
      />
      {active && annotations.filter((a) => a.kind === "note").map((a) => (
        <button key={a.id} type="button" onClick={() => onNoteOpen(a)}
          aria-label={`নোট: ${a.text.slice(0, 60)}`} title={a.text}
          className="absolute z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-lg ring-2 ring-white transition hover:scale-110"
          style={{
            left: `${a.x * 100}%`, top: `${a.y * 100}%`,
            // Pins must not block drawing with pen/highlighter/eraser.
            pointerEvents: tool === "read" || tool === "note" ? "auto" : "none",
          }}>
          <StickyNote size={14} aria-hidden />
        </button>
      ))}
    </div>
  );
});
