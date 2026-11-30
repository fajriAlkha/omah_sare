import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().email(), password: z.string().min(1).max(72) });
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan email dan password yang valid." }, { status: 400 });
  try {
    const [rows] = await getDb().query<(RowDataPacket & { id: number; name: string; email: string; phone: string; password_hash: string; is_verified: number })[]>(
      "SELECT id, name, email, phone, password_hash, is_verified FROM hotel_users WHERE email = ? LIMIT 1",
      [parsed.data.email.toLowerCase()],
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
      return NextResponse.json({ error: "Email atau password tidak sesuai." }, { status: 401 });
    }
    if (!user.is_verified) return NextResponse.json({ error: "Akun belum diverifikasi. Masukkan kode verifikasi demo terlebih dahulu.", needsVerification: true, email: user.email }, { status: 403 });
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: "GUEST" } });
    await createSession(response, Number(user.id), "GUEST");
    return response;
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Login belum dapat diproses.", 503);
  }
}
