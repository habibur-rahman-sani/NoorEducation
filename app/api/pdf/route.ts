// Streams a book PDF from Google Drive (or a direct PDF URL the admin
// entered) with Range support, so pdf.js can load only the pages being
// read instead of downloading a whole 700-page book.
//   GET /api/pdf?bookId=123   (book row holds the Drive link)
//   GET /api/pdf?driveId=...  (google hosts only)
import { makeDb } from "@/lib/server/store";
import * as schema from "@/lib/server/schema";
import { eq } from "@/lib/server/drizzle";
import { extractDriveId } from "@/lib/server/books";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function driveDownloadUrl(id: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  let upstream = "";
  const driveIdParam = url.searchParams.get("driveId") ?? "";
  const bookId = Number(url.searchParams.get("bookId") ?? 0);
  if (driveIdParam && /^[A-Za-z0-9_-]{10,}$/.test(driveIdParam)) {
    upstream = driveDownloadUrl(driveIdParam);
  } else if (bookId > 0) {
    const db: any = makeDb();
    const rows = await db.select().from(schema.books).where(eq(schema.books.id, bookId)).limit(1);
    const book = rows[0];
    if (!book) return new Response("বই পাওয়া যায়নি।", { status: 404 });
    const id = book.driveId || extractDriveId(book.driveUrl ?? "");
    upstream = id ? driveDownloadUrl(id) : String(book.driveUrl ?? "");
    if (!/^https:\/\//i.test(upstream)) return new Response("বইয়ের লিংক ঠিক নেই।", { status: 400 });
  } else {
    return new Response("bookId দিন।", { status: 400 });
  }

  const range = req.headers.get("range") ?? "";
  let res: Response;
  try {
    res = await fetch(upstream, {
      headers: {
        ...(range ? { Range: range } : {}),
        "User-Agent": "Mozilla/5.0 (compatible; NoorEducation/1.0)",
      },
      redirect: "follow",
    });
  } catch {
    return new Response("PDF আনা যাচ্ছে না। ইন্টারনেট বা Drive লিংক যাচাই করুন।", { status: 502 });
  }
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type.includes("text/html")) {
    // Drive returns an HTML interstitial when sharing is not
    // "Anyone with the link" or the file does not exist.
    return new Response(
      "Drive থেকে PDF পাওয়া যায়নি। ফাইলের শেয়ারিং “Anyone with the link” করা আছে কিনা যাচাই করুন।",
      { status: 502 },
    );
  }
  const headers = new Headers();
  headers.set("content-type", type.includes("pdf") ? type : "application/pdf");
  headers.set("accept-ranges", res.headers.get("accept-ranges") ?? "bytes");
  for (const h of ["content-length", "content-range", "etag", "last-modified"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("cache-control", "public, max-age=3600, stale-while-revalidate=86400");
  headers.set("content-disposition", "inline");
  return new Response(res.body, { status: res.status, headers });
}
