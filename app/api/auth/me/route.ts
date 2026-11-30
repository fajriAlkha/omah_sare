import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { apiError } from "@/lib/http";
export const runtime = "nodejs";
export async function GET() {
  try { return NextResponse.json({ user: await getAuthSession() }); }
  catch (error) { return apiError(error, "Sesi belum dapat diperiksa.", 503); }
}
