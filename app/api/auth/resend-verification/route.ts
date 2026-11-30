import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashCode, makeDemoCode } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";
export const runtime = "nodejs";
const schema = z.object({ email: z.string().email() });
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan email yang valid." }, { status: 400 });
  if (process.env.AUTH_DEMO_MODE !== "true") return NextResponse.json({ error: "Layanan email belum dikonfigurasi." }, { status: 503 });
  try {
    const email = parsed.data.email.toLowerCase();
    const [rows] = await getDb().query<(RowDataPacket & { id: number })[]>("SELECT id FROM hotel_users WHERE email = ? AND is_verified = 0 LIMIT 1", [email]);
    if (!rows.length) return NextResponse.json({ error: "Akun belum ditemukan atau sudah diverifikasi." }, { status: 404 });
    const code = makeDemoCode();
    await getDb().execute(
      "UPDATE hotel_users SET verification_code_hash = ?, verification_expires_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 15 MINUTE) WHERE id = ?",
      [hashCode(code), rows[0].id],
    );
    return NextResponse.json({ message: "Kode verifikasi demo baru dibuat. Kode tidak dikirim melalui email.", demoCode: code, demo: true });
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Kode verifikasi belum dapat dibuat.", 503);
  }
}
