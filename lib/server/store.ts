// MongoDB-backed document store exposing the small Drizzle-like API the
// ported artifact actions use: select/from/where/orderBy/limit,
// insert/values/returning/onConflictDoNothing, update/set/where, delete/where.
// Conditions come from ./drizzle (eq/and). Falls back to in-memory when
// MONGODB_URI is not set (local dev only).
import { MongoClient, type Db } from "mongodb";
import tablesJson from "./tables.json";

type Row = Record<string, any>;
interface TableMeta { sql: string; cols: Record<string, { default: any; has: boolean }>; dates: string[] }
const TABLES = tablesJson as unknown as Record<string, TableMeta>;

export function makeTable(name: string): any {
  return new Proxy({ __table: name }, {
    get(t: any, prop: string) {
      if (prop === "__table") return name;
      if (prop === "$inferSelect" || prop === "$inferInsert") return undefined;
      return { __col: prop, __table: name };
    },
  });
}

// ---------- storage backend ----------
let mongoDb: Db | null = null;
// Warm-instance cache for large, rarely-changing tables. Atlas round-trips
// dominated every request (bootstrap ~9s, videoCatalog ~3.3s); serving
// these tables from memory for 45s makes warm requests near-instant.
// Any write through this adapter invalidates the table immediately.
// Auth/session/user tables are never cached.
const CACHE_TABLES = new Set([
  "questions", "tags", "examSets", "examTemplates", "modelTests", "modelGroups",
  "lessonChapters", "lessonClasses", "explanationVideos", "admissionCalendar",
  "admissionNotices", "videoChannels", "channelVideos",
  "videoPlaylists", "playlistItems", "batches", "discussionGroups",
  "blogPosts", "faqs", "sitePages", "channelSubscriptions", "videoReactions",
  "classVideoComments", "books",
]);
const tableCache = new Map<string, { at: number; rows: Row[] }>();
const CACHE_TTL_MS = 45_000;
function invalidateCache(table: string) { tableCache.delete(table); }
let mongoPromise: Promise<Db | null> | null = null;
const mem = new Map<string, Row[]>();
const memCounters = new Map<string, number>();

async function getDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  if (mongoDb) return mongoDb;
  if (!mongoPromise) {
    mongoPromise = (async () => {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000, maxPoolSize: 10, minPoolSize: 1,
      });
      await client.connect();
      mongoDb = client.db(process.env.MONGODB_DB || "noor_education");
      // Indexes for the equality lookups the actions use constantly.
      // Fire-and-forget: never block the first request on index builds.
      void (async () => {
        try {
          const jobs: Promise<unknown>[] = [];
          for (const t of Object.keys(TABLES)) {
            jobs.push(mongoDb!.collection("ne_" + t).createIndex({ id: 1 }));
          }
          jobs.push(mongoDb!.collection("ne_users").createIndex({ identifier: 1 }));
          jobs.push(mongoDb!.collection("ne_sessions").createIndex({ token: 1 }));
          jobs.push(mongoDb!.collection("ne_appSettings").createIndex({ key: 1 }));
          await Promise.allSettled(jobs);
        } catch { /* indexes are an optimisation only */ }
      })();
      return mongoDb;
    })().catch((e) => { mongoPromise = null; throw e; });
  }
  return mongoPromise;
}

function memRows(table: string): Row[] {
  if (!mem.has(table)) mem.set(table, []);
  return mem.get(table)!;
}

async function allRows(table: string): Promise<Row[]> {
  const db = await getDb();
  if (!db) return memRows(table).map((r) => ({ ...r }));
  if (CACHE_TABLES.has(table)) {
    const hit = tableCache.get(table);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.rows.map((r) => ({ ...r }));
    const docs = await db.collection("ne_" + table).find({}).toArray();
    const rows = docs.map(({ _id, ...rest }: any) => rest as Row);
    tableCache.set(table, { at: Date.now(), rows });
    return rows.map((r) => ({ ...r }));
  }
  const docs = await db.collection("ne_" + table).find({}).toArray();
  return docs.map(({ _id, ...rest }: any) => rest as Row);
}

async function nextId(table: string): Promise<number> {
  const db = await getDb();
  if (!db) {
    const n = (memCounters.get(table) ?? 0) + 1;
    memCounters.set(table, n);
    return n;
  }
  const res = await db.collection("ne__counters").findOneAndUpdate(
    { _id: table as any }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" },
  );
  return (res as any)?.seq ?? 1;
}

// ---------- row encode/decode ----------
function encode(table: string, input: Row): Row {
  const meta = TABLES[table];
  const out: Row = {};
  const cols = meta ? Object.keys(meta.cols) : Object.keys(input);
  for (const col of cols) {
    let v = input[col];
    if (v === undefined) {
      const d = meta?.cols[col];
      v = d?.has ? (d.default === "__NOW__" ? Date.now() : d.default) : null;
    }
    if (v instanceof Date) v = v.getTime();
    out[col] = v === undefined ? null : v;
  }
  for (const [k, v] of Object.entries(input)) if (!(k in out)) out[k] = v instanceof Date ? v.getTime() : v;
  return out;
}
function decode(table: string, row: Row): Row {
  const meta = TABLES[table];
  const out: Row = { ...row };
  if (meta) for (const col of meta.dates) {
    const v = out[col];
    out[col] = v === null || v === undefined ? null : new Date(typeof v === "number" ? v : Date.parse(String(v)) || Date.now());
  }
  return out;
}

// ---------- conditions ----------
export interface Cond { kind: "eq"; col: string; value: any }
export interface AndCond { kind: "and"; parts: (Cond | AndCond)[] }
function matches(row: Row, cond?: Cond | AndCond | null): boolean {
  if (!cond) return true;
  if (cond.kind === "and") return cond.parts.every((p) => matches(row, p));
  const v = cond.value instanceof Date ? cond.value.getTime() : cond.value;
  const rv = row[cond.col] instanceof Date ? (row[cond.col] as Date).getTime() : row[cond.col];
  return rv === v || (rv == null && v == null);
}

function condToFilter(cond?: Cond | AndCond | null): Row {
  if (!cond) return {};
  if (cond.kind === "and") return Object.assign({}, ...cond.parts.map((p) => condToFilter(p)));
  return { [cond.col]: cond.value instanceof Date ? cond.value.getTime() : cond.value };
}
async function findRows(table: string, cond?: Cond | AndCond | null, limit?: number | null): Promise<Row[]> {
  if (CACHE_TABLES.has(table) && process.env.MONGODB_URI) {
    const rows = await allRows(table);
    return rows.filter((r) => matches(r, cond)).slice(0, limit ?? undefined);
  }
  const db = await getDb();
  if (!db) return memRows(table).filter((r) => matches(r, cond)).slice(0, limit ?? undefined).map((r) => ({ ...r }));
  let cur = db.collection("ne_" + table).find(condToFilter(cond));
  if (limit) cur = cur.limit(limit);
  const docs = await cur.toArray();
  return docs.map(({ _id, ...rest }: any) => rest as Row);
}

// ---------- query builders ----------
class SelectQ {
  private table = ""; private cond: any = null; private orders: { col: string; dir: number }[] = []; private lim: number | null = null;
  from(t: any) { this.table = t.__table; return this; }
  where(c: any) { this.cond = c; return this; }
  orderBy(...o: any[]) { this.orders = o.filter(Boolean); return this; }
  limit(n: number) { this.lim = n; return this; }
  async exec(): Promise<Row[]> {
    let rows = await findRows(this.table, this.cond, this.orders.length ? null : this.lim);
    for (const o of [...this.orders].reverse()) {
      rows.sort((a, b) => {
        const av = a[o.col], bv = b[o.col];
        if (av === bv) return 0;
        if (av === null || av === undefined) return -o.dir;
        if (bv === null || bv === undefined) return o.dir;
        return (av < bv ? -1 : 1) * o.dir;
      });
    }
    if (this.lim !== null) rows = rows.slice(0, this.lim);
    return rows.map((r) => decode(this.table, r));
  }
  then(res: any, rej: any) { return this.exec().then(res, rej); }
}

class InsertQ {
  private vals: Row[] = []; private conflictNothing = false;
  constructor(private table: string) {}
  values(v: Row | Row[]) { this.vals = Array.isArray(v) ? v : [v]; return this; }
  onConflictDoNothing() { this.conflictNothing = true; return this; }
  returning() { return this.exec(); }
  async exec(): Promise<Row[]> {
    const db = await getDb();
    let rows = this.vals.map((raw) => encode(this.table, raw));
    if (this.conflictNothing && rows.length === 1 && db) {
      // Atomic claim: only one concurrent instance can insert this key.
      const row = rows[0]!;
      const keyCol = ["key", "token", "identifier"].find((c) => row[c] !== null && row[c] !== undefined);
      if (keyCol) {
        if (row.id === null || row.id === undefined) row.id = await nextId(this.table);
        invalidateCache(this.table);
        const res: any = await db.collection("ne_" + this.table).updateOne(
          { [keyCol]: row[keyCol] }, { $setOnInsert: { ...row } }, { upsert: true });
        return res?.upsertedCount ? [decode(this.table, row)] : [];
      }
    }
    if (this.conflictNothing && rows.length) {
      const existing = await allRows(this.table);
      rows = rows.filter((row) => {
        const keyCols = ["key", "token", "identifier"].filter((c) => row[c] !== null && row[c] !== undefined);
        return !existing.some((e) => keyCols.some((c) => e[c] === row[c]));
      });
    }
    const needIds = rows.filter((r) => r.id === null || r.id === undefined);
    if (needIds.length) {
      if (db) {
        const res = await db.collection("ne__counters").findOneAndUpdate(
          { _id: this.table as any }, { $inc: { seq: needIds.length } },
          { upsert: true, returnDocument: "after" });
        let seq = ((res as any)?.seq ?? needIds.length) - needIds.length;
        for (const r of needIds) r.id = ++seq;
      } else {
        for (const r of needIds) r.id = await nextId(this.table);
      }
    }
    if (rows.length) {
      invalidateCache(this.table);
      if (db) await db.collection("ne_" + this.table).insertMany(rows.map((r) => ({ ...r })));
      else memRows(this.table).push(...rows.map((r) => ({ ...r })));
    }
    return rows.map((r) => decode(this.table, r));
  }
  then(res: any, rej: any) { return this.exec().then(res, rej); }
}

class UpdateQ {
  private patch: Row = {}; private cond: any = null;
  constructor(private table: string) {}
  set(v: Row) { this.patch = v; return this; }
  where(c: any) { this.cond = c; return this; }
  async exec(): Promise<Row[]> {
    const db = await getDb();
    const patch: Row = {};
    for (const [k, v] of Object.entries(this.patch)) patch[k] = v instanceof Date ? v.getTime() : v;
    invalidateCache(this.table);
    if (db) {
      await db.collection("ne_" + this.table).updateMany(condToFilter(this.cond), { $set: patch });
      return [];
    }
    const rows = (await allRows(this.table)).filter((r) => matches(r, this.cond));
    for (const r of rows) Object.assign(memRows(this.table).find((x) => x.id === r.id) ?? {}, patch);
    return rows.map((r) => decode(this.table, { ...r, ...patch }));
  }
  then(res: any, rej: any) { return this.exec().then(res, rej); }
}

class DeleteQ {
  private cond: any = null;
  constructor(private table: string) {}
  where(c: any) { this.cond = c; return this; }
  async exec(): Promise<Row[]> {
    const db = await getDb();
    const rows = await findRows(this.table, this.cond);
    invalidateCache(this.table);
    if (db) {
      await db.collection("ne_" + this.table).deleteMany(condToFilter(this.cond));
    } else {
      const keep = memRows(this.table).filter((r) => !matches(r, this.cond));
      mem.set(this.table, keep);
    }
    return rows;
  }
  then(res: any, rej: any) { return this.exec().then(res, rej); }
}

async function countRows(table: string, cond?: Cond | AndCond | null): Promise<number> {
  const db = await getDb();
  if (!db) return memRows(table).filter((r) => matches(r, cond)).length;
  return db.collection("ne_" + table).countDocuments(condToFilter(cond));
}

export function makeDb() {
  return {
    count: (t: any, cond?: any) => countRows(t.__table, cond),
    select: (_fields?: any) => new SelectQ(),
    insert: (t: any) => new InsertQ(t.__table),
    update: (t: any) => new UpdateQ(t.__table),
    delete: (t: any) => new DeleteQ(t.__table),
  };
}

// Blobs: store as data URLs in Mongo collection _blobs (thumbnails/logos).
export const blobs = {
  async put(key: string, data: Buffer | Uint8Array, _opts?: any) {
    const db = await getDb();
    const b64 = Buffer.from(data as any).toString("base64");
    if (db) await db.collection("ne__blobs").updateOne({ _id: key as any }, { $set: { b64 } }, { upsert: true });
    else memRows("_blobs").push({ id: key, b64 } as any);
  },
  async getUrl(key: string): Promise<string> {
    const db = await getDb();
    let b64: string | undefined;
    if (db) { const d: any = await db.collection("ne__blobs").findOne({ _id: key as any }); b64 = d?.b64; }
    else b64 = (memRows("_blobs").find((r: any) => r.id === key) as any)?.b64;
    if (!b64) throw new Error("blob not found");
    return `data:image/jpeg;base64,${b64}`;
  },
};

