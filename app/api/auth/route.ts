import { NextRequest, NextResponse } from 'next/server';
import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import { usersCol, createSession, uid } from '@/lib/db';
const hash = (pw: string) => { const s = randomBytes(16).toString('hex'); return s + ':' + scryptSync(pw, s, 64).toString('hex'); };
const verify = (pw: string, stored: string) => { const [s, h] = stored.split(':'); const c = scryptSync(pw, s, 64); return timingSafeEqual(c, Buffer.from(h, 'hex')); };
export async function POST(req: NextRequest) {
  const { action, name, identifier, password } = await req.json();
  if (!identifier || !password) return NextResponse.json({ error: 'ইমেইল/ফোন ও পাসওয়ার্ড দিন' }, { status: 400 });
  const col = await usersCol(); const users = await col.all();
  let user = users.find(u => u.identifier === identifier);
  if (action === 'signup') {
    if (user) return NextResponse.json({ error: 'এই ইমেইল/ফোনে অ্যাকাউন্ট আছে' }, { status: 400 });
    const isAdmin = users.length === 0 || (process.env.ADMIN_IDENTIFIER && process.env.ADMIN_IDENTIFIER === identifier);
    user = { id: uid(), name: name || identifier, identifier, passwordHash: hash(password), role: isAdmin ? 'admin' : 'student', xp: 0, createdAt: new Date().toISOString() };
    await col.insert(user);
  } else {
    if (!user || !verify(password, user.passwordHash)) return NextResponse.json({ error: 'ভুল ইমেইল/ফোন বা পাসওয়ার্ড' }, { status: 401 });
  }
  const token = await createSession(user.id);
  const res = NextResponse.json({ user: { id: user.id, name: user.name, identifier: user.identifier, role: user.role, xp: user.xp } });
  res.cookies.set('ne_session', token, { httpOnly: true, path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' });
  return res;
}
export async function DELETE() { const res = NextResponse.json({ ok: true }); res.cookies.delete('ne_session'); return res; }
