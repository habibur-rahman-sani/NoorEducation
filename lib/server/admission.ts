// Admission chart ("ভর্তি চার্ট"): universities, deadlines, fees, exam
// pattern, GPA/subject requirements, official notice links. Admin CRUD,
// public read. Seed data (researched from official notices) lives in
// admissionData.ts and is inserted once; admin edits win afterwards.
import { defineAction, z, type Ctx } from "./sdk";
import { eq, asc } from "./drizzle";
import * as schema from "./schema";
import { resolveSessionUser } from "./store";
import { ADMISSION_SEED, ADMISSION_SEED_VERSION } from "./admissionData";

async function authAdmin(ctx: Ctx, token: string) {
  const u = await resolveSessionUser(ctx.db<typeof schema>(), schema.sessions, schema.users, token);
  if (u.role !== "admin") throw new Error("এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট লাগবে।");
  return u;
}

function parseData(s: string): any {
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}
function toEntry(r: any) {
  return { id: r.id, key: r.key ?? "", name: r.name ?? "", published: r.published ?? 1, sortOrder: r.sortOrder ?? 0, ...parseData(r.data) };
}

export async function ensureAdmissionSeed(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const flagKey = `admission_seed_${ADMISSION_SEED_VERSION}`;
  const flag = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, flagKey)).limit(1);
  if (flag.length) return;
  const claimed = await db.insert(schema.appSettings)
    .values({ key: `${flagKey}_claim`, value: new Date().toISOString() })
    .onConflictDoNothing().returning();
  if (!claimed.length) return;
  const existing = await db.select().from(schema.admissionUniversities);
  const have = new Set(existing.map((r: any) => r.key));
  const fresh = ADMISSION_SEED.filter((e) => !have.has(e.key));
  if (fresh.length) {
    await db.insert(schema.admissionUniversities).values(fresh.map((e, i) => ({
      key: e.key, name: e.name, published: 1, sortOrder: existing.length + i,
      data: JSON.stringify(e), createdAt: Date.now(),
    })));
  }
  await db.insert(schema.appSettings).values({
    key: flagKey,
    value: JSON.stringify({ inserted: fresh.length, at: new Date().toISOString() }),
  });
}

const entryInput = z.object({
  token: z.string().max(200),
  id: z.number().optional(),
  key: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  published: z.number().int().min(0).max(1).default(1),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  data: z.string().max(200000),
});

export const admissionActions = {
  listAdmissionUniversities: defineAction({
    description: "Admission chart entries (universities/clusters) with deadlines, fees, exam pattern, requirements, official notice links.",
    request: z.object({
      token: z.string().max(200).optional().default(""),
      includeDrafts: z.boolean().default(false),
    }),
    response: z.object({ entries: z.array(z.any()), seedVersion: z.string() }),
    async handler(ctx: Ctx, args: any) {
      await ensureAdmissionSeed(ctx);
      const db = ctx.db<typeof schema>();
      let drafts = false;
      if (args.includeDrafts && args.token) {
        try { await authAdmin(ctx, args.token); drafts = true; } catch { drafts = false; }
      }
      const rows = await db.select().from(schema.admissionUniversities)
        .orderBy(asc(schema.admissionUniversities.sortOrder));
      const entries = rows.map(toEntry).filter((e: any) => drafts || e.published === 1);
      return { entries, seedVersion: ADMISSION_SEED_VERSION };
    },
  }),
  upsertAdmissionUniversity: defineAction({
    description: "Admin only: add/edit an admission chart entry (data = JSON).",
    request: entryInput,
    response: z.object({ id: z.number() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      JSON.parse(args.data); // validate
      const db = ctx.db<typeof schema>();
      const { token: _t, id, ...values } = args;
      if (id) {
        await db.update(schema.admissionUniversities).set(values)
          .where(eq(schema.admissionUniversities.id, id));
        return { id };
      }
      const [row] = await db.insert(schema.admissionUniversities)
        .values({ ...values, createdAt: Date.now() }).returning();
      return { id: row?.id ?? 0 };
    },
  }),
  deleteAdmissionUniversity: defineAction({
    description: "Admin only: delete an admission chart entry.",
    request: z.object({ token: z.string().max(200), id: z.number() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx: Ctx, args: any) {
      await authAdmin(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.admissionUniversities)
        .where(eq(schema.admissionUniversities.id, args.id));
      return { ok: true };
    },
  }),
};
