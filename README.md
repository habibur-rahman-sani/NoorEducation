# NoorEducation

SSC/HSC/Admission প্রশ্নব্যাংক, YouTube-ধাঁচের ভিডিও ক্লাস, পরীক্ষা, ডিসকাশন ও Noor AI — Next.js + MongoDB।

## লোকাল চালানো
```bash
npm install
cp .env.example .env.local   # MONGODB_URI বসান (না বসালে নমুনা ডাটায় চলবে)
npm run dev
```

## Vercel-এ ডিপ্লয় (বাংলা ধাপ)
1. এই ফোল্ডার GitHub রিপোতে পুশ করুন।
2. [vercel.com](https://vercel.com) → Add New Project → রিপোটি Import করুন। Framework: Next.js (auto)।
3. **Environment Variables**-এ যোগ করুন:
   - `MONGODB_URI` = আপনার MongoDB Atlas connection string
   - `MONGODB_DB` = `noor_education`
   - `ADMIN_IDENTIFIER` = আপনার ইমেইল/ফোন (ওই অ্যাকাউন্ট অ্যাডমিন হবে; প্রথম সাইন আপ করা অ্যাকাউন্টও অ্যাডমিন)
4. MongoDB Atlas → Network Access → **Allow access from anywhere (0.0.0.0/0)** করুন, নাহলে Vercel থেকে কানেক্ট হবে না।
5. Deploy চাপুন। এরপর GitHub-এ পুশ করলেই auto deploy হবে, আর সব ডাটা auto MongoDB-তে সেভ হবে।

## ফিচার
- হোম: YouTube-ধাঁচের ভিডিও ফিড, সাবজেক্ট চিপ, সার্চ (পেজ অনুযায়ী)
- ওয়াচ পেজ: plain YouTube embed, সম্পর্কিত ভিডিও, অধ্যায়ের প্রশ্ন প্র্যাকটিস
- প্রশ্নব্যাংক: উত্তর লুকানো, ক্লিকে সবুজ/লাল + ব্যাখ্যা, eye/book মোড (fixed বাটন)
  - সিড: ঢাকা বোর্ড ২০২৫ ও রাজশাহী বোর্ড ২০২৫ রসায়ন ১ম পত্র MCQ + নমুনা প্রশ্ন
- পরীক্ষা: স্ক্রল মোড, নেগেটিভ মার্কিং −০.২৫, ফলাফল, XP
- ডিসকাশন: পোস্ট/লাইক/কমেন্ট
- Noor AI: প্রশ্নব্যাংক থেকে উত্তর খুঁজে দেয়
- অ্যাডমিন: প্রশ্ন CRUD, JSON আপলোড (ডুপ্লিকেট চেক), YouTube লিংক/চ্যানেল RSS সিঙ্ক, ব্র্যান্ডিং
- Auth: ইমেইল/ফোন + পাসওয়ার্ড (hashed), cookie session

## JSON প্রশ্ন ফরম্যাট
```json
[{"track":"HSC","subject":"রসায়ন ১ম পত্র","chapter":"৪. রাসায়নিক পরিবর্তন","topic":"pH","subtopic":"বাফার","question":"...","options":["ক","খ","গ","ঘ"],"correct_index":0,"explanation":"...","source":"ঢাকা বোর্ড","year":2025,"difficulty":"মাঝারি"}]
```
