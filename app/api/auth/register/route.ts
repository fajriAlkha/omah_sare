import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { hashPassword, hashCode, makeDemoCode } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";

export const runtime = "nodejs";
const schema = z.object({
  name: z.string().trim().min(3).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(24),
  password: z.string().min(8).max(72),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Lengkapi nama, email, nomor telepon, dan password minimal 8 karakter." }, { status: 400 });
  if (process.env.AUTH_DEMO_MODE !== "true") {
    return NextResponse.json({ error: "Mode verifikasi demo belum diaktifkan. Konfigurasikan penyedia email untuk produksi." }, { status: 503 });
  }
  const { name, email, phone, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  try {
    const db = getDb();
    const [existing] = await db.query<any[]>("SELECT id FROM hotel_users WHERE email = ? LIMIT 1", [normalizedEmail]);
    if (existing.length) return NextResponse.json({ error: "Email sudah terdaftar. Silakan login atau gunakan fitur lupa password." }, { status: 409 });
    const passwordHash = await hashPassword(password);
    const code = makeDemoCode();
    await db.execute(
      `INSERT INTO hotel_users (name, email, phone, password_hash, is_verified, verification_code_hash, verification_expires_at)
       VALUES (?, ?, ?, ?, 0, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 15 MINUTE))`,
      [name, normalizedEmail, phone, passwordHash, hashCode(code)],
    );
    return NextResponse.json({
      message: "Akun dibuat. Masukkan kode verifikasi demo untuk mengaktifkan akun.",
      demoCode: code,
      demo: true,
      email: normalizedEmail,
    }, { status: 201 });
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Registrasi belum dapat diproses.", 503);
  }
}
