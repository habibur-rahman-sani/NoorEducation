// Personal study-routine tracker state ("আমার রুটিন"): one JSON document
// per user holding block ticks (done/failed), renamed block titles,
// user-added blocks and deleted seed blocks. The day-by-day plan itself
// is generated deterministically on the client (client-src/routine.tsx),
// so only the user's own progress is stored here, in MongoDB.
import { defineAction, z, type Ctx } from "./sdk";
import { eq } from "./drizzle";
import * as schema from "./schema";
import { resolveSessionUser } from "./store";

async function authUser(ctx: Ctx, token: string) {
  const u = await resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
  // "আমার রুটিন" is the admin's personal tracker — nobody else may read
  // or write it, even with a valid student login.
  if ((u as { role?: string })?.role !== "admin") {
    throw new Error("এই রুটিন শুধু অ্যাডমিনের জন্য।");
  }
  return u;
}

export const routineActions = {
  getRoutineState: defineAction({
    description: "Logged-in user's saved study-routine tracker state (JSON string), or null if none yet.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ data: z.string().nullable() }),
    async handler(ctx: Ctx, args: any) {
      const u = await authUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.routineState)
        .where(eq(schema.routineState.userId, u.id)).limit(1);
      return { data: rows[0]?.data ?? null };
    },
  }),
  saveRoutineState: defineAction({
    description: "Save the logged-in user's study-routine tracker state (JSON string).",
    request: z.object({
      token: z.string().max(200),
      data: z.string().max(200000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      const u = await authUser(ctx, args.token);
      // Must be a JSON object; never store arbitrary blobs.
      let parsed: unknown;
      try { parsed = JSON.parse(args.data); } catch { throw new Error("রুটিনের ডেটা ঠিক নেই।"); }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("রুটিনের ডেটা ঠিক নেই।");
      }
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.routineState)
        .where(eq(schema.routineState.userId, u.id)).limit(1);
      if (rows.length) {
        await db.update(schema.routineState)
          .set({ data: args.data, updatedAt: Date.now() })
          .where(eq(schema.routineState.userId, u.id));
      } else {
        await db.insert(schema.routineState)
          .values({ userId: u.id, data: args.data, updatedAt: Date.now() });
      }
      return { ok: true };
    },
  }),
};
