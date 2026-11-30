import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession, hashCode, safeEqual } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/) });
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Email atau kode verifikasi tidak valid." }, { status: 400 });
  try {
    const db = getDb();
    const [rows] = await db.query<(RowDataPacket & { id: number; name: string; email: string; phone: string; verification_code_hash: string | null })[]>(
      `SELECT id, name, email, phone, verification_code_hash FROM hotel_users
       WHERE email = ? AND is_verified = 0 AND verification_expires_at > CURRENT_TIMESTAMP LIMIT 1`,
      [parsed.data.email.toLowerCase()],
    );
    const user = rows[0];
    if (!user || !user.verification_code_hash || !safeEqual(user.verification_code_hash, hashCode(parsed.data.code))) {
      return NextResponse.json({ error: "Kode salah atau sudah kedaluwarsa. Silakan daftar ulang." }, { status: 400 });
    }
    const [result] = await db.execute<ResultSetHeader>(
      "UPDATE hotel_users SET is_verified = 1, verification_code_hash = NULL, verification_expires_at = NULL WHERE id = ? AND is_verified = 0",
      [user.id],
    );
    if (!result.affectedRows) return NextResponse.json({ error: "Akun sudah diverifikasi atau tidak ditemukan." }, { status: 409 });
    const response = NextResponse.json({ message: "Email demo berhasil diverifikasi.", user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: "GUEST" } });
    await createSession(response, Number(user.id), "GUEST");
    return response;
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Verifikasi belum dapat diproses.", 503);
  }
}
