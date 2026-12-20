// Learning notes ("নোট"): own short-technique topic notes linked to
// book chapter/topic, video, practice and exam. Admin CRUD, public read.
import { defineAction, z, type Ctx } from "./sdk";
import { eq, desc } from "./drizzle";
import * as schema from "./schema";
import { resolveSessionUser } from "./store";

async function authAdmin(ctx: Ctx, token: string) {
  const u = await resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
  if (u.role !== "admin") throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
  return u;
}

export const NOTE_TARGETS = ["একাডেমিক", "মেডিকেল", "বিশ্ববিদ্যালয়", "ইঞ্জিনিয়ারিং"] as const;

function toNote(n: any) {
  let targets: string[] = [];
  try { targets = JSON.parse(n.targets || "[]"); } catch { targets = []; }
  return {
    id: n.id, title: n.title ?? "", subject: n.subject ?? "", track: n.track ?? "HSC",
    chapter: n.chapter ?? "", topic: n.topic ?? "", subtopic: n.subtopic ?? "",
    targets, body: n.body ?? "", videoUrl: n.videoUrl ?? "",
    bookId: n.bookId ?? 0, bookPage: n.bookPage ?? 0,
    practiceSubject: n.practiceSubject ?? "", practiceChapter: n.practiceChapter ?? "",
    practiceTopic: n.practiceTopic ?? "", examLabel: n.examLabel ?? "",
    published: n.published ?? 1,
    createdAt: typeof n.createdAt === "number" ? n.createdAt : Date.now(),
  };
}

const noteInput = z.object({
  token: z.string().max(200),
  id: z.number().optional(),
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(80),
  track: z.string().max(40).default("HSC"),
  chapter: z.string().max(120).default(""),
  topic: z.string().max(120).default(""),
  subtopic: z.string().max(120).default(""),
  targets: z.array(z.enum(NOTE_TARGETS)).max(4).default([]),
  body: z.string().max(50000).default(""),
  videoUrl: z.string().max(1000).default(""),
  bookId: z.number().int().min(0).default(0),
  bookPage: z.number().int().min(0).max(100000).default(0),
  practiceSubject: z.string().max(80).default(""),
  practiceChapter: z.string().max(120).default(""),
  practiceTopic: z.string().max(120).default(""),
  examLabel: z.string().max(120).default(""),
  published: z.number().int().min(0).max(1).default(1),
});

export const noteActions = {
  listLearningNotes: defineAction({
    description: "Published learning notes, newest first. Optional subject/chapter/topic/target filter.",
    request: z.object({
      token: z.string().max(200).default(""),
      subject: z.string().max(80).default(""),
      chapter: z.string().max(120).default(""),
      topic: z.string().max(120).default(""),
      target: z.string().max(40).default(""),
      includeDrafts: z.boolean().default(false),
    }),
    response: z.object({ notes: z.array(z.any()) }),
    async handler(ctx: Ctx, args: any) {
      const db = ctx.db<typeof schema>();
      let drafts = false;
      if (args.includeDrafts && args.token) {
        try { await authAdmin(ctx, args.token); drafts = true; } catch { drafts = false; }
      }
      const rows = await db.select().from(schema.learningNotes)
        .orderBy(desc(schema.learningNotes.id));
      const notes = rows.map(toNote).filter((n: any) =>
        (drafts || n.published === 1)
        && (!args.subject || n.subject === args.subject)
        && (!args.chapter || n.chapter === args.chapter)
        && (!args.topic || n.topic === args.topic)
        && (!args.target || n.targets.includes(args.target)));
      return { notes };
    },
  }),
  upsertLearningNote: defineAction({
    description: "Admin only: add/edit a learning note.",
    request: noteInput,
    response: z.object({ id: z.number() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { token: _t, id, targets, ...rest } = args;
      const values = { ...rest, targets: JSON.stringify(targets ?? []) };
      if (id) {
        await db.update(schema.learningNotes).set(values)
          .where(eq(schema.learningNotes.id, id));
        return { id };
      }
      const [row] = await db.insert(schema.learningNotes)
        .values({ ...values, createdAt: Date.now() }).returning();
      return { id: row?.id ?? 0 };
    },
  }),
  deleteLearningNote: defineAction({
    description: "Admin only: delete a learning note.",
    request: z.object({ token: z.string().max(200), id: z.number() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.learningNotes)
        .where(eq(schema.learningNotes.id, args.id));
      return { ok: true };
    },
  }),
};
