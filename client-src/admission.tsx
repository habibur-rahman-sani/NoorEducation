// "ভর্তি চার্ট" + GPA চেকার: which universities can still be applied to,
// deadline / exam date / fee / marks / compulsory-optional subjects /
// Higher Math & English must-answer, official notice beside each entry,
// and an SSC+HSC GPA + subject-grade eligibility checker.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, CheckCircle2, ChevronLeft, ExternalLink, FileText,
  GraduationCap, Pencil, Plus, Search, Trash2, X, XCircle,
} from "lucide-react";
import { api } from "./api";

export interface AdmUnit {
  name: string; groups?: string[]; examDate?: string; seats?: number | null;
  compulsory?: string[]; optional?: string[];
  higherMath?: string; english?: string;
  minSsc?: number | null; minHsc?: number | null; minTotal?: number | null;
  subjectReq?: Record<string, number>; subjectReqNote?: string;
  subjects?: { name: string; minReq?: string; merit?: string }[];
  meritGuide?: string;
}
export interface AdmEntry {
  id: number; key: string; name: string; short?: string; category?: string;
  session?: string; applyStart?: string; applyEnd?: string; fee?: string;
  totalMarks?: string; gpaMarks?: string; seats?: number | null;
  units?: AdmUnit[]; noticeUrl?: string; applyUrl?: string;
  noticeText?: string; meritGuide?: string; sourceNote?: string;
  verifiedAt?: string; published?: number; sortOrder?: number;
}

const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);
const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm";
const labelCls = "mb-1 block text-sm font-semibold";
const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
export function dateBn(iso?: string) {
  if (!iso) return "—";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${bn(Number(m[3]))} ${MONTHS[Number(m[2]) - 1]} ${bn(m[1])}`;
}
function daysLeft(iso?: string) {
  if (!iso) return null;
  const end = new Date(`${iso.slice(0, 10)}T23:59:59+06:00`).getTime();
  return Math.ceil((end - Date.now()) / 86400000);
}
export function statusOf(e: AdmEntry): { key: "open" | "closed" | "upcoming" | "unknown"; label: string; cls: string } {
  const now = Date.now();
  const start = e.applyStart ? new Date(`${e.applyStart.slice(0, 10)}T00:00:00+06:00`).getTime() : null;
  const end = e.applyEnd ? new Date(`${e.applyEnd.slice(0, 10)}T23:59:59+06:00`).getTime() : null;
  if (start && now < start) return { key: "upcoming", label: "আবেদন শুরু হয়নি", cls: "bg-amber-500/15 text-amber-500" };
  if (end && now <= end) {
    const d = daysLeft(e.applyEnd);
    return { key: "open", label: d !== null && d <= 7 ? `আবেদন চলছে · আর ${bn(d)} দিন` : "আবেদন চলছে", cls: "bg-emerald-500/15 text-emerald-500" };
  }
  if (end) return { key: "closed", label: "আবেদন শেষ", cls: "bg-red-500/15 text-red-400" };
  return { key: "unknown", label: "তারিখ ঘোষণা হয়নি", cls: "bg-[var(--surface2)] text-[var(--dim)]" };
}

function useEntries(token: string, drafts = false) {
  return useQuery({
    queryKey: ["admissionUniversities", drafts, token],
    queryFn: () => api.listAdmissionUniversities({ token, includeDrafts: drafts }),
    staleTime: 5 * 60 * 1000,
  });
}

function Chip({ children, cls = "" }: { children: React.ReactNode; cls?: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${cls || "bg-[var(--surface2)] text-[var(--dim)]"}`}>{children}</span>;
}

function UnitBlock({ u }: { u: AdmUnit }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-bold">{u.name}</h4>
        {u.examDate && <Chip cls="bg-[var(--accent)]/15 text-[var(--accent)]">পরীক্ষা: {dateBn(u.examDate)}</Chip>}
        {u.seats ? <Chip>আসন {bn(u.seats)}</Chip> : null}
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {u.compulsory?.length ? <div><dt className="font-semibold text-[var(--dim)]">আবশ্যক বিষয়</dt><dd>{u.compulsory.join(", ")}</dd></div> : null}
        {u.optional?.length ? <div><dt className="font-semibold text-[var(--dim)]">ঐচ্ছিক বিষয়</dt><dd>{u.optional.join(", ")}</dd></div> : null}
        {u.higherMath ? <div><dt className="font-semibold text-[var(--dim)]">উচ্চতর গণিত</dt><dd>{u.higherMath}</dd></div> : null}
        {u.english ? <div><dt className="font-semibold text-[var(--dim)]">ইংরেজি</dt><dd>{u.english}</dd></div> : null}
        {(u.minSsc || u.minHsc || u.minTotal) ? (
          <div><dt className="font-semibold text-[var(--dim)]">ন্যূনতম GPA</dt>
            <dd>{[u.minSsc ? `SSC ${bn(u.minSsc.toFixed(2))}` : "", u.minHsc ? `HSC ${bn(u.minHsc.toFixed(2))}` : "", u.minTotal ? `মোট ${bn(u.minTotal.toFixed(2))}` : ""].filter(Boolean).join(" · ")}</dd></div>
        ) : null}
        {u.subjectReqNote ? <div><dt className="font-semibold text-[var(--dim)]">বিষয়ভিত্তিক শর্ত</dt><dd>{u.subjectReqNote}</dd></div> : null}
      </dl>
      {u.subjects?.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead><tr className="text-[var(--dim)]"><th className="py-1 pr-3">বিষয়/বিভাগ</th><th className="py-1 pr-3">ন্যূনতম শর্ত</th><th className="py-1">কত মার্ক/মেরিটে পাওয়া যায়</th></tr></thead>
            <tbody>{u.subjects.map((s, i) => (
              <tr key={i} className="border-t border-[var(--border)]">
                <td className="py-1.5 pr-3 font-semibold">{s.name}</td>
                <td className="py-1.5 pr-3">{s.minReq || "—"}</td>
                <td className="py-1.5">{s.merit || "—"}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      ) : null}
      {u.meritGuide ? <p className="mt-3 rounded-xl bg-[var(--surface2)] p-3 text-sm leading-relaxed">{u.meritGuide}</p> : null}
    </div>
  );
}

function Detail({ e, back }: { e: AdmEntry; back: () => void }) {
  const st = statusOf(e);
  return (
    <div className="mt-5">
      <button type="button" onClick={back} className="mb-3 flex items-center gap-1 font-semibold text-[var(--accent)]">
        <ChevronLeft size={18} /> চার্টে ফিরুন
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-xl font-bold">{e.name}</h3>
        <Chip cls={st.cls}>{st.label}</Chip>
        {e.session && <Chip>{e.session} শিক্ষাবর্ষ</Chip>}
        {e.category && <Chip>{e.category}</Chip>}
      </div>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm sm:grid-cols-2">
            <div><span className="font-semibold text-[var(--dim)]">আবেদন শুরু</span><br />{dateBn(e.applyStart)}</div>
            <div><span className="font-semibold text-[var(--dim)]">আবেদনের শেষ তারিখ</span><br /><strong>{dateBn(e.applyEnd)}</strong></div>
            <div><span className="font-semibold text-[var(--dim)]">আবেদন ফি</span><br />{e.fee || "—"}</div>
            <div><span className="font-semibold text-[var(--dim)]">মোট আসন</span><br />{e.seats ? bn(e.seats) : "—"}</div>
            <div><span className="font-semibold text-[var(--dim)]">পরীক্ষা কত মার্কের</span><br />{e.totalMarks || "—"}</div>
            <div><span className="font-semibold text-[var(--dim)]">GPA থেকে মার্ক</span><br />{e.gpaMarks || "—"}</div>
          </div>
          {(e.units ?? []).map((u, i) => <UnitBlock key={i} u={u} />)}
          {e.meritGuide && <p className="rounded-2xl bg-[var(--surface2)] p-4 text-sm leading-relaxed">{e.meritGuide}</p>}
          {e.sourceNote && <p className="text-xs text-[var(--dim)]">{e.sourceNote}{e.verifiedAt ? ` · যাচাই: ${dateBn(e.verifiedAt)}` : ""}</p>}
        </div>
        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-4">
          <h4 className="flex items-center gap-2 font-bold"><FileText size={18} /> অফিসিয়াল নোটিশ</h4>
          {e.noticeText
            ? <p className="mt-2 max-h-[420px] overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-[var(--dim)]">{e.noticeText}</p>
            : <p className="mt-2 text-sm text-[var(--dim)]">নোটিশের সারাংশ এখনো যোগ হয়নি — নিচের লিংকে অফিসিয়াল নোটিশ দেখুন।</p>}
          <div className="mt-4 flex flex-col gap-2">
            {e.noticeUrl && <a href={e.noticeUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full border border-[var(--accent)] py-2.5 font-bold text-[var(--accent)]">নোটিশের লিংক <ExternalLink size={16} /></a>}
            {e.applyUrl && <a href={e.applyUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]">আবেদন করুন <ExternalLink size={16} /></a>}
          </div>
        </aside>
      </div>
    </div>
  );
}

export function AdmissionChart({ token }: { token: string }) {
  const q = useEntries(token);
  const [filter, setFilter] = useState<"all" | "open" | "closed" | "upcoming">("all");
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState("");
  const entries: AdmEntry[] = q.data?.entries ?? [];
  const shown = entries.filter((e) =>
    (filter === "all" || statusOf(e).key === filter)
    && (!search || (e.name + (e.short ?? "") + (e.category ?? "")).toLowerCase().includes(search.toLowerCase())));
  const open = entries.find((e) => e.key === openKey);
  if (open) return <Detail e={open} back={() => setOpenKey("")} />;
  const openCount = entries.filter((e) => statusOf(e).key === "open").length;
  return (
    <div className="mt-5">
      <p className="text-sm text-[var(--dim)]">
        এখন <strong className="text-emerald-500">{bn(openCount)}টি</strong> জায়গায় আবেদন চলছে।
        প্রতিটির পাশে অফিসিয়াল নোটিশের লিংক আছে — আবেদনের আগে নোটিশ মিলিয়ে নিন।
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {([["all", "সব"], ["open", "আবেদন চলছে"], ["upcoming", "শুরু হয়নি"], ["closed", "আবেদন শেষ"]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${filter === k ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input value={search} onChange={(ev) => setSearch(ev.target.value)} placeholder="বিশ্ববিদ্যালয় খুঁজুন…"
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm" />
        </label>
      </div>
      {q.isPending ? <p className="py-16 text-center text-[var(--dim)]">চার্ট লোড হচ্ছে…</p>
        : q.isError ? <p role="alert" className="py-16 text-center text-red-300">চার্ট লোড হয়নি, আবার চেষ্টা করুন।</p>
        : shown.length === 0 ? <p className="py-16 text-center text-[var(--dim)]">এই ফিল্টারে কিছু নেই।</p>
        : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--border)]">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-[var(--surface2)] text-[var(--dim)]">
                <tr>
                  <th className="p-3">বিশ্ববিদ্যালয়</th><th className="p-3">অবস্থা</th>
                  <th className="p-3">আবেদনের শেষ তারিখ</th><th className="p-3">ভর্তি পরীক্ষা</th>
                  <th className="p-3">ফি</th><th className="p-3">মার্ক</th>
                  <th className="p-3">উচ্চতর গণিত / ইংরেজি</th><th className="p-3">নোটিশ</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => {
                  const st = statusOf(e);
                  const exam = (e.units ?? []).map((u) => u.examDate).filter(Boolean).sort()[0];
                  const hm = [...new Set((e.units ?? []).map((u) => u.higherMath).filter(Boolean))][0];
                  const en = [...new Set((e.units ?? []).map((u) => u.english).filter(Boolean))][0];
                  return (
                    <tr key={e.key} className="border-t border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface2)]">
                      <td className="p-3">
                        <button type="button" onClick={() => setOpenKey(e.key)} className="text-left font-bold text-[var(--accent)]">{e.name}</button>
                        <span className="block text-xs text-[var(--dim)]">{e.category}{e.seats ? ` · আসন ${bn(e.seats)}` : ""}</span>
                      </td>
                      <td className="p-3"><Chip cls={st.cls}>{st.label}</Chip></td>
                      <td className="p-3 font-semibold">{dateBn(e.applyEnd)}</td>
                      <td className="p-3">{exam ? dateBn(exam) : "—"}</td>
                      <td className="p-3">{e.fee || "—"}</td>
                      <td className="p-3">{e.totalMarks || "—"}</td>
                      <td className="p-3 text-xs leading-relaxed">{hm || "—"}<br />{en || ""}</td>
                      <td className="p-3">
                        {e.noticeUrl
                          ? <a href={e.noticeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[var(--accent)]">নোটিশ <ExternalLink size={14} /></a>
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      <p className="mt-3 flex items-center gap-2 text-xs text-[var(--dim)]">
        <CalendarDays size={14} /> তারিখ বদলাতে পারে — অফিসিয়াল নোটিশই চূড়ান্ত। বিশ্ববিদ্যালয়ের নামে ক্লিক করলে ইউনিটভিত্তিক আবশ্যক/ঐচ্ছিক বিষয়, ন্যূনতম GPA, কোন বিষয় পেতে কত মেরিট লাগে — সব পাবেন।
      </p>
    </div>
  );
}

const GRADE_SUBJECTS: [string, string][] = [
  ["bangla", "বাংলা"], ["english", "ইংরেজি"], ["ict", "ICT"],
  ["physics", "পদার্থবিজ্ঞান"], ["chemistry", "রসায়ন"],
  ["biology", "জীববিজ্ঞান"], ["higherMath", "উচ্চতর গণিত"],
];
const GRADE_LABEL: Record<string, string> = Object.fromEntries(GRADE_SUBJECTS);

interface CheckResult { entry: AdmEntry; unit: AdmUnit; ok: boolean; reasons: string[] }
function check(entries: AdmEntry[], ssc: number, hsc: number, group: string, grades: Record<string, number>): CheckResult[] {
  const out: CheckResult[] = [];
  for (const entry of entries) {
    for (const unit of entry.units ?? []) {
      if (unit.groups?.length && !unit.groups.includes(group) && !unit.groups.includes("all")) continue;
      const reasons: string[] = [];
      if (unit.minSsc && ssc < unit.minSsc) reasons.push(`SSC GPA ${bn(unit.minSsc.toFixed(2))} লাগবে (আপনার ${bn(ssc.toFixed(2))})`);
      if (unit.minHsc && hsc < unit.minHsc) reasons.push(`HSC GPA ${bn(unit.minHsc.toFixed(2))} লাগবে (আপনার ${bn(hsc.toFixed(2))})`);
      if (unit.minTotal && ssc + hsc < unit.minTotal) reasons.push(`মোট GPA ${bn(unit.minTotal.toFixed(2))} লাগবে (আপনার ${bn((ssc + hsc).toFixed(2))})`);
      for (const [subj, min] of Object.entries(unit.subjectReq ?? {})) {
        const g = grades[subj];
        if (g === undefined || Number.isNaN(g)) reasons.push(`${GRADE_LABEL[subj] ?? subj} গ্রেড পয়েন্ট দিন (ন্যূনতম ${bn(min)})`);
        else if (g < min) reasons.push(`${GRADE_LABEL[subj] ?? subj}-এ ন্যূনতম ${bn(min)} লাগবে (আপনার ${bn(g)})`);
      }
      out.push({ entry, unit, ok: reasons.length === 0, reasons });
    }
  }
  return out.sort((a, b) => Number(b.ok) - Number(a.ok));
}

export function GpaChecker({ token }: { token: string }) {
  const q = useEntries(token);
  const [ssc, setSsc] = useState(""); const [hsc, setHsc] = useState("");
  const [group, setGroup] = useState("science");
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [openKey, setOpenKey] = useState("");
  const entries: AdmEntry[] = q.data?.entries ?? [];
  const results = useMemo(() => {
    if (!done) return [];
    const g: Record<string, number> = {};
    for (const [k] of GRADE_SUBJECTS) if (grades[k]) g[k] = Number(grades[k]);
    return check(entries, Number(ssc), Number(hsc), group, g);
  }, [done, entries, ssc, hsc, group, grades]);
  const open = entries.find((e) => e.key === openKey);
  if (open) return <Detail e={open} back={() => setOpenKey("")} />;
  const okCount = results.filter((r) => r.ok).length;
  return (
    <div className="mt-5">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-lg font-bold"><GraduationCap size={20} /> আমার GPA দিয়ে কোথায় পরীক্ষা দিতে পারব?</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">SSC ও HSC GPA, বিভাগ আর বিষয়ভিত্তিক গ্রেড পয়েন্ট (A+=৫, A=৪, A−=৩.৫, B=৩, C=২) দিন।</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div><label className={labelCls} htmlFor="ck-ssc">SSC GPA</label>
            <input id="ck-ssc" inputMode="decimal" value={ssc} onChange={(e) => setSsc(e.target.value)} placeholder="যেমন 4.89" className={inputCls} /></div>
          <div><label className={labelCls} htmlFor="ck-hsc">HSC GPA</label>
            <input id="ck-hsc" inputMode="decimal" value={hsc} onChange={(e) => setHsc(e.target.value)} placeholder="যেমন 4.75" className={inputCls} /></div>
          <div><label className={labelCls} htmlFor="ck-group">বিভাগ</label>
            <select id="ck-group" value={group} onChange={(e) => setGroup(e.target.value)} className={inputCls}>
              <option value="science">বিজ্ঞান</option><option value="humanities">মানবিক</option><option value="business">ব্যবসায় শিক্ষা</option>
            </select></div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          {GRADE_SUBJECTS.map(([k, label]) => (
            <div key={k}><label className={labelCls} htmlFor={`ck-${k}`}>{label} (HSC)</label>
              <input id={`ck-${k}`} inputMode="decimal" value={grades[k] ?? ""}
                onChange={(e) => setGrades({ ...grades, [k]: e.target.value })} placeholder="৫ / ৪ / ৩.৫" className={inputCls} /></div>
          ))}
        </div>
        <button type="button" disabled={!ssc || !hsc} onClick={() => setDone(true)}
          className="mt-4 rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-[var(--on-accent)] disabled:opacity-40">
          চেক করুন
        </button>
      </div>
      {done && (
        <div className="mt-5">
          <p className="font-bold">আপনি <span className="text-emerald-500">{bn(okCount)}টি</span> ইউনিটে আবেদনের যোগ্য
            <span className="font-normal text-[var(--dim)]"> (মোট {bn(results.length)}টি ইউনিট যাচাই করা হয়েছে)</span></p>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {results.map((r, i) => {
              const st = statusOf(r.entry);
              return (
                <div key={i} className={`rounded-2xl border p-4 ${r.ok ? "border-emerald-500/40 bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)] opacity-80"}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.ok ? <CheckCircle2 size={18} className="text-emerald-500" /> : <XCircle size={18} className="text-red-400" />}
                    <button type="button" onClick={() => setOpenKey(r.entry.key)} className="font-bold text-[var(--accent)]">{r.entry.name}</button>
                    <Chip>{r.unit.name}</Chip><Chip cls={st.cls}>{st.label}</Chip>
                  </div>
                  {r.ok ? (
                    <div className="mt-2 text-sm leading-relaxed">
                      <p>আবেদনের শেষ তারিখ <strong>{dateBn(r.entry.applyEnd)}</strong> · ফি {r.entry.fee || "—"}
                        {r.unit.examDate ? <> · পরীক্ষা <strong>{dateBn(r.unit.examDate)}</strong></> : null}</p>
                      {r.unit.subjects?.length ? (
                        <p className="mt-1 text-[var(--dim)]">পেতে পারেন: {r.unit.subjects.slice(0, 6).map((s) => s.name).join(", ")}{r.unit.subjects.length > 6 ? "…" : ""}</p>
                      ) : null}
                      {(r.unit.meritGuide || r.entry.meritGuide) && <p className="mt-1 text-[var(--dim)]">{r.unit.meritGuide || r.entry.meritGuide}</p>}
                      {r.entry.noticeUrl && <a href={r.entry.noticeUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-bold text-[var(--accent)]">অফিসিয়াল নোটিশ <ExternalLink size={14} /></a>}
                    </div>
                  ) : (
                    <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-[var(--dim)]">
                      {r.reasons.map((x, j) => <li key={j}>{x}</li>)}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-[var(--dim)]">যোগ্যতা অফিসিয়াল নোটিশের ন্যূনতম শর্ত অনুযায়ী; বিষয় পাওয়া মেরিট পজিশন ও আসনের ওপর নির্ভর করে — আনুমানিক গাইড যেখানে লেখা আছে সেখানে গত বছরের ভিত্তিতে ধারণা দেওয়া হয়েছে, গ্যারান্টি নয়।</p>
        </div>
      )}
    </div>
  );
}

export function AdminAdmission({ token }: { token: string }) {
  const qc = useQueryClient();
  const q = useEntries(token, true);
  const entries: AdmEntry[] = q.data?.entries ?? [];
  const [editing, setEditing] = useState<AdmEntry | null>(null);
  const [json, setJson] = useState("");
  const [err, setErr] = useState("");
  const invalidate = () => { void qc.invalidateQueries({ queryKey: ["admissionUniversities"] }); };
  const save = useMutation({
    mutationFn: (e: AdmEntry) => api.upsertAdmissionUniversity({
      token, id: e.id || undefined, key: e.key, name: e.name,
      published: e.published ?? 1, sortOrder: e.sortOrder ?? 0,
      data: JSON.stringify(e),
    }),
    onSuccess: () => { invalidate(); setEditing(null); setErr(""); },
    onError: (e: any) => setErr(String(e?.message ?? e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteAdmissionUniversity({ token, id }),
    onSuccess: invalidate,
  });
  const startEdit = (e: AdmEntry | null) => {
    const base: AdmEntry = e ?? { id: 0, key: "", name: "", session: "২০২৬-২৭", units: [] };
    setEditing(base); setJson(JSON.stringify(base, null, 2)); setErr("");
  };
  return (
    <div>
      <div className="flex items-center gap-3">
        <h3 className="font-bold">ভর্তি চার্ট ({bn(entries.length)})</h3>
        <button type="button" onClick={() => startEdit(null)}
          className="ml-auto flex items-center gap-1 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
          <Plus size={16} /> নতুন বিশ্ববিদ্যালয়
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">প্রতিটি এন্ট্রি JSON আকারে এডিট হয়: applyStart/applyEnd (YYYY-MM-DD), fee, totalMarks, units[] (compulsory/optional/higherMath/english/minSsc/minHsc/minTotal/subjectReq/subjects/meritGuide), noticeUrl, applyUrl, noticeText।</p>
      {editing && (
        <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-2">
            <h4 className="font-bold">{editing.id ? "এডিট" : "নতুন"}: {editing.name || "—"}</h4>
            <button type="button" aria-label="বন্ধ করুন" onClick={() => setEditing(null)} className="ml-auto"><X size={18} /></button>
          </div>
          <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={18}
            className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs" />
          {err && <p role="alert" className="mt-2 text-sm text-red-400">{err}</p>}
          <button type="button" disabled={save.isPending} onClick={() => {
            try { save.mutate(JSON.parse(json)); } catch { setErr("JSON ঠিক নেই — কমা/ব্র্যাকেট মিলিয়ে দেখুন।"); }
          }} className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-40">
            সেভ করুন
          </button>
        </div>
      )}
      <ul className="mt-4 space-y-2">
        {entries.map((e) => (
          <li key={e.key} className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <span className="font-bold">{e.name}</span>
            <Chip cls={statusOf(e).cls}>{statusOf(e).label}</Chip>
            <span className="text-sm text-[var(--dim)]">শেষ: {dateBn(e.applyEnd)}</span>
            <span className="ml-auto flex gap-2">
              <button type="button" aria-label={`এডিট ${e.name}`} onClick={() => startEdit(e)} className="rounded-full border border-[var(--border)] p-2"><Pencil size={15} /></button>
              <button type="button" aria-label={`মুছুন ${e.name}`} onClick={() => { if (confirm(`${e.name} মুছে ফেলবেন?`)) del.mutate(e.id); }} className="rounded-full border border-[var(--border)] p-2 text-red-400"><Trash2 size={15} /></button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
