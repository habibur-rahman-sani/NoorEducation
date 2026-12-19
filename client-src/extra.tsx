// Batch 3/4/5 client pages: Noor AI chat/canvas/gallery, Premium coming-soon,
// settings + avatar editor, support/blog/legal, public landing, admin
// commerce/content/sync. Discussion/wizard/history live in extra2.tsx.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./shim";
import {
Bell, Camera, Check, ChevronDown, ChevronRight, Clapperboard,
Flag, Globe, GraduationCap, Heart, Info, KeyRound, LifeBuoy, Link2,
LogOut, MessageCircle, Newspaper, Paperclip, Pause, Play, Plus, Search, Send, Settings,
ShieldCheck, Smartphone, Sparkles, Trash2, User, Volume2, VolumeX, X,
} from "lucide-react";
type Actions = any;
import { api, type ApiResponse } from "./api";

export const FIELDS: any = new Proxy({}, { get: () => new Proxy({}, { get: () => ({}) }) });
export type Go = (view: string) => void;
export type Profile = ApiResponse<typeof api, "myProfile">["profile"];

export function bn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)] ?? d);
}
export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।";
}
export const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-lg font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]";
export const labelCls = "mb-1.5 block text-base font-semibold text-[var(--dim)]";
export const LETTERS = ["ক", "খ", "গ", "ঘ"];

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 ${className}`}>
      {children}
    </section>
  );
}
export function useProfile(token: string) {
  return useQuery({
    queryKey: ["myProfile", token],
    queryFn: () => api.myProfile({ token, dayKey: todayKey() }),
    enabled: Boolean(token),
  });
}
export function timeAgo(iso: string): string {
  const diff = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diff)) return "";
  const min = Math.floor(diff / 60000);
  if (min < 1) return "এইমাত্র";
  if (min < 60) return `${bn(min)} মিনিট আগে`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${bn(hr)} ঘণ্টা আগে`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${bn(day)} দিন আগে`;
  return new Date(iso).toLocaleDateString("bn-BD");
}

// ---- SVG avatar (builder state saved in profile) ----
export const AVATAR_DEFAULT: Record<string, string> = {
  background: "#14532d", skin: "#c68642", body: "regular", face: "round",
  hairStyle: "short", hairColor: "#1f2937", eyes: "normal", brows: "normal",
  nose: "small", lips: "smile", glasses: "none", shirt: "tee", shirtColor: "#22c55e",
  hat: "none", accessory: "none", pet: "none",
};
export function AvatarView({ avatar, size = 40 }: { avatar: Record<string, string>; size?: number }) {
  const a = { ...AVATAR_DEFAULT, ...avatar };
  const faceRx = a.face === "long" ? 34 : a.face === "square" ? 40 : 38;
  const faceRy = a.face === "long" ? 46 : 42;
  const bodyW = a.body === "slim" ? 52 : a.body === "broad" ? 78 : 64;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="অ্যাভাটার"
      className="shrink-0 rounded-full" style={{ background: a.background }}>
      <rect width="200" height="200" fill={a.background} />
      <circle cx="100" cy="86" r="72" fill="#ffffff" opacity="0.14" />
      {/* body / shirt */}
      <path d={`M ${100 - bodyW} 200 L ${100 - bodyW + 10} 158 Q 100 138 ${100 + bodyW - 10} 158 L ${100 + bodyW} 200 Z`} fill={a.shirtColor} />
      {a.shirt === "shirt" && <path d="M88 148 L100 166 L112 148 L104 144 L100 152 L96 144 Z" fill="#ffffff" opacity="0.85" />}
      {a.shirt === "hoodie" && <path d="M78 150 Q100 168 122 150 L118 140 Q100 154 82 140 Z" fill="#000000" opacity="0.25" />}
      {a.shirt === "jersey" && <rect x="62" y="172" width="76" height="10" fill="#ffffff" opacity="0.8" />}
      {/* neck + face */}
      <rect x="90" y="118" width="20" height="26" rx="8" fill={a.skin} />
      <ellipse cx={100 - faceRx} cy="92" rx="8" ry="12" fill={a.skin} />
      <ellipse cx={100 + faceRx} cy="92" rx="8" ry="12" fill={a.skin} />
      <ellipse cx="100" cy="90" rx={faceRx} ry={faceRy} fill={a.skin} />
      {/* hair */}
      {a.hairStyle === "short" && <path d={`M ${100 - faceRx} 84 Q ${100 - faceRx} 40 100 40 Q ${100 + faceRx} 40 ${100 + faceRx} 84 Q ${100 + faceRx - 6} 58 100 56 Q ${100 - faceRx + 6} 58 ${100 - faceRx} 84 Z`} fill={a.hairColor} />}
      {a.hairStyle === "long" && (
        <>
          <path d={`M ${100 - faceRx - 8} 150 L ${100 - faceRx - 4} 70 Q ${100 - faceRx} 36 100 36 Q ${100 + faceRx} 36 ${100 + faceRx + 4} 70 L ${100 + faceRx + 8} 150 L ${100 + faceRx - 6} 150 L ${100 + faceRx - 4} 84 Q 100 52 ${100 - faceRx + 4} 84 L ${100 - faceRx + 6} 150 Z`} fill={a.hairColor} />
        </>
      )}
      {a.hairStyle === "bun" && (
        <>
          <circle cx="100" cy="34" r="16" fill={a.hairColor} />
          <path d={`M ${100 - faceRx} 82 Q ${100 - faceRx} 42 100 42 Q ${100 + faceRx} 42 ${100 + faceRx} 82 Q 100 54 ${100 - faceRx} 82 Z`} fill={a.hairColor} />
        </>
      )}
      {a.hairStyle === "curly" && (
        <g fill={a.hairColor}>
          <circle cx="68" cy="58" r="16" /><circle cx="86" cy="46" r="17" /><circle cx="106" cy="44" r="17" />
          <circle cx="126" cy="52" r="16" /><circle cx="136" cy="70" r="13" /><circle cx="64" cy="74" r="13" />
        </g>
      )}
      {a.hairStyle === "spiky" && (
        <path d="M64 78 L72 44 L86 62 L96 36 L106 60 L118 38 L126 62 L138 50 L136 80 Q100 56 64 78 Z" fill={a.hairColor} />
      )}
      {a.hairStyle === "hijab" && (
        <path d={`M ${100 - faceRx - 10} 158 Q ${100 - faceRx - 12} 34 100 32 Q ${100 + faceRx + 12} 34 ${100 + faceRx + 10} 158 L ${100 + faceRx - 2} 158 Q ${100 + faceRx + 2} 60 100 52 Q ${100 - faceRx - 2} 60 ${100 - faceRx + 2} 158 Z`} fill={a.hairColor} />
      )}
      {/* brows */}
      {a.brows !== "none" && (
        <g stroke="#2b2118" strokeWidth={a.brows === "thick" ? 6 : 4} strokeLinecap="round" fill="none">
          <path d={a.brows === "arched" ? "M72 78 Q84 70 94 77" : "M72 79 L94 77"} />
          <path d={a.brows === "arched" ? "M106 77 Q116 70 128 78" : "M106 77 L128 79"} />
        </g>
      )}
      {/* eyes */}
      {a.eyes === "happy" ? (
        <g stroke="#1f2937" strokeWidth="4.5" strokeLinecap="round" fill="none">
          <path d="M74 92 Q83 84 92 92" /><path d="M108 92 Q117 84 126 92" />
        </g>
      ) : a.eyes === "wink" ? (
        <g>
          <circle cx="83" cy="90" r="5" fill="#1f2937" />
          <path d="M109 90 L125 90" stroke="#1f2937" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      ) : a.eyes === "star" ? (
        <g fill="#f59e0b">
          <path d="M83 82 l2.6 5.4 5.9.8 -4.3 4.1 1.1 5.8 -5.3-2.9 -5.3 2.9 1.1-5.8 -4.3-4.1 5.9-.8 Z" />
          <path d="M117 82 l2.6 5.4 5.9.8 -4.3 4.1 1.1 5.8 -5.3-2.9 -5.3 2.9 1.1-5.8 -4.3-4.1 5.9-.8 Z" />
        </g>
      ) : (
        <g>
          <ellipse cx="83" cy="90" rx="7" ry="8" fill="#ffffff" />
          <ellipse cx="117" cy="90" rx="7" ry="8" fill="#ffffff" />
          <circle cx="83" cy="91" r="4" fill="#1f2937" />
          <circle cx="117" cy="91" r="4" fill="#1f2937" />
        </g>
      )}
      {/* nose */}
      {a.nose === "round" ? <ellipse cx="100" cy="104" rx="6" ry="4.5" fill="#000000" opacity="0.18" />
        : a.nose === "pointed" ? <path d="M100 94 L106 106 L98 106" stroke="#00000055" strokeWidth="3" fill="none" strokeLinecap="round" />
        : <path d="M100 96 Q104 104 99 107" stroke="#00000055" strokeWidth="3" fill="none" strokeLinecap="round" />}
      {/* lips */}
      {a.lips === "grin" ? (
        <path d="M84 114 Q100 130 116 114 Q100 121 84 114 Z" fill="#ffffff" stroke="#9a3412" strokeWidth="2.5" />
      ) : a.lips === "flat" ? (
        <path d="M88 117 L112 117" stroke="#9a3412" strokeWidth="4" strokeLinecap="round" />
      ) : a.lips === "open" ? (
        <ellipse cx="100" cy="117" rx="9" ry="7" fill="#7f1d1d" />
      ) : (
        <path d="M86 113 Q100 126 114 113" stroke="#9a3412" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      )}
      <circle cx="72" cy="106" r="7" fill="#f472b6" opacity="0.35" />
      <circle cx="128" cy="106" r="7" fill="#f472b6" opacity="0.35" />
      {/* glasses */}
      {a.glasses === "round" && (
        <g stroke="#111827" strokeWidth="4" fill="none">
          <circle cx="83" cy="90" r="15" /><circle cx="117" cy="90" r="15" />
          <path d="M98 90 L102 90" /><path d="M68 88 L60 84" /><path d="M132 88 L140 84" />
        </g>
      )}
      {a.glasses === "square" && (
        <g stroke="#111827" strokeWidth="4" fill="none">
          <rect x="67" y="76" width="32" height="26" rx="6" /><rect x="101" y="76" width="32" height="26" rx="6" />
          <path d="M99 86 L101 86" />
        </g>
      )}
      {a.glasses === "sunglasses" && (
        <g fill="#111827">
          <path d="M64 78 h38 l-4 22 q-15 6 -30 0 Z" /><path d="M98 78 h38 l-4 22 q-15 6 -30 0 Z" />
          <rect x="96" y="80" width="8" height="5" />
        </g>
      )}
      {/* hat */}
      {a.hat === "cap" && (
        <g>
          <path d="M62 62 Q100 30 138 62 L138 68 L62 68 Z" fill="#2563eb" />
          <path d="M126 64 Q158 60 166 72 Q140 78 126 72 Z" fill="#1d4ed8" />
        </g>
      )}
      {a.hat === "crown" && (
        <path d="M70 52 L78 30 L94 46 L100 24 L108 46 L122 30 L130 52 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
      )}
      {a.hat === "graduation" && (
        <g>
          <path d="M100 34 L152 52 L100 70 L48 52 Z" fill="#111827" />
          <path d="M76 60 L76 80 Q100 92 124 80 L124 60 L100 70 Z" fill="#1f2937" />
          <path d="M148 54 L148 84" stroke="#f59e0b" strokeWidth="4" /><circle cx="148" cy="88" r="5" fill="#f59e0b" />
        </g>
      )}
      {a.hat === "flower" && (
        <g>
          <circle cx="132" cy="52" r="9" fill="#ec4899" /><circle cx="144" cy="60" r="9" fill="#f472b6" />
          <circle cx="126" cy="64" r="9" fill="#f9a8d4" /><circle cx="134" cy="58" r="5" fill="#fde68a" />
        </g>
      )}
      {/* accessory */}
      {a.accessory === "earring" && (
        <g fill="#f59e0b"><circle cx={100 - faceRx - 2} cy="106" r="4" /><circle cx={100 + faceRx + 2} cy="106" r="4" /></g>
      )}
      {a.accessory === "necklace" && (
        <path d="M82 140 Q100 158 118 140" stroke="#f59e0b" strokeWidth="4" fill="none" />
      )}
      {a.accessory === "headphone" && (
        <g>
          <path d="M60 92 Q58 40 100 38 Q142 40 140 92" stroke="#111827" strokeWidth="9" fill="none" />
          <rect x="50" y="84" width="18" height="34" rx="8" fill="#dc2626" />
          <rect x="132" y="84" width="18" height="34" rx="8" fill="#dc2626" />
        </g>
      )}
      {a.accessory === "bowtie" && (
        <g fill="#dc2626"><path d="M100 146 L78 136 L78 158 Z" /><path d="M100 146 L122 136 L122 158 Z" /><circle cx="100" cy="147" r="6" /></g>
      )}
      {/* pet */}
      {a.pet === "cat" && (
        <g>
          <circle cx="166" cy="168" r="20" fill="#f59e0b" />
          <path d="M152 156 L150 140 L164 150 Z" fill="#f59e0b" /><path d="M180 156 L182 140 L168 150 Z" fill="#f59e0b" />
          <circle cx="159" cy="166" r="3" fill="#111827" /><circle cx="173" cy="166" r="3" fill="#111827" />
          <path d="M162 176 Q166 179 170 176" stroke="#111827" strokeWidth="2.5" fill="none" />
        </g>
      )}
      {a.pet === "dog" && (
        <g>
          <circle cx="166" cy="168" r="20" fill="#b45309" />
          <ellipse cx="148" cy="162" rx="8" ry="16" fill="#92400e" /><ellipse cx="184" cy="162" rx="8" ry="16" fill="#92400e" />
          <circle cx="159" cy="164" r="3" fill="#111827" /><circle cx="173" cy="164" r="3" fill="#111827" />
          <ellipse cx="166" cy="176" rx="7" ry="5" fill="#fde68a" /><circle cx="166" cy="173" r="3.5" fill="#111827" />
        </g>
      )}
      {a.pet === "bird" && (
        <g>
          <ellipse cx="168" cy="164" rx="17" ry="14" fill="#38bdf8" />
          <circle cx="180" cy="152" r="10" fill="#7dd3fc" />
          <path d="M189 152 L200 156 L189 160 Z" fill="#f59e0b" />
          <circle cx="182" cy="150" r="2.6" fill="#111827" />
          <path d="M156 162 Q166 154 174 164 Q164 172 156 162 Z" fill="#0284c7" />
        </g>
      )}
      {a.pet === "rabbit" && (
        <g>
          <ellipse cx="158" cy="140" rx="7" ry="22" fill="#e5e7eb" /><ellipse cx="176" cy="140" rx="7" ry="22" fill="#e5e7eb" />
          <circle cx="167" cy="170" r="19" fill="#f3f4f6" />
          <circle cx="160" cy="167" r="3" fill="#111827" /><circle cx="174" cy="167" r="3" fill="#111827" />
          <ellipse cx="167" cy="175" rx="4" ry="3" fill="#f472b6" />
        </g>
      )}
    </svg>
  );
}
export function ProfileAvatar({ name, photoUrl = "", avatar, size = 40 }: {
  name: string; photoUrl?: string; avatar?: Record<string, string>; size?: number;
}) {
  if (photoUrl) {
    return <img src={photoUrl} alt={`${name}-এর ছবি`} width={size} height={size}
      className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  if (avatar && Object.keys(avatar).length > 0) return <AvatarView avatar={avatar} size={size} />;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold"
      style={{ width: size, height: size, fontSize: Math.max(14, size * 0.42) }} aria-hidden>
      {name.slice(0, 1)}
    </span>
  );
}

// ---- AI canvas animated lesson player ----
export interface CanvasScene { title: string; body: string; visual: string }
const SCENE_BG: Record<string, string> = {
  title: "linear-gradient(160deg,#052e16,#14532d 55%,#0a1628)",
  points: "linear-gradient(160deg,#0a1628,#1e3a8a 60%,#0f766e)",
  diagram: "linear-gradient(160deg,#2e1065,#6d28d9 55%,#0a1628)",
  question: "linear-gradient(160deg,#450a0a,#b45309 60%,#0a1628)",
  recap: "linear-gradient(160deg,#082f49,#0369a1 55%,#14532d)",
};
export function CanvasPlayer({ title, subject, scenes }: { title: string; subject: string; scenes: CanvasScene[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [narration, setNarration] = useState(true);
  const [progress, setProgress] = useState(0);
  const scene = scenes[index] ?? scenes[0];
  const durationMs = Math.min(12000, Math.max(4500, (scene?.body.length ?? 60) * 55));

  useEffect(() => { setIndex(0); setPlaying(false); setProgress(0); }, [title, scenes.length]);
  useEffect(() => {
    if (!playing || !scene) return;
    setProgress(0);
    const started = Date.now();
    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(tick);
        if (index < scenes.length - 1) setIndex(index + 1);
        else setPlaying(false);
      }
    }, 100);
    let utterance: SpeechSynthesisUtterance | null = null;
    if (narration && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      utterance = new SpeechSynthesisUtterance(`${scene.title}. ${scene.body}`);
      utterance.lang = "bn-BD";
      utterance.rate = 0.95;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("bn"));
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    }
    return () => {
      window.clearInterval(tick);
      if (utterance && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, index, narration]);

  if (!scene) return <p className="py-8 text-center text-[var(--dim)]">কোনো স্লাইড নেই।</p>;
  const overall = scenes.length ? ((index + progress / 100) / scenes.length) * 100 : 0;
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="relative aspect-[9/16] max-h-[640px] w-full overflow-hidden rounded-3xl text-white shadow-2xl"
        style={{ background: SCENE_BG[scene.visual] ?? SCENE_BG.points }}
        role="region" aria-label={`AI ক্যানভাস ভিডিও: ${title}`}>
        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 p-3" aria-hidden>
          {scenes.map((_scene, i) => (
            <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/30">
              <span className="block h-full bg-white" style={{ width: i < index ? "100%" : i === index ? `${progress}%` : "0%" }} />
            </span>
          ))}
        </div>
        <div key={index} className="flex h-full flex-col justify-center px-6 py-14">
          <p className="text-sm font-bold uppercase tracking-wide text-white/70">
            {subject || "Noor AI ক্যানভাস"} · স্লাইড {bn(index + 1)}/{bn(scenes.length)}
          </p>
          <h3 className="mt-3 text-3xl font-bold leading-snug">{scene.title}</h3>
          <div className="mt-5" aria-hidden>
            {scene.visual === "diagram" ? (
              <svg viewBox="0 0 300 110" className="w-full">
                <circle cx="60" cy="55" r="34" fill="#ffffff33" stroke="#fff" strokeWidth="2" />
                <circle cx="150" cy="55" r="34" fill="#ffffff22" stroke="#fff" strokeWidth="2" />
                <circle cx="240" cy="55" r="34" fill="#ffffff33" stroke="#fff" strokeWidth="2" />
                <path d="M94 55 H116 M184 55 H206" stroke="#fff" strokeWidth="3" strokeDasharray="6 5" />
                <text x="60" y="62" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="bold">১</text>
                <text x="150" y="62" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="bold">২</text>
                <text x="240" y="62" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="bold">৩</text>
              </svg>
            ) : scene.visual === "question" ? (
              <p className="flex h-24 w-24 items-center justify-center rounded-full bg-white/15 text-6xl font-bold">?</p>
            ) : scene.visual === "recap" ? (
              <p className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-400/25"><Check size={52} /></p>
            ) : (
              <p className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/15"><Sparkles size={48} /></p>
            )}
          </div>
          <p className="mt-5 whitespace-pre-line text-lg leading-relaxed">{scene.body}</p>
        </div>
        <button type="button" aria-label={playing ? "থামান" : "চালান"}
          onClick={() => {
            if (!playing && index === scenes.length - 1 && progress >= 100) { setIndex(0); setProgress(0); }
            setPlaying(!playing);
          }}
          className="absolute inset-0 z-10 flex items-center justify-center">
          {!playing && (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-red-600/95 shadow-2xl">
              <Play size={36} className="ml-1 fill-white" />
            </span>
          )}
        </button>
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 to-transparent px-4 pb-4 pt-10">
          <input type="range" aria-label="ভিডিওর অবস্থান" min={0} max={100} value={Math.round(overall)}
            onChange={(e) => {
              const pct = Number(e.target.value);
              const target = Math.min(scenes.length - 1, Math.floor((pct / 100) * scenes.length));
              setIndex(target); setProgress(0);
            }}
            className="w-full accent-red-500" />
          <div className="mt-1 flex items-center gap-2">
            <button type="button" aria-label={playing ? "থামান" : "চালান"} onClick={() => setPlaying(!playing)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
              {playing ? <Pause size={20} className="fill-white" /> : <Play size={20} className="ml-0.5 fill-white" />}
            </button>
            <button type="button" aria-label="আগের স্লাইড" disabled={index === 0}
              onClick={() => { setIndex(Math.max(0, index - 1)); setProgress(0); }}
              className="rounded-full bg-white/15 px-3 py-2 text-sm font-bold disabled:opacity-40">আগের</button>
            <button type="button" aria-label="পরের স্লাইড" disabled={index >= scenes.length - 1}
              onClick={() => { setIndex(Math.min(scenes.length - 1, index + 1)); setProgress(0); }}
              className="rounded-full bg-white/15 px-3 py-2 text-sm font-bold disabled:opacity-40">পরের</button>
            <button type="button" aria-label={narration ? "বাংলা ধারাভাষ্য বন্ধ করুন" : "বাংলা ধারাভাষ্য চালু করুন"}
              aria-pressed={narration} onClick={() => setNarration(!narration)}
              className="ml-auto flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-2 text-sm font-bold">
              {narration ? <Volume2 size={17} /> : <VolumeX size={17} />} ধারাভাষ্য
            </button>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-sm text-[var(--dim)]">
        {"speechSynthesis" in window ? "ধারাভাষ্য আপনার ডিভাইসের বাংলা কণ্ঠে চলবে (থাকলে)।" : "এই ডিভাইসে ধারাভাষ্য (speech) নেই — লেখা পড়ে এগোন।"}
      </p>
    </div>
  );
}

// ---- Noor AI: chat + canvas + gallery ----
interface AiMetaQuestion {
  id: number; text: string; options: string[]; correctIndex: number;
  correctText: string; explanation: string; subject: string; chapter: string; topic: string;
}
function metaQuestions(meta: Record<string, unknown>): AiMetaQuestion[] {
  const raw = meta.questions;
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return {
      id: Number(o.id ?? 0), text: String(o.text ?? ""),
      options: Array.isArray(o.options) ? o.options.map(String) : [],
      correctIndex: Number(o.correctIndex ?? 0), correctText: String(o.correctText ?? ""),
      explanation: String(o.explanation ?? ""), subject: String(o.subject ?? ""),
      chapter: String(o.chapter ?? ""), topic: String(o.topic ?? ""),
    };
  }).filter((q) => q.text);
}

export function AiPage({ token, go, goPractice, onLaunched, searchQuery = "" }: {
  token: string; go: Go;
  goPractice: (f: Record<string, string>, title?: string) => void;
  onLaunched: (attemptId: number, note: string) => void;
  searchQuery?: string;
}) {
  const home = useQuery({
    queryKey: ["aiHome", token],
    queryFn: () => api.aiHome({ token, dayKey: todayKey() }),
  });
  return (
    <div className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)]">
          <Sparkles size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold leading-tight">Noor AI চ্যাট</h2>
          <p className="text-sm text-[var(--dim)]">
            অ্যাপের ভেতরের টিউটর — প্রশ্নব্যাংক, আপনার ভুল আর রিপোর্ট দেখে উত্তর দেয়।
          </p>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-sm font-bold text-emerald-300" role="status">
          AI টিউটর
        </span>
      </div>
      <div className="mt-4">
        {searchQuery && (
          <p role="status" className="mb-3 rounded-xl bg-[var(--accent)]/10 px-4 py-2.5 text-sm font-semibold">
            উপরের সার্চ থেকে “{searchQuery}” চ্যাটের লেখার ঘরে বসানো হয়েছে — পাঠাতে ➤ চাপুন।
          </p>
        )}
        <AiChat token={token} go={go} goPractice={goPractice} onLaunched={onLaunched}
          subjects={home.data?.subjects ?? []} searchQuery={searchQuery} />
      </div>
    </div>
  );
}

function AiChat({ token, go, goPractice, onLaunched, subjects, searchQuery = "" }: {
  token: string; go: Go;
  goPractice: (f: Record<string, string>, title?: string) => void;
  onLaunched: (attemptId: number, note: string) => void;
  subjects: string[];
  searchQuery?: string;
}) {
  const queryClient = useQueryClient();
  const [threadId, setThreadId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  useEffect(() => { if (searchQuery) setInput(searchQuery); }, [searchQuery]);
  const [image, setImage] = useState<{ dataBase64: string; mimeType: string; preview: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const home = useQuery({
    queryKey: ["aiHome", token],
    queryFn: () => api.aiHome({ token, dayKey: todayKey() }),
  });
  const thread = useQuery({
    queryKey: ["aiThread", token, threadId],
    queryFn: () => api.aiThread({ token, threadId: threadId ?? 0 }),
    enabled: threadId != null,
  });
  const ask = useMutation({
    mutationFn: (text: string) => api.aiAsk({
      token, threadId, text,
      image: image ? { dataBase64: image.dataBase64, mimeType: image.mimeType } : null,
      dayKey: todayKey(),
    }),
    onSuccess: (r) => {
      setThreadId(r.threadId);
      setInput("");
      setImage(null);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["aiHome"] });
      queryClient.invalidateQueries({ queryKey: ["aiThread"] });
      queryClient.invalidateQueries({ queryKey: ["myProfile"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteThread = useMutation({
    mutationFn: (id: number) => api.aiDeleteThread({ token, threadId: id }),
    onSuccess: (_r, id) => {
      if (threadId === id) setThreadId(null);
      queryClient.invalidateQueries({ queryKey: ["aiHome"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const startExam = useMutation({
    mutationFn: (exam: { title: string; subject: string; chapter: string; topic: string; source: string; count: number; minutes: number; negativeMark: number }) =>
      api.startMockExam({
        token, title: exam.title,
        subjects: exam.subject ? [exam.subject] : [],
        chapters: exam.chapter ? [exam.chapter] : [],
        topics: exam.topic ? [exam.topic] : [],
        sources: exam.source ? [exam.source] : [],
        exerciseType: "", qtype: "mcq", count: exam.count, minutes: exam.minutes,
        negativeMark: exam.negativeMark, includeMistakes: false, feedback: "end", dayKey: todayKey(),
      }),
    onSuccess: (r) => onLaunched(r.attemptId, r.note),
    onError: (e) => setError(errMsg(e)),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread.data?.messages.length, ask.isPending]);

  const chips: { label: string; text: string }[] = [
    { label: "পরীক্ষা বানাও", text: subjects[0] ? `${subjects[0]} পরীক্ষা বানাও` : "পরীক্ষা বানাও" },
    { label: "প্রশ্ন খুঁজো", text: "জীববিজ্ঞান কোষের প্রশ্ন খুঁজো" },
    { label: "পরামর্শ দাও", text: "আমাকে পড়ার পরামর্শ দাও" },
    { label: "আমার প্রগ্রেস", text: "আমার প্রগ্রেস দেখাও" },
    { label: "ছবি দাও", text: "" },
  ];
  const messages = thread.data?.messages ?? [];
  const threads = (home.data?.threads ?? [])
    .filter((t) => !historySearch || t.title.toLowerCase().includes(historySearch.toLowerCase()));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!input.trim() && !image) { setError("প্রশ্ন লিখুন বা ছবি যোগ করুন।"); return; }
    setError("");
    ask.mutate(input.trim());
  };

  return (
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <button type="button" onClick={() => { setThreadId(null); setInput(""); setImage(null); }}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]">
          <Plus size={18} /> নতুন চ্যাট
        </button>
        <button type="button" aria-expanded={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}
          className="mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--surface2)] px-4 py-2.5 font-bold lg:hidden">
          চ্যাট ইতিহাস ({bn(threads.length)}) <ChevronDown size={18} />
        </button>
        <div className={`${historyOpen ? "block" : "hidden"} lg:block`}>
          <div className="relative mt-3">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" aria-hidden />
            <input aria-label="চ্যাট খুঁজুন" placeholder="চ্যাট খুঁজুন…" value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-10 pr-3 outline-none focus:border-[var(--accent)]" />
          </div>
          <ul className="mt-3 max-h-[420px] space-y-1.5 overflow-y-auto">
            {threads.length === 0 && <li className="px-2 py-3 text-sm text-[var(--dim)]">কোনো চ্যাট নেই। নিচে প্রশ্ন লিখে শুরু করুন।</li>}
            {threads.map((t) => (
              <li key={t.id} className={`flex items-center gap-1 rounded-xl px-2 py-1 ${threadId === t.id ? "bg-[var(--surface2)]" : ""}`}>
                <button type="button" onClick={() => { setThreadId(t.id); setHistoryOpen(false); }}
                  aria-label={`চ্যাট খুলুন: ${t.title}`} className="min-w-0 flex-1 px-2 py-1.5 text-left">
                  <span className="block truncate font-semibold">{t.title}</span>
                  <span className="block text-xs text-[var(--dim)]">{bn(t.messageCount)}টি বার্তা · {timeAgo(t.updatedAt)}</span>
                </button>
                <button type="button" aria-label={`চ্যাট মুছুন: ${t.title}`} onClick={() => deleteThread.mutate(t.id)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] hover:text-red-300">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        {messages.length === 0 && !ask.isPending && (
          <div className="py-4 text-center">
            <Sparkles size={40} className="mx-auto text-[var(--accent)]" aria-hidden />
            <h3 className="mt-3 text-xl font-bold">কী সাহায্য লাগবে?</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
              প্রশ্ন লিখলে প্রশ্নব্যাংক থেকে উত্তর-ব্যাখ্যাসহ একই ধরনের প্রশ্ন দেব। পরীক্ষা বানাতে, দুর্বল অধ্যায়ের
              পরামর্শ পেতে বা প্রগ্রেস দেখতেও বলতে পারেন। যত খুশি জিজ্ঞেস করুন।
            </p>
          </div>
        )}
        <div className="space-y-4" aria-live="polite">
          {messages.map((m) => {
            const questions = m.role === "assistant" ? metaQuestions(m.meta) : [];
            const exam = m.role === "assistant" && m.meta.exam && typeof m.meta.exam === "object"
              ? m.meta.exam as Record<string, unknown> : null;
            const practice = m.role === "assistant" && m.meta.practice && typeof m.meta.practice === "object"
              ? m.meta.practice as Record<string, unknown> : null;
            return (
              <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[85%] ${
                  m.role === "user" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                  {m.imageUrl && (
                    <img src={m.imageUrl} alt="আপনার পাঠানো ছবি" className="mb-2 max-h-64 w-full rounded-xl object-contain" />
                  )}
                  <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                  {questions.length > 1 && (
                    <div className="mt-3 space-y-2">
                      {questions.slice(1).map((q) => (
                        <div key={q.id} className="rounded-xl bg-[var(--surface)] p-3">
                          <p className="font-semibold">{q.text}</p>
                          <p className="mt-1 font-semibold text-green-300">
                            সঠিক উত্তর: {LETTERS[q.correctIndex] ?? ""}. {q.correctText}
                          </p>
                          {q.explanation && <p className="mt-1 text-sm text-[var(--dim)]">{q.explanation}</p>}
                          <p className="mt-1 text-xs text-[var(--dim)]">{q.subject}{q.chapter ? ` · ${q.chapter}` : ""}{q.topic ? ` · ${q.topic}` : ""}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {exam && Number(exam.poolSize ?? 0) > 0 && (
                      <button type="button" disabled={startExam.isPending}
                        onClick={() => startExam.mutate({
                          title: String(exam.title ?? "Noor AI পরীক্ষা"),
                          subject: String(exam.subject ?? ""), chapter: String(exam.chapter ?? ""),
                          topic: String(exam.topic ?? ""), source: String(exam.source ?? ""),
                          count: Number(exam.count ?? 20), minutes: Number(exam.minutes ?? 20),
                          negativeMark: Number(exam.negativeMark ?? 0.25),
                        })}
                        className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50">
                        {startExam.isPending ? "তৈরি হচ্ছে…" : "পরীক্ষা শুরু করুন"}
                      </button>
                    )}
                    {practice && (String(practice.subject ?? "") || String(practice.chapter ?? "")) && (
                      <button type="button"
                        onClick={() => goPractice(
                          { subject: String(practice.subject ?? ""), chapter: String(practice.chapter ?? "") },
                          `প্র্যাকটিস — ${String(practice.subject ?? "")}${practice.chapter ? ` · ${String(practice.chapter)}` : ""}`,
                        )}
                        className="rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
                        এই অধ্যায় প্র্যাকটিস করুন
                      </button>
                    )}
                    {m.meta.progress != null && (
                      <button type="button" onClick={() => go("progress")}
                        className="rounded-full border border-[var(--border)] px-5 py-2 font-bold">রিপোর্ট কার্ড দেখুন</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {ask.isPending && (
            <p className="flex items-center gap-2 text-[var(--dim)]" role="status">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" aria-hidden />
              Noor AI ভাবছে…
            </p>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="mt-5 flex flex-wrap gap-2" aria-label="সাজেশন">
          {chips.map((chip) => (
            <button key={chip.label} type="button"
              onClick={() => {
                if (chip.label === "ছবি দাও") { fileRef.current?.click(); return; }
                setError("");
                ask.mutate(chip.text);
              }}
              disabled={ask.isPending}
              className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent)] disabled:opacity-50">
              {chip.label}
            </button>
          ))}
        </div>
        {image && (
          <div className="relative mt-3 inline-block">
            <img src={image.preview} alt="যোগ করা ছবির প্রিভিউ" className="max-h-36 rounded-xl object-contain" />
            <button type="button" aria-label="ছবি সরান" onClick={() => setImage(null)}
              className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white">
              <X size={16} />
            </button>
          </div>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
        <form onSubmit={submit} className="mt-3 flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            aria-label="ছবি যোগ করুন"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void fileToBase64(file).then((r) => {
                setImage({ dataBase64: r.dataBase64, mimeType: r.mimeType, preview: URL.createObjectURL(file) });
              }).catch(() => setError("ছবি পড়া যায়নি। JPG/PNG/WebP ছবি দিন।"));
              e.target.value = "";
            }} />
          <button type="button" aria-label="ছবি যোগ করুন" onClick={() => fileRef.current?.click()}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
            <Paperclip size={20} />
          </button>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Noor AI-কে লিখুন</span>
            <textarea {...FIELDS.aiAsk.text} rows={2} value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="যেমন: কোষের পাওয়ার হাউস কোনটি? / পদার্থবিজ্ঞানের পরীক্ষা বানাও"
              className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 outline-none focus:border-[var(--accent)]" />
          </label>
          <button type="submit" disabled={ask.isPending} aria-label="পাঠান"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] disabled:opacity-50">
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}

export function CanvasCreate({ token, subjects, canvasCost, goGallery }: {
  token: string; subjects: string[]; canvasCost: number; goGallery: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ id: number; title: string; subject: string; scenes: CanvasScene[]; published: boolean } | null>(null);
  const create = useMutation({
    mutationFn: () => api.canvasCreate({ token, title: title.trim(), subject, text: text.trim(), dayKey: todayKey() }),
    onSuccess: (r) => {
      setCreated(r.video);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["aiHome"] });
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
      queryClient.invalidateQueries({ queryKey: ["myProfile"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const publish = useMutation({
    mutationFn: (published: boolean) => api.canvasPublish({ token, id: created?.id ?? 0, published }),
    onSuccess: (r) => {
      setCreated((c) => (c ? { ...c, published: r.published } : c));
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="mt-4 grid items-start gap-5 lg:grid-cols-2">
      <Card>
        <h3 className="flex items-center gap-2 text-lg font-bold"><Clapperboard size={22} className="text-[var(--accent)]" /> AI ক্যানভাস — টপিক থেকে অ্যানিমেটেড লেসন ভিডিও</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          টপিক লিখুন, বিষয় বেছে নিন — প্রশ্নব্যাংকের ব্যাখ্যা দিয়ে স্লাইড-সিন ভিডিও তৈরি হবে, বাংলা ধারাভাষ্যসহ।
          নিজের নোটের লেখা বসালে সেই লেখা দিয়েই স্লাইড হবে। খরচ {bn(canvasCost)} ক্রেডিট।
        </p>
        <form className="mt-4 space-y-3" onSubmit={(ev) => {
          ev.preventDefault();
          if (title.trim().length < 2) { setError("টপিক/শিরোনাম লিখুন।"); return; }
          setError("");
          create.mutate();
        }}>
          <div>
            <label htmlFor="canvas-title" className={labelCls}>টপিক / শিরোনাম *</label>
            <input {...FIELDS.canvasCreate.title} id="canvas-title" className={inputCls}
              placeholder="যেমন: কোষ বিভাজন" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label htmlFor="canvas-subject" className={labelCls}>বিষয়</label>
            <select id="canvas-subject" aria-label="বিষয়" className={inputCls} value={subject}
              onChange={(e) => setSubject(e.target.value)}>
              <option value="">বিষয় বেছে নিন (ঐচ্ছিক)</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="canvas-text" className={labelCls}>নিজের লেখা / নোট (ঐচ্ছিক)</label>
            <textarea {...FIELDS.canvasCreate.text} id="canvas-text" rows={5} className={inputCls}
              placeholder="এখানে নিজের নোট লিখলে তা দিয়েই স্লাইড তৈরি হবে। খালি রাখলে প্রশ্নব্যাংকের ব্যাখ্যা ব্যবহার হবে।"
              value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
          <button type="submit" disabled={create.isPending}
            className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
            <Sparkles size={19} /> {create.isPending ? "ভিডিও তৈরি হচ্ছে…" : "ভিডিও বানান"}
          </button>
        </form>
      </Card>
      <div>
        {created ? (
          <>
            <CanvasPlayer title={created.title} subject={created.subject} scenes={created.scenes} />
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" disabled={publish.isPending}
                onClick={() => publish.mutate(!created.published)}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                {created.published ? "গ্যালারি থেকে সরান (আনপাবলিশ)" : "কমিউনিটি গ্যালারিতে প্রকাশ করুন"}
              </button>
              <button type="button" onClick={goGallery}
                className="rounded-full border border-[var(--border)] px-6 py-2.5 font-bold">গ্যালারি দেখুন</button>
            </div>
            <p className="mt-2 text-center text-sm text-[var(--dim)]" role="status">
              ভিডিওটি “আমার ভিডিও”-তে সেভ হয়েছে{created.published ? " এবং কমিউনিটিতে প্রকাশিত" : ""}।
            </p>
          </>
        ) : (
          <Card className="text-center">
            <Clapperboard size={44} className="mx-auto text-[var(--dim)]" aria-hidden />
            <p className="mt-3 font-bold">ভিডিও তৈরি হলে এখানে চলবে</p>
            <p className="mt-1 text-sm text-[var(--dim)]">পোর্ট্রেট স্লাইড ভিডিও — প্লে/পজ, সিন ধরে এগোনো-পেছোনো আর বাংলা ধারাভাষ্য থাকবে।</p>
            <button type="button" onClick={goGallery}
              className="mt-4 rounded-full border border-[var(--accent)] px-6 py-2.5 font-bold text-[var(--accent)]">
              ভিডিও গ্যালারি দেখুন
            </button>
          </Card>
        )}
      </div>
    </div>
  );
}

export function CanvasGallery({ token, goCreate }: { token: string; goCreate: () => void }) {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<"community" | "mine">("community");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const gallery = useQuery({
    queryKey: ["canvasGallery", token, scope, search, subject],
    queryFn: () => api.canvasGallery({ token, scope, search, subject }),
  });
  const open = useQuery({
    queryKey: ["canvasOpen", token, openId],
    queryFn: () => api.canvasOpen({ token, id: openId ?? 0 }),
    enabled: openId != null,
  });
  const like = useMutation({
    mutationFn: (id: number) => api.canvasLike({ token, id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["canvasGallery"] }),
    onError: (e) => setError(errMsg(e)),
  });
  const addComment = useMutation({
    mutationFn: () => api.canvasComment({ token, id: openId ?? 0, body: comment.trim() }),
    onSuccess: () => {
      setComment("");
      queryClient.invalidateQueries({ queryKey: ["canvasOpen"] });
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const publish = useMutation({
    mutationFn: (vars: { id: number; published: boolean }) => api.canvasPublish({ token, ...vars }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
      queryClient.invalidateQueries({ queryKey: ["canvasOpen"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.canvasDelete({ token, id }),
    onSuccess: () => {
      setOpenId(null);
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const videos = gallery.data?.videos ?? [];

  if (openId != null && open.data) {
    const v = open.data.video;
    return (
      <div className="mt-4">
        <button type="button" onClick={() => setOpenId(null)}
          className="mb-4 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2 font-bold">← গ্যালারিতে ফিরুন</button>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <CanvasPlayer title={v.title} subject={v.subject} scenes={v.scenes} />
          <div>
            <h3 className="text-2xl font-bold">{v.title}</h3>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {v.subject ? `${v.subject} · ` : ""}{v.creatorName} · {bn(v.views)} বার দেখা · {bn(v.scenes.length)}টি স্লাইড
              {v.published ? " · প্রকাশিত" : " · শুধু আপনার কাছে"}
            </p>
            {v.mine && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={publish.isPending}
                  onClick={() => publish.mutate({ id: v.id, published: !v.published })}
                  className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  {v.published ? "আনপাবলিশ করুন" : "প্রকাশ করুন"}
                </button>
                <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(v.id)}
                  className="rounded-full border border-red-500/60 px-5 py-2 font-bold text-red-300 disabled:opacity-50">
                  ভিডিও মুছুন
                </button>
              </div>
            )}
            <Card className="mt-4">
              <h4 className="font-bold">মন্তব্য ({bn(open.data.comments.length)})</h4>
              <ul className="mt-3 space-y-3">
                {open.data.comments.length === 0 && <li className="text-sm text-[var(--dim)]">প্রথম মন্তব্যটি করুন।</li>}
                {open.data.comments.map((c) => (
                  <li key={c.id} className="rounded-xl bg-[var(--surface2)] p-3">
                    <p className="font-bold">{c.name} <span className="text-xs font-normal text-[var(--dim)]">· {timeAgo(c.createdAt)}</span></p>
                    <p className="mt-0.5">{c.body}</p>
                  </li>
                ))}
              </ul>
              <form className="mt-3 flex gap-2" onSubmit={(ev) => {
                ev.preventDefault();
                if (!comment.trim()) { setError("মন্তব্য লিখুন।"); return; }
                setError("");
                addComment.mutate();
              }}>
                <input {...FIELDS.canvasComment.body} aria-label="মন্তব্য লিখুন" className={inputCls}
                  placeholder="মন্তব্য লিখুন…" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button type="submit" disabled={addComment.isPending}
                  className="shrink-0 rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)] disabled:opacity-50">পাঠান</button>
              </form>
              {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-300">{error}</p>}
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1" role="tablist" aria-label="গ্যালারি ধরন">
          {([["community", "কমিউনিটি"], ["mine", "আমার ভিডিও"]] as const).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={scope === key} onClick={() => setScope(key)}
              className={`rounded-full px-5 py-2 font-bold ${scope === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={goCreate}
          className="flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 font-bold text-white">
          <Plus size={18} /> নতুন ভিডিও বানান
        </button>
        <div className="relative min-w-[200px] flex-1">
          <Search size={19} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" aria-hidden />
          <input {...FIELDS.canvasGallery.search} aria-label="ভিডিও খুঁজুন" placeholder="ভিডিও খুঁজুন…" value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-11 pr-4 outline-none focus:border-[var(--accent)]" />
        </div>
        <select aria-label="বিষয় দিয়ে ছাঁকুন" value={subject} onChange={(e) => setSubject(e.target.value)}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-semibold">
          <option value="">সব বিষয়</option>
          {(gallery.data?.subjects ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="mt-3 font-semibold text-red-300">{error}</p>}
      {gallery.isPending ? <p className="py-12 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
        : videos.length === 0 ? (
          <Card className="mt-4 text-center">
            <Clapperboard size={40} className="mx-auto text-[var(--dim)]" aria-hidden />
            <p className="mt-3 font-bold">{scope === "mine" ? "আপনার কোনো ভিডিও নেই" : "এখনো কোনো কমিউনিটি ভিডিও নেই"}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">AI ক্যানভাসে টপিক লিখে প্রথম ভিডিওটি বানান, তারপর প্রকাশ করুন।</p>
            <button type="button" onClick={goCreate}
              className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">ভিডিও বানান</button>
          </Card>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {videos.map((v) => (
              <article key={v.id} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                <button type="button" onClick={() => setOpenId(v.id)} aria-label={`ভিডিও দেখুন: ${v.title}`}
                  className="relative block aspect-[9/13] w-full text-left text-white"
                  style={{ background: SCENE_BG[v.id % 3 === 0 ? "diagram" : v.id % 3 === 1 ? "points" : "recap"] }}>
                  <span className="absolute inset-0 flex flex-col justify-between p-3.5">
                    <span className="flex items-center justify-between text-xs font-bold">
                      <span className="rounded-full bg-black/45 px-2.5 py-1">{v.subject || "AI ক্যানভাস"}</span>
                      <span className="rounded-full bg-black/45 px-2.5 py-1">{bn(v.sceneCount)} স্লাইড</span>
                    </span>
                    <span>
                      <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-600/95">
                        <Play size={22} className="ml-0.5 fill-white" />
                      </span>
                      <span className="line-clamp-3 text-lg font-bold leading-snug">{v.title}</span>
                    </span>
                  </span>
                </button>
                <div className="p-3">
                  <p className="truncate text-sm font-semibold">{v.creatorName}{v.mine ? " (আপনি)" : ""}</p>
                  <p className="text-xs text-[var(--dim)]">{bn(v.views)} বার দেখা · {timeAgo(v.createdAt)}{v.mine && !v.published ? " · অপ্রকাশিত" : ""}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" aria-label={v.likedByMe ? "লাইক সরান" : "লাইক করুন"} aria-pressed={v.likedByMe}
                      onClick={() => like.mutate(v.id)}
                      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold ${v.likedByMe ? "bg-red-500/15 text-red-300" : "bg-[var(--surface2)]"}`}>
                      <Heart size={16} className={v.likedByMe ? "fill-red-400 text-red-400" : ""} /> {bn(v.likes)}
                    </button>
                    <button type="button" aria-label={`মন্তব্য দেখুন: ${v.title}`} onClick={() => setOpenId(v.id)}
                      className="flex items-center gap-1 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-sm font-bold">
                      <MessageCircle size={16} /> {bn(v.comments)}
                    </button>
                    {v.mine && (
                      <button type="button" disabled={publish.isPending}
                        onClick={() => publish.mutate({ id: v.id, published: !v.published })}
                        className="ml-auto rounded-full border border-[var(--accent)] px-3 py-1.5 text-sm font-bold text-[var(--accent)] disabled:opacity-50">
                        {v.published ? "আনপাবলিশ" : "প্রকাশ"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}

// ---- Feature overview page ----
const FREE_FEATURES: [string, string][] = [
  ["আনলিমিটেড ব্যাখ্যা", "প্রতিটা প্রশ্নের ব্যাখ্যা ও ব্যাখ্যা ভিডিও আনলিমিটেড দেখা যাবে।"],
  ["সব ভিডিও ক্লাস", "বিষয়ভিত্তিক চ্যানেলের সব ক্লাস সবার জন্য খোলা — কোনো লক নেই।"],
  ["Noor AI চ্যাট", "AI টিউটরকে যত খুশি প্রশ্ন করুন — ক্রেডিট বা খরচ নেই।"],
  ["সব পরীক্ষা ও মডেল টেস্ট", "সব গ্রুপের মডেল টেস্ট, মক, কুইক প্র্যাকটিস ও বিশেষ সেটে পূর্ণ অ্যাক্সেস।"],
  ["বন্ধু, ব্যাটল ও লিগ", "প্রতিযোগিতা, XP, স্ট্রিক আর ব্যাজ নিয়ে বন্ধুদের সঙ্গে এগিয়ে যান।"],
];
export function PremiumPage({ token, go }: { token: string; go: Go }) {
  void token;
  const [open, setOpen] = useState(0);
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="rounded-3xl border border-emerald-500/40 bg-[var(--surface)] p-6 text-center sm:p-10">
        <p className="flex items-center justify-center gap-2 font-bold text-emerald-300">
          <Sparkles size={24} /> নূর এডুকেশন
        </p>
        <h2 className="mt-3 text-3xl font-bold">পড়াশোনার সবকিছু এক জায়গায়</h2>
        <p className="mx-auto mt-3 max-w-xl text-lg leading-relaxed text-[var(--dim)]">
          ভিডিও ক্লাস, প্রশ্নব্যাংক, সব পরীক্ষা, Noor AI চ্যাট, ডিসকাশন আর
          প্রতিযোগিতা — পড়াশোনার সবকিছু এক প্ল্যাটফর্মে।
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => go("dashboard")}
            className="rounded-full bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">
            ভিডিও দেখা শুরু করুন
          </button>
          <button type="button" onClick={() => go("qbank")}
            className="rounded-full bg-[var(--surface2)] px-6 py-3 font-bold">
            প্রশ্ন প্র্যাকটিস করুন
          </button>
        </div>
      </div>
      <Card className="mt-5">
        <h3 className="text-lg font-bold">যা যা পাবেন</h3>
        <div className="mt-3 divide-y divide-[var(--border)]">
          {FREE_FEATURES.map(([title, body], i) => (
            <div key={title}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}
                className="flex w-full items-center justify-between gap-3 py-3.5 text-left font-bold">
                {title}
                <ChevronDown size={20} className={open === i ? "rotate-180 transition" : "transition"} />
              </button>
              {open === i && <p className="pb-4 leading-relaxed text-[var(--dim)]">{body}</p>}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}


const AVATAR_OPTIONS: { key: string; label: string; choices: [string, string][] }[] = [
  { key: "body", label: "শরীর", choices: [["slim", "চিকন"], ["regular", "সাধারণ"], ["broad", "চওড়া"]] },
  { key: "face", label: "মুখ", choices: [["round", "গোল"], ["long", "লম্বা"], ["square", "চৌকো"]] },
  { key: "eyes", label: "চোখ", choices: [["normal", "সাধারণ"], ["happy", "হাসি"], ["wink", "চোখ টিপ"], ["star", "তারা"]] },
  { key: "brows", label: "ভ্রু", choices: [["normal", "সাধারণ"], ["thick", "ঘন"], ["arched", "বাঁকা"], ["none", "নেই"]] },
  { key: "nose", label: "নাক", choices: [["small", "ছোট"], ["round", "গোল"], ["pointed", "খাড়া"]] },
  { key: "lips", label: "ঠোঁট", choices: [["smile", "হাসি"], ["grin", "দাঁত দেখানো হাসি"], ["flat", "সোজা"], ["open", "খোলা"]] },
  { key: "hairStyle", label: "চুল", choices: [["short", "ছোট"], ["long", "লম্বা"], ["bun", "খোঁপা"], ["curly", "কোঁকড়া"], ["spiky", "খাড়া"], ["hijab", "হিজাব"]] },
  { key: "glasses", label: "চশমা", choices: [["none", "নেই"], ["round", "গোল"], ["square", "চৌকো"], ["sunglasses", "সানগ্লাস"]] },
  { key: "shirt", label: "জামা", choices: [["tee", "টি-শার্ট"], ["shirt", "শার্ট"], ["hoodie", "হুডি"], ["jersey", "জার্সি"]] },
  { key: "hat", label: "টুপি", choices: [["none", "নেই"], ["cap", "ক্যাপ"], ["crown", "মুকুট"], ["graduation", "সমাবর্তন টুপি"], ["flower", "ফুল"]] },
  { key: "accessory", label: "অ্যাক্সেসরি", choices: [["none", "নেই"], ["earring", "কানের দুল"], ["necklace", "হার"], ["headphone", "হেডফোন"], ["bowtie", "বো টাই"]] },
  { key: "pet", label: "পোষা প্রাণী", choices: [["none", "নেই"], ["cat", "বিড়াল"], ["dog", "কুকুর"], ["bird", "পাখি"], ["rabbit", "খরগোশ"]] },
];
const AVATAR_COLORS: { key: string; label: string; colors: string[] }[] = [
  { key: "skin", label: "গায়ের রঙ", colors: ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"] },
  { key: "hairColor", label: "চুল / হিজাবের রঙ", colors: ["#1f2937", "#4b2e2e", "#7c4a21", "#b45309", "#6d28d9", "#0f766e", "#be185d", "#e5e7eb"] },
  { key: "shirtColor", label: "জামার রঙ", colors: ["#22c55e", "#2563eb", "#dc2626", "#f59e0b", "#7c3aed", "#ec4899", "#0f766e", "#111827"] },
  { key: "background", label: "পেছনের রঙ", colors: ["#14532d", "#0a1628", "#1e3a8a", "#6d28d9", "#9d174d", "#b45309", "#0f766e", "#374151"] },
];

export function AvatarEditor({ token, initial }: { token: string; initial: Record<string, string> }) {
  const queryClient = useQueryClient();
  const [avatar, setAvatar] = useState<Record<string, string>>({ ...AVATAR_DEFAULT, ...initial });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api.saveAvatar({ token, avatar }),
    onSuccess: () => {
      setNotice("অ্যাভাটার সেভ হয়েছে — প্রোফাইল, ডিসকাশন আর মেনুতে এটাই দেখা যাবে।");
      setError("");
      queryClient.invalidateQueries();
    },
    onError: (e) => setError(errMsg(e)),
  });
  const randomize = () => {
    const next = { ...avatar };
    for (const group of AVATAR_OPTIONS) {
      const pick = group.choices[Math.floor(Math.random() * group.choices.length)];
      if (pick) next[group.key] = pick[0];
    }
    for (const group of AVATAR_COLORS) {
      const pick = group.colors[Math.floor(Math.random() * group.colors.length)];
      if (pick) next[group.key] = pick;
    }
    setAvatar(next);
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <AvatarView avatar={avatar} size={150} />
        <div>
          <h3 className="text-lg font-bold">আমার অ্যাভাটার</h3>
          <p className="mt-1 max-w-sm text-sm text-[var(--dim)]">
            শরীর, মুখ, চোখ, ভ্রু, নাক, ঠোঁট, চুল, চশমা, জামা, টুপি, অ্যাক্সেসরি, পোষা প্রাণী আর রঙ বেছে নিজের মতো বানান।
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={randomize}
              className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold">এলোমেলো বানান</button>
            <button type="button" disabled={save.isPending} onClick={() => save.mutate()}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
              {save.isPending ? "সেভ হচ্ছে…" : "অ্যাভাটার সেভ করুন"}
            </button>
          </div>
          {notice && <p role="status" className="mt-2 font-semibold text-emerald-300">{notice}</p>}
          {error && <p role="alert" className="mt-2 font-semibold text-red-300">{error}</p>}
        </div>
      </div>
      <div className="mt-5 space-y-4">
        {AVATAR_OPTIONS.map((group) => (
          <fieldset key={group.key}>
            <legend className="mb-1.5 font-bold">{group.label}</legend>
            <div className="flex flex-wrap gap-1.5">
              {group.choices.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={avatar[group.key] === value}
                  onClick={() => setAvatar({ ...avatar, [group.key]: value })}
                  className={`rounded-full px-4 py-2 text-sm font-bold ${avatar[group.key] === value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        {AVATAR_COLORS.map((group) => (
          <fieldset key={group.key}>
            <legend className="mb-1.5 font-bold">{group.label}</legend>
            <div className="flex flex-wrap gap-2">
              {group.colors.map((color) => (
                <button key={color} type="button" aria-label={`${group.label} ${color}`}
                  aria-pressed={avatar[group.key] === color}
                  onClick={() => setAvatar({ ...avatar, [group.key]: color })}
                  className={`h-10 w-10 rounded-full border-2 ${avatar[group.key] === color ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40" : "border-[var(--border)]"}`}
                  style={{ background: color }} />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

type SettingsSection =
  | "personal" | "academic" | "linking" | "password"
  | "app" | "notifications" | "reports" | "support" | "blog" | "legal"
  | "account" | "delete";
export function SettingsPage({ token, user, go, onLogout, theme, setTheme, openLegal }: {
  token: string;
  user: { name: string; identifier: string; role: string; track: string; examYear: number | null; school: string; district: string };
  go: Go; onLogout: () => void;
  theme: string; setTheme: (t: string) => void;
  openLegal: (key: string) => void;
}) {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<SettingsSection>("personal");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const profileQ = useProfile(token);
  const profile = profileQ.data?.profile;

  const [name, setName] = useState(user.name);
  const [track, setTrack] = useState(user.track);
  const [examYear, setExamYear] = useState(user.examYear ? String(user.examYear) : "");
  const [school, setSchool] = useState(user.school);
  const [district, setDistrict] = useState(user.district);
  const [extra, setExtra] = useState<{
    dob: string; gender: string; address: string; groupName: string;
    language: string; sound: boolean; whatsappNotif: boolean;
  } | null>(null);
  const extraValue = extra ?? {
    dob: profile?.dob ?? "", gender: profile?.gender ?? "", address: profile?.address ?? "",
    groupName: profile?.groupName ?? "", language: profile?.language ?? "bn",
    sound: profile?.sound ?? true, whatsappNotif: profile?.whatsappNotif ?? false,
  };
  const [currentPw, setCurrentPw] = useState("");
  const [nextPw, setNextPw] = useState("");
  const [deletePw, setDeletePw] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [linkNotice, setLinkNotice] = useState("");
  const photoRef = useRef<HTMLInputElement | null>(null);

  const notifications = useQuery({
    queryKey: ["notificationsList", token],
    queryFn: () => api.notificationsList({ token }),
    enabled: section === "notifications",
  });
  const reports = useQuery({
    queryKey: ["myReports", token],
    queryFn: () => api.myReports({ token }),
    enabled: section === "reports",
  });

  const saveBasic = useMutation({
    mutationFn: () => api.updateProfile({
      token, name: name.trim(), track: track as "SSC" | "HSC" | "Admission",
      examYear: examYear ? Number(examYear) : null,
      school: school.trim(), district: district.trim(),
    }),
    onSuccess: () => { setNotice("তথ্য সেভ হয়েছে।"); setError(""); queryClient.invalidateQueries(); },
    onError: (e) => setError(errMsg(e)),
  });
  const saveExtra = useMutation({
    mutationFn: () => api.saveProfileExtra({ token, ...extraValue }),
    onSuccess: () => { setNotice("তথ্য সেভ হয়েছে।"); setError(""); queryClient.invalidateQueries(); },
    onError: (e) => setError(errMsg(e)),
  });
  const uploadPhoto = useMutation({
    mutationFn: (vars: { dataBase64: string; mimeType: string }) => api.uploadProfilePhoto({ token, ...vars }),
    onSuccess: () => { setNotice("ছবি সেভ হয়েছে।"); setError(""); queryClient.invalidateQueries(); },
    onError: (e) => setError(errMsg(e)),
  });
  const changePw = useMutation({
    mutationFn: () => api.changePassword({ token, current: currentPw, next: nextPw }),
    onSuccess: () => { setNotice("পাসওয়ার্ড বদলে গেছে।"); setError(""); setCurrentPw(""); setNextPw(""); },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteAccount = useMutation({
    mutationFn: () => api.deleteAccount({ token, password: deletePw }),
    onSuccess: () => onLogout(),
    onError: (e) => setError(errMsg(e)),
  });
  const markSeen = useMutation({
    mutationFn: () => api.notificationsSeen({ token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notificationsList"] }),
    onError: (e) => setError(errMsg(e)),
  });

  const sections: { key: SettingsSection; label: string; icon: ReactNode }[] = [
    { key: "personal", label: "ব্যক্তিগত তথ্য", icon: <User size={18} /> },
    { key: "academic", label: "শিক্ষাগত তথ্য", icon: <GraduationCap size={18} /> },
    { key: "linking", label: "অ্যাকাউন্ট লিংক", icon: <Link2 size={18} /> },
    { key: "password", label: "পাসওয়ার্ড বদল", icon: <KeyRound size={18} /> },
    { key: "app", label: "অ্যাপ সেটিংস", icon: <Settings size={18} /> },
    { key: "notifications", label: "নোটিফিকেশন", icon: <Bell size={18} /> },
    { key: "reports", label: "রিপোর্ট করা প্রশ্ন", icon: <Flag size={18} /> },
    { key: "support", label: "সাপোর্ট", icon: <LifeBuoy size={18} /> },
    { key: "blog", label: "ব্লগ", icon: <Newspaper size={18} /> },
    { key: "legal", label: "আমাদের সম্পর্কে ও শর্ত", icon: <Info size={18} /> },
    { key: "account", label: "অ্যাকাউন্ট তথ্য", icon: <ShieldCheck size={18} /> },
    { key: "delete", label: "অ্যাকাউন্ট মুছুন", icon: <Trash2 size={18} /> },
  ];

  return (
    <div className="py-6">
      <h2 className="flex items-center gap-2 text-2xl font-bold"><Settings size={26} /> সেটিংস</h2>
      {profile && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <ProfileAvatar name={profile.name} photoUrl={profile.photoUrl} avatar={profile.avatar} size={64} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">{profile.name}
              <span className="ml-2 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">ছাত্র</span>
            </p>
            <p className="text-sm text-[var(--dim)]">{profile.identifier} · {profile.track}{profile.batchName ? ` · ব্যাচ: ${profile.batchName}` : ""}</p>
            <div className="mt-2 h-2.5 max-w-md overflow-hidden rounded-full bg-[var(--surface2)]"
              role="progressbar" aria-valuenow={profile.completionPct} aria-valuemin={0} aria-valuemax={100}
              aria-label="প্রোফাইল সম্পূর্ণতা">
              <div className="h-full bg-[var(--accent)]" style={{ width: `${profile.completionPct}%` }} />
            </div>
            <p className="mt-1 text-sm text-[var(--dim)]">প্রোফাইল {bn(profile.completionPct)}% সম্পূর্ণ — ছবি, জন্মতারিখ, ঠিকানা যোগ করলে বাড়বে।</p>
          </div>
          <button type="button" onClick={onLogout}
            className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-2.5 font-bold">
            <LogOut size={17} /> লগআউট
          </button>
        </div>
      )}
      {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="সেটিংস মেনু" className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {sections.map((s) => (
            <button key={s.key} type="button" aria-current={section === s.key ? "page" : undefined}
              onClick={() => { setSection(s.key); setNotice(""); setError(""); }}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-left font-semibold ${
                section === s.key ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)] hover:text-[var(--text)]"}`}>
              {s.icon} {s.label}
              <ChevronRight size={16} className="ml-auto hidden lg:block" aria-hidden />
            </button>
          ))}
        </nav>

        <Card className="min-w-0">
          {section === "personal" && (
            <form className="space-y-4" onSubmit={(ev) => {
              ev.preventDefault();
              if (!name.trim()) { setError("নাম লিখুন।"); return; }
              saveBasic.mutate();
              saveExtra.mutate();
            }}>
              <h3 className="text-lg font-bold">ব্যক্তিগত তথ্য</h3>
              <div className="flex flex-wrap items-center gap-4">
                <ProfileAvatar name={user.name} photoUrl={profile?.photoUrl ?? ""} avatar={profile?.avatar} size={84} />
                <div>
                  <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                    aria-label="প্রোফাইল ছবি বেছে নিন"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void fileToBase64(file).then((r) => uploadPhoto.mutate(r))
                        .catch(() => setError("ছবি পড়া যায়নি। JPG/PNG/WebP ছবি দিন।"));
                      e.target.value = "";
                    }} />
                  <button type="button" disabled={uploadPhoto.isPending} onClick={() => photoRef.current?.click()}
                    className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-2.5 font-bold disabled:opacity-50">
                    <Camera size={18} /> {uploadPhoto.isPending ? "আপলোড হচ্ছে…" : "ছবি বদলান"}
                  </button>
                  <p className="mt-1.5 text-sm text-[var(--dim)]">ছবি না দিলে নামের প্রথম অক্ষর দেখা যাবে।</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="set-name" className={labelCls}>নাম *</label>
                  <input {...FIELDS.updateProfile.name} id="set-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="set-dob" className={labelCls}>জন্মতারিখ</label>
                  <input id="set-dob" type="date" className={inputCls} value={extraValue.dob}
                    onChange={(e) => setExtra({ ...extraValue, dob: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="set-gender" className={labelCls}>লিঙ্গ</label>
                  <select id="set-gender" className={inputCls} value={extraValue.gender}
                    onChange={(e) => setExtra({ ...extraValue, gender: e.target.value })}>
                    <option value="">বেছে নিন</option>
                    <option value="ছেলে">ছেলে</option>
                    <option value="মেয়ে">মেয়ে</option>
                    <option value="অন্যান্য">অন্যান্য</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="set-district" className={labelCls}>জেলা</label>
                  <input {...FIELDS.updateProfile.district} id="set-district" className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="set-address" className={labelCls}>ঠিকানা</label>
                  <textarea {...FIELDS.saveProfileExtra.address} id="set-address" rows={2} className={inputCls} value={extraValue.address}
                    onChange={(e) => setExtra({ ...extraValue, address: e.target.value })} />
                </div>
              </div>
              <button type="submit" disabled={saveBasic.isPending || saveExtra.isPending}
                className="rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">সেভ করুন</button>
            </form>
          )}

          {section === "academic" && (
            <form className="space-y-4" onSubmit={(ev) => {
              ev.preventDefault();
              saveBasic.mutate();
              saveExtra.mutate();
            }}>
              <h3 className="text-lg font-bold">শিক্ষাগত তথ্য</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="set-track" className={labelCls}>ট্র্যাক</label>
                  <select id="set-track" className={inputCls} value={track} onChange={(e) => setTrack(e.target.value)}>
                    <option value="SSC">SSC</option>
                    <option value="HSC">HSC</option>
                    <option value="Admission">Admission (ভর্তি)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="set-group" className={labelCls}>গ্রুপ / বিভাগ</label>
                  <select id="set-group" className={inputCls} value={extraValue.groupName}
                    onChange={(e) => setExtra({ ...extraValue, groupName: e.target.value })}>
                    <option value="">বেছে নিন</option>
                    <option value="বিজ্ঞান">বিজ্ঞান</option>
                    <option value="মানবিক">মানবিক</option>
                    <option value="ব্যবসায় শিক্ষা">ব্যবসায় শিক্ষা</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="set-school" className={labelCls}>স্কুল / কলেজ</label>
                  <input {...FIELDS.updateProfile.school} id="set-school" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="set-year" className={labelCls}>পরীক্ষার সাল</label>
                  <input {...FIELDS.updateProfile.examYear} id="set-year" className={inputCls}
                    value={examYear} onChange={(e) => setExamYear(e.target.value)} />
                </div>
                <div>
                  <span className={labelCls}>ব্যাচ</span>
                  <p className="rounded-xl bg-[var(--surface2)] px-4 py-3 font-semibold">
                    {profile?.batchName || "কোনো ব্যাচে দেওয়া হয়নি — অ্যাডমিন ব্যাচে যোগ করলে এখানে দেখা যাবে।"}
                  </p>
                </div>
              </div>
              <button type="submit" disabled={saveBasic.isPending || saveExtra.isPending}
                className="rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">সেভ করুন</button>
            </form>
          )}

          {section === "linking" && (
            <div>
              <h3 className="text-lg font-bold">অ্যাকাউন্ট লিংক</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">
                এখন Gmail/ইমেইল অথবা ফোন নম্বর ও পাসওয়ার্ড দিয়ে লগইন হয়। Google দিয়ে সরাসরি
                লগইন ও OTP পরের ধাপে আসবে — চালু হলে এখান থেকে অ্যাকাউন্ট লিংক করা যাবে।
              </p>
              <div className="mt-4 space-y-2">
                {([["Facebook", "#1877f2"], ["Google", "#ea4335"]] as const).map(([label, color]) => (
                  <div key={label} className="flex items-center gap-3 rounded-2xl bg-[var(--surface2)] p-4">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full font-bold text-white" style={{ background: color }} aria-hidden>
                      {label.slice(0, 1)}
                    </span>
                    <span className="flex-1">
                      <span className="block font-bold">{label}</span>
                      <span className="text-sm text-[var(--dim)]">লিংক করা নেই</span>
                    </span>
                    <button type="button"
                      onClick={() => setLinkNotice(`${label} লিংক এখনো চালু হয়নি — পাবলিক লঞ্চে OAuth সেটআপের পর এখান থেকে লিংক করা যাবে। ততদিন Gmail/ইমেইল বা ফোন নম্বর ও পাসওয়ার্ডেই লগইন করুন।`)}
                      className="rounded-full border border-[var(--accent)] px-5 py-2 font-bold text-[var(--accent)]">
                      লিংক করুন
                    </button>
                  </div>
                ))}
              </div>
              {linkNotice && <p role="status" className="mt-3 rounded-xl bg-amber-500/10 px-4 py-3 font-semibold text-amber-300">{linkNotice}</p>}
            </div>
          )}

          {section === "password" && (
            <form className="max-w-md space-y-4" onSubmit={(ev) => {
              ev.preventDefault();
              if (nextPw.length < 4) { setError("নতুন পাসওয়ার্ড অন্তত ৪ অক্ষরের হতে হবে।"); return; }
              changePw.mutate();
            }}>
              <h3 className="text-lg font-bold">পাসওয়ার্ড বদল</h3>
              <div>
                <label htmlFor="pw-current" className={labelCls}>বর্তমান পাসওয়ার্ড</label>
                <input {...FIELDS.changePassword.current} id="pw-current" type="password" autoComplete="current-password" className={inputCls}
                  value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
              </div>
              <div>
                <label htmlFor="pw-next" className={labelCls}>নতুন পাসওয়ার্ড</label>
                <input {...FIELDS.changePassword.next} id="pw-next" type="password" autoComplete="new-password" className={inputCls}
                  value={nextPw} onChange={(e) => setNextPw(e.target.value)} />
              </div>
              <button type="submit" disabled={changePw.isPending}
                className="rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                পাসওয়ার্ড বদলান
              </button>
            </form>
          )}

          {section === "app" && (
            <div className="space-y-5">
              <h3 className="text-lg font-bold">অ্যাপ সেটিংস</h3>
              <div>
                <span className={labelCls}>থিম</span>
                <div className="flex gap-2">
                  {([["dark", "গাঢ় (ডার্ক)"], ["light", "হালকা (লাইট)"]] as const).map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}
                      className={`rounded-full px-5 py-2.5 font-bold ${theme === value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="set-language" className={labelCls}>ভাষা</label>
                <select id="set-language" className={`${inputCls} max-w-xs`} value={extraValue.language}
                  onChange={(e) => setExtra({ ...extraValue, language: e.target.value })}>
                  <option value="bn">বাংলা</option>
                  <option value="en">English (শীঘ্রই পুরো ইন্টারফেসে)</option>
                </select>
                <p className="mt-1 text-sm text-[var(--dim)]">পছন্দ সেভ থাকবে; ইন্টারফেস এখন বাংলায়।</p>
              </div>
              <label className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface2)] p-4 font-semibold">
                <span>শব্দ / ধারাভাষ্য চালু
                  <span className="block text-sm font-normal text-[var(--dim)]">AI ক্যানভাস ভিডিওতে বাংলা ধারাভাষ্য</span>
                </span>
                <input type="checkbox" checked={extraValue.sound} aria-label="শব্দ চালু"
                  onChange={(e) => setExtra({ ...extraValue, sound: e.target.checked })}
                  className="h-6 w-6 accent-emerald-500" />
              </label>
              <label className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface2)] p-4 font-semibold">
                <span>WhatsApp নোটিফিকেশন
                  <span className="block text-sm font-normal text-[var(--dim)]">রুটিন, মডেল টেস্ট ও ফলাফলের খবর WhatsApp-এ (লঞ্চে চালু হবে, পছন্দ সেভ থাকবে)</span>
                </span>
                <input type="checkbox" checked={extraValue.whatsappNotif} aria-label="WhatsApp নোটিফিকেশন"
                  onChange={(e) => setExtra({ ...extraValue, whatsappNotif: e.target.checked })}
                  className="h-6 w-6 accent-emerald-500" />
              </label>
              <button type="button" disabled={saveExtra.isPending} onClick={() => saveExtra.mutate()}
                className="rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                সেটিংস সেভ করুন
              </button>
            </div>
          )}

          {section === "notifications" && (
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="flex-1 text-lg font-bold">
                  নোটিফিকেশন{notifications.data?.unseen ? ` (${bn(notifications.data.unseen)}টি নতুন)` : ""}
                </h3>
                <button type="button" disabled={markSeen.isPending || !notifications.data?.unseen}
                  onClick={() => markSeen.mutate()}
                  className="rounded-full border border-[var(--border)] px-5 py-2 font-bold disabled:opacity-50">
                  সব পড়া হয়েছে
                </button>
              </div>
              {notifications.isPending ? <p className="mt-4 text-[var(--dim)]">লোড হচ্ছে…</p>
                : (notifications.data?.notifications ?? []).length === 0 ? (
                  <p className="mt-4 text-[var(--dim)]">কোনো নোটিফিকেশন নেই। ডিসকাশনে মন্তব্য/রিঅ্যাকশন, পেমেন্টের সিদ্ধান্ত আর উপহারের খবর এখানে আসবে।</p>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {(notifications.data?.notifications ?? []).map((n) => (
                      <li key={n.id} className={`rounded-2xl p-4 ${n.seen ? "bg-[var(--surface2)]" : "border border-[var(--accent)]/50 bg-[var(--accent)]/10"}`}>
                        <p className="font-bold">{n.title}
                          {!n.seen && <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">নতুন</span>}
                        </p>
                        {n.body && <p className="mt-0.5 text-sm text-[var(--dim)]">{n.body}</p>}
                        <p className="mt-1 text-xs text-[var(--dim)]">{timeAgo(n.createdAt)}</p>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}

          {section === "reports" && (
            <div>
              <h3 className="text-lg font-bold">রিপোর্ট করা প্রশ্ন</h3>
              {reports.isPending ? <p className="mt-4 text-[var(--dim)]">লোড হচ্ছে…</p>
                : (reports.data?.reports ?? []).length === 0 ? (
                  <p className="mt-4 text-[var(--dim)]">আপনি এখনো কোনো প্রশ্ন রিপোর্ট করেননি। প্রশ্নের পাশের ফ্ল্যাগ বাটনে রিপোর্ট করা যায়।</p>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {(reports.data?.reports ?? []).map((r) => (
                      <li key={r.id} className="rounded-2xl bg-[var(--surface2)] p-4">
                        <p className="font-semibold">{r.questionText}</p>
                        <p className="mt-1 text-sm text-[var(--dim)]">
                          কারণ: {r.reason || "—"}{r.note ? ` · আপনার লেখা: ${r.note}` : ""}
                        </p>
                        <p className="mt-1.5">
                          <span className={`rounded-full px-3 py-1 text-sm font-bold ${r.status === "resolved" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                            {r.status === "resolved" ? "সমাধান হয়েছে" : "অপেক্ষমাণ"}
                          </span>
                          {r.adminReply && <span className="ml-2 text-sm">অ্যাডমিন: {r.adminReply}</span>}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}

          {section === "support" && (
            <div>
              <h3 className="text-lg font-bold">সাপোর্ট</h3>
              <p className="mt-1 text-[var(--dim)]">সাধারণ প্রশ্নের উত্তর ও ভিডিও সমস্যার সমাধান সাপোর্ট পেজে পাবেন।</p>
              <button type="button" onClick={() => go("support")}
                className="mt-4 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)]">সাপোর্ট পেজ খুলুন</button>
            </div>
          )}
          {section === "blog" && (
            <div>
              <h3 className="text-lg font-bold">ব্লগ</h3>
              <p className="mt-1 text-[var(--dim)]">পড়াশোনার কৌশল, রুটিন আর অ্যাডমিশন টিপস নিয়ে লেখা।</p>
              <button type="button" onClick={() => go("blog")}
                className="mt-4 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)]">ব্লগ পড়ুন</button>
            </div>
          )}
          {section === "legal" && (
            <div>
              <h3 className="text-lg font-bold">আমাদের সম্পর্কে ও শর্ত</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {([["about", "আমাদের সম্পর্কে"], ["terms", "ব্যবহারের শর্ত"], ["privacy", "গোপনীয়তা নীতি"], ["refund", "রিফান্ড নীতি"]] as const).map(([key, label]) => (
                  <button key={key} type="button" onClick={() => openLegal(key)}
                    className="flex items-center justify-between rounded-2xl bg-[var(--surface2)] px-5 py-4 text-left font-bold">
                    {label} <ChevronRight size={18} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          )}
          {section === "account" && profile && (
            <div>
              <h3 className="text-lg font-bold">অ্যাকাউন্ট তথ্য</h3>
              <dl className="mt-3 space-y-2">
                {([
                  ["নাম", profile.name], ["Gmail / ফোন নম্বর", profile.identifier],
                  ["অ্যাকাউন্টের ধরন", profile.role === "admin" ? "অ্যাডমিন" : "ছাত্র"],
                  ["ট্র্যাক", profile.track], ["পরীক্ষার সাল", profile.examYear ? bn(profile.examYear) : "—"],
                  ["স্কুল / কলেজ", profile.school || "—"], ["জেলা", profile.district || "—"],
                  ["ব্যাচ", profile.batchName || "—"],
                  ["অ্যাকাউন্ট", "সব ফিচার এক অ্যাকাউন্টে"],
                ] as [string, string][]).map(([label, value]) => (
                  <div key={label} className="flex flex-wrap gap-2 rounded-xl bg-[var(--surface2)] px-4 py-3">
                    <dt className="w-36 shrink-0 font-semibold text-[var(--dim)]">{label}</dt>
                    <dd className="font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {section === "delete" && (
            <div className="max-w-lg">
              <h3 className="text-lg font-bold text-red-300">অ্যাকাউন্ট মুছুন</h3>
              <p className="mt-1 leading-relaxed text-[var(--dim)]">
                অ্যাকাউন্ট মুছলে আপনার প্র্যাকটিস, পরীক্ষা, ভুলের খাতা, AI চ্যাট আর প্রোফাইল স্থায়ীভাবে মুছে যাবে।
                এটা ফিরিয়ে আনা যাবে না।
              </p>
              {!deleteConfirm ? (
                <button type="button" onClick={() => setDeleteConfirm(true)}
                  className="mt-4 rounded-full border border-red-500/70 px-7 py-3 font-bold text-red-300">
                  আমি অ্যাকাউন্ট মুছতে চাই
                </button>
              ) : (
                <form className="mt-4 space-y-3" onSubmit={(ev) => {
                  ev.preventDefault();
                  if (!deletePw) { setError("নিশ্চিত করতে পাসওয়ার্ড দিন।"); return; }
                  deleteAccount.mutate();
                }}>
                  <div>
                    <label htmlFor="delete-pw" className={labelCls}>নিশ্চিত করতে পাসওয়ার্ড দিন</label>
                    <input {...FIELDS.deleteAccount.password} id="delete-pw" type="password" autoComplete="current-password" className={inputCls}
                      value={deletePw} onChange={(e) => setDeletePw(e.target.value)} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={deleteAccount.isPending}
                      className="rounded-full bg-red-600 px-7 py-3 font-bold text-white disabled:opacity-50">
                      {deleteAccount.isPending ? "মুছছি…" : "স্থায়ীভাবে মুছুন"}
                    </button>
                    <button type="button" onClick={() => { setDeleteConfirm(false); setDeletePw(""); }}
                      className="rounded-full border border-[var(--border)] px-7 py-3 font-bold">বাতিল</button>
                  </div>
                </form>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ---- support / blog / legal (DB-driven, admin-editable) ----
export function SupportPage({ token, go, searchQuery = "" }: { token: string; go: Go; searchQuery?: string }) {
  const [open, setOpen] = useState(0);
  const content = useQuery({
    queryKey: ["contentCatalog", token],
    queryFn: () => api.contentCatalog({ token }),
  });
  const supportNeedle = searchQuery.trim().toLowerCase();
  const faqs = (content.data?.faqs ?? []).filter((f) =>
    !supportNeedle || (f.question + " " + f.answer).toLowerCase().includes(supportNeedle));
  return (
    <div className="mx-auto max-w-3xl py-6">
      <h2 className="flex items-center gap-2 text-2xl font-bold"><LifeBuoy size={26} /> সাপোর্ট ও সাহায্য</h2>
      <p className="mt-1 text-[var(--dim)]">সাধারণ প্রশ্নের উত্তর এখানে। তবু সমস্যা থাকলে প্রশ্নের ফ্ল্যাগ বাটনে রিপোর্ট করুন বা অ্যাডমিনকে জানান।</p>
      {searchQuery && (
        <p role="status" className="mt-3 rounded-xl bg-[var(--accent)]/10 px-4 py-2.5 text-sm font-semibold">
          “{searchQuery}” খোঁজায় {bn(faqs.length)}টি উত্তর পাওয়া গেছে।
        </p>
      )}
      {content.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : (
        <div className="mt-5 space-y-2">
          {faqs.map((faq, i) => (
            <div key={faq.id} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}
                className="flex w-full items-center gap-3 px-5 py-4 text-left font-bold">
                <span className="flex-1">{faq.question}</span>
                <ChevronDown size={19} className={`shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {open === i && <p className="whitespace-pre-line px-5 pb-4 leading-relaxed text-[var(--dim)]">{faq.answer}</p>}
            </div>
          ))}
          {faqs.length === 0 && <p className="text-[var(--dim)]">{searchQuery ? "এই খোঁজায় কোনো উত্তর মেলেনি।" : "এখনো কোনো FAQ নেই।"}</p>}
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => go("blog")} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-bold">ব্লগ পড়ুন</button>
        <button type="button" onClick={() => go("premium")} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-bold">ফিচারসমূহ</button>
        <button type="button" onClick={() => go("settings")} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-bold">সেটিংস</button>
      </div>
    </div>
  );
}

export function BlogPage({ token, searchQuery = "" }: { token: string; searchQuery?: string }) {
  const [category, setCategory] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const content = useQuery({
    queryKey: ["contentCatalog", token],
    queryFn: () => api.contentCatalog({ token }),
  });
  const posts = content.data?.blog ?? [];
  const categories = [...new Set(posts.map((p) => p.category))];
  const featured = posts.find((p) => p.featured) ?? posts[0];
  const blogNeedle = searchQuery.trim().toLowerCase();
  const visible = posts.filter((p) =>
    (!category || p.category === category) &&
    (!blogNeedle || (p.title + " " + p.body + " " + p.category).toLowerCase().includes(blogNeedle)));
  const openPost = posts.find((p) => p.id === openId);
  if (openPost) {
    return (
      <article className="mx-auto max-w-3xl py-6">
        <button type="button" onClick={() => setOpenId(null)}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2 font-bold">← সব লেখা</button>
        <p className="mt-6 text-sm font-bold text-[var(--accent)]">{openPost.category}</p>
        <h2 className="mt-1 text-3xl font-bold leading-snug">{openPost.title}</h2>
        <p className="mt-2 text-sm text-[var(--dim)]">{new Date(openPost.createdAt).toLocaleDateString("bn-BD")}</p>
        <div className="mt-5 space-y-4 text-lg leading-relaxed">
          {openPost.body.split(/\n\n+/).map((para, i) => <p key={i}>{para}</p>)}
        </div>
      </article>
    );
  }
  return (
    <div className="py-6">
      <h2 className="flex items-center gap-2 text-2xl font-bold"><Newspaper size={26} /> ব্লগ</h2>
      <p className="mt-1 text-[var(--dim)]">পড়াশোনার কৌশল, রুটিন আর অ্যাডমিশন টিপস।</p>
      {searchQuery && (
        <p role="status" className="mt-3 rounded-xl bg-[var(--accent)]/10 px-4 py-2.5 text-sm font-semibold">
          “{searchQuery}” খোঁজায় {bn(visible.length)}টি লেখা পাওয়া গেছে।
        </p>
      )}
      {content.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : posts.length === 0 ? (
        <p className="py-10 text-center text-[var(--dim)]">এখনো কোনো লেখা প্রকাশ হয়নি।</p>
      ) : (
        <>
          {featured && !category && !blogNeedle && (
            <button type="button" onClick={() => setOpenId(featured.id)}
              aria-label={`লেখা পড়ুন: ${featured.title}`}
              className="mt-5 block w-full rounded-3xl bg-gradient-to-br from-emerald-900 via-[var(--surface)] to-[var(--surface)] p-6 text-left sm:p-8">
              <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-sm font-bold text-[var(--on-accent)]">বিশেষ লেখা · {featured.category}</span>
              <span className="mt-3 block text-2xl font-bold leading-snug sm:text-3xl">{featured.title}</span>
              <span className="mt-2 line-clamp-2 block text-[var(--dim)]">{featured.body}</span>
              <span className="mt-3 block font-bold text-[var(--accent)]">পুরোটা পড়ুন →</span>
            </button>
          )}
          <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="ব্লগ ক্যাটাগরি">
            <button type="button" role="tab" aria-selected={!category} onClick={() => setCategory("")}
              className={`rounded-full px-5 py-2 font-bold ${!category ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
              সব লেখা ({bn(posts.length)})
            </button>
            {categories.map((c) => (
              <button key={c} type="button" role="tab" aria-selected={category === c} onClick={() => setCategory(c)}
                className={`rounded-full px-5 py-2 font-bold ${category === c ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                {c} ({bn(posts.filter((p) => p.category === c).length)})
              </button>
            ))}
          </div>
          {visible.length === 0 && (
            <p className="mt-6 text-center text-[var(--dim)]">এই খোঁজায় কোনো লেখা মেলেনি।</p>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((post) => (
              <article key={post.id} className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-sm font-bold text-[var(--accent)]">{post.category}</p>
                <h3 className="mt-1 text-lg font-bold leading-snug">{post.title}</h3>
                <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-[var(--dim)]">{post.body}</p>
                <p className="mt-3 text-xs text-[var(--dim)]">{new Date(post.createdAt).toLocaleDateString("bn-BD")}</p>
                <button type="button" onClick={() => setOpenId(post.id)}
                  aria-label={`লেখা পড়ুন: ${post.title}`}
                  className="mt-3 self-start rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
                  পড়ুন
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function LegalPage({ token, pageKey, go }: { token: string; pageKey: string; go: Go }) {
  const content = useQuery({
    queryKey: ["contentCatalog", token],
    queryFn: () => api.contentCatalog({ token }),
  });
  const page = content.data?.pages.find((p) => p.key === pageKey);
  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="তথ্য পেজ">
        {([["about", "আমাদের সম্পর্কে"], ["terms", "ব্যবহারের শর্ত"], ["privacy", "গোপনীয়তা"], ["refund", "রিফান্ড"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={pageKey === key}
            onClick={() => go(`legal:${key}`)}
            className={`rounded-full px-5 py-2.5 font-bold ${pageKey === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      {content.isPending ? <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
        : !page ? <p className="py-10 text-center text-[var(--dim)]">পেজটি পাওয়া যায়নি।</p>
        : (
          <article className="mt-6">
            <h2 className="text-3xl font-bold">{page.title}</h2>
            <div className="mt-4 space-y-4 text-lg leading-relaxed">
              {page.body.split(/\n\n+/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
          </article>
        )}
    </div>
  );
}

// ---- public landing (logged-out) ----
export function LandingPage({ counts, siteName = "নূর এডুকেশন", tracksEnabled, onLogin, onSignup, onAdmin, go }: {
  counts?: { questions: number; students: number; attempts: number };
  siteName?: string; tracksEnabled?: string[];
  onLogin: () => void; onSignup: (track: string) => void; onAdmin: () => void;
  go: Go;
}) {
  const openTracks = ["SSC", "HSC", "Admission"].filter((t) => !tracksEnabled || tracksEnabled.includes(t));
  const trackBn: Record<string, string> = { SSC: "SSC", HSC: "HSC", Admission: "Admission (ভর্তি)" };
  const features: [string, string][] = [
    ["ভিডিও ক্লাস", "বিষয়ের নামে চ্যানেল — বাংলা ১ম পত্র, ICT, পদার্থবিজ্ঞান… সাবস্ক্রিপশন, প্লেলিস্ট, কমেন্ট, সব অ্যাপের ভেতরে।"],
    ["প্রশ্নব্যাংক", "অধ্যায় → টপিক → সাবটপিক ধরে MCQ/CQ, উত্তর ঢাকা প্র্যাকটিস, ব্যাখ্যা আর ব্যাখ্যা ভিডিও।"],
    ["পরীক্ষা ও মডেল টেস্ট", "মেডিকেল/বুয়েট/ভার্সিটি স্ট্যান্ডার্ড মডেল টেস্ট, মক উইজার্ড, টাইমার, নেগেটিভ মার্কিং, রেজাল্ট-রিভিউ।"],
    ["ভুলের খাতা ও স্মার্ট রিভিশন", "প্র্যাকটিসে ভুল আর পরীক্ষায় ভুল আলাদা খাতায়; ১-৩-৭-১৫-৩০ দিন পর রিভিশনে ফিরে আসে।"],
    ["Noor AI চ্যাট", "প্রশ্ন খুঁজুন, পরীক্ষা বানান, দুর্বল অধ্যায়ের পরামর্শ নিন।"],
    ["ডিসকাশন ও ব্যাটল", "বন্ধুদের সঙ্গে আলোচনা, গ্রুপ, 1v1 ব্যাটল, লিগ আর লিডারবোর্ড — পড়াশোনা এখন প্রতিযোগিতামূলক।"],
  ];
  return (
    <div className="py-8">
      <div className="rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[#0e2a1c] via-[var(--surface)] to-[var(--surface)] p-6 sm:p-10">
        <p className="text-sm font-semibold text-[var(--accent)]">{openTracks.map((t) => trackBn[t]).join(" · ")} — সব এক জায়গায়</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-snug sm:text-5xl sm:leading-tight">
          শুধু মোবাইল থাকলেই পড়াশোনার সবকিছু
        </h1>
        <p className="mt-4 max-w-2xl text-[var(--dim)]">
          {siteName}-এ ভিডিও ক্লাস, প্রশ্নব্যাংক, পরীক্ষা, ভুলের খাতা, স্মার্ট রিভিশন, Noor AI আর ডিসকাশন —
          একজন ছাত্রের যা যা লাগে সব এক প্ল্যাটফর্মে। প্রতিটা প্রশ্নের উত্তর ঢাকা থাকে, নিজে চেষ্টা করে
          ক্লিক করলেই রঙে বুঝবেন সঠিক নাকি ভুল, তারপর ব্যাখ্যা পড়ুন।
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => onSignup(openTracks[0] ?? "HSC")}
            className="rounded-full bg-[var(--accent)] px-7 py-3.5 text-lg font-bold text-[var(--on-accent)]">
            অ্যাকাউন্ট খুলুন
          </button>
          <button type="button" onClick={onLogin}
            className="rounded-full border border-[var(--border)] px-7 py-3.5 text-lg font-semibold">লগইন করুন</button>
        </div>
        {counts && (
          <p className="mt-6 text-sm text-[var(--dim)]" role="status">
            এখন প্রশ্নব্যাংকে <strong className="text-[var(--text)]">{bn(counts.questions)}টি</strong> প্রশ্ন ·{" "}
            <strong className="text-[var(--text)]">{bn(counts.students)}জন</strong> ছাত্র ·{" "}
            <strong className="text-[var(--text)]">{bn(counts.attempts)}বার</strong> প্র্যাকটিস হয়েছে
          </p>
        )}
      </div>

      <h2 className="mt-10 text-xl font-bold">আপনার ট্র্যাক বেছে নিন</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {openTracks.map((t) => (
          <button key={t} type="button" onClick={() => onSignup(t)} aria-label={`${trackBn[t]} ট্র্যাকে অ্যাকাউন্ট খুলুন`}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-left hover:border-[var(--accent)]">
            <span className="text-2xl font-bold">{trackBn[t]}</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">
              {t === "SSC" ? "বোর্ড প্রশ্ন, অধ্যায়ভিত্তিক প্র্যাকটিস আর মডেল টেস্ট"
                : t === "HSC" ? "বোর্ড + অ্যাডমিশন ভিত্তি, ভিডিও ক্লাস আর CQ/MCQ"
                : "মেডিকেল, বুয়েট, ভার্সিটি স্ট্যান্ডার্ড প্রশ্ন ও মডেল টেস্ট"}
            </span>
            <span className="mt-3 block font-bold text-[var(--accent)]">শুরু করুন →</span>
          </button>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-bold">যা যা পাচ্ছেন</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([title, body]) => (
          <Card key={title}>
            <h3 className="font-bold text-[var(--accent)]">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 rounded-3xl border border-emerald-500/40 bg-[var(--surface)] p-6 sm:p-8">
        <p className="flex items-center gap-2 font-bold text-emerald-300"><Sparkles size={22} /> নূর এডুকেশন</p>
        <h2 className="mt-2 text-2xl font-bold">ব্যাখ্যা, সব ভিডিও ক্লাস আর Noor AI — এক জায়গায়</h2>
        <p className="mt-2 max-w-2xl text-[var(--dim)]">
          অ্যাকাউন্ট খুললেই ভিডিও, প্রশ্নব্যাংক, পরীক্ষা আর ডিসকাশন — সব ফিচার ব্যবহার শুরু করুন।
        </p>
        <button type="button" onClick={() => onSignup(openTracks[0] ?? "HSC")}
          className="mt-4 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)]">
          অ্যাকাউন্ট খুলে শুরু করুন
        </button>
      </div>

      <footer className="mt-12 border-t border-[var(--border)] pt-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="flex items-center gap-2 text-lg font-bold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] font-bold text-[var(--on-accent)]">নূ</span>
              {siteName}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
              SSC, HSC ও অ্যাডমিশন প্রস্তুতির পূর্ণ প্ল্যাটফর্ম — ভিডিও ক্লাস, প্রশ্নব্যাংক, পরীক্ষা আর রিপোর্ট কার্ড এক জায়গায়।
            </p>
            <div className="mt-3 flex gap-2">
              {["Facebook", "YouTube", "Instagram"].map((label) => (
                <span key={label} className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-semibold text-[var(--dim)]"
                  title={`${label} পেজ শীঘ্রই আসছে`}>{label}</span>
              ))}
            </div>
          </div>
          <nav aria-label="প্ল্যাটফর্ম">
            <p className="font-bold">প্ল্যাটফর্ম</p>
            <ul className="mt-2 space-y-1.5 text-[var(--dim)]">
              <li><button type="button" onClick={onLogin} className="hover:text-[var(--text)]">ভিডিও ক্লাস</button></li>
              <li><button type="button" onClick={onLogin} className="hover:text-[var(--text)]">প্রশ্নব্যাংক</button></li>
              <li><button type="button" onClick={onLogin} className="hover:text-[var(--text)]">মডেল টেস্ট</button></li>
              <li><button type="button" onClick={() => go("blog")} className="hover:text-[var(--text)]">ব্লগ</button></li>
            </ul>
          </nav>
          <nav aria-label="সাহায্য">
            <p className="font-bold">সাহায্য</p>
            <ul className="mt-2 space-y-1.5 text-[var(--dim)]">
              <li><button type="button" onClick={() => go("support")} className="hover:text-[var(--text)]">সাপোর্ট ও FAQ</button></li>
              <li><button type="button" onClick={() => go("legal:about")} className="hover:text-[var(--text)]">আমাদের সম্পর্কে</button></li>
              <li><button type="button" onClick={() => go("legal:terms")} className="hover:text-[var(--text)]">ব্যবহারের শর্ত</button></li>
              <li><button type="button" onClick={() => go("legal:privacy")} className="hover:text-[var(--text)]">গোপনীয়তা নীতি</button></li>
              <li><button type="button" onClick={() => go("legal:refund")} className="hover:text-[var(--text)]">রিফান্ড নীতি</button></li>
            </ul>
          </nav>
          <div>
            <p className="font-bold">যোগাযোগ ও অ্যাপ</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
              <Globe size={16} aria-hidden /> সাপোর্ট: অ্যাপের ভেতরে সাপোর্ট পেজ থেকে
            </p>
            <div className="mt-3 space-y-2">
              {["Google Play — শীঘ্রই", "App Store — শীঘ্রই"].map((label) => (
                <span key={label} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-semibold text-[var(--dim)]">
                  <Smartphone size={18} aria-hidden /> {label}
                </span>
              ))}
            </div>
            <button type="button" onClick={onAdmin}
              className="mt-3 rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold">অ্যাডমিন লগইন</button>
          </div>
        </div>
        <p className="mt-8 pb-4 text-center text-sm text-[var(--dim)]">
          © {bn(new Date().getFullYear())} {siteName} — প্র্যাকটিস, পরীক্ষা ও প্রতিযোগিতার প্ল্যাটফর্ম
        </p>
      </footer>
    </div>
  );
}

// ---- admin: payments/premium, content, sync+launch, discussion moderation ----
// ---- Admin: AI credits/costs, feature toggles, canvas moderation ----
type CommerceSettings = ApiResponse<typeof api, "syncLaunchAdmin">["settings"];
export function AdminCommerce({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["syncLaunchAdmin", token], queryFn: () => api.syncLaunchAdmin({ token }) });
  const canvas = useQuery({ queryKey: ["adminCanvas", token], queryFn: () => api.adminCanvas({ token }) });
  const [form, setForm] = useState<CommerceSettings | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [creditsDelta, setCreditsDelta] = useState("50");
  const [premiumDays, setPremiumDays] = useState("-1");
  const save = useMutation({
    mutationFn: (settings: CommerceSettings) => api.adminSaveCommerce({ token, settings }),
    onSuccess: () => {
      setNotice("সেভ হয়েছে — সব ছাত্রের জন্য সঙ্গে সঙ্গে চালু।"); setError("");
      queryClient.invalidateQueries({ queryKey: ["syncLaunchAdmin"] });
      queryClient.invalidateQueries({ queryKey: ["myProfile"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const moderate = useMutation({
    mutationFn: (v: { id: number; action: "publish" | "unpublish" | "delete" }) =>
      api.adminCanvasModerate({ token, id: v.id, action: v.action }),
    onSuccess: () => {
      setNotice("গ্যালারি আপডেট হয়েছে।"); setError("");
      queryClient.invalidateQueries({ queryKey: ["adminCanvas"] });
      queryClient.invalidateQueries({ queryKey: ["canvasGallery"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const adjust = useMutation({
    mutationFn: () => api.adminAdjustStudent({
      token, identifier: identifier.trim(),
      creditsDelta: Number(creditsDelta) || 0,
      premiumDays: Number(premiumDays),
    }),
    onSuccess: (r) => { setNotice(r.message); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending) return <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>;
  if (!data.data) return <p role="alert" className="py-10 text-center text-red-300">{errMsg(data.error)}</p>;
  const s = form ?? data.data.settings;
  const set = (patch: Partial<CommerceSettings>) => setForm({ ...s, ...patch });
  const toggles: [keyof CommerceSettings, string, string][] = [
    ["premiumEnabled", "Premium পেজ চালু", "বন্ধ থাকলে Premium পেজে “শীঘ্রই আসছে” দেখাবে।"],
    ["aiEnabled", "Noor AI চ্যাট", "বন্ধ করলে ছাত্ররা AI চ্যাট ব্যবহার করতে পারবে না।"],
    ["canvasEnabled", "AI ক্যানভাস / গ্যালারি তৈরি", "বন্ধ করলে নতুন ক্যানভাস ভিডিও বানানো যাবে না।"],
    ["discussionEnabled", "ডিসকাশনে পোস্ট", "বন্ধ করলে ছাত্ররা নতুন পোস্ট করতে পারবে না (পড়া যাবে)।"],
    ["avatarEnabled", "অ্যাভাটার এডিটর", "বন্ধ করলে ছাত্ররা অ্যাভাটার বদলাতে পারবে না।"],
    ["explanationLockEnabled", "ব্যাখ্যার দৈনিক সীমা (Premium লক)", "চালু থাকলে ফ্রি ছাত্ররা দিনে নির্দিষ্ট সংখ্যক ব্যাখ্যা দেখতে পারবে।"],
    ["premiumVideoLockEnabled", "Premium ভিডিও লক", "চালু থাকলে Premium চিহ্নিত ভিডিও শুধু Premium/অ্যাডমিন দেখবে।"],
  ];
  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <Card>
        <h3 className="text-lg font-bold">ফিচার চালু / বন্ধ</h3>
        <div className="mt-3 divide-y divide-[var(--border)]">
          {toggles.map(([key, label, desc]) => (
            <label key={key} className="flex cursor-pointer items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{label}</span>
                <span className="block text-sm text-[var(--dim)]">{desc}</span>
              </span>
              <input type="checkbox" aria-label={label} className="h-6 w-6 shrink-0 accent-emerald-500"
                checked={Boolean(s[key])}
                onChange={(e) => set({ [key]: e.target.checked } as Partial<CommerceSettings>)} />
            </label>
          ))}
        </div>
        <div className="mt-3">
          <label htmlFor="premium-message" className={labelCls}>Premium পেজের বার্তা (শীঘ্রই আসছে)</label>
          <textarea id="premium-message" rows={2} className={inputCls} value={s.premiumMessage}
            onChange={(e) => set({ premiumMessage: e.target.value })} />
        </div>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">AI ক্রেডিট ও ব্যাখ্যার সীমা</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([
            ["aiChatCost", "AI চ্যাটের খরচ (ক্রেডিট)"],
            ["aiCanvasCost", "AI ক্যানভাসের খরচ (ক্রেডিট)"],
            ["freeDailyCredits", "প্রতিদিন ফ্রি ক্রেডিট"],
            ["explanationFreeLimit", "ফ্রি ব্যাখ্যার দৈনিক সীমা"],
          ] as [keyof CommerceSettings, string][]).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`set-${key}`} className={labelCls}>{label}</label>
              <input id={`set-${key}`} type="number" min={0} className={inputCls}
                value={Number(s[key])}
                onChange={(e) => set({ [key]: Math.max(0, Number(e.target.value) || 0) } as Partial<CommerceSettings>)} />
            </div>
          ))}
        </div>
        <button type="button" disabled={save.isPending} onClick={() => save.mutate(s)}
          className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
          {save.isPending ? "সেভ হচ্ছে…" : "সব সেটিং সেভ করুন"}
        </button>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">ছাত্রকে ক্রেডিট / Premium দিন</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          ফোন নম্বর/আইডি দিয়ে ছাত্র খুঁজে ক্রেডিট যোগ-বিয়োগ করুন বা Premium দিন সেট করুন
          (Premium দিন: -১ = বদলাবে না, ০ = Premium বন্ধ, ধনাত্মক = এত দিন যোগ)।
        </p>
        <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(ev) => {
          ev.preventDefault();
          if (identifier.trim().length < 3) { setError("ছাত্রের ফোন নম্বর/আইডি দিন।"); return; }
          adjust.mutate();
        }}>
          <div>
            <label htmlFor="adj-id" className={labelCls}>ফোন / আইডি</label>
            <input {...FIELDS.adminAdjustStudent.identifier} id="adj-id" className={inputCls} value={identifier}
              onChange={(e) => setIdentifier(e.target.value)} placeholder="01XXXXXXXXX" />
          </div>
          <div>
            <label htmlFor="adj-credits" className={labelCls}>ক্রেডিট যোগ/বিয়োগ</label>
            <input {...FIELDS.adminAdjustStudent.creditsDelta} id="adj-credits" className={inputCls} value={creditsDelta}
              onChange={(e) => setCreditsDelta(e.target.value)} />
          </div>
          <div>
            <label htmlFor="adj-premium" className={labelCls}>Premium দিন</label>
            <input {...FIELDS.adminAdjustStudent.premiumDays} id="adj-premium" className={inputCls} value={premiumDays}
              onChange={(e) => setPremiumDays(e.target.value)} />
          </div>
          <button type="submit" disabled={adjust.isPending}
            className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50 sm:col-span-3">
            {adjust.isPending ? "হচ্ছে…" : "প্রয়োগ করুন"}
          </button>
        </form>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">AI ক্যানভাস / গ্যালারি মডারেশন</h3>
        {canvas.isPending ? <p className="mt-2 text-[var(--dim)]">লোড হচ্ছে…</p>
        : (canvas.data?.videos ?? []).length === 0 ? (
          <p className="mt-2 text-[var(--dim)]">এখনো কোনো ক্যানভাস ভিডিও তৈরি হয়নি।</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(canvas.data?.videos ?? []).map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--surface2)] p-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{v.title}</span>
                  <span className="block text-sm text-[var(--dim)]">
                    {v.creatorName} · {v.subject || "বিষয় নেই"} · {bn(v.views)} ভিউ · {bn(v.likes)} লাইক · {bn(v.comments)} মন্তব্য
                    {v.published ? " · প্রকাশিত" : " · অপ্রকাশিত"}
                  </span>
                </span>
                <button type="button" disabled={moderate.isPending}
                  aria-label={`${v.published ? "অপ্রকাশিত করুন" : "প্রকাশ করুন"}: ${v.title}`}
                  onClick={() => moderate.mutate({ id: v.id, action: v.published ? "unpublish" : "publish" })}
                  className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-bold disabled:opacity-50">
                  {v.published ? "অপ্রকাশিত করুন" : "প্রকাশ করুন"}
                </button>
                <button type="button" disabled={moderate.isPending} aria-label={`মুছুন: ${v.title}`}
                  onClick={() => moderate.mutate({ id: v.id, action: "delete" })}
                  className="flex items-center gap-1 rounded-full border border-red-500/50 px-4 py-1.5 text-sm font-bold text-red-300 disabled:opacity-50">
                  <Trash2 size={15} /> মুছুন
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function AdminContent({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["adminContent", token], queryFn: () => api.adminContent({ token }) });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [faqForm, setFaqForm] = useState<{ id: number | null; question: string; answer: string; sortOrder: string; active: boolean }>(
    { id: null, question: "", answer: "", sortOrder: "0", active: true });
  const [blogForm, setBlogForm] = useState<{ id: number | null; title: string; body: string; category: string; featured: boolean; active: boolean }>(
    { id: null, title: "", body: "", category: "পড়াশোনা", featured: false, active: true });
  const [pageForms, setPageForms] = useState<Record<string, { title: string; body: string }>>({});
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminContent"] });
    queryClient.invalidateQueries({ queryKey: ["contentCatalog"] });
  };
  const saveFaq = useMutation({
    mutationFn: () => api.adminSaveFaq({
      token,
      faq: {
        id: faqForm.id, question: faqForm.question.trim(), answer: faqForm.answer.trim(),
        sortOrder: Number(faqForm.sortOrder) || 0, active: faqForm.active,
      },
    }),
    onSuccess: () => { setNotice("FAQ সেভ হয়েছে।"); setFaqForm({ id: null, question: "", answer: "", sortOrder: "0", active: true }); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteFaq = useMutation({
    mutationFn: (id: number) => api.adminDeleteFaq({ token, id }),
    onSuccess: () => { setNotice("FAQ মুছে ফেলা হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const saveBlog = useMutation({
    mutationFn: () => api.adminSaveBlog({ token, post: { ...blogForm, title: blogForm.title.trim(), body: blogForm.body.trim() } }),
    onSuccess: () => { setNotice("ব্লগ পোস্ট সেভ হয়েছে।"); setBlogForm({ id: null, title: "", body: "", category: "পড়াশোনা", featured: false, active: true }); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteBlog = useMutation({
    mutationFn: (id: number) => api.adminDeleteBlog({ token, id }),
    onSuccess: () => { setNotice("ব্লগ পোস্ট মুছে ফেলা হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const savePage = useMutation({
    mutationFn: (vars: { key: "about" | "terms" | "privacy" | "refund"; title: string; body: string }) =>
      api.adminSavePage({ token, ...vars }),
    onSuccess: () => { setNotice("পেজ সেভ হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending) return <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>;
  if (!data.data) return <p role="alert" className="py-10 text-center text-red-300">{errMsg(data.error)}</p>;
  const d = data.data;
  const pageLabels: Record<string, string> = { about: "আমাদের সম্পর্কে", terms: "ব্যবহারের শর্ত", privacy: "গোপনীয়তা", refund: "রিফান্ড" };
  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <h3 className="text-lg font-bold">FAQ (সাপোর্ট পেজ)</h3>
          <ul className="mt-3 space-y-2">
            {d.faqs.map((faq) => (
              <li key={faq.id} className="flex items-center gap-2 rounded-2xl bg-[var(--surface2)] p-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{faq.question}</span>
                  <span className="text-sm text-[var(--dim)]">ক্রম {bn(faq.sortOrder)}{faq.active ? "" : " · বন্ধ"}</span>
                </span>
                <button type="button" aria-label={`FAQ এডিট: ${faq.question}`}
                  onClick={() => setFaqForm({ id: faq.id, question: faq.question, answer: faq.answer, sortOrder: String(faq.sortOrder), active: faq.active })}
                  className="rounded-full border border-[var(--border)] px-4 py-1.5 font-bold">এডিট</button>
                <button type="button" aria-label={`FAQ মুছুন: ${faq.question}`} disabled={deleteFaq.isPending}
                  onClick={() => deleteFaq.mutate(faq.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-red-300 disabled:opacity-50"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
          <form className="mt-4 space-y-3" onSubmit={(ev) => {
            ev.preventDefault();
            if (faqForm.question.trim().length < 2 || faqForm.answer.trim().length < 2) { setError("প্রশ্ন ও উত্তর লিখুন।"); return; }
            saveFaq.mutate();
          }}>
            <div>
              <label htmlFor="faq-q" className={labelCls}>{faqForm.id ? "FAQ এডিট" : "নতুন FAQ"} — প্রশ্ন</label>
              <input {...FIELDS.adminSaveFaq.faq.question} id="faq-q" className={inputCls} value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} />
            </div>
            <div>
              <label htmlFor="faq-a" className={labelCls}>উত্তর</label>
              <textarea {...FIELDS.adminSaveFaq.faq.answer} id="faq-a" rows={3} className={inputCls} value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 font-semibold">
                ক্রম
                <input {...FIELDS.adminSaveFaq.faq.sortOrder} aria-label="FAQ ক্রম" className="w-24 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                  value={faqForm.sortOrder} onChange={(e) => setFaqForm({ ...faqForm, sortOrder: e.target.value })} />
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={faqForm.active} className="h-5 w-5 accent-emerald-500"
                  onChange={(e) => setFaqForm({ ...faqForm, active: e.target.checked })} /> চালু
              </label>
            </div>
            <button type="submit" disabled={saveFaq.isPending}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
              {faqForm.id ? "FAQ সেভ করুন" : "FAQ যোগ করুন"}
            </button>
          </form>
        </Card>

        <Card>
          <h3 className="text-lg font-bold">ব্লগ পোস্ট</h3>
          <ul className="mt-3 space-y-2">
            {d.blog.map((post) => (
              <li key={post.id} className="flex items-center gap-2 rounded-2xl bg-[var(--surface2)] p-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{post.title}</span>
                  <span className="text-sm text-[var(--dim)]">{post.category}{post.featured ? " · বিশেষ" : ""}{post.active ? "" : " · বন্ধ"}</span>
                </span>
                <button type="button" aria-label={`ব্লগ এডিট: ${post.title}`}
                  onClick={() => setBlogForm({ id: post.id, title: post.title, body: post.body, category: post.category, featured: post.featured, active: post.active })}
                  className="rounded-full border border-[var(--border)] px-4 py-1.5 font-bold">এডিট</button>
                <button type="button" aria-label={`ব্লগ মুছুন: ${post.title}`} disabled={deleteBlog.isPending}
                  onClick={() => deleteBlog.mutate(post.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-red-300 disabled:opacity-50"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
          <form className="mt-4 space-y-3" onSubmit={(ev) => {
            ev.preventDefault();
            if (blogForm.title.trim().length < 2 || blogForm.body.trim().length < 2) { setError("শিরোনাম ও লেখা দিন।"); return; }
            saveBlog.mutate();
          }}>
            <div>
              <label htmlFor="blog-title" className={labelCls}>{blogForm.id ? "পোস্ট এডিট" : "নতুন পোস্ট"} — শিরোনাম</label>
              <input {...FIELDS.adminSaveBlog.post.title} id="blog-title" className={inputCls} value={blogForm.title}
                onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })} />
            </div>
            <div>
              <label htmlFor="blog-category" className={labelCls}>ক্যাটাগরি</label>
              <input {...FIELDS.adminSaveBlog.post.category} id="blog-category" className={inputCls} value={blogForm.category}
                onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })} />
            </div>
            <div>
              <label htmlFor="blog-body" className={labelCls}>লেখা (অনুচ্ছেদ আলাদা করতে ফাঁকা লাইন)</label>
              <textarea {...FIELDS.adminSaveBlog.post.body} id="blog-body" rows={6} className={inputCls} value={blogForm.body}
                onChange={(e) => setBlogForm({ ...blogForm, body: e.target.value })} />
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={blogForm.featured} className="h-5 w-5 accent-amber-500"
                  onChange={(e) => setBlogForm({ ...blogForm, featured: e.target.checked })} /> বিশেষ লেখা
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={blogForm.active} className="h-5 w-5 accent-emerald-500"
                  onChange={(e) => setBlogForm({ ...blogForm, active: e.target.checked })} /> প্রকাশিত
              </label>
            </div>
            <button type="submit" disabled={saveBlog.isPending}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
              {blogForm.id ? "পোস্ট সেভ করুন" : "পোস্ট প্রকাশ করুন"}
            </button>
          </form>
        </Card>
      </div>

      <Card>
        <h3 className="text-lg font-bold">তথ্য পেজ (About / Terms / Privacy / Refund)</h3>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {d.pages.map((page) => {
            const form = pageForms[page.key] ?? { title: page.title, body: page.body };
            return (
              <form key={page.key} className="space-y-3 rounded-2xl bg-[var(--surface2)] p-4"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  savePage.mutate({
                    key: page.key as "about" | "terms" | "privacy" | "refund",
                    title: form.title.trim(), body: form.body.trim(),
                  });
                }}>
                <p className="font-bold">{pageLabels[page.key] ?? page.key}</p>
                <div>
                  <label htmlFor={`page-title-${page.key}`} className={labelCls}>শিরোনাম</label>
                  <input {...FIELDS.adminSavePage.title} id={`page-title-${page.key}`} className={inputCls} value={form.title}
                    onChange={(e) => setPageForms({ ...pageForms, [page.key]: { ...form, title: e.target.value } })} />
                </div>
                <div>
                  <label htmlFor={`page-body-${page.key}`} className={labelCls}>লেখা</label>
                  <textarea {...FIELDS.adminSavePage.body} id={`page-body-${page.key}`} rows={5} className={inputCls} value={form.body}
                    onChange={(e) => setPageForms({ ...pageForms, [page.key]: { ...form, body: e.target.value } })} />
                </div>
                <button type="submit" disabled={savePage.isPending}
                  className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  সেভ করুন
                </button>
              </form>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function AdminSyncLaunch({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["syncLaunchAdmin", token], queryFn: () => api.syncLaunchAdmin({ token }) });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState<ApiResponse<typeof api, "syncLaunchAdmin">["settings"] | null>(null);
  const save = useMutation({
    mutationFn: (settings: ApiResponse<typeof api, "syncLaunchAdmin">["settings"]) =>
      api.adminSaveCommerce({ token, settings }),
    onSuccess: () => {
      setNotice("সেভ হয়েছে।");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["syncLaunchAdmin"] });
      queryClient.invalidateQueries({ queryKey: ["adminCommerce"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending) return <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>;
  if (!data.data) return <p role="alert" className="py-10 text-center text-red-300">{errMsg(data.error)}</p>;
  const settings = form ?? data.data.settings;
  const stats = data.data.stats;
  const autoChecks: [string, boolean, string][] = [
    ["প্রশ্ন ডাটাবেস", stats.questions > 0, `${bn(stats.questions)}টি প্রশ্ন আছে`],
    ["ভিডিও চ্যানেল ও ক্লাস", stats.videos > 0, `${bn(stats.channels)}টি চ্যানেল, ${bn(stats.videos)}টি ভিডিও, ${bn(stats.playlists)}টি প্লেলিস্ট`],
    ["Premium অবস্থা", true, settings.premiumEnabled ? "Premium পেজ চালু" : "Premium “শীঘ্রই আসছে” অবস্থায়"],
    ["ডিসকাশন", stats.discussionPosts >= 0, `${bn(stats.discussionPosts)}টি পোস্ট`],
    ["ব্লগ/কনটেন্ট", stats.blogPosts > 0, `${bn(stats.blogPosts)}টি ব্লগ পোস্ট প্রকাশিত`],
    ["ছাত্র অ্যাকাউন্ট", stats.students > 0, `${bn(stats.students)}জন ছাত্র, ${bn(stats.premiumUsers)}জন Premium`],
  ];
  const manualChecks: [string, string, string][] = [
    ["domain", "নিজের ডোমেইন", "পাবলিক লঞ্চে নিজের সার্ভারে ডোমেইন যুক্ত করুন।"],
    ["mongodb", "MongoDB সংযোগ (লঞ্চে)", "নিজের সার্ভারে connection string environment variable হিসেবে বসিয়ে ডেটা export/import করুন। চ্যাটে কখনো key পাঠাবেন না।"],
    ["logo", "লোগো ও রঙ", "সাইটের নাম, লোগো আর রঙ চূড়ান্ত করুন (নিয়ন্ত্রণ কেন্দ্র)।"],
    ["youtube", "নিজের YouTube চ্যানেল", "নিজের চ্যানেলের ভিডিও Public + Allow embedding করে Noor Studio থেকে সিঙ্ক করুন।"],
    ["gateway", "Premium / পেমেন্ট (পরে)", "Premium এখন “শীঘ্রই আসছে”। চালু করতে চাইলে পেমেন্ট গেটওয়ে মার্চেন্ট অ্যাকাউন্টের key লাগবে।"],
    ["oauth", "Facebook/Google লগইন (ঐচ্ছিক)", "OAuth অ্যাপ তৈরি করে key বসালে সেটিংসের লিংক বাটন সক্রিয় হবে।"],
  ];
  const toggleManual = (key: string, value: boolean) => {
    const next = { ...settings, launchChecklist: { ...settings.launchChecklist, [key]: value } };
    setForm(next);
    save.mutate(next);
  };
  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <Card>
        <h3 className="text-lg font-bold">YouTube চ্যানেল সিঙ্ক</h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          আপনার YouTube চ্যানেলের লিংক এখানে সেভ রাখুন। ভিডিও যোগ/সিঙ্ক হয় <strong className="text-[var(--text)]">Noor Studio</strong> ট্যাব
          থেকে — একটা ভিডিও, বাল্ক লিংক বা প্লেলিস্ট লিংক দিয়ে। ভিডিও Public ও “Allow embedding” চালু থাকতে হবে,
          নইলে ছাত্রদের প্লেয়ারে চলবে না (প্রিভিউতে আগেই যাচাই দেখা যায়)।
        </p>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(ev) => {
          ev.preventDefault();
          save.mutate({ ...settings, lastSyncAt: new Date().toISOString() });
        }}>
          <div>
            <label htmlFor="sync-channel" className={labelCls}>YouTube চ্যানেল লিংক</label>
            <input id="sync-channel" className={inputCls} placeholder="https://www.youtube.com/@yourchannel"
              value={settings.youtubeChannelUrl}
              onChange={(e) => setForm({ ...settings, youtubeChannelUrl: e.target.value })} />
          </div>
          <div>
            <label htmlFor="sync-note" className={labelCls}>শেষ সিঙ্কের নোট</label>
            <input id="sync-note" className={inputCls} placeholder="যেমন: পদার্থ ১ম পত্রের ১২টি ভিডিও সিঙ্ক"
              value={settings.lastSyncNote}
              onChange={(e) => setForm({ ...settings, lastSyncNote: e.target.value })} />
          </div>
          <p className="text-sm text-[var(--dim)] sm:col-span-2" role="status">
            এখন {bn(stats.channels)}টি বিষয়-চ্যানেল, {bn(stats.videos)}টি ভিডিও, {bn(stats.playlists)}টি প্লেলিস্ট।
            {stats.lastVideoAt ? ` শেষ ভিডিও যোগ: ${new Date(stats.lastVideoAt).toLocaleString("bn-BD")}।` : ""}
            {settings.lastSyncAt ? ` শেষ সিঙ্ক রেকর্ড: ${new Date(settings.lastSyncAt).toLocaleString("bn-BD")}।` : ""}
          </p>
          <button type="submit" disabled={save.isPending}
            className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50 sm:col-span-2">
            চ্যানেল লিংক ও সিঙ্ক নোট সেভ করুন
          </button>
        </form>
      </Card>

      <Card>
        <h3 className="text-lg font-bold">লঞ্চ প্রস্তুতি চেকলিস্ট</h3>
        <ul className="mt-3 space-y-2">
          {autoChecks.map(([label, ok, detail]) => (
            <li key={label} className="flex items-center gap-3 rounded-2xl bg-[var(--surface2)] p-4">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ok ? "bg-emerald-500 text-black" : "bg-amber-500/20 text-amber-300"}`} aria-hidden>
                {ok ? <Check size={19} /> : <span className="font-bold">!</span>}
              </span>
              <span>
                <span className="block font-bold">{label} — {ok ? "তৈরি" : "বাকি"}</span>
                <span className="text-sm text-[var(--dim)]">{detail}</span>
              </span>
            </li>
          ))}
          {manualChecks.map(([key, label, detail]) => {
            const done = Boolean(settings.launchChecklist[key]);
            return (
              <li key={key} className="flex items-center gap-3 rounded-2xl bg-[var(--surface2)] p-4">
                <input type="checkbox" checked={done} aria-label={`${label} সম্পন্ন`}
                  onChange={(e) => toggleManual(key, e.target.checked)}
                  className="h-6 w-6 shrink-0 accent-emerald-500" />
                <span>
                  <span className="block font-bold">{label} — {done ? "সম্পন্ন" : "বাকি"}</span>
                  <span className="text-sm text-[var(--dim)]">{detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-[var(--dim)]">
          অপেক্ষমাণ পেমেন্ট {bn(stats.pendingPayments)}টি · ডিসকাশন পোস্ট {bn(stats.discussionPosts)}টি।
          বাইরের জিনিস যা এখনো লাগবে: আসল পেমেন্ট গেটওয়ের key (অটো পেমেন্ট চাইলে), লঞ্চ সার্ভারে MongoDB
          connection string, আর OAuth key (Facebook/Google লগইন চাইলে)।
        </p>
      </Card>
    </div>
  );
}

export function AdminDiscussionMod({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["adminDiscussion", token], queryFn: () => api.adminDiscussion({ token }) });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [groupForm, setGroupForm] = useState<{ id: number | null; name: string; subject: string; track: string; description: string; active: boolean }>(
    { id: null, name: "", subject: "", track: "", description: "", active: true });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminDiscussion"] });
    queryClient.invalidateQueries({ queryKey: ["discussionFeed"] });
  };
  const moderate = useMutation({
    mutationFn: (vars: { postId: number; action: "pin" | "unpin" | "hide" | "unhide" | "delete" }) =>
      api.discussionModerate({ token, ...vars }),
    onSuccess: () => { setNotice("মডারেশন হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const saveGroup = useMutation({
    mutationFn: () => api.adminSaveGroup({ token, group: { ...groupForm, name: groupForm.name.trim() } }),
    onSuccess: () => {
      setNotice("গ্রুপ সেভ হয়েছে।");
      setGroupForm({ id: null, name: "", subject: "", track: "", description: "", active: true });
      invalidate();
    },
    onError: (e) => setError(errMsg(e)),
  });
  if (data.isPending) return <p className="py-10 text-center text-[var(--dim)]">লোড হচ্ছে…</p>;
  if (!data.data) return <p role="alert" className="py-10 text-center text-red-300">{errMsg(data.error)}</p>;
  const d = data.data;
  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}
      <Card>
        <h3 className="text-lg font-bold">ডিসকাশন রিপোর্ট ({bn(d.reports.filter((r) => r.status === "pending").length)}টি অপেক্ষমাণ)</h3>
        {d.reports.length === 0 ? <p className="mt-3 text-[var(--dim)]">কোনো রিপোর্ট নেই।</p> : (
          <ul className="mt-3 space-y-2">
            {d.reports.map((r) => (
              <li key={r.id} className="rounded-2xl bg-[var(--surface2)] p-4">
                <p className="font-semibold">{r.postBody || "(ছবি/প্রশ্ন পোস্ট)"}</p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  পোস্ট: {r.postAuthor} · রিপোর্ট: {r.reporterName} — {r.reason} · {timeAgo(r.createdAt)}
                  {r.status === "resolved" ? " · সমাধান হয়েছে" : ""}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ postId: r.postId, action: "hide" })}
                    className="rounded-full bg-amber-500 px-4 py-1.5 font-bold text-black disabled:opacity-50">পোস্ট লুকান</button>
                  <button type="button" disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ postId: r.postId, action: "pin" })}
                    className="rounded-full border border-[var(--border)] px-4 py-1.5 font-bold disabled:opacity-50">পিন করুন</button>
                  <button type="button" disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ postId: r.postId, action: "delete" })}
                    className="rounded-full border border-red-500/60 px-4 py-1.5 font-bold text-red-300 disabled:opacity-50">মুছে ফেলুন</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h3 className="text-lg font-bold">ডিসকাশন গ্রুপ</h3>
        <ul className="mt-3 space-y-2">
          {d.groups.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--surface2)] p-3.5">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{g.name}{g.active ? "" : " · বন্ধ"}</span>
                <span className="text-sm text-[var(--dim)]">
                  {g.subject || g.track || "সাধারণ"} · {bn(g.memberCount)} সদস্য{g.description ? ` · ${g.description}` : ""}
                </span>
              </span>
              <button type="button" aria-label={`গ্রুপ এডিট: ${g.name}`}
                onClick={() => setGroupForm({ id: g.id, name: g.name, subject: g.subject, track: g.track, description: g.description, active: g.active })}
                className="rounded-full border border-[var(--border)] px-4 py-1.5 font-bold">এডিট</button>
            </li>
          ))}
        </ul>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(ev) => {
          ev.preventDefault();
          if (groupForm.name.trim().length < 2) { setError("গ্রুপের নাম দিন।"); return; }
          saveGroup.mutate();
        }}>
          <div>
            <label htmlFor="group-name" className={labelCls}>{groupForm.id ? "গ্রুপ এডিট" : "নতুন গ্রুপ"} — নাম</label>
            <input {...FIELDS.adminSaveGroup.group.name} id="group-name" className={inputCls} value={groupForm.name}
              onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="group-subject" className={labelCls}>বিষয় (ঐচ্ছিক)</label>
            <input {...FIELDS.adminSaveGroup.group.subject} id="group-subject" className={inputCls} value={groupForm.subject}
              onChange={(e) => setGroupForm({ ...groupForm, subject: e.target.value })} />
          </div>
          <div>
            <label htmlFor="group-track" className={labelCls}>ট্র্যাক (ঐচ্ছিক)</label>
            <select id="group-track" className={inputCls} value={groupForm.track}
              onChange={(e) => setGroupForm({ ...groupForm, track: e.target.value })}>
              <option value="">সবাই</option>
              <option value="SSC">SSC</option>
              <option value="HSC">HSC</option>
              <option value="Admission">Admission</option>
            </select>
          </div>
          <div>
            <label htmlFor="group-desc" className={labelCls}>বর্ণনা</label>
            <input {...FIELDS.adminSaveGroup.group.description} id="group-desc" className={inputCls} value={groupForm.description}
              onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={groupForm.active} className="h-5 w-5 accent-emerald-500"
              onChange={(e) => setGroupForm({ ...groupForm, active: e.target.checked })} /> চালু আছে
          </label>
          <button type="submit" disabled={saveGroup.isPending}
            className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
            {groupForm.id ? "গ্রুপ সেভ করুন" : "গ্রুপ যোগ করুন"}
          </button>
        </form>
      </Card>
    </div>
  );
}

