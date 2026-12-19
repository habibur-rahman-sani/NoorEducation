// বই (Books) sector: Drive-PDF book library + in-app reader with
// per-user highlight/draw/text-note annotations saved in the database.
// pdf.js is lazy-loaded only when a book is opened, so home stays fast.
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, ChevronLeft, ChevronRight, Eraser, Highlighter, Image as ImageIcon,
  Mic, NotebookPen, PenLine, Search, Trash2, Undo2, Video, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { api } from "./api";

function bn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)] ?? d);
}
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।";
}

export interface Book {
  id: number; title: string; subject: string; track: string; classLabel: string;
  coverColor: string; coverEmoji: string; coverUrl: string;
  driveUrl: string; driveId: string; description: string; pages: number;
}
interface Annotation {
  id: number; page: number; kind: "stroke" | "highlight" | "note";
  color: string; width: number; points: number[][]; text: string; x: number; y: number;
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-base font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "mb-1.5 block text-sm font-semibold text-[var(--dim)]";

// ---------------- Library ----------------
export function BooksPage({ token, onOpenBook }: {
  token: string; onOpenBook: (book: Book) => void;
}) {
  const [q, setQ] = useState("");
  const [track, setTrack] = useState("");
  const booksQ = useQuery({
    queryKey: ["books", token],
    queryFn: () => api.listBooks({ token }),
  });
  const books: Book[] = booksQ.data?.books ?? [];
  const progress = new Map<number, number>(
    (booksQ.data?.progress ?? []).map((p: any) => [p.bookId, p.lastPage]),
  );
  const filtered = books.filter((b) =>
    (!track || b.track === track)
    && (!q.trim() || (b.title + b.subject + b.classLabel).toLowerCase().includes(q.trim().toLowerCase())));
  const subjects = [...new Set(filtered.map((b) => b.subject))];

  return (
    <div className="py-6">
      <h2 className="flex items-center gap-2 text-2xl font-bold"><BookOpen /> বই</h2>
      <p className="mt-1 max-w-2xl text-[var(--dim)]">
        বই কেনা ছাড়াই পুরো বই এখানেই পড়ুন — পেজ উল্টে বা স্ক্রল করে, দাগ দিয়ে,
        হাইলাইট করে, নিজের নোট লিখে। আপনার দাগানো ও নোট শুধু আপনার অ্যাকাউন্টেই থাকবে।
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-52 flex-1 sm:max-w-sm">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="বই খুঁজুন"
            placeholder="বই খুঁজুন — নাম, বিষয়…" className={`${inputCls} pl-10`} />
        </label>
        {["", "SSC", "HSC", "Admission"].map((t) => (
          <button key={t || "all"} type="button" onClick={() => setTrack(t)} aria-pressed={track === t}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${track === t ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>
            {t || "সব"}
          </button>
        ))}
      </div>

      {booksQ.isPending ? (
        <p className="py-16 text-center text-[var(--dim)]">বই লোড হচ্ছে…</p>
      ) : booksQ.isError ? (
        <p role="alert" className="mt-6 rounded-2xl bg-red-500/10 px-4 py-3 text-red-300">{errMsg(booksQ.error)}</p>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-[var(--surface)] p-8 text-center">
          <p className="text-5xl" aria-hidden>📚</p>
          <h3 className="mt-3 text-lg font-bold">{books.length ? "এই খোঁজে কোনো বই নেই" : "এখনো কোনো বই যোগ হয়নি"}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
            {books.length
              ? "অন্য নাম বা বিষয় দিয়ে খুঁজে দেখুন।"
              : "অ্যাডমিন প্যানেলের “বই ব্যবস্থাপনা” থেকে Google Drive-এর PDF লিংক যোগ করলেই বই এখানে আসবে, আর সবাই এখানেই পড়তে পারবে।"}
          </p>
        </div>
      ) : subjects.map((subject) => (
        <section key={subject} aria-label={`${subject} বই`} className="mt-7">
          <h3 className="text-lg font-bold">{subject}</h3>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.filter((b) => b.subject === subject).map((b) => {
              const last = progress.get(b.id) ?? 0;
              const pct = b.pages > 0 && last > 1 ? Math.min(100, Math.round((last / b.pages) * 100)) : 0;
              return (
                <button key={b.id} type="button" onClick={() => onOpenBook(b)}
                  aria-label={`বই পড়ুন: ${b.title}`} className="group text-left">
                  <span className="relative block aspect-[3/4] overflow-hidden rounded-xl shadow-lg transition group-hover:scale-[1.02]"
                    style={{ background: b.coverColor }}>
                    {b.coverUrl ? (
                      <img src={b.coverUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-white">
                        <span className="text-5xl" aria-hidden>{b.coverEmoji || "📗"}</span>
                        <span className="line-clamp-3 font-bold leading-snug">{b.title}</span>
                        <span className="text-xs opacity-80">{b.subject}{b.classLabel ? ` · ${b.classLabel}` : ""}</span>
                      </span>
                    )}
                    <span className="absolute inset-y-0 left-0 w-2 bg-black/25" aria-hidden />
                  </span>
                  <span className="mt-2 line-clamp-2 block font-semibold leading-snug">{b.title}</span>
                  <span className="text-sm text-[var(--dim)]">
                    {b.track}{b.classLabel ? ` · ${b.classLabel}` : ""}{b.pages ? ` · ${bn(b.pages)} পৃষ্ঠা` : ""}
                  </span>
                  {last > 1 && (
                    <span className="mt-1 block">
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
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------------- Admin ----------------
const EMPTY_BOOK = {
  id: 0, title: "", subject: "", track: "HSC", classLabel: "",
  coverColor: "#14532d", coverEmoji: "📗", coverUrl: "", driveUrl: "", description: "",
};
export function AdminBooks({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ ...EMPTY_BOOK });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const booksQ = useQuery({ queryKey: ["books", token], queryFn: () => api.listBooks({ token }) });
  const books: Book[] = booksQ.data?.books ?? [];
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

  return (
    <div className="mt-4">
      <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 p-4 text-sm leading-relaxed">
        <p className="font-bold">Google Drive থেকে বই যোগ করার নিয়ম</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li>বইয়ের PDF Google Drive-এ আপলোড করুন।</li>
          <li>ফাইলে ডান-ক্লিক → <strong>Share</strong> → General access-এ <strong>“Anyone with the link”</strong> করে দিন।</li>
          <li><strong>Copy link</strong> করে নিচের “Drive PDF লিংক” ঘরে বসান, বইয়ের নাম-বিষয় দিয়ে সেভ করুন।</li>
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
            placeholder="যেমন: রসায়ন" className={inputCls} /></label>
        <label><span className={labelCls}>Drive PDF লিংক *</span>
          <input required value={form.driveUrl} onChange={(e) => set("driveUrl", e.target.value)}
            placeholder="https://drive.google.com/file/d/…/view?usp=sharing" className={`${inputCls} sm:col-span-2`} /></label>
        <label><span className={labelCls}>স্তর</span>
          <select value={form.track} onChange={(e) => set("track", e.target.value)} className={inputCls}>
            {["SSC", "HSC", "Admission", "Class 6-8", "BCS & Jobs"].map((t) => <option key={t}>{t}</option>)}
          </select></label>
        <label><span className={labelCls}>ক্লাস/পত্র</span>
          <input value={form.classLabel} onChange={(e) => set("classLabel", e.target.value)}
            placeholder="যেমন: ১ম পত্র · একাদশ" className={inputCls} /></label>
        <label><span className={labelCls}>কভারের রঙ</span>
          <input type="color" value={form.coverColor} onChange={(e) => set("coverColor", e.target.value)}
            className="h-12 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2" /></label>
        <label><span className={labelCls}>কভারের ইমোজি</span>
          <input value={form.coverEmoji} onChange={(e) => set("coverEmoji", e.target.value)} maxLength={8} className={inputCls} /></label>
        <label className="sm:col-span-2"><span className={labelCls}>কভার ছবির লিংক (ঐচ্ছিক)</span>
          <input value={form.coverUrl} onChange={(e) => set("coverUrl", e.target.value)}
            placeholder="https://… (না দিলে রঙ + ইমোজি কভার হবে)" className={inputCls} /></label>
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
            <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md text-xl"
              style={{ background: b.coverColor }} aria-hidden>{b.coverEmoji || "📗"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{b.title}</span>
              <span className="block truncate text-xs text-[var(--dim)]">
                {b.subject} · {b.track}{b.pages ? ` · ${bn(b.pages)} পৃষ্ঠা` : ""} · {b.driveId ? "Drive লিংক ঠিক আছে ✓" : "সরাসরি PDF লিংক"}
              </span>
            </span>
            <button type="button" onClick={() => setForm({
              id: b.id, title: b.title, subject: b.subject, track: b.track,
              classLabel: b.classLabel, coverColor: b.coverColor, coverEmoji: b.coverEmoji,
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
const COLORS = ["#facc15", "#4ade80", "#f472b6", "#38bdf8", "#f87171", "#111827", "#ffffff"];

export function BookReader({ token, book, onBack, onRequireLogin }: {
  token: string; book: Book; onBack: () => void; onRequireLogin: () => void;
}) {
  const [pdf, setPdf] = useState<any>(null);
  const [numPages, setNumPages] = useState(book.pages || 0);
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<"page" | "scroll">("page");
  const [zoom, setZoom] = useState(1);
  const [tool, setTool] = useState<Tool>("read");
  const [color, setColor] = useState("#facc15");
  const [width, setWidth] = useState(3);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noteDraft, setNoteDraft] = useState<{ id?: number; page: number; x: number; y: number; text: string } | null>(null);
  const [boxW, setBoxW] = useState(0);
  const [visible, setVisible] = useState<Set<number>>(new Set([1, 2]));
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef(new Map<number, HTMLDivElement>());
  const resumedRef = useRef(false);
  const queryClient = useQueryClient();

  const annQ = useQuery({
    queryKey: ["bookAnnotations", token, book.id],
    queryFn: () => api.getAnnotations({ token, bookId: book.id }),
    enabled: Boolean(token),
  });
  useEffect(() => {
    if (annQ.data && !resumedRef.current) {
      resumedRef.current = true;
      setAnnotations(annQ.data.annotations ?? []);
      if (annQ.data.lastPage > 1) setPage(annQ.data.lastPage);
    } else if (annQ.data) {
      setAnnotations(annQ.data.annotations ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annQ.data]);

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
      } catch (e) {
        if (!cancelled) setError("বইটি খোলা যাচ্ছে না। Drive ফাইলের শেয়ারিং “Anyone with the link” করা আছে কিনা অ্যাডমিনকে যাচাই করতে বলুন, অথবা নিচের Drive প্রিভিউতে পড়ুন।");
      }
    })();
    return () => { cancelled = true; try { task?.destroy(); } catch { /* noop */ } };
  }, [book.id]);

  // Measure reading column width.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setBoxW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pdf, mode]);

  // Save reading progress (debounced) + total pages once known.
  useEffect(() => {
    if (!token || !numPages) return;
    const t = window.setTimeout(() => {
      void api.saveBookProgress({ token, bookId: book.id, lastPage: page, pages: numPages })
        .then(() => queryClient.invalidateQueries({ queryKey: ["books"] }))
        .catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, numPages, token, book.id]);

  const jumpTo = useCallback((p: number) => {
    const target = Math.max(1, Math.min(numPages || 1, Math.round(p) || 1));
    setPage(target);
    if (mode === "scroll") {
      const el = pageRefs.current.get(target);
      const box = scrollRef.current;
      if (el && box) box.scrollTo({ top: el.offsetTop - 8, behavior: "auto" });
    } else {
      scrollRef.current?.scrollTo({ top: 0 });
    }
  }, [mode, numPages]);

  // Scroll mode: render only pages near the viewport.
  useEffect(() => {
    if (mode !== "scroll" || !pdf) return;
    const box = scrollRef.current;
    if (!box) return;
    const io = new IntersectionObserver((entries) => {
      setVisible((prev) => {
        const next = new Set(prev);
        for (const en of entries) {
          const p = Number((en.target as HTMLElement).dataset.page);
          if (en.isIntersecting) next.add(p); else next.delete(p);
        }
        return next;
      });
    }, { root: box, rootMargin: "1000px 0px" });
    pageRefs.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [mode, pdf, numPages]);

  const onScrollBox = () => {
    if (mode !== "scroll") return;
    const box = scrollRef.current;
    if (!box) return;
    const y = box.scrollTop + 160;
    let current = page;
    pageRefs.current.forEach((el, p) => { if (el.offsetTop <= y) current = Math.max(current === page ? p : current, p); });
    // find the last page whose top is above the reading line
    let best = 1;
    pageRefs.current.forEach((el, p) => { if (el.offsetTop <= y && p > best) best = p; });
    if (best !== page) setPage(best);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode !== "page" || noteDraft) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") jumpTo(page + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") jumpTo(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, page, jumpTo, noteDraft]);

  const saveAnn = useMutation({
    mutationFn: (a: Omit<Annotation, "id"> & { id?: number }) =>
      api.saveAnnotation({ token, bookId: book.id, ...a }),
  });
  const deleteAnn = useMutation({
    mutationFn: (id: number) => api.deleteAnnotation({ token, id }),
  });

  const addStroke = (a: Omit<Annotation, "id">) => {
    const tempId = -Date.now();
    setAnnotations((prev) => [...prev, { ...a, id: tempId }]);
    saveAnn.mutate(a, {
      onSuccess: (r: any) => setAnnotations((prev) =>
        prev.map((x) => (x.id === tempId ? { ...x, id: r.id } : x))),
      onError: (e) => {
        setAnnotations((prev) => prev.filter((x) => x.id !== tempId));
        setNotice(errMsg(e));
      },
    });
  };
  const removeAnn = (id: number) => {
    setAnnotations((prev) => prev.filter((x) => x.id !== id));
    if (id > 0) deleteAnn.mutate(id, { onError: (e) => setNotice(errMsg(e)) });
  };
  const undo = () => {
    const mine = annotations.filter((a) => a.kind !== "note");
    const last = mine[mine.length - 1];
    if (last) removeAnn(last.id);
  };
  const clearPage = () => {
    const onPage = annotations.filter((a) => a.page === page);
    if (!onPage.length) return;
    if (!window.confirm(`${bn(page)} নম্বর পৃষ্ঠার সব দাগ ও নোট মুছে ফেলবেন?`)) return;
    onPage.forEach((a) => removeAnn(a.id));
  };

  const pickTool = (t: Tool) => {
    if (t !== "read" && !token) {
      setNotice("দাগাতে বা নোট লিখতে সাইন ইন করুন — তাহলে আপনার দাগানো শুধু আপনার অ্যাকাউন্টে সেভ থাকবে।");
      return;
    }
    setTool(t);
    if (t === "highlight" && color === "#111827") setColor("#facc15");
    if (t === "pen" && color === "#facc15") setColor("#f87171");
  };

  const pageWidth = Math.max(280, Math.min(boxW - 24, 900)) * zoom;
  const toolBtn = (t: Tool, label: string, Icon: any) => (
    <button type="button" onClick={() => pickTool(t)} aria-pressed={tool === t} aria-label={label}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ${tool === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
      <Icon size={16} /> {label}
    </button>
  );

  const renderPage = (p: number, active: boolean) => (
    <PdfPage key={p} pdf={pdf} pageNum={p} width={pageWidth} active={active}
      annotations={annotations.filter((a) => a.page === p)}
      tool={tool} color={color} widthPx={tool === "highlight" ? Math.max(10, width * 4) : width}
      onStroke={addStroke}
      onErase={(id) => removeAnn(id)}
      onNoteTap={(x, y) => setNoteDraft({ page: p, x, y, text: "" })}
      onNoteOpen={(a) => setNoteDraft({ id: a.id, page: a.page, x: a.x, y: a.y, text: a.text })} />
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2 pt-safe">
        <button type="button" onClick={onBack} aria-label="বইয়ের তালিকায় ফিরুন"
          className="flex items-center gap-1 rounded-full bg-[var(--surface2)] py-2 pl-2 pr-3 text-sm font-bold">
          <ChevronLeft size={17} /> বই
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-bold">{book.title}</p>
          <p className="text-xs text-[var(--dim)]">{book.subject}{book.classLabel ? ` · ${book.classLabel}` : ""}</p>
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-full bg-[var(--surface2)]" role="group" aria-label="পড়ার ধরন">
          <button type="button" onClick={() => setMode("page")} aria-pressed={mode === "page"}
            className={`px-3.5 py-2 text-sm font-semibold ${mode === "page" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}>পেজ</button>
          <button type="button" onClick={() => { setMode("scroll"); window.setTimeout(() => jumpTo(page), 60); }} aria-pressed={mode === "scroll"}
            className={`px-3.5 py-2 text-sm font-semibold ${mode === "scroll" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}>স্ক্রল</button>
        </div>
      </header>

      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] px-3 py-2" aria-label="দাগানোর সরঞ্জাম">
        {toolBtn("read", "পড়ুন", BookOpen)}
        {toolBtn("pen", "কলম", PenLine)}
        {toolBtn("highlight", "হাইলাইট", Highlighter)}
        {toolBtn("note", "নোট", NotebookPen)}
        {toolBtn("eraser", "মুছুন", Eraser)}
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden />
        {COLORS.map((c) => (
          <button key={c} type="button" aria-label={`রঙ ${c}`} aria-pressed={color === c}
            onClick={() => setColor(c)}
            className={`h-7 w-7 shrink-0 rounded-full border-2 ${color === c ? "border-[var(--accent)] scale-110" : "border-black/20"}`}
            style={{ background: c }} />
        ))}
        <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--dim)]">
          মোটা
          <input type="range" min={1} max={10} step={0.5} value={width} aria-label="দাগের মোটা"
            onChange={(e) => setWidth(Number(e.target.value))} className="w-20 accent-[var(--accent)]" />
        </label>
        <button type="button" onClick={undo} aria-label="শেষ দাগ ফিরিয়ে নিন"
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface2)] px-3 py-2 text-sm font-semibold">
          <Undo2 size={15} /> ফিরিয়ে নিন
        </button>
        <button type="button" onClick={clearPage}
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface2)] px-3 py-2 text-sm font-semibold">
          <Trash2 size={15} /> এই পৃষ্ঠা পরিষ্কার
        </button>
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" aria-hidden />
        {([["ছবি নোট", ImageIcon], ["ভয়েস নোট", Mic], ["ভিডিও নোট", Video]] as const).map(([label, Icon]) => (
          <button key={label} type="button" disabled title="শীঘ্রই আসছে"
            className="flex shrink-0 cursor-not-allowed items-center gap-1 rounded-full bg-[var(--surface2)] px-3 py-2 text-sm font-semibold opacity-50">
            <Icon size={15} /> {label} · শীঘ্রই
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="flex items-center gap-2 bg-amber-500/15 px-4 py-2 text-sm font-medium">
          <span className="flex-1">{notice}</span>
          {!token && (
            <button type="button" onClick={onRequireLogin}
              className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--on-accent)]">সাইন ইন</button>
          )}
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setNotice("")}><X size={16} /></button>
        </p>
      )}

      <div ref={scrollRef} onScroll={onScrollBox}
        className="relative flex-1 overflow-auto bg-[var(--surface2)]/40 px-3 py-4">
        {error ? (
          <div className="mx-auto max-w-3xl">
            <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-red-300">{error}</p>
            {book.driveId && (
              <iframe title={`${book.title} — Drive প্রিভিউ`}
                src={`https://drive.google.com/file/d/${book.driveId}/preview`}
                className="mt-3 h-[70vh] w-full rounded-2xl border border-[var(--border)] bg-white"
                allow="autoplay" />
            )}
            <a href={book.driveUrl} target="_blank" rel="noreferrer"
              className="mt-3 inline-block rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
              Google Drive-এ খুলুন
            </a>
          </div>
        ) : !pdf ? (
          <p className="py-20 text-center text-[var(--dim)]">বই খুলছে… প্রথম পৃষ্ঠা আসতে কয়েক সেকেন্ড লাগতে পারে।</p>
        ) : mode === "page" ? (
          <div className="flex justify-center"
            onTouchStart={(e) => { (e.currentTarget as any)._tx = e.touches[0]?.clientX; }}
            onTouchEnd={(e) => {
              if (tool !== "read") return;
              const start = (e.currentTarget as any)._tx as number | undefined;
              const end = e.changedTouches[0]?.clientX;
              if (start === undefined || end === undefined) return;
              if (start - end > 60) jumpTo(page + 1);
              else if (end - start > 60) jumpTo(page - 1);
            }}>
            {renderPage(page, true)}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <div key={p} data-page={p}
                ref={(el) => { if (el) pageRefs.current.set(p, el); else pageRefs.current.delete(p); }}
                className="relative">
                {renderPage(p, visible.has(p))}
                <span className="absolute -bottom-1 right-1 rounded bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {bn(p)} / {bn(numPages)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="border-t border-[var(--border)] px-3 pb-safe pt-2">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <button type="button" onClick={() => jumpTo(page - 1)} disabled={page <= 1}
            aria-label="আগের পৃষ্ঠা" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] disabled:opacity-40">
            <ChevronLeft size={19} />
          </button>
          <input type="range" min={1} max={Math.max(1, numPages)} value={page} aria-label="পৃষ্ঠায় টেনে যান"
            onChange={(e) => jumpTo(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--accent)]" />
          <label className="flex shrink-0 items-center gap-1 text-sm font-semibold">
            <input type="number" min={1} max={numPages || 1} value={page} aria-label="পৃষ্ঠা নম্বর"
              onChange={(e) => jumpTo(Number(e.target.value))}
              className="w-16 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-center" />
            / {bn(numPages || "…")}
          </label>
          <button type="button" onClick={() => jumpTo(page + 1)} disabled={numPages > 0 && page >= numPages}
            aria-label="পরের পৃষ্ঠা" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] disabled:opacity-40">
            <ChevronRight size={19} />
          </button>
          <button type="button" aria-label="ছোট করুন" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)))}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)]"><ZoomOut size={17} /></button>
          <button type="button" aria-label="বড় করুন" onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)]"><ZoomIn size={17} /></button>
          {zoom !== 1 && (
            <button type="button" onClick={() => setZoom(1)}
              className="shrink-0 rounded-full bg-[var(--surface2)] px-3 py-2 text-xs font-bold">ফিট</button>
          )}
        </div>
      </footer>

      {noteDraft && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label="নোট লিখুন">
          <div className="w-full max-w-md rounded-t-3xl bg-[var(--surface)] p-5 pb-safe sm:rounded-3xl">
            <div className="flex items-center gap-2">
              <h3 className="font-bold">📌 {bn(noteDraft.page)} নম্বর পৃষ্ঠার নোট</h3>
              <button type="button" aria-label="বন্ধ করুন" onClick={() => setNoteDraft(null)}
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--surface2)]"><X size={17} /></button>
            </div>
            <textarea autoFocus value={noteDraft.text} rows={4}
              onChange={(e) => setNoteDraft({ ...noteDraft, text: e.target.value })}
              placeholder="এখানে আপনার প্রশ্ন বা নোট লিখুন…"
              className={`${inputCls} mt-3`} />
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={!noteDraft.text.trim()}
                onClick={() => {
                  const a = {
                    id: noteDraft.id, page: noteDraft.page, kind: "note" as const,
                    color, width: 3, points: [], text: noteDraft.text.trim(),
                    x: noteDraft.x, y: noteDraft.y,
                  };
                  if (noteDraft.id) {
                    setAnnotations((prev) => prev.map((x) => (x.id === noteDraft.id ? { ...x, text: a.text } : x)));
                    saveAnn.mutate(a, { onError: (e) => setNotice(errMsg(e)) });
                  } else {
                    addStroke(a);
                  }
                  setNoteDraft(null);
                }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                নোট সেভ করুন
              </button>
              {noteDraft.id ? (
                <button type="button" onClick={() => { removeAnn(noteDraft.id!); setNoteDraft(null); }}
                  className="rounded-full bg-red-500/10 px-5 py-2.5 font-semibold text-red-300">নোট মুছুন</button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// One PDF page: rendered canvas + annotation overlay canvas.
function PdfPage({ pdf, pageNum, width, active, annotations, tool, color, widthPx,
  onStroke, onErase, onNoteTap, onNoteOpen }: {
  pdf: any; pageNum: number; width: number; active: boolean;
  annotations: Annotation[]; tool: Tool; color: string; widthPx: number;
  onStroke: (a: Omit<Annotation, "id">) => void;
  onErase: (id: number) => void;
  onNoteTap: (x: number, y: number) => void;
  onNoteOpen: (a: Annotation) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414); // A4-ish until page loads
  const drawing = useRef<{ points: number[][]; pointerId: number } | null>(null);
  const height = Math.round(width * ratio);

  useEffect(() => {
    if (!pdf || !active) return;
    let cancelled = false;
    let renderTask: any = null;
    (async () => {
      try {
        const page = await pdf.getPage(pageNum);
        const base = page.getViewport({ scale: 1 });
        if (!cancelled) setRatio(base.height / base.width);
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
  }, [pdf, pageNum, width, active]);

  const drawStroke = useCallback((ctx: CanvasRenderingContext2D, a: Annotation, w: number, h: number) => {
    if (a.points.length < 1) return;
    ctx.save();
    ctx.strokeStyle = a.color;
    ctx.lineWidth = Math.max(1, a.width * (w / 800));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (a.kind === "highlight") ctx.globalAlpha = 0.35;
    ctx.beginPath();
    const pts = a.points;
    ctx.moveTo(pts[0]![0]! * w, pts[0]![1]! * h);
    if (pts.length === 1) ctx.lineTo(pts[0]![0]! * w + 0.1, pts[0]![1]! * h + 0.1);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i]![0]! + pts[i + 1]![0]!) / 2) * w;
      const my = ((pts[i]![1]! + pts[i + 1]![1]!) / 2) * h;
      ctx.quadraticCurveTo(pts[i]![0]! * w, pts[i]![1]! * h, mx, my);
    }
    const last = pts[pts.length - 1]!;
    ctx.lineTo(last[0]! * w, last[1]! * h);
    ctx.stroke();
    ctx.restore();
  }, []);

  const redraw = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    for (const a of annotations) {
      if (a.kind !== "note") drawStroke(ctx, a, width, height);
    }
  }, [annotations, width, height, drawStroke]);

  useEffect(() => { redraw(); }, [redraw, active]);

  const posOf = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ] as [number, number];
  };

  const eraseAt = (x: number, y: number) => {
    let best: Annotation | null = null;
    let bestDist = 0.03;
    for (const a of annotations) {
      if (a.kind === "note") continue;
      for (const p of a.points) {
        const d = Math.hypot(p[0]! - x, (p[1]! - y) * ratio);
        if (d < bestDist) { bestDist = d; best = a; }
      }
    }
    if (best) onErase(best.id);
  };

  return (
    <div className="relative shrink-0 overflow-hidden rounded-md bg-white shadow-xl"
      style={{ width, height }}>
      {active ? (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label={`${bn(pageNum)} নম্বর পৃষ্ঠা`} />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-neutral-400">
          পৃষ্ঠা {bn(pageNum)}
        </div>
      )}
      <canvas ref={overlayRef}
        className="absolute inset-0 h-full w-full"
        style={{
          touchAction: tool === "read" ? "auto" : "none",
          cursor: tool === "read" ? "default" : tool === "note" ? "pointer" : "crosshair",
          pointerEvents: tool === "read" ? "none" : "auto",
        }}
        onPointerDown={(e) => {
          if (tool === "read") return;
          const [x, y] = posOf(e);
          if (tool === "note") { onNoteTap(x, y); return; }
          if (tool === "eraser") { eraseAt(x, y); drawing.current = { points: [], pointerId: e.pointerId }; return; }
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          drawing.current = { points: [[x, y]], pointerId: e.pointerId };
        }}
        onPointerMove={(e) => {
          if (!drawing.current || drawing.current.pointerId !== e.pointerId) return;
          const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent];
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          if (tool === "eraser") {
            const [x, y] = posOf(e);
            eraseAt(x, y);
            return;
          }
          const ctx = overlayRef.current?.getContext("2d");
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          for (const ev of events) {
            const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
            const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
            const pts = drawing.current.points;
            const prev = pts[pts.length - 1]!;
            if (Math.hypot(x - prev[0]!, y - prev[1]!) < 0.0015) continue;
            pts.push([x, y]);
            if (ctx) {
              ctx.save();
              ctx.scale(dpr, dpr);
              drawStroke(ctx, {
                id: 0, page: pageNum, kind: tool === "highlight" ? "highlight" : "stroke",
                color, width: widthPx, points: [prev, [x, y]], text: "", x: 0, y: 0,
              }, width, height);
              ctx.restore();
            }
          }
        }}
        onPointerUp={(e) => {
          if (!drawing.current || drawing.current.pointerId !== e.pointerId) return;
          const pts = drawing.current.points;
          drawing.current = null;
          if ((tool === "pen" || tool === "highlight") && pts.length > 0) {
            onStroke({
              page: pageNum, kind: tool === "highlight" ? "highlight" : "stroke",
              color, width: widthPx, points: pts, text: "", x: 0, y: 0,
            });
          }
        }}
        onPointerCancel={() => { drawing.current = null; redraw(); }}
      />
      {annotations.filter((a) => a.kind === "note").map((a) => (
        <button key={a.id} type="button" onClick={() => onNoteOpen(a)}
          aria-label={`নোট: ${a.text.slice(0, 60)}`} title={a.text}
          className="absolute z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-amber-400 text-sm shadow-lg ring-2 ring-white"
          style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%` }}>
          📌
        </button>
      ))}
    </div>
  );
}
