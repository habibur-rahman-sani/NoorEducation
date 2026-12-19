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
let mongoPromise: Promise<Db | null> | null = null;
const mem = new Map<string, Row[]>();
const memCounters = new Map<string, number>();

async function getDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  if (mongoDb) return mongoDb;
  if (!mongoPromise) {
    mongoPromise = (async () => {
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
      await client.connect();
      mongoDb = client.db(process.env.MONGODB_DB || "noor_education");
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
  const t0=Date.now(); const docs = await db.collection("ne_" + table).find({}).toArray(); console.log("allRows",table,docs.length,Date.now()-t0);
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
    if (db) {
      await db.collection("ne_" + this.table).updateMany(condToFilter(this.cond), { $set: patch });
      const rows = await findRows(this.table, this.cond);
      return rows.map((r) => decode(this.table, r));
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

export function makeDb() {
  return {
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

export async function debugCounts() {
  const db = await getDb();
  if (!db) return { memory: Object.fromEntries([...mem.entries()].map(([k, v]) => [k, v.length])) };
  const cols = await db.listCollections().toArray();
  const out: Record<string, number> = {};
  for (const c of cols) out[c.name] = await db.collection(c.name).estimatedDocumentCount();
  return out;
}

export async function debugSteps() {
  const out: Record<string, any> = {};
  const db = await getDb(); out.connected = !!db;
  if (!db) return out;
  let t = Date.now();
  out.qCount = await db.collection("ne_questions").countDocuments(); out.qCountMs = Date.now() - t;
  t = Date.now();
  const docs = await db.collection("ne_questions").find({}).limit(5).toArray(); out.find5 = docs.length; out.find5Ms = Date.now() - t;
  t = Date.now();
  const all = await db.collection("ne_questions").find({}).toArray(); out.findAll = all.length; out.findAllMs = Date.now() - t;
  t = Date.now();
  const flags = await db.collection("ne_appSettings").find({}).toArray(); out.flags = flags.map((f: any) => f.key); out.flagsMs = Date.now() - t;
  return out;
}
