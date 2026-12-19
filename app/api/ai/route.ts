import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
// Replaced by /api/actions in the full port.
export async function GET() { return NextResponse.json({ error: "moved to /api/actions" }, { status: 410 }); }
export async function POST() { return NextResponse.json({ error: "moved to /api/actions" }, { status: 410 }); }
