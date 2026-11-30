import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashCode, hashPassword, safeEqual } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";
export const runtime = "nodejs";
const schema = z.object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/), password: z.string().min(8).max(72) });
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Email, kode, atau password baru tidak valid." }, { status: 400 });
  try {
    const email = parsed.data.email.toLowerCase();
    const [rows] = await getDb().query<(RowDataPacket & { id: number; reset_code_hash: string | null })[]>(
      "SELECT id, reset_code_hash FROM hotel_users WHERE email = ? AND reset_expires_at > CURRENT_TIMESTAMP LIMIT 1", [email],
    );
    if (!rows[0] || !rows[0].reset_code_hash || !safeEqual(rows[0].reset_code_hash, hashCode(parsed.data.code))) {
      return NextResponse.json({ error: "Kode reset salah atau sudah kedaluwarsa." }, { status: 400 });
    }
    const newHash = await hashPassword(parsed.data.password);
    await getDb().execute(
      "UPDATE hotel_users SET password_hash = ?, reset_code_hash = NULL, reset_expires_at = NULL WHERE id = ?",
      [newHash, rows[0].id],
    );
    // Revoke every existing browser session after a password reset.
    await getDb().execute("DELETE FROM hotel_sessions WHERE user_id = ?", [rows[0].id]);
    return NextResponse.json({ message: "Password berhasil diperbarui. Silakan login kembali." });
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Password belum dapat diperbarui.", 503);
  }
}
