import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSession, safeEqual } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";
export const runtime = "nodejs";
const schema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Masukkan email dan password admin." }, { status: 400 });
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return NextResponse.json({ error: "Akun admin belum disiapkan. Isi ADMIN_EMAIL dan ADMIN_PASSWORD di environment variables." }, { status: 503 });
  if (parsed.data.email.toLowerCase() !== adminEmail || !safeEqual(parsed.data.password, adminPassword)) {
    return NextResponse.json({ error: "Kredensial admin tidak sesuai." }, { status: 401 });
  }
  try {
    const response = NextResponse.json({ user: { name: "Administrator Omah Sare", email: adminEmail, role: "ADMIN" } });
    await createSession(response, null, "ADMIN");
    return response;
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Login admin belum dapat diproses.", 503);
  }
}
