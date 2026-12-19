import { NextRequest, NextResponse } from 'next/server';
import { postsCol, userFromToken, uid } from '@/lib/db';
export async function POST(req: NextRequest) {
  const user = await userFromToken(req.cookies.get('ne_session')?.value);
  if (!user) return NextResponse.json({ error: 'আগে লগইন করুন' }, { status: 401 });
  const { action, text, postId } = await req.json();
  const col = await postsCol(); const posts = await col.all();
  if (action === 'post') { const p = { id: uid(), author: user.name, text, likes: [], comments: [], createdAt: new Date().toISOString() }; await col.insert(p); return NextResponse.json({ post: p }); }
  const post = posts.find(p => p.id === postId);
  if (!post) return NextResponse.json({ error: 'পোস্ট নেই' }, { status: 404 });
  if (action === 'like') post.likes = post.likes.includes(user.id) ? post.likes.filter(x => x !== user.id) : [...post.likes, user.id];
  if (action === 'comment') post.comments.push({ author: user.name, text });
  await col.update(post);
  return NextResponse.json({ post });
}
