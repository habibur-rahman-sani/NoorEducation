import { NextRequest, NextResponse } from 'next/server';
import { questionsCol, usersCol, userFromToken } from '@/lib/db';
export async function POST(req: NextRequest) {
  const { answers } = await req.json(); // {questionId: optionIndex}
  const questions = await (await questionsCol()).all();
  let correct = 0, wrong = 0, skipped = 0;
  for (const [id, ans] of Object.entries(answers || {})) {
    const q = questions.find(x => x.id === id); if (!q) continue;
    if (ans === -1) skipped++; else if (ans === q.correct_index) correct++; else wrong++;
  }
  const score = correct - wrong * 0.25;
  const user = await userFromToken(req.cookies.get('ne_session')?.value);
  if (user) { user.xp += 20 + Math.max(0, Math.round(score)); await (await usersCol()).update(user); }
  return NextResponse.json({ correct, wrong, skipped, score });
}
