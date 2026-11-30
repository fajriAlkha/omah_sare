import { NextResponse } from "next/server";

export function apiError(error: unknown, message = "Terjadi kesalahan pada server.", status = 500) {
  const detail = error instanceof Error ? error.message : String(error);
  console.error("API error:", detail);
  return NextResponse.json({ error: message }, { status });
}

export function isDatabaseConfigError(error: unknown) {
  return error instanceof Error && error.message.includes("Konfigurasi database belum lengkap");
}
