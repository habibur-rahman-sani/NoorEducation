import { NextRequest, NextResponse } from 'next/server';
import { questionsCol } from '@/lib/db';
export async function POST(req: NextRequest) {
  const { message } = await req.json();
  const questions = await (await questionsCol()).all();
  const terms = String(message || '').toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const hits = questions.filter(q => terms.some(t => (q.question + q.topic + q.subject + q.chapter).toLowerCase().includes(t))).slice(0, 3);
  const reply = hits.length
    ? 'তোমার প্রশ্নের সাথে মিল আছে এমন প্রশ্নব্যাংকের প্রশ্ন:\n\n' + hits.map(q => `• ${q.question}\n  সঠিক উত্তর: ${q.options[q.correct_index]}\n  ব্যাখ্যা: ${q.explanation}`).join('\n\n')
    : 'আমি Noor AI। প্রশ্নব্যাংক থেকে উত্তর খুঁজে দিই। বিষয় বা টপিক লিখে জিজ্ঞেস করো, যেমন: "pH" বা "ভিনেগার"।';
  return NextResponse.json({ reply });
}
