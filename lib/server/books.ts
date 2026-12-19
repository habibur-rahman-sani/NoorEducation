// Books sector: Google Drive PDF books + per-user annotations + progress.
// Books are added by admin with a Drive share link (or direct PDF URL);
// the PDF itself is streamed through /api/pdf so pdf.js can range-load it.
import { defineAction, z, type Ctx } from "./sdk";
import { eq, and, desc } from "./drizzle";
import * as schema from "./schema";
import { resolveSessionUser } from "./store";

export function extractDriveId(input: string): string {
  const s = (input ?? "").trim();
  const m = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{10,})/)
    || s.match(/docs\.google\.com\/[^/]+\/d\/([A-Za-z0-9_-]{10,})/)
    || s.match(/[?&]id=([A-Za-z0-9_-]{20,})/);
  return m?.[1] ?? "";
}

// Shared session behaviour (90-day sliding expiry, transient-error retry):
// annotations must not fail with "মেয়াদ শেষ" on a DB blip or a legacy row.
async function authUser(ctx: Ctx, token: string) {
  return resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
}
async function authAdmin(ctx: Ctx, token: string) {
  const u = await authUser(ctx, token);
  if (u.role !== "admin") throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
  return u;
}

function toBook(b: any) {
  return {
    id: b.id, title: b.title ?? "", subject: b.subject ?? "", track: b.track ?? "HSC",
    classLabel: b.classLabel ?? "",
    chapter: b.chapter ?? "", topic: b.topic ?? "", subtopic: b.subtopic ?? "",
    coverColor: b.coverColor ?? "#14532d",
    coverEmoji: b.coverEmoji ?? "📗", coverUrl: b.coverUrl ?? "",
    driveUrl: b.driveUrl ?? "", driveId: b.driveId ?? "",
    description: b.description ?? "", pages: b.pages ?? 0,
    createdAt: b.createdAt instanceof Date ? b.createdAt.getTime()
      : typeof b.createdAt === "number" ? b.createdAt : Date.now(),
  };
}

const bookInput = z.object({
  token: z.string().max(200),
  id: z.number().optional(),
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(80),
  track: z.string().max(40).default("HSC"),
  classLabel: z.string().max(60).default(""),
  chapter: z.string().max(120).default(""),
  topic: z.string().max(120).default(""),
  subtopic: z.string().max(120).default(""),
  coverColor: z.string().max(20).default("#14532d"),
  coverEmoji: z.string().max(8).default("📗"),
  coverUrl: z.string().max(1000).default(""),
  driveUrl: z.string().trim().min(5).max(1000),
  description: z.string().max(1000).default(""),
  pages: z.number().int().min(0).max(100000).default(0),
});

export const bookActions = {
  listBooks: defineAction({
    description: "All books (Drive PDF library), newest first. Public; progress included when token given.",
    request: z.object({ token: z.string().max(200).default("") }),
    response: z.object({
      books: z.array(z.any()),
      progress: z.array(z.object({ bookId: z.number(), lastPage: z.number() })),
    }),
    async handler(ctx: Ctx, args: any) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.books).orderBy(desc(schema.books.id));
      let progress: { bookId: number; lastPage: number }[] = [];
      if (args.token) {
        try {
          const me = await authUser(ctx, args.token);
          const mine = await db.select().from(schema.bookProgress)
            .where(eq(schema.bookProgress.userId, me.id));
          progress = mine.map((p: any) => ({ bookId: p.bookId, lastPage: p.lastPage ?? 1 }));
        } catch { progress = []; }
      }
      return { books: rows.map(toBook), progress };
    },
  }),

  upsertBook: defineAction({
    description: "Admin only: add/edit a book with a Google Drive PDF share link or direct PDF URL.",
    request: bookInput,
    response: z.object({ id: z.number(), driveId: z.string() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      const driveId = extractDriveId(args.driveUrl);
      if (!driveId && !/^https:\/\//i.test(args.driveUrl)) {
        throw new Error("সঠিক Google Drive লিংক বা সরাসরি PDF লিংক (https://…) দিন।");
      }
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title, subject: args.subject, track: args.track,
        classLabel: args.classLabel,
        chapter: args.chapter ?? "", topic: args.topic ?? "", subtopic: args.subtopic ?? "",
        coverColor: args.coverColor,
        coverEmoji: args.coverEmoji, coverUrl: args.coverUrl,
        driveUrl: args.driveUrl, driveId, description: args.description,
        pages: args.pages,
      };
      if (args.id) {
        await db.update(schema.books).set(values).where(eq(schema.books.id, args.id));
        return { id: args.id, driveId };
      }
      const [row] = await db.insert(schema.books)
        .values({ ...values, createdAt: Date.now() }).returning();
      return { id: row?.id ?? 0, driveId };
    },
  }),

  deleteBook: defineAction({
    description: "Admin only: delete a book (annotations/progress of it are removed too).",
    request: z.object({ token: z.string().max(200), id: z.number() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.books).where(eq(schema.books.id, args.id));
      await db.delete(schema.bookAnnotations).where(eq(schema.bookAnnotations.bookId, args.id));
      await db.delete(schema.bookProgress).where(eq(schema.bookProgress.bookId, args.id));
      return { ok: true };
    },
  }),

  getAnnotations: defineAction({
    description: "Own annotations + last page for a book (per-user, private).",
    request: z.object({ token: z.string().max(200), bookId: z.number() }),
    response: z.object({ annotations: z.array(z.any()), lastPage: z.number() }),
    async handler(ctx: Ctx, args: any) {
      const me = await authUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [rows, prog] = await Promise.all([
        db.select().from(schema.bookAnnotations)
          .where(and(eq(schema.bookAnnotations.bookId, args.bookId), eq(schema.bookAnnotations.userId, me.id)))
          .orderBy(schema.bookAnnotations.id),
        db.select().from(schema.bookProgress)
          .where(and(eq(schema.bookProgress.bookId, args.bookId), eq(schema.bookProgress.userId, me.id)))
          .limit(1),
      ]);
      return {
        annotations: rows.map((r: any) => ({
          id: r.id, page: r.page, kind: r.kind, color: r.color, width: r.width,
          points: safeParse(r.points), text: r.text ?? "", x: r.x ?? 0, y: r.y ?? 0,
        })),
        lastPage: prog[0]?.lastPage ?? 1,
      };
    },
  }),

  saveAnnotation: defineAction({
    description: "Save one own annotation (stroke or text note). Coordinates normalized 0-1 per page.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().optional(),
      bookId: z.number(),
      page: z.number().int().min(1).max(100000),
      kind: z.enum(["stroke", "highlight", "note"]),
      color: z.string().max(20).default("#facc15"),
      width: z.number().min(0.5).max(60).default(3),
      points: z.array(z.array(z.number()).length(2)).max(4000).default([]),
      text: z.string().max(4000).default(""),
      x: z.number().min(0).max(1).default(0),
      y: z.number().min(0).max(1).default(0),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx: Ctx, args: any) {
      const me = await authUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        bookId: args.bookId, userId: me.id, page: args.page, kind: args.kind,
        color: args.color, width: args.width,
        points: JSON.stringify(args.points.map((p: number[]) => [
          Math.round(p[0]! * 10000) / 10000, Math.round(p[1]! * 10000) / 10000,
        ])),
        text: args.text, x: args.x, y: args.y,
      };
      if (args.id) {
        const rows = await db.select().from(schema.bookAnnotations)
          .where(eq(schema.bookAnnotations.id, args.id)).limit(1);
        if (!rows[0] || rows[0].userId !== me.id) throw new Error("এই নোটটি আপনার নয়।");
        await db.update(schema.bookAnnotations).set(values)
          .where(eq(schema.bookAnnotations.id, args.id));
        return { id: args.id };
      }
      const [row] = await db.insert(schema.bookAnnotations)
        .values({ ...values, createdAt: Date.now() }).returning();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteAnnotation: defineAction({
    description: "Delete one own annotation.",
    request: z.object({ token: z.string().max(200), id: z.number() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      const me = await authUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.bookAnnotations)
        .where(eq(schema.bookAnnotations.id, args.id)).limit(1);
      if (!rows[0] || rows[0].userId !== me.id) throw new Error("এই নোটটি আপনার নয়।");
      await db.delete(schema.bookAnnotations).where(eq(schema.bookAnnotations.id, args.id));
      return { ok: true };
    },
  }),

  saveBookProgress: defineAction({
    description: "Remember own last-read page for a book.",
    request: z.object({
      token: z.string().max(200), bookId: z.number(),
      lastPage: z.number().int().min(1).max(100000),
      pages: z.number().int().min(0).max(100000).default(0),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      const me = await authUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.bookProgress)
        .where(and(eq(schema.bookProgress.bookId, args.bookId), eq(schema.bookProgress.userId, me.id)))
        .limit(1);
      if (rows[0]) {
        await db.update(schema.bookProgress)
          .set({ lastPage: args.lastPage, updatedAt: Date.now() })
          .where(eq(schema.bookProgress.id, rows[0].id));
      } else {
        await db.insert(schema.bookProgress).values({
          bookId: args.bookId, userId: me.id, lastPage: args.lastPage, updatedAt: Date.now(),
        });
      }
      if (args.pages > 0) {
        await db.update(schema.books).set({ pages: args.pages })
          .where(eq(schema.books.id, args.bookId));
      }
      return { ok: true };
    },
  }),
};

function safeParse(s: string): number[][] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
