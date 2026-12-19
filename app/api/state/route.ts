import { NextRequest, NextResponse } from 'next/server';
import { questionsCol, videosCol, postsCol, getBranding, userFromToken, mongoConfigured } from '@/lib/db';
export async function GET(req: NextRequest) {
  const [questions, videos, posts, branding, user] = await Promise.all([
    (await questionsCol()).all(), (await videosCol()).all(), (await postsCol()).all(), getBranding(),
    userFromToken(req.cookies.get('ne_session')?.value),
  ]);
  return NextResponse.json({ questions, videos, posts, branding, mongo: mongoConfigured(), user: user ? { id: user.id, name: user.name, identifier: user.identifier, role: user.role, xp: user.xp } : null });
}
