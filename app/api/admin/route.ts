import { NextRequest, NextResponse } from 'next/server';
import { questionsCol, videosCol, userFromToken, setBranding, uid } from '@/lib/db';

const ytId = (s: string) => (s.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1] || (/^[\w-]{11}$/.test(s) ? s : null);

export async function POST(req: NextRequest) {
  const user = await userFromToken(req.cookies.get('ne_session')?.value);
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'শুধু অ্যাডমিন' }, { status: 403 });
  const body = await req.json();
  const qc = await questionsCol(); const vc = await videosCol();
  switch (body.action) {
    case 'addQuestion': { const q = { id: uid(), type: 'mcq', ...body.question }; await qc.insert(q); return NextResponse.json({ ok: true, q }); }
    case 'deleteQuestion': await qc.remove(body.id); return NextResponse.json({ ok: true });
    case 'importQuestions': {
      const arr = Array.isArray(body.questions) ? body.questions : [];
      const existing = new Set((await qc.all()).map(q => q.question));
      let added = 0, dup = 0;
      for (const q of arr) { if (!q.question || !Array.isArray(q.options)) continue; if (existing.has(q.question)) { dup++; continue; } await qc.insert({ id: uid(), type: 'mcq', track: 'HSC', subject: '', chapter: '', topic: '', subtopic: '', explanation: '', source: '', year: 2026, difficulty: 'মাঝারি', ...q }); added++; }
      return NextResponse.json({ ok: true, added, dup });
    }
    case 'addVideo': {
      const id = ytId(body.url || '');
      if (!id) return NextResponse.json({ error: 'সঠিক YouTube লিংক দিন' }, { status: 400 });
      let title = body.title || 'ভিডিও';
      try { const r = await fetch(`https://www.youtube.com/oembed?url=https://youtu.be/${id}&format=json`); if (r.ok) title = (await r.json()).title || title; } catch {}
      const v = { id: uid(), youtubeId: id, title, channel: body.channel || 'NoorEducation', subject: body.subject || 'সাধারণ', chapter: body.chapter || '', views: 0, createdAt: new Date().toISOString() };
      await vc.insert(v); return NextResponse.json({ ok: true, v });
    }
    case 'deleteVideo': await vc.remove(body.id); return NextResponse.json({ ok: true });
    case 'syncChannel': {
      const channelId = body.channelId || 'UCIXvw_VJKM0mzDNL56Di-QA';
      const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
      if (!res.ok) return NextResponse.json({ error: 'চ্যানেল সিঙ্ক ব্যর্থ' }, { status: 400 });
      const xml = await res.text();
      const entries = [...xml.matchAll(/<yt:videoId>([\w-]+)<\/yt:videoId>\s*<title>([^<]+)<\/title>/g)];
      const existing = new Set((await vc.all()).map(v => v.youtubeId + v.title));
      let added = 0;
      for (const [, vid, title] of entries) { if (existing.has(vid + title)) continue; await vc.insert({ id: uid(), youtubeId: vid, title, channel: 'NoorEducation', subject: 'সাধারণ', chapter: '', views: 0, createdAt: new Date().toISOString() }); added++; }
      return NextResponse.json({ ok: true, added });
    }
    case 'branding': await setBranding(body.branding); return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'অজানা অ্যাকশন' }, { status: 400 });
}
