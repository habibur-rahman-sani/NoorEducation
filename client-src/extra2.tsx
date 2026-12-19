// Batch 3/5 client pages: Facebook-like discussion, 3-step mock exam wizard,
// step-by-step quick practice, and full history with tabs/pagination.
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./shim";
import {
Bookmark, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Flag, Heart, ImagePlus, Lightbulb,
MessageCircle, Pin, Plus, Search, Share2, ThumbsUp, Trash2, Users, X, Zap,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import {
Card, FIELDS, LETTERS, ProfileAvatar, bn, errMsg, inputCls, labelCls, timeAgo, todayKey,
type Go,
} from "./extra";

type DiscussionPost = ApiResponse<typeof api, "discussionFeed">["posts"][number];

// ---- discussion sector ----
export function DiscussionPage({ token, user, go, openProfile, goPractice, searchQuery = "" }: {
  token: string;
  user: { name: string; role: string };
  go: Go;
  openProfile: (userId: number) => void;
  goPractice: (f: Record<string, string>, title?: string) => void;
  searchQuery?: string;
}) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "friends" | "saved">("all");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  useEffect(() => { setSearch(searchQuery); }, [searchQuery]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const feed = useQuery({
    queryKey: ["discussionFeed", token, filter, groupId, search],
    queryFn: () => api.discussionFeed({ token, filter, groupId, search }),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["discussionFeed"] });
  const react = useMutation({
    mutationFn: (vars: { postId: number; kind: "like" | "love" | "insight" }) =>
      api.discussionReact({ token, ...vars }),
    onSuccess: invalidate,
    onError: (e) => setError(errMsg(e)),
  });
  const save = useMutation({
    mutationFn: (postId: number) => api.discussionSave({ token, postId }),
    onSuccess: invalidate,
    onError: (e) => setError(errMsg(e)),
  });
  const share = useMutation({
    mutationFn: (postId: number) => api.discussionShare({ token, postId, body: "" }),
    onSuccess: () => { setNotice("পোস্টটি আপনার ফিডে শেয়ার হয়েছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });
  const joinGroup = useMutation({
    mutationFn: (vars: { groupId: number; join: boolean }) => api.discussionGroupJoin({ token, ...vars }),
    onSuccess: invalidate,
    onError: (e) => setError(errMsg(e)),
  });
  const moderate = useMutation({
    mutationFn: (vars: { postId: number; action: "pin" | "unpin" | "hide" | "unhide" | "delete" }) =>
      api.discussionModerate({ token, ...vars }),
    onSuccess: () => { setNotice("হয়ে গেছে।"); invalidate(); },
    onError: (e) => setError(errMsg(e)),
  });

  const d = feed.data;
  const activeGroup = d?.groups.find((g) => g.id === groupId);
  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold">ডিসকাশন</h2>
          <p className="text-sm text-[var(--dim)]">
            প্রশ্ন করুন, উত্তর দিন, বন্ধুদের সঙ্গে পড়াশোনা নিয়ে আলোচনা করুন।
            {d && d.unseenNotifications > 0 ? ` ${bn(d.unseenNotifications)}টি নতুন নোটিফিকেশন আছে।` : ""}
          </p>
        </div>
        {d && d.unseenNotifications > 0 && (
          <button type="button" onClick={() => go("settings")}
            className="rounded-full bg-red-500 px-4 py-2 font-bold text-white">
            নোটিফিকেশন ({bn(d.unseenNotifications)})
          </button>
        )}
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search size={19} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]" aria-hidden />
          <input {...FIELDS.discussionFeed.search} aria-label="ডিসকাশনে খুঁজুন" placeholder="পোস্ট, বিষয় বা ছাত্র খুঁজুন…" value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-11 pr-4 outline-none focus:border-[var(--accent)]" />
        </div>
      </div>
      {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-500/10 px-4 py-2.5 font-semibold text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-4 py-2.5 font-semibold text-red-300">{error}</p>}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <CreatePost token={token} subjects={d?.subjects ?? []} groups={d?.groups ?? []}
            initialGroupId={groupId} onDone={() => { setNotice("পোস্ট প্রকাশ হয়েছে।"); invalidate(); }} />
          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="ফিড ধরন">
            {([["all", "সবার পোস্ট"], ["friends", "বন্ধুদের পোস্ট"], ["saved", "সেভ করা"]] as const).map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={filter === key && !groupId}
                onClick={() => { setFilter(key); setGroupId(null); }}
                className={`rounded-full px-5 py-2.5 font-bold ${filter === key && !groupId ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                {label}
              </button>
            ))}
            {activeGroup && (
              <span className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                গ্রুপ: {activeGroup.name}
                <button type="button" aria-label="গ্রুপ ফিড বন্ধ করুন" onClick={() => setGroupId(null)}>
                  <X size={16} />
                </button>
              </span>
            )}
          </div>
          {feed.isPending ? <p className="py-12 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
            : !d || d.posts.length === 0 ? (
              <Card className="mt-4 text-center">
                <MessageCircle size={40} className="mx-auto text-[var(--dim)]" aria-hidden />
                <p className="mt-3 font-bold">
                  {filter === "friends" ? "বন্ধুদের কোনো পোস্ট নেই"
                    : filter === "saved" ? "সেভ করা কোনো পোস্ট নেই"
                    : groupId ? "এই গ্রুপে এখনো পোস্ট নেই"
                    : "এখনো কোনো পোস্ট নেই"}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {filter === "friends" ? "বন্ধু যোগ করুন, অথবা সবার পোস্ট দেখুন।" : "উপরে প্রথম পোস্টটি করুন — প্রশ্ন, নোট বা টিপস শেয়ার করুন।"}
                </p>
                {filter === "friends" && (
                  <button type="button" onClick={() => go("friends")}
                    className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">বন্ধু খুঁজুন</button>
                )}
              </Card>
            ) : (
              <div className="mt-4 space-y-4">
                {d.posts.map((post) => (
                  <PostCard key={post.id} token={token} post={post} isAdmin={d.isAdmin}
                    openProfile={openProfile} goPractice={goPractice}
                    onReact={(kind) => react.mutate({ postId: post.id, kind })}
                    onSave={() => save.mutate(post.id)}
                    onShare={() => share.mutate(post.id)}
                    onModerate={(action) => moderate.mutate({ postId: post.id, action })}
                    onError={setError} />
                ))}
              </div>
            )}
        </div>

        <aside aria-label="গ্রুপসমূহ" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-24">
          <h3 className="flex items-center gap-2 font-bold"><Users size={19} /> গ্রুপ</h3>
          <ul className="mt-3 space-y-2">
            {(d?.groups ?? []).map((g) => (
              <li key={g.id} className={`rounded-2xl p-3.5 ${groupId === g.id ? "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]" : "bg-[var(--surface2)]"}`}>
                <button type="button" onClick={() => setGroupId(groupId === g.id ? null : g.id)}
                  aria-label={`গ্রুপের ফিড দেখুন: ${g.name}`} className="block w-full text-left">
                  <span className="block font-bold">{g.name}</span>
                  <span className="text-sm text-[var(--dim)]">
                    {bn(g.memberCount)} সদস্য · {bn(g.postCount)} পোস্ট
                    {g.description ? ` · ${g.description}` : ""}
                  </span>
                </button>
                <button type="button" disabled={joinGroup.isPending}
                  onClick={() => joinGroup.mutate({ groupId: g.id, join: !g.joined })}
                  aria-label={g.joined ? `${g.name} গ্রুপ ছাড়ুন` : `${g.name} গ্রুপে যোগ দিন`}
                  className={`mt-2 rounded-full px-4 py-1.5 text-sm font-bold disabled:opacity-50 ${g.joined ? "border border-[var(--border)]" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
                  {g.joined ? "সদস্য · ছাড়ুন" : "যোগ দিন"}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-[var(--dim)]">
            {user.name}, গ্রুপে যোগ দিয়ে বিষয়ভিত্তিক আলোচনায় অংশ নিন।
          </p>
        </aside>
      </div>
    </div>
  );
}

function CreatePost({ token, subjects, groups, initialGroupId, onDone }: {
  token: string; subjects: string[];
  groups: { id: number; name: string; joined: boolean }[];
  initialGroupId: number | null; onDone: () => void;
}) {
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [groupId, setGroupId] = useState<string>(initialGroupId ? String(initialGroupId) : "");
  const [image, setImage] = useState<{ dataBase64: string; mimeType: string; preview: string } | null>(null);
  const [questionSearch, setQuestionSearch] = useState("");
  const [question, setQuestion] = useState<{ id: number; text: string } | null>(null);
  const [showQuestionPicker, setShowQuestionPicker] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useState<HTMLInputElement | null>(null);
  const questionResults = useQuery({
    queryKey: ["discussionQuestionSearch", token, questionSearch],
    queryFn: () => api.listQuestions({
      token, track: "", subject, chapter: "", topic: "", subtopic: "", source: "",
      exerciseType: "", author: "", year: null, difficulty: "", search: questionSearch, kind: "mcq", limit: 5,
    }),
    enabled: showQuestionPicker && questionSearch.trim().length >= 2,
  });
  const create = useMutation({
    mutationFn: () => api.discussionCreate({
      token, body: body.trim(), subject, chapter: chapter.trim(),
      groupId: groupId ? Number(groupId) : null,
      questionId: question?.id ?? null,
      image: image ? { dataBase64: image.dataBase64, mimeType: image.mimeType } : null,
    }),
    onSuccess: () => {
      setBody(""); setChapter(""); setImage(null); setQuestion(null); setError("");
      onDone();
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <Card>
      <form onSubmit={(ev: FormEvent) => {
        ev.preventDefault();
        if (!body.trim() && !image && !question) { setError("কিছু লিখুন, ছবি দিন, বা প্রশ্ন যোগ করুন।"); return; }
        setError("");
        create.mutate();
      }}>
        <label className="sr-only" htmlFor="post-body">পোস্ট লিখুন</label>
        <textarea {...FIELDS.discussionCreate.body} id="post-body" rows={3} value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="কী নিয়ে আলোচনা করতে চান? প্রশ্ন, নোট, টিপস…"
          className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 outline-none focus:border-[var(--accent)]" />
        {image && (
          <div className="relative mt-3 inline-block">
            <img src={image.preview} alt="পোস্টের ছবির প্রিভিউ" className="max-h-52 rounded-xl object-contain" />
            <button type="button" aria-label="ছবি সরান" onClick={() => setImage(null)}
              className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white">
              <X size={16} />
            </button>
          </div>
        )}
        {question && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[var(--surface2)] p-3">
            <p className="min-w-0 flex-1 font-semibold">যোগ করা প্রশ্ন: {question.text}</p>
            <button type="button" aria-label="প্রশ্ন সরান" onClick={() => setQuestion(null)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
              <X size={15} />
            </button>
          </div>
        )}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <select aria-label="বিষয় ট্যাগ" value={subject} onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-semibold">
            <option value="">বিষয় (ঐচ্ছিক)</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input {...FIELDS.discussionCreate.chapter} aria-label="অধ্যায় ট্যাগ" placeholder="অধ্যায় (ঐচ্ছিক)" value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-semibold outline-none focus:border-[var(--accent)]" />
          <select aria-label="গ্রুপে পোস্ট করুন" value={groupId} onChange={(e) => setGroupId(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-semibold">
            <option value="">সাধারণ ফিডে</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        {showQuestionPicker && (
          <div className="mt-3 rounded-2xl bg-[var(--surface2)] p-3">
            <input {...FIELDS.listQuestions.search} aria-label="প্রশ্ন খুঁজুন" placeholder="প্রশ্নব্যাংক থেকে প্রশ্ন খুঁজুন…" value={questionSearch}
              onChange={(e) => setQuestionSearch(e.target.value)} className={inputCls} />
            <ul className="mt-2 space-y-1.5">
              {(questionResults.data?.questions ?? []).map((q) => (
                <li key={q.id}>
                  <button type="button" onClick={() => { setQuestion({ id: q.id, text: q.text }); setShowQuestionPicker(false); }}
                    aria-label={`প্রশ্ন যোগ করুন: ${q.text}`}
                    className="w-full rounded-xl bg-[var(--surface)] p-3 text-left font-semibold hover:ring-1 hover:ring-[var(--accent)]">
                    {q.text}
                    <span className="block text-xs font-normal text-[var(--dim)]">{q.subject}{q.chapter ? ` · ${q.chapter}` : ""}</span>
                  </button>
                </li>
              ))}
              {questionSearch.trim().length >= 2 && !questionResults.isPending
                && (questionResults.data?.questions ?? []).length === 0 && (
                <li className="px-2 py-2 text-sm text-[var(--dim)]">কোনো প্রশ্ন মেলেনি।</li>
              )}
            </ul>
          </div>
        )}
        {error && <p role="alert" className="mt-3 font-semibold text-red-300">{error}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input ref={(el) => { fileRef[1](el); }} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            aria-label="পোস্টে ছবি যোগ করুন"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void fileToBase64(file).then((r) => {
                setImage({ dataBase64: r.dataBase64, mimeType: r.mimeType, preview: URL.createObjectURL(file) });
              }).catch(() => setError("ছবি পড়া যায়নি। JPG/PNG/WebP ছবি দিন।"));
              e.target.value = "";
            }} />
          <button type="button" onClick={() => fileRef[0]?.click()}
            className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 font-bold">
            <ImagePlus size={17} /> ছবি
          </button>
          <button type="button" aria-expanded={showQuestionPicker}
            onClick={() => setShowQuestionPicker(!showQuestionPicker)}
            className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-2 font-bold">
            <Plus size={17} /> প্রশ্ন যোগ করুন
          </button>
          <button type="submit" disabled={create.isPending}
            className="ml-auto rounded-full bg-[var(--accent)] px-7 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            {create.isPending ? "প্রকাশ হচ্ছে…" : "পোস্ট করুন"}
          </button>
        </div>
      </form>
    </Card>
  );
}

function PostCard({ token, post, isAdmin, openProfile, goPractice, onReact, onSave, onShare, onModerate, onError }: {
  token: string; post: DiscussionPost; isAdmin: boolean;
  openProfile: (userId: number) => void;
  goPractice: (f: Record<string, string>, title?: string) => void;
  onReact: (kind: "like" | "love" | "insight") => void;
  onSave: () => void; onShare: () => void;
  onModerate: (action: "pin" | "unpin" | "hide" | "unhide" | "delete") => void;
  onError: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [notice, setNotice] = useState("");
  const comments = useQuery({
    queryKey: ["discussionComments", token, post.id],
    queryFn: () => api.discussionComments({ token, postId: post.id }),
    enabled: commentsOpen,
  });
  const addComment = useMutation({
    mutationFn: () => api.discussionAddComment({ token, postId: post.id, parentId: replyTo, body: comment.trim() }),
    onSuccess: () => {
      setComment(""); setReplyTo(null);
      queryClient.invalidateQueries({ queryKey: ["discussionComments", token, post.id] });
      queryClient.invalidateQueries({ queryKey: ["discussionFeed"] });
    },
    onError: (e) => onError(errMsg(e)),
  });
  const report = useMutation({
    mutationFn: () => api.discussionReport({ token, postId: post.id, reason: reportReason.trim() }),
    onSuccess: () => { setReportOpen(false); setReportReason(""); setNotice("রিপোর্ট অ্যাডমিনের কাছে গেছে। ধন্যবাদ।"); },
    onError: (e) => onError(errMsg(e)),
  });
  const totalReactions = post.reactions.like + post.reactions.love + post.reactions.insight;
  const topLevel = (comments.data?.comments ?? []).filter((c) => !c.parentId);
  const repliesOf = (id: number) => (comments.data?.comments ?? []).filter((c) => c.parentId === id);

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => openProfile(post.authorId)}
          aria-label={`${post.authorName}-এর প্রোফাইল দেখুন`} className="shrink-0">
          <ProfileAvatar name={post.authorName} photoUrl={post.authorPhotoUrl} avatar={post.authorAvatar} size={46} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => openProfile(post.authorId)} className="font-bold hover:underline">
              {post.authorName}
            </button>
            {post.pinned && (
              <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                <Pin size={12} /> পিন করা
              </span>
            )}
            {post.hidden && <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-300">লুকানো</span>}
          </p>
          <p className="text-sm text-[var(--dim)]">
            {timeAgo(post.createdAt)}
            {post.groupName ? ` · ${post.groupName}` : ""}
            {post.subject ? ` · ${post.subject}` : ""}
            {post.chapter ? ` · ${post.chapter}` : ""}
            {post.authorTrack ? ` · ${post.authorTrack}` : ""}
          </p>
        </div>
        {(isAdmin || post.mine) && (
          <div className="flex shrink-0 gap-1">
            {isAdmin && (
              <>
                <button type="button" aria-label={post.pinned ? "পিন সরান" : "পিন করুন"}
                  onClick={() => onModerate(post.pinned ? "unpin" : "pin")}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]">
                  <Pin size={15} />
                </button>
                <button type="button" aria-label={post.hidden ? "পোস্ট দেখান" : "পোস্ট লুকান"}
                  onClick={() => onModerate(post.hidden ? "unhide" : "hide")}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]">
                  <EyeOff size={15} />
                </button>
              </>
            )}
            <button type="button" aria-label="পোস্ট মুছুন" onClick={() => onModerate("delete")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-red-500/50 text-red-300">
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>

      {post.body && <p className="mt-3 whitespace-pre-line leading-relaxed">{post.body}</p>}
      {post.shareOf && (
        <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] p-4">
          <p className="text-sm font-bold text-[var(--dim)]">{post.shareOf.authorName}-এর পোস্ট</p>
          <p className="mt-1 whitespace-pre-line">{post.shareOf.body}</p>
        </div>
      )}
      {post.imageUrl && (
        <img src={post.imageUrl} alt="পোস্টের ছবি" className="mt-3 max-h-[480px] w-full rounded-2xl object-contain bg-black/20" />
      )}
      {post.question && (
        <div className="mt-3 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/5 p-4">
          <p className="text-sm font-bold text-[var(--accent)]">যোগ করা প্রশ্ন · {post.question.subject}{post.question.chapter ? ` · ${post.question.chapter}` : ""}</p>
          <p className="mt-1 font-semibold">{post.question.text}</p>
          <button type="button"
            onClick={() => goPractice(
              { subject: post.question?.subject ?? "", chapter: post.question?.chapter ?? "" },
              `প্র্যাকটিস — ${post.question?.subject ?? ""}`,
            )}
            className="mt-2.5 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]">
            এই অধ্যায় প্র্যাকটিস করুন
          </button>
        </div>
      )}
      {notice && <p role="status" className="mt-2 text-sm font-semibold text-emerald-300">{notice}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
        <button type="button" aria-pressed={post.myReaction === "like"} aria-label="লাইক করুন"
          onClick={() => onReact("like")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold ${post.myReaction === "like" ? "bg-blue-500/15 text-blue-300" : "bg-[var(--surface2)]"}`}>
          <ThumbsUp size={16} className={post.myReaction === "like" ? "fill-blue-400" : ""} /> {bn(post.reactions.like)}
        </button>
        <button type="button" aria-pressed={post.myReaction === "love"} aria-label="ভালোবাসা দিন"
          onClick={() => onReact("love")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold ${post.myReaction === "love" ? "bg-red-500/15 text-red-300" : "bg-[var(--surface2)]"}`}>
          <Heart size={16} className={post.myReaction === "love" ? "fill-red-400 text-red-400" : ""} /> {bn(post.reactions.love)}
        </button>
        <button type="button" aria-pressed={post.myReaction === "insight"} aria-label="উপকারী মনে করুন"
          onClick={() => onReact("insight")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold ${post.myReaction === "insight" ? "bg-amber-500/15 text-amber-300" : "bg-[var(--surface2)]"}`}>
          <Lightbulb size={16} /> {bn(post.reactions.insight)}
        </button>
        <span className="text-xs text-[var(--dim)]" aria-hidden>{bn(totalReactions)} রিঅ্যাকশন</span>
        <button type="button" aria-expanded={commentsOpen} onClick={() => setCommentsOpen(!commentsOpen)}
          className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-bold">
          <MessageCircle size={16} /> মন্তব্য {bn(post.commentCount)}
        </button>
        <button type="button" onClick={onShare} aria-label="পোস্ট শেয়ার করুন"
          className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2 text-sm font-bold">
          <Share2 size={16} /> শেয়ার{post.shareCount ? ` ${bn(post.shareCount)}` : ""}
        </button>
        <button type="button" aria-pressed={post.savedByMe} onClick={onSave}
          aria-label={post.savedByMe ? "সেভ সরান" : "পোস্ট সেভ করুন"}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold ${post.savedByMe ? "bg-amber-500/15 text-amber-300" : "bg-[var(--surface2)]"}`}>
          <Bookmark size={16} className={post.savedByMe ? "fill-amber-400" : ""} /> সেভ
        </button>
        {!post.mine && (
          <button type="button" aria-expanded={reportOpen} onClick={() => setReportOpen(!reportOpen)}
            aria-label="পোস্ট রিপোর্ট করুন"
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-[var(--dim)] hover:text-red-300">
            <Flag size={16} />
          </button>
        )}
      </div>

      {reportOpen && (
        <form className="mt-3 flex gap-2" onSubmit={(ev) => {
          ev.preventDefault();
          if (reportReason.trim().length < 2) { onError("রিপোর্টের কারণ লিখুন।"); return; }
          report.mutate();
        }}>
          <input {...FIELDS.discussionReport.reason} aria-label="রিপোর্টের কারণ" placeholder="রিপোর্টের কারণ লিখুন…" value={reportReason}
            onChange={(e) => setReportReason(e.target.value)} className={inputCls} />
          <button type="submit" disabled={report.isPending}
            className="shrink-0 rounded-xl bg-red-600 px-5 font-bold text-white disabled:opacity-50">রিপোর্ট পাঠান</button>
        </form>
      )}

      {commentsOpen && (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          {comments.isPending ? <p className="text-sm text-[var(--dim)]">মন্তব্য লোড হচ্ছে…</p> : (
            <ul className="space-y-3">
              {topLevel.length === 0 && <li className="text-sm text-[var(--dim)]">প্রথম মন্তব্যটি করুন।</li>}
              {topLevel.map((c) => (
                <li key={c.id}>
                  <div className="flex gap-2.5">
                    <button type="button" onClick={() => openProfile(c.authorId)}
                      aria-label={`${c.authorName}-এর প্রোফাইল`} className="shrink-0">
                      <ProfileAvatar name={c.authorName} photoUrl={c.authorPhotoUrl} avatar={c.authorAvatar} size={36} />
                    </button>
                    <div className="min-w-0 flex-1 rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5">
                      <p className="font-bold">{c.authorName}
                        <span className="ml-2 text-xs font-normal text-[var(--dim)]">{timeAgo(c.createdAt)}</span>
                      </p>
                      <p className="whitespace-pre-line">{c.body}</p>
                      <button type="button" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                        className="mt-1 text-sm font-bold text-[var(--accent)]">
                        {replyTo === c.id ? "উত্তর বাতিল" : "উত্তর দিন"}
                      </button>
                    </div>
                  </div>
                  {repliesOf(c.id).length > 0 && (
                    <ul className="ml-12 mt-2 space-y-2">
                      {repliesOf(c.id).map((r) => (
                        <li key={r.id} className="flex gap-2.5">
                          <ProfileAvatar name={r.authorName} photoUrl={r.authorPhotoUrl} avatar={r.authorAvatar} size={30} />
                          <div className="min-w-0 flex-1 rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5">
                            <p className="font-bold">{r.authorName}
                              <span className="ml-2 text-xs font-normal text-[var(--dim)]">{timeAgo(r.createdAt)}</span>
                            </p>
                            <p className="whitespace-pre-line">{r.body}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form className="mt-3 flex gap-2" onSubmit={(ev) => {
            ev.preventDefault();
            if (!comment.trim()) { onError("মন্তব্য লিখুন।"); return; }
            addComment.mutate();
          }}>
            <input {...FIELDS.discussionAddComment.body}
              aria-label={replyTo ? "উত্তর লিখুন" : "মন্তব্য লিখুন"}
              placeholder={replyTo ? "উত্তর লিখুন…" : "মন্তব্য লিখুন…"}
              value={comment} onChange={(e) => setComment(e.target.value)} className={inputCls} />
            <button type="submit" disabled={addComment.isPending}
              className="shrink-0 rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)] disabled:opacity-50">
              পাঠান
            </button>
          </form>
        </div>
      )}
    </article>
  );
}

// ---- 3-step mock exam wizard ----
const STANDARDS: { key: string; label: string; sources: string[]; exerciseType: string }[] = [
  { key: "engineering", label: "Engineering (বুয়েট/রুয়েট/কুয়েট)", sources: ["বুয়েট", "রুয়েট", "কুয়েট", "চুয়েট", "গুচ্ছ ইঞ্জিনিয়ারিং"], exerciseType: "" },
  { key: "varsity", label: "Varsity (ঢাবি/রাবি/চবি)", sources: ["ঢাবি", "রাবি", "চবি", "জাবি", "ভার্সিটি"], exerciseType: "" },
  { key: "medical", label: "Medical", sources: ["মেডিকেল"], exerciseType: "" },
  { key: "academic", label: "Academic (বোর্ড)", sources: ["বোর্ড"], exerciseType: "" },
  { key: "book", label: "মূল বই", sources: [], exerciseType: "book" },
  { key: "all", label: "সব স্ট্যান্ডার্ড", sources: [], exerciseType: "" },
];

export function MockWizard({ token, onLaunched }: {
  token: string; onLaunched: (attemptId: number, note: string) => void;
}) {
  const [step, setStep] = useState(1);
  const [subject, setSubject] = useState("");
  const [paper, setPaper] = useState("");
  const [chapters, setChapters] = useState<Set<string>>(new Set());
  const [topics, setTopics] = useState<Set<string>>(new Set());
  const [standard, setStandard] = useState("all");
  const [qtype, setQtype] = useState<"mcq" | "cq" | "written">("mcq");
  const [count, setCount] = useState("20");
  const [minutes, setMinutes] = useState("20");
  const [negative, setNegative] = useState(true);
  const [includeMistakes, setIncludeMistakes] = useState(false);
  const [validation, setValidation] = useState("");
  const [error, setError] = useState("");
  const taxonomy = useQuery({
    queryKey: ["taxonomyProgress", token],
    queryFn: () => api.taxonomyProgress({ token }),
  });
  const subjects = taxonomy.data?.subjects ?? [];
  const activeSubject = subjects.find((s) => s.subject === subject);
  const chapterRows = (activeSubject?.chapters ?? []).filter((c) => !paper || !c.paper || c.paper === paper);
  const topicRows = chapterRows
    .filter((c) => chapters.size === 0 || chapters.has(c.chapter))
    .flatMap((c) => c.topics.map((t) => ({ ...t, chapter: c.chapter })));
  const poolEstimate = (() => {
    if (!activeSubject) return 0;
    if (topics.size) return topicRows.filter((t) => topics.has(t.topic)).reduce((s, t) => s + t.total, 0);
    if (chapters.size) return chapterRows.filter((c) => chapters.has(c.chapter)).reduce((s, c) => s + c.total, 0);
    return activeSubject.total;
  })();
  const std = STANDARDS.find((s) => s.key === standard) ?? STANDARDS[STANDARDS.length - 1];
  const start = useMutation({
    mutationFn: () => api.startMockExam({
      token,
      title: `মক পরীক্ষা — ${subject}${chapters.size === 1 ? ` · ${[...chapters][0]}` : ""} (${std?.label ?? ""})`,
      subjects: subject ? [subject] : [],
      chapters: [...chapters], topics: [...topics],
      sources: std?.sources ?? [], exerciseType: std?.exerciseType ?? "",
      qtype, count: Number(count) || 20, minutes: Number(minutes) || 20,
      negativeMark: negative ? 0.25 : 0, includeMistakes,
      feedback: "end", dayKey: todayKey(),
    }),
    onSuccess: (r) => onLaunched(r.attemptId, r.note),
    onError: (e) => setError(errMsg(e)),
  });
  const toggle = (set: Set<string>, value: string, apply: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value); else next.add(value);
    apply(next);
  };
  const confirmStart = () => {
    const wanted = Number(count) || 0;
    if (!subject) { setValidation("আগে বিষয় বেছে নিন (ধাপ ১)।"); return; }
    if (wanted < 1) { setValidation("প্রশ্ন সংখ্যা অন্তত ১ হতে হবে।"); return; }
    if (poolEstimate === 0) {
      setValidation("এই নির্বাচনে কোনো প্রশ্ন নেই। অধ্যায়/টপিক বদলে আবার চেষ্টা করুন।");
      return;
    }
    if (qtype === "cq") {
      setValidation("সৃজনশীল (CQ) পরীক্ষায় উদ্দীপকসহ ক-খ-গ-ঘ অংশ আসবে, উত্তর নিজে লিখে মিলিয়ে দেখবেন। এই নির্বাচনে CQ না থাকলে পরীক্ষা শুরু হবে না — তখন MCQ বেছে নিন।");
      return;
    }
    if (poolEstimate < wanted) {
      setValidation(`পুলে আনুমানিক ${poolEstimate}টি প্রশ্ন আছে, আপনি চেয়েছেন ${wanted}টি। পরীক্ষায় ${poolEstimate}টিই আসবে। তবু শুরু করবেন?`);
      return;
    }
    setError("");
    start.mutate();
  };

  return (
    <Card className="mt-4">
      <h3 className="text-lg font-bold">মক পরীক্ষা বানান</h3>
      <ol className="mt-3 flex flex-wrap gap-2" aria-label="মক পরীক্ষার ধাপ">
        {["বিষয় ও অধ্যায়", "স্ট্যান্ডার্ড", "নিশ্চিত করুন"].map((label, i) => (
          <li key={label}>
            <button type="button" aria-current={step === i + 1 ? "step" : undefined}
              onClick={() => { if (i + 1 < step) setStep(i + 1); }}
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-bold ${step === i + 1 ? "bg-[var(--accent)] text-[var(--on-accent)]" : step > i + 1 ? "bg-emerald-500/15 text-emerald-300" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/25 text-sm">
                {step > i + 1 ? <Check size={14} /> : bn(i + 1)}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ol>

      {taxonomy.isPending ? <p className="py-8 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : step === 1 ? (
        <div className="mt-5">
          <p className="font-bold">১. বিষয় বেছে নিন</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {subjects.map((s) => (
              <button key={s.subject} type="button" aria-pressed={subject === s.subject}
                onClick={() => { setSubject(s.subject); setPaper(""); setChapters(new Set()); setTopics(new Set()); }}
                className={`rounded-full px-4 py-2 font-bold ${subject === s.subject ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                {s.subject} <span className="text-sm font-semibold opacity-80">({bn(s.attempted)}/{bn(s.total)})</span>
              </button>
            ))}
          </div>
          {activeSubject && activeSubject.papers.length > 0 && (
            <>
              <p className="mt-5 font-bold">পত্র</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" aria-pressed={!paper} onClick={() => { setPaper(""); setChapters(new Set()); setTopics(new Set()); }}
                  className={`rounded-full px-4 py-2 font-bold ${!paper ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                  দুই পত্রই
                </button>
                {activeSubject.papers.map((p) => (
                  <button key={p.paper} type="button" aria-pressed={paper === p.paper}
                    onClick={() => { setPaper(p.paper); setChapters(new Set()); setTopics(new Set()); }}
                    className={`rounded-full px-4 py-2 font-bold ${paper === p.paper ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                    {p.paper} ({bn(p.total)}টি)
                  </button>
                ))}
              </div>
            </>
          )}
          {activeSubject && (
            <>
              <p className="mt-5 font-bold">অধ্যায় বেছে নিন <span className="text-sm font-semibold text-[var(--dim)]">(খালি রাখলে সব অধ্যায় · সংখ্যা: চেষ্টা করা/মোট)</span></p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {chapterRows.map((c) => (
                  <label key={c.chapter} className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3.5 font-semibold ${chapters.has(c.chapter) ? "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]" : "bg-[var(--surface2)]"}`}>
                    <input type="checkbox" checked={chapters.has(c.chapter)}
                      aria-label={`অধ্যায় ${c.chapter}`}
                      onChange={() => toggle(chapters, c.chapter, setChapters)}
                      className="h-5 w-5 shrink-0 accent-emerald-500" />
                    <span className="min-w-0 flex-1">{c.chapter}{c.paper ? <span className="text-sm text-[var(--dim)]"> · {c.paper}</span> : ""}</span>
                    <span className="text-sm text-[var(--dim)]">{bn(c.attempted)}/{bn(c.total)}</span>
                  </label>
                ))}
              </div>
              {topicRows.length > 0 && (
                <>
                  <p className="mt-5 font-bold">টপিক <span className="text-sm font-semibold text-[var(--dim)]">(ঐচ্ছিক — খালি রাখলে বেছে নেওয়া অধ্যায়ের সব টপিক)</span></p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {topicRows.map((t) => (
                      <button key={`${t.chapter}|${t.topic}`} type="button" aria-pressed={topics.has(t.topic)}
                        onClick={() => toggle(topics, t.topic, setTopics)}
                        className={`rounded-full px-4 py-2 text-sm font-bold ${topics.has(t.topic) ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                        {t.topic} ({bn(t.attempted)}/{bn(t.total)})
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {error && <p role="alert" className="mt-3 font-semibold text-red-300">{error}</p>}
          <button type="button" disabled={!subject}
            onClick={() => { if (!subject) { setError("আগে বিষয় বেছে নিন।"); return; } setError(""); setStep(2); }}
            className="mt-6 flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
            পরের ধাপ <ChevronRight size={18} />
          </button>
          {!subject && <p className="mt-2 text-sm text-[var(--dim)]">বিষয় বেছে নিলেই পরের ধাপে যাওয়া যাবে।</p>}
        </div>
      ) : step === 2 ? (
        <div className="mt-5">
          <p className="font-bold">২. কোন স্ট্যান্ডার্ডের প্রশ্ন?</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {STANDARDS.map((s) => (
              <label key={s.key} className={`flex cursor-pointer items-center gap-3 rounded-2xl p-4 font-bold ${standard === s.key ? "bg-[var(--accent)]/10 ring-1 ring-[var(--accent)]" : "bg-[var(--surface2)]"}`}>
                <input type="radio" name="mock-standard" checked={standard === s.key}
                  aria-label={`স্ট্যান্ডার্ড ${s.label}`}
                  onChange={() => setStandard(s.key)} className="h-5 w-5 accent-emerald-500" />
                {s.label}
              </label>
            ))}
          </div>
          <p className="mt-3 text-sm text-[var(--dim)]">
            {subject}{chapters.size ? ` · ${bn(chapters.size)}টি অধ্যায়` : " · সব অধ্যায়"}
            {topics.size ? ` · ${bn(topics.size)}টি টপিক` : ""} — আনুমানিক পুল {bn(poolEstimate)}টি প্রশ্ন
            (স্ট্যান্ডার্ড অনুযায়ী কমতে পারে)।
          </p>
          <div className="mt-6 flex gap-2">
            <button type="button" onClick={() => setStep(1)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] px-6 py-3 font-bold">
              <ChevronLeft size={18} /> আগের ধাপ
            </button>
            <button type="button" onClick={() => setStep(3)}
              className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 font-bold text-[var(--on-accent)]">
              পরের ধাপ <ChevronRight size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <p className="font-bold">৩. নিশ্চিত করুন</p>
          <div className="mt-3 rounded-2xl bg-[var(--surface2)] p-4 leading-relaxed">
            <p><strong>{subject}</strong>{paper ? ` · ${paper}` : ""} · {std?.label}</p>
            <p className="text-sm text-[var(--dim)]">
              {chapters.size ? `অধ্যায়: ${[...chapters].join(", ")}` : "সব অধ্যায়"}
              {topics.size ? ` · টপিক: ${[...topics].join(", ")}` : ""}
              {" "}· আনুমানিক পুল {bn(poolEstimate)}টি
            </p>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-2 font-bold">প্রশ্নের ধরন</legend>
            <div className="flex flex-wrap gap-2">
              {([["mcq", "MCQ"], ["cq", "সৃজনশীল (CQ)"], ["written", "লিখিত (Written)"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={qtype === value} onClick={() => setQtype(value)}
                  className={`rounded-full px-5 py-2.5 font-bold ${qtype === value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                  {label}
                </button>
              ))}
            </div>
            {qtype === "written" && <p className="mt-2 text-sm text-[var(--dim)]">লিখিত মোডে অপশন দেখা যাবে না — নিজে উত্তর লিখে তারপর সঠিক উত্তর মিলিয়ে দেখবেন।</p>}
            {qtype === "cq" && <p className="mt-2 text-sm text-[var(--dim)]">CQ-তে উদ্দীপকসহ ক-খ-গ-ঘ অংশ আসবে, উত্তর লিখে নমুনা উত্তরের সঙ্গে মেলাবেন।</p>}
          </fieldset>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mock-count" className={labelCls}>প্রশ্ন সংখ্যা</label>
              <input {...FIELDS.startMockExam.count} id="mock-count" className={inputCls}
                value={count} onChange={(e) => setCount(e.target.value)} />
            </div>
            <div>
              <label htmlFor="mock-minutes" className={labelCls}>মোট সময় (মিনিট)</label>
              <input {...FIELDS.startMockExam.minutes} id="mock-minutes" className={inputCls}
                value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface2)] p-4 font-semibold">
              <span>আগের ভুল প্রশ্ন আগে রাখুন
                <span className="block text-sm font-normal text-[var(--dim)]">
                  ভুলের খাতায় এখন {bn(taxonomy.data?.mistakeCount ?? 0)}টি প্রশ্ন আছে
                </span>
              </span>
              <input type="checkbox" checked={includeMistakes} aria-label="আগের ভুল প্রশ্ন রাখুন"
                onChange={(e) => setIncludeMistakes(e.target.checked)} className="h-6 w-6 accent-emerald-500" />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface2)] p-4 font-semibold">
              <span>নেগেটিভ মার্কিং
                <span className="block text-sm font-normal text-[var(--dim)]">ভুল উত্তরে −০.২৫ কাটা যাবে (শুধু MCQ)</span>
              </span>
              <input type="checkbox" checked={negative} aria-label="নেগেটিভ মার্কিং"
                onChange={(e) => setNegative(e.target.checked)} className="h-6 w-6 accent-emerald-500" />
            </label>
          </div>
          {error && <p role="alert" className="mt-3 font-semibold text-red-300">{error}</p>}
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep(2)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] px-6 py-3 font-bold">
              <ChevronLeft size={18} /> আগের ধাপ
            </button>
            <button type="button" disabled={start.isPending} onClick={confirmStart}
              className="rounded-full bg-[var(--accent)] px-8 py-3 text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
              {start.isPending ? "তৈরি হচ্ছে…" : "মক পরীক্ষা শুরু করুন"}
            </button>
          </div>
        </div>
      )}

      {validation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="alertdialog" aria-modal="true" aria-label="নিশ্চিত করুন">
          <div className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-6">
            <h3 className="text-lg font-bold">একটু দেখে নিন</h3>
            <p className="mt-2 leading-relaxed text-[var(--dim)]">{validation}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" disabled={start.isPending}
                onClick={() => { setValidation(""); setError(""); start.mutate(); }}
                className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                তবু শুরু করুন
              </button>
              <button type="button" onClick={() => setValidation("")}
                className="rounded-full border border-[var(--border)] px-6 py-2.5 font-bold">বদলে নিই</button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

// ---- quick practice step flow ----
export function QuickFlow({ token, onLaunched }: {
  token: string; onLaunched: (attemptId: number, note: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [subject, setSubject] = useState("");
  const [paper, setPaper] = useState("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState("10");
  const [feedback, setFeedback] = useState<"instant" | "end">("instant");
  const [error, setError] = useState("");
  const taxonomy = useQuery({
    queryKey: ["taxonomyProgress", token],
    queryFn: () => api.taxonomyProgress({ token }),
  });
  const subjects = taxonomy.data?.subjects ?? [];
  const activeSubject = subjects.find((s) => s.subject === subject);
  const chapterRows = (activeSubject?.chapters ?? []).filter((c) => !paper || !c.paper || c.paper === paper);
  const activeChapter = chapterRows.find((c) => c.chapter === chapter);
  const steps = ["বিষয়", "পত্র", "অধ্যায়", "টপিক", "শুরু"];
  const start = useMutation({
    mutationFn: () => api.startMockExam({
      token,
      title: `Quick Practice — ${subject}${chapter ? ` · ${chapter}` : ""}${topic ? ` · ${topic}` : ""}`,
      subjects: subject ? [subject] : [], chapters: chapter ? [chapter] : [],
      topics: topic ? [topic] : [], sources: [], exerciseType: "",
      qtype: "mcq", count: Number(count) || 10, minutes: Number(count) || 10,
      negativeMark: 0, includeMistakes: false, feedback, dayKey: todayKey(),
    }),
    onSuccess: (r) => onLaunched(r.attemptId, r.note),
    onError: (e) => setError(errMsg(e)),
  });
  const chip = (active: boolean) =>
    `rounded-full px-4 py-2.5 font-bold ${active ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`;

  return (
    <Card className="mt-4">
      <h3 className="flex items-center gap-2 text-lg font-bold">
        <Zap size={21} className="text-amber-400" /> Quick Practice
      </h3>
      <p className="mt-1 text-sm text-[var(--dim)]">ধাপে ধাপে বেছে ছোট পরীক্ষা — বিষয় → পত্র → অধ্যায় → টপিক।</p>
      <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Quick Practice ধাপ">
        {steps.map((label, i) => (
          <li key={label}>
            <button type="button" aria-current={step === i ? "step" : undefined}
              onClick={() => { if (i < step) setStep(i); }}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${step === i ? "bg-[var(--accent)] text-[var(--on-accent)]" : step > i ? "bg-emerald-500/15 text-emerald-300" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {bn(i + 1)}. {label}
            </button>
          </li>
        ))}
      </ol>
      {(subject || chapter || topic) && (
        <p className="mt-3 text-sm font-semibold text-[var(--dim)]" role="status">
          বেছে নিয়েছেন: {[subject, paper, chapter, topic].filter(Boolean).join(" › ")}
        </p>
      )}
      {taxonomy.isPending ? <p className="py-8 text-center text-[var(--dim)]">লোড হচ্ছে…</p> : (
        <div className="mt-4">
          {step === 0 && (
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => (
                <button key={s.subject} type="button" aria-pressed={subject === s.subject}
                  onClick={() => { setSubject(s.subject); setPaper(""); setChapter(""); setTopic(""); setStep(1); }}
                  className={chip(subject === s.subject)}>
                  {s.subject} ({bn(s.attempted)}/{bn(s.total)})
                </button>
              ))}
            </div>
          )}
          {step === 1 && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setPaper(""); setStep(2); }} className={chip(!paper)}>দুই পত্রই</button>
              {(activeSubject?.papers ?? []).map((p) => (
                <button key={p.paper} type="button" aria-pressed={paper === p.paper}
                  onClick={() => { setPaper(p.paper); setChapter(""); setTopic(""); setStep(2); }}
                  className={chip(paper === p.paper)}>
                  {p.paper} ({bn(p.total)}টি)
                </button>
              ))}
              {(activeSubject?.papers ?? []).length === 0 && (
                <p className="text-[var(--dim)]">এই বিষয়ে পত্র ভাগ নেই — “দুই পত্রই” চাপুন।</p>
              )}
            </div>
          )}
          {step === 2 && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setChapter(""); setTopic(""); setStep(4); }} className={chip(!chapter)}>
                সব অধ্যায়
              </button>
              {chapterRows.map((c) => (
                <button key={c.chapter} type="button" aria-pressed={chapter === c.chapter}
                  onClick={() => { setChapter(c.chapter); setTopic(""); setStep(3); }}
                  className={chip(chapter === c.chapter)}>
                  {c.chapter} ({bn(c.attempted)}/{bn(c.total)})
                </button>
              ))}
            </div>
          )}
          {step === 3 && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setTopic(""); setStep(4); }} className={chip(!topic)}>
                সব টপিক
              </button>
              {(activeChapter?.topics ?? []).map((t) => (
                <button key={t.topic} type="button" aria-pressed={topic === t.topic}
                  onClick={() => { setTopic(t.topic); setStep(4); }}
                  className={chip(topic === t.topic)}>
                  {t.topic} ({bn(t.attempted)}/{bn(t.total)})
                </button>
              ))}
              {(activeChapter?.topics ?? []).length === 0 && (
                <p className="text-[var(--dim)]">এই অধ্যায়ে টপিক ভাগ নেই — “সব টপিক” চাপুন।</p>
              )}
            </div>
          )}
          {step === 4 && (
            <div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="quick-count" className={labelCls}>প্রশ্ন সংখ্যা</label>
                  <input {...FIELDS.startMockExam.count} id="quick-count" className={inputCls}
                    value={count} onChange={(e) => setCount(e.target.value)} />
                </div>
                <fieldset>
                  <legend className={labelCls}>ফলাফল কখন দেখবেন?</legend>
                  <div className="flex flex-wrap gap-2">
                    {([["instant", "তাৎক্ষণিক"], ["end", "শেষে"]] as const).map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={feedback === value}
                        onClick={() => setFeedback(value)} className={chip(feedback === value)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              {error && <p role="alert" className="mt-3 font-semibold text-red-300">{error}</p>}
              <button type="button" disabled={start.isPending || !subject}
                onClick={() => { setError(""); start.mutate(); }}
                className="mt-5 flex items-center gap-2 rounded-full bg-[var(--accent)] px-8 py-3 text-lg font-bold text-[var(--on-accent)] disabled:opacity-50">
                <Zap size={20} /> {start.isPending ? "তৈরি হচ্ছে…" : "Quick Practice শুরু করুন"}
              </button>
            </div>
          )}
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)}
              className="mt-5 flex items-center gap-1.5 rounded-full border border-[var(--border)] px-5 py-2 font-bold">
              <ChevronLeft size={17} /> আগের ধাপ
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

// ---- full history ----
type HistoryTab = "bookmarked" | "mistakes" | "examMistakes" | "exams";
const PAGE_SIZE = 10;
export function HistoryFull({ token, go, openResult, onLaunched, searchQuery = "" }: {
  token: string; go: Go;
  openResult: (attemptId: number) => void;
  onLaunched: (attemptId: number, note: string) => void;
  searchQuery?: string;
}) {
  const [bookMode, setBookMode] = useState(true);
  const [tab, setTab] = useState<HistoryTab>("exams");
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(0);
  const history = useQuery({
    queryKey: ["historyData", token],
    queryFn: () => api.historyData({ token }),
  });
  const catalog = useQuery({
    queryKey: ["examCatalog", token],
    queryFn: () => api.examCatalog({ token }),
  });
  const d = history.data;
  const rows = tab === "bookmarked" ? (d?.bookmarked ?? [])
    : tab === "mistakes" ? (d?.mistakes ?? [])
    : tab === "examMistakes" ? (d?.examMistakes ?? []) : [];
  const subjectCounts = new Map<string, number>();
  for (const r of rows) subjectCounts.set(r.subject, (subjectCounts.get(r.subject) ?? 0) + 1);
  const histNeedle = searchQuery.trim().toLowerCase();
  const filtered = rows.filter((r) =>
    (!subject || r.subject === subject) &&
    (!histNeedle || (r.text + " " + r.subject + " " + r.chapter + " " + r.topic + " " + r.correctText).toLowerCase().includes(histNeedle)));
  const visibleExams = (d?.exams ?? []).filter((e) =>
    !histNeedle || e.title.toLowerCase().includes(histNeedle));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const tabs: [HistoryTab, string, number][] = [
    ["bookmarked", "বুকমার্ক করা", d?.bookmarked.length ?? 0],
    ["mistakes", "প্র্যাকটিসে ভুল", d?.mistakes.length ?? 0],
    ["examMistakes", "পরীক্ষায় ভুল", d?.examMistakes.length ?? 0],
    ["exams", "পরীক্ষার ইতিহাস", d?.exams.length ?? 0],
  ];
  return (
    <div className="py-6">
      <h2 className="text-2xl font-bold">হিস্ট্রি</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">বুকমার্ক, ভুলের খাতা আর পরীক্ষা — সব এক জায়গায়, সঠিক উত্তরের লেখাসহ।</p>
      {searchQuery && (
        <p role="status" className="mt-3 rounded-xl bg-[var(--accent)]/10 px-4 py-2.5 text-sm font-semibold">
          “{searchQuery}” খোঁজায় এই ট্যাবে {bn(tab === "exams" ? visibleExams.length : filtered.length)}টি ফলাফল।
        </p>
      )}
      <button type="button" onClick={() => setBookMode(!bookMode)} aria-pressed={bookMode}
        aria-label={bookMode ? "বই মোড বন্ধ করুন (উত্তর লুকান)" : "বই মোড চালু করুন (সব উত্তর খোলা)"}
        className={`fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full px-5 py-3.5 font-bold shadow-2xl ring-1 ring-black/30 md:bottom-8 md:right-8 ${
          bookMode ? "bg-[var(--amber)] text-black" : "bg-[var(--surface)] text-[var(--text)]"}`}>
        {bookMode ? <EyeOff size={20} /> : <Eye size={20} />}
        {bookMode ? "বই মোড চালু" : "বই মোড"}
      </button>
      {catalog.data?.inProgress && (
        <Card className="mt-4 !border-amber-500/60">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <h3 className="font-bold">অসমাপ্ত পরীক্ষা: {catalog.data.inProgress.title}</h3>
              <p className="text-sm text-[var(--dim)]">
                {bn(catalog.data.inProgress.answeredCount)}/{bn(catalog.data.inProgress.questionCount)}টি উত্তর দেওয়া
              </p>
            </div>
            <button type="button" onClick={() => onLaunched(catalog.data?.inProgress?.id ?? 0, "")}
              className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">চালিয়ে যান</button>
          </div>
        </Card>
      )}
      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="হিস্ট্রি ট্যাব">
        {tabs.map(([key, label, count]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            onClick={() => { setTab(key); setSubject(""); setPage(0); }}
            className={`rounded-full px-5 py-2.5 font-bold ${tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label} ({bn(count)})
          </button>
        ))}
      </div>

      {history.isPending ? <p className="py-12 text-center text-[var(--dim)]">লোড হচ্ছে…</p>
        : tab === "exams" ? (
          visibleExams.length === 0 ? (
            <Card className="mt-4 text-center">
              <p className="font-bold">এখনো কোনো পরীক্ষা সাবমিট হয়নি</p>
              <button type="button" onClick={() => go("exam")}
                className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">পরীক্ষা শুরু করুন</button>
            </Card>
          ) : (
            <ul className="mt-4 space-y-2">
              {visibleExams.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE).map((exam) => (
                <li key={exam.id}>
                  <button type="button" onClick={() => openResult(exam.id)}
                    aria-label={`রেজাল্ট ও রিভিউ: ${exam.title}`}
                    className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{exam.title}</span>
                      <span className="block text-sm text-[var(--dim)]">
                        ✓{bn(exam.correctCount)} ✗{bn(exam.wrongCount)} বাদ {bn(exam.skippedCount)}
                        {exam.submittedAt ? ` · ${new Date(exam.submittedAt).toLocaleString("bn-BD")}` : ""}
                      </span>
                    </span>
                    <span className="text-lg font-bold">{bn(exam.score)}/{bn(exam.totalMarks)}</span>
                    <span className="font-bold text-[var(--accent)]">রিভিউ →</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            {subjectCounts.size > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="বিষয় দিয়ে ছাঁকুন">
                <button type="button" aria-pressed={!subject} onClick={() => { setSubject(""); setPage(0); }}
                  className={`rounded-full px-4 py-2 text-sm font-bold ${!subject ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                  সব বিষয় ({bn(rows.length)})
                </button>
                {[...subjectCounts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => (
                  <button key={name} type="button" aria-pressed={subject === name}
                    onClick={() => { setSubject(name); setPage(0); }}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${subject === name ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                    {name} ({bn(count)})
                  </button>
                ))}
              </div>
            )}
            {filtered.length === 0 ? (
              <Card className="mt-4 text-center">
                <p className="font-bold">
                  {tab === "bookmarked" ? "কোনো বুকমার্ক করা প্রশ্ন নেই"
                    : tab === "mistakes" ? "প্র্যাকটিসে ভুলের খাতা খালি — দারুণ!"
                    : "পরীক্ষায় ভুলের খাতা খালি — দারুণ!"}
                </p>
                <button type="button" onClick={() => go("qbank")}
                  className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)]">প্রশ্নব্যাংকে যান</button>
              </Card>
            ) : (
              <ul className="mt-4 space-y-3">
                {pageRows.map((r, i) => (
                  <li key={r.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <p className="font-semibold leading-relaxed">
                      <span className="text-[var(--dim)]">{bn(safePage * PAGE_SIZE + i + 1)}. </span>{r.text}
                    </p>
                    {bookMode && <p className="mt-1.5 font-bold text-emerald-300">সঠিক উত্তর: {r.correctText || "—"}</p>}
                    {bookMode && r.explanation && <p className="mt-1 leading-relaxed text-[var(--dim)]">{r.explanation}</p>}
                    <p className="mt-2 text-sm text-[var(--dim)]">
                      {r.subject}{r.chapter ? ` · ${r.chapter}` : ""}{r.topic ? ` · টপিক: ${r.topic}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

      {(() => {
        const total = tab === "exams" ? visibleExams.length : filtered.length;
        const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        if (pages <= 1) return null;
        const current = tab === "exams" ? page : safePage;
        return (
          <nav className="mt-5 flex items-center justify-center gap-2" aria-label="পেজ বাছাই">
            <button type="button" aria-label="আগের পেজ" disabled={current === 0}
              onClick={() => setPage(Math.max(0, current - 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40">
              <ChevronLeft size={18} />
            </button>
            {Array.from({ length: pages }, (_, i) => i)
              .filter((i) => i === 0 || i === pages - 1 || Math.abs(i - current) <= 2)
              .map((i) => (
                <button key={i} type="button" aria-label={`পেজ ${bn(i + 1)}`} aria-current={current === i ? "page" : undefined}
                  onClick={() => setPage(i)}
                  className={`h-10 min-w-10 rounded-full px-3 font-bold ${current === i ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}>
                  {bn(i + 1)}
                </button>
              ))}
            <button type="button" aria-label="পরের পেজ" disabled={current >= pages - 1}
              onClick={() => setPage(Math.min(pages - 1, current + 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-40">
              <ChevronRight size={18} />
            </button>
          </nav>
        );
      })()}
      <p className="mt-4 text-center text-sm text-[var(--dim)]">
        উত্তরসহ প্র্যাকটিস করতে <button type="button" onClick={() => go(tab === "bookmarked" ? "saved" : tab === "examMistakes" ? "examMistakes" : "mistakes")}
          className="font-bold text-[var(--accent)]">খাতা খুলুন →</button>
        {" "}· সঠিক উত্তর {LETTERS.join("/")} নয়, পুরো লেখা দেখানো হয়েছে।
      </p>
    </div>
  );
}
