import { MongoClient, Db } from 'mongodb';
import dhaka from '@/data/dhaka-board-2025-chemistry1.json';
import rajshahi from '@/data/rajshahi-board-2025-chemistry1.json';

export type Question = { id: string; track: string; subject: string; chapter: string; topic: string; subtopic: string; type: string; question: string; options: string[]; correct_index: number; explanation: string; source: string; year: number; difficulty: string };
export type Video = { id: string; youtubeId: string; title: string; channel: string; subject: string; chapter: string; views: number; createdAt: string };
export type User = { id: string; name: string; identifier: string; passwordHash: string; role: 'student' | 'admin'; xp: number; createdAt: string };
export type Post = { id: string; author: string; text: string; likes: string[]; comments: { author: string; text: string }[]; createdAt: string };

const subjects = ['বাংলা ১ম পত্র', 'বাংলা ২য় পত্র', 'English 1st Paper', 'English 2nd Paper', 'ICT', 'পদার্থবিজ্ঞান ১ম পত্র', 'রসায়ন ১ম পত্র', 'জীববিজ্ঞান ১ম পত্র', 'উচ্চতর গণিত ১ম পত্র'];
const sampleQs: Question[] = subjects.flatMap((s, si) => Array.from({ length: 6 }, (_, i) => ({
  id: `sample-${si}-${i}`, track: 'HSC', subject: s, chapter: `অধ্যায় ${i + 1}`, topic: 'মৌলিক ধারণা', subtopic: 'অনুশীলন',
  type: 'mcq', question: `${s} — নমুনা প্রশ্ন ${i + 1}: সঠিক উত্তরটি বেছে নাও।`,
  options: ['বিকল্প ক', 'বিকল্প খ', 'বিকল্প গ', 'বিকল্প ঘ'], correct_index: i % 4,
  explanation: 'এটি নমুনা প্রশ্ন। অ্যাডমিন প্যানেল থেকে আসল প্রশ্ন যোগ করুন।', source: 'নমুনা', year: 2026, difficulty: 'সহজ',
})));

export const seedQuestions: Question[] = [
  ...(dhaka as any[]).map((q, i) => ({ ...q, id: `dhaka25-${i}` })),
  ...(rajshahi as any[]).map((q, i) => ({ ...q, id: `rajshahi25-${i}` })),
  ...sampleQs,
];
export const seedVideos: Video[] = [
  { id: 'v-main', youtubeId: 'jocBpgeRtbI', title: 'test', channel: 'NoorEducation', subject: 'সাধারণ', chapter: '', views: 0, createdAt: '2026-12-19' },
  ...subjects.map((s, i) => ({ id: `v-${i}`, youtubeId: 'jocBpgeRtbI', title: `${s} — নমুনা ক্লাস`, channel: s, subject: s, chapter: 'অধ্যায় ১', views: 0, createdAt: '2026-12-19' })),
];

// In-memory fallback (works before MONGODB_URI is set; data resets on restart)
const mem = { questions: [...seedQuestions], videos: [...seedVideos], users: [] as User[], posts: [] as Post[], sessions: new Map<string, string>(), branding: { name: 'NoorEducation', color: '#16a34a', channel: '@nooreducation01' } };

let clientPromise: Promise<MongoClient> | null = null;
async function getDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  try {
    if (!clientPromise) clientPromise = new MongoClient(uri).connect();
    const client = await clientPromise;
    return client.db(process.env.MONGODB_DB || 'noor_education');
  } catch { return null; }
}
export const mongoConfigured = () => !!process.env.MONGODB_URI;

async function coll<T extends { id: string }>(name: string, seed: T[]): Promise<{ all: () => Promise<T[]>; insert: (d: T) => Promise<void>; update: (d: T) => Promise<void>; remove: (id: string) => Promise<void> }> {
  const db = await getDb();
  if (!db) {
    const arr = (mem as any)[name] as T[];
    return { all: async () => arr, insert: async d => { arr.unshift(d); }, update: async d => { const i = arr.findIndex(x => x.id === d.id); if (i >= 0) arr[i] = d; }, remove: async id => { const i = arr.findIndex(x => x.id === id); if (i >= 0) arr.splice(i, 1); } };
  }
  const c = db.collection(name);
  if ((await c.countDocuments()) === 0 && seed.length) await c.insertMany(seed.map(s => ({ ...s })));
  return {
    all: async () => (await c.find({}).limit(5000).toArray()).map(({ _id, ...r }: any) => r) as T[],
    insert: async d => { await c.insertOne({ ...d }); },
    update: async d => { await c.updateOne({ id: d.id }, { $set: { ...d } }, { upsert: true }); },
    remove: async id => { await c.deleteOne({ id }); },
  };
}
export const questionsCol = () => coll<Question>('questions', seedQuestions);
export const videosCol = () => coll<Video>('videos', seedVideos);
export const usersCol = () => coll<User>('users', []);
export const postsCol = () => coll<Post>('posts', []);

export async function getBranding() {
  const db = await getDb();
  if (!db) return mem.branding;
  const doc = await db.collection('settings').findOne({ id: 'branding' });
  return doc ? { name: doc.name, color: doc.color, channel: doc.channel } : mem.branding;
}
export async function setBranding(b: typeof mem.branding) {
  mem.branding = b;
  const db = await getDb();
  if (db) await db.collection('settings').updateOne({ id: 'branding' }, { $set: { id: 'branding', ...b } }, { upsert: true });
}
export async function createSession(userId: string) {
  const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  mem.sessions.set(token, userId);
  const db = await getDb();
  if (db) await db.collection('sessions').insertOne({ token, userId, createdAt: new Date() });
  return token;
}
export async function userFromToken(token?: string | null): Promise<User | null> {
  if (!token) return null;
  let userId = mem.sessions.get(token);
  if (!userId) { const db = await getDb(); if (db) { const s = await db.collection('sessions').findOne({ token }); userId = s?.userId; } }
  if (!userId) return null;
  const users = await (await usersCol()).all();
  return users.find(u => u.id === userId) || null;
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
