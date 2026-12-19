# NoorEducation

পড়াশোনার YouTube + পড়াশোনার Facebook + প্রশ্নব্যাংক + প্রতিযোগিতা — SSC/HSC/Admission exam-prep platform.
Full port of the NoorEducation app: YouTube-like video feed/watch, question bank,
scroll exams, admission hierarchy, discussion, profiles/friends, XP/streak/badges/
leagues/battles, lessons, Noor AI chat, full admin (question import/export, Studio
YouTube sync, branding, students, settings).

## Run
npm install && npm run build && npm start

## Env (Vercel)
- MONGODB_URI — Atlas connection string (never commit)
- MONGODB_DB=noor_education
- ADMIN_IDENTIFIER — admin email/phone (that signup becomes admin; or use first-admin setup)

Data auto-saves to MongoDB (collections prefixed ne_). Without MONGODB_URI an
in-memory fallback is used for local dev only. Seeds: 1000+ questions incl.
Dhaka Board 2025 + Rajshahi Board 2025 Chemistry 1st, subject channels and the
@NoorEducation01 channel video.
