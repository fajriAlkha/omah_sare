import { NextRequest, NextResponse } from "next/server";
import { hashToken, SESSION_COOKIE, clearSessionCookie } from "@/lib/auth";
import { getDb } from "@/lib/db";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) await getDb().execute("DELETE FROM hotel_sessions WHERE token_hash = ?", [hashToken(token)]).catch(() => undefined);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
