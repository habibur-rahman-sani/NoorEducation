'use client';
import { useEffect, useMemo, useState } from 'react';

type Q = any; type V = any;
const bn = (n: number) => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[+d]);

export default function Home() {
  const [data, setData] = useState<any>(null);
  const [view, setView] = useState('home');
  const [video, setVideo] = useState<V>(null);
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState('সব');
  const [book, setBook] = useState(false);
  const [answered, setAnswered] = useState<Record<string, number>>({});
  const [exam, setExam] = useState<null | { qs: Q[]; answers: Record<string, number>; result?: any }>(null);
  const [auth, setAuth] = useState({ name: '', identifier: '', password: '' });
  const [msg, setMsg] = useState('');
  const [postText, setPostText] = useState('');
  const [aiMsgs, setAiMsgs] = useState<{ r: string; t: string }[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [admin, setAdmin] = useState<any>({ url: '', json: '', name: '', color: '#16a34a', channel: '@nooreducation01' });

  const load = () => fetch('/api/state').then(r => r.json()).then(setData);
  useEffect(() => { load(); }, []);
  const user = data?.user;
  const subjects = useMemo<string[]>(() => ['সব', ...new Set<string>((data?.videos || []).map((v: V) => v.subject as string))], [data]);
  const videos = (data?.videos || []).filter((v: V) => (chip === 'সব' || v.subject === chip) && v.title.toLowerCase().includes(search.toLowerCase()));
  const questions = (data?.questions || []).filter((q: Q) => !search || (q.question + q.subject + q.topic).toLowerCase().includes(search.toLowerCase()));

  const go = (v: string) => { setView(v); setSearch(''); window.scrollTo(0, 0); };
  const openVideo = (v: V) => { setVideo(v); setView('watch'); window.scrollTo(0, 0); };
  const api = async (url: string, body: any, method = 'POST') => { const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); };

  if (!data) return <main style={{ padding: 40 }}>লোড হচ্ছে…</main>;
  const menu: [string, string][] = [['home', '🏠 হোম'], ['questions', '📚 প্রশ্নব্যাংক'], ['exam', '📝 পরীক্ষা'], ['discussion', '💬 ডিসকাশন'], ['ai', '🤖 Noor AI'], ['profile', '👤 প্রোফাইল'], ...(user?.role === 'admin' ? [['admin', '🛠 অ্যাডমিন'] as [string, string]] : [])];

  return (
    <div>
      <header>
        <div className="logo" onClick={() => go('home')} style={{ cursor: 'pointer' }}>▶ <b>{data.branding.name}</b></div>
        <div className="search"><input value={search} onChange={e => setSearch(e.target.value)} placeholder={view === 'questions' ? 'প্রশ্ন খুঁজুন…' : 'খুঁজুন — ভিডিও, চ্যানেল…'} /><button>🔍</button></div>
        {user ? <><span>{user.name} · XP {bn(user.xp)}</span><button onClick={async () => { await fetch('/api/auth', { method: 'DELETE' }); load(); }}>লগআউট</button></>
          : <button className="primary" onClick={() => go('login')}>Sign in</button>}
      </header>
      <div className="layout">
        <nav className="sidebar">{menu.map(([k, label]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => go(k)}>{label}</button>)}
          <p className="tag" style={{ padding: 12 }}>{data.mongo ? '✅ MongoDB সংযুক্ত' : '⚠️ MongoDB env বসানো হয়নি — নমুনা ডাটা চলছে'}</p></nav>
        <main>
          {view === 'home' && <>
            <div className="chips">{subjects.map((s: string) => <button key={s} className={chip === s ? 'on' : ''} onClick={() => setChip(s)}>{s}</button>)}</div>
            <div className="grid">{videos.map((v: V) => (
              <div className="card" key={v.id} onClick={() => openVideo(v)}>
                <img src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`} alt="" />
                <h3 style={{ margin: '10px 0 4px' }}>{v.title}</h3><div className="tag">{v.channel} · {v.subject}</div>
              </div>))}</div>
          </>}
          {view === 'watch' && video && <div className="watch">
            <div>
              <iframe src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&rel=0`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen title={video.title} />
              <h2>{video.title}</h2><p className="tag">{video.channel} · {video.subject} {video.chapter}</p>
              <button className="green" onClick={() => { setSearch(video.subject); go('questions'); }}>এই বিষয়ের প্রশ্ন প্র্যাকটিস করো</button>
            </div>
            <div>{data.videos.filter((v: V) => v.id !== video.id).slice(0, 12).map((v: V) => (
              <div key={v.id} className="card" style={{ display: 'flex', gap: 10, marginBottom: 12 }} onClick={() => openVideo(v)}>
                <img style={{ width: 160 }} src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`} alt="" />
                <div><b>{v.title}</b><div className="tag">{v.channel}</div></div>
              </div>))}</div>
          </div>}
          {view === 'questions' && <>
            <h2>প্রশ্নব্যাংক ({bn(questions.length)}টি)</h2>
            {questions.slice(0, 100).map((q: Q, i: number) => (
              <div className="q" key={q.id}>
                <div className="tag">{q.subject} · {q.chapter} · {q.topic} · {q.source} {q.year ? bn(q.year) : ''}</div>
                <h3>{bn(i + 1)}. {q.question}</h3>
                {q.options.map((o: string, oi: number) => {
                  const show = book || answered[q.id] !== undefined;
                  const cls = show && oi === q.correct_index ? 'correct' : show && answered[q.id] === oi ? 'wrong' : '';
                  return <button key={oi} className={'opt ' + cls} onClick={() => setAnswered(a => ({ ...a, [q.id]: oi }))}>{'কখগঘ'[oi]}. {o}</button>;
                })}
                {(book || answered[q.id] !== undefined) && <p>✅ {q.explanation}</p>}
              </div>))}
            <button className="fab" title="বই মোড" onClick={() => setBook(b => !b)}>{book ? '🙈' : '👁'}</button>
          </>}
          {view === 'exam' && !exam && <>
            <h2>পরীক্ষা</h2><p>২৫ প্রশ্ন · নেগেটিভ মার্কিং −০.২৫ · স্ক্রল করে উত্তর দাও</p>
            <button className="green" onClick={() => setExam({ qs: [...data.questions].sort(() => Math.random() - .5).slice(0, 25), answers: {} })}>পরীক্ষা শুরু করো</button>
          </>}
          {view === 'exam' && exam && <>
            <h2>পরীক্ষা চলছে — উত্তর দিয়েছ {bn(Object.keys(exam.answers).length)}/{bn(exam.qs.length)}</h2>
            {exam.result && <div className="q"><h3>ফলাফল: {exam.result.score} · সঠিক {bn(exam.result.correct)} · ভুল {bn(exam.result.wrong)}</h3></div>}
            {exam.qs.map((q: Q, i: number) => (
              <div className="q" key={q.id}><h3>{bn(i + 1)}. {q.question}</h3>
                {q.options.map((o: string, oi: number) => <button key={oi} className={'opt ' + (exam.result && oi === q.correct_index ? 'correct' : exam.answers[q.id] === oi ? 'wrong' : '')}
                  onClick={() => !exam.result && setExam(e => e && ({ ...e, answers: { ...e.answers, [q.id]: oi } }))}>{'কখগঘ'[oi]}. {o}</button>)}
              </div>))}
            {!exam.result && <button className="green" onClick={async () => { const r = await api('/api/exam', { answers: exam.answers }); setExam(e => e && ({ ...e, result: r })); load(); }}>জমা দাও</button>}
            <button onClick={() => setExam(null)}>নতুন পরীক্ষা</button>
          </>}
          {view === 'discussion' && <>
            <h2>ডিসকাশন</h2>
            {user ? <div style={{ display: 'flex', gap: 10 }}><input value={postText} onChange={e => setPostText(e.target.value)} placeholder="কিছু লিখুন…" />
              <button className="green" onClick={async () => { await api('/api/discussion', { action: 'post', text: postText }); setPostText(''); load(); }}>পোস্ট</button></div>
              : <p>পোস্ট করতে লগইন করুন</p>}
            {data.posts.map((p: any) => <div className="q" key={p.id}><b>{p.author}</b><p>{p.text}</p>
              <button onClick={async () => { await api('/api/discussion', { action: 'like', postId: p.id }); load(); }}>👍 {bn(p.likes.length)}</button>
              {p.comments.map((c: any, i: number) => <p key={i} className="tag">{c.author}: {c.text}</p>)}
            </div>)}
          </>}
          {view === 'ai' && <>
            <h2>Noor AI</h2>
            {aiMsgs.map((m, i) => <div className="q" key={i} style={{ whiteSpace: 'pre-wrap' }}><b>{m.r}</b><p>{m.t}</p></div>)}
            <div style={{ display: 'flex', gap: 10 }}><input value={aiInput} onChange={e => setAiInput(e.target.value)} placeholder="প্রশ্ন লিখুন…" />
              <button className="green" onClick={async () => { const r = await api('/api/ai', { message: aiInput }); setAiMsgs(m => [...m, { r: 'তুমি', t: aiInput }, { r: 'Noor AI', t: r.reply }]); setAiInput(''); }}>পাঠাও</button></div>
          </>}
          {view === 'login' && <div style={{ maxWidth: 420, margin: '40px auto' }}>
            <h2>লগইন / সাইন আপ</h2><p className="tag">Gmail বা ফোন নম্বর + পাসওয়ার্ড</p>
            <input placeholder="নাম (সাইন আপের জন্য)" onChange={e => setAuth(a => ({ ...a, name: e.target.value }))} /><br /><br />
            <input placeholder="ইমেইল / ফোন" onChange={e => setAuth(a => ({ ...a, identifier: e.target.value }))} /><br /><br />
            <input type="password" placeholder="পাসওয়ার্ড" onChange={e => setAuth(a => ({ ...a, password: e.target.value }))} /><br /><br />
            {msg && <p>{msg}</p>}
            <button className="green" onClick={async () => { const r = await api('/api/auth', { action: 'login', ...auth }); r.error ? setMsg(r.error) : (load(), go('home')); }}>লগইন</button>{' '}
            <button onClick={async () => { const r = await api('/api/auth', { action: 'signup', ...auth }); r.error ? setMsg(r.error) : (load(), go('home')); }}>সাইন আপ</button>
          </div>}
          {view === 'profile' && <div><h2>প্রোফাইল</h2>{user ? <><p>{user.name}</p><p>{user.identifier} · {user.role} · XP {bn(user.xp)}</p></> : <button onClick={() => go('login')}>Sign in</button>}</div>}
          {view === 'admin' && user?.role === 'admin' && <div>
            <h2>অ্যাডমিন প্যানেল</h2><p className="tag">প্রশ্ন {bn(data.questions.length)} · ভিডিও {bn(data.videos.length)} · MongoDB: {data.mongo ? 'সংযুক্ত ✅' : 'env বসানো হয়নি ⚠️'}</p>
            <h3>ভিডিও যোগ / সিঙ্ক</h3>
            <div style={{ display: 'flex', gap: 10 }}><input placeholder="YouTube লিংক" onChange={e => setAdmin((a: any) => ({ ...a, url: e.target.value }))} />
              <button className="green" onClick={async () => { const r = await api('/api/admin', { action: 'addVideo', url: admin.url }); setMsg(r.error || 'ভিডিও যোগ হয়েছে'); load(); }}>যোগ করো</button>
              <button onClick={async () => { const r = await api('/api/admin', { action: 'syncChannel' }); setMsg(r.error || `সিঙ্ক: ${r.added}টি নতুন`); load(); }}>চ্যানেল সিঙ্ক (@nooreducation01)</button></div>
            <h3>JSON প্রশ্ন আপলোড</h3>
            <textarea rows={6} placeholder='[{"track":"HSC","subject":"রসায়ন ১ম পত্র","chapter":"...","topic":"...","subtopic":"...","question":"...","options":["ক","খ","গ","ঘ"],"correct_index":0,"explanation":"...","source":"ঢাকা বোর্ড","year":2025}]'
              onChange={e => setAdmin((a: any) => ({ ...a, json: e.target.value }))} />
            <button className="green" onClick={async () => { try { const r = await api('/api/admin', { action: 'importQuestions', questions: JSON.parse(admin.json) }); setMsg(`যোগ ${r.added}, ডুপ্লিকেট ${r.dup}`); load(); } catch { setMsg('JSON ঠিক নেই'); } }}>আপলোড</button>
            <h3>ব্র্যান্ডিং</h3>
            <div style={{ display: 'flex', gap: 10 }}><input placeholder="নাম" onChange={e => setAdmin((a: any) => ({ ...a, name: e.target.value }))} />
              <input type="color" style={{ width: 60 }} onChange={e => setAdmin((a: any) => ({ ...a, color: e.target.value }))} />
              <button onClick={async () => { await api('/api/admin', { action: 'branding', branding: { name: admin.name || data.branding.name, color: admin.color, channel: admin.channel } }); load(); }}>সেভ</button></div>
            {msg && <p>{msg}</p>}
            <h3>সাম্প্রতিক প্রশ্ন</h3>
            {data.questions.slice(0, 10).map((q: Q) => <div className="q" key={q.id}>{q.question} <button onClick={async () => { await api('/api/admin', { action: 'deleteQuestion', id: q.id }); load(); }}>মুছুন</button></div>)}
          </div>}
        </main>
      </div>
    </div>
  );
}
