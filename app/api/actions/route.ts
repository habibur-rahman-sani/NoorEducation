import { NextResponse } from "next/server";
import { Actions } from "@/lib/server/actions";
import { makeDb, blobs, debugCounts, debugSteps } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { action, args } = await req.json();
    if (action === "__steps") return NextResponse.json({ result: await debugSteps() });
    if (action === "__counts") return NextResponse.json({ result: await debugCounts() });
    const def = (Actions as any)[action];
    if (!def?.handler) return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 404 });
    const parsed = def.request ? def.request.parse(args ?? {}) : (args ?? {});
    const ctx: any = {
      db: () => makeDb(),
      blobs,
      viewer: { isOwner: false },
      invalidateQueries: () => {},
    };
    const t0=Date.now(); const result = await def.handler(ctx, parsed); console.log("action",action,Date.now()-t0,"ms");
    return NextResponse.json({ result });
  } catch (e: any) {
    const msg = e?.issues?.[0]?.message || e?.message || "Server error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
