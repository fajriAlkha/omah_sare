import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import { getAuthSession } from "@/lib/auth";
import { apiError } from "@/lib/http";
export const runtime = "nodejs";
export async function GET(_request: NextRequest, context: { params: Promise<{ code: string }> }) {
  const session = await getAuthSession();
  if (!session) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  const { code } = await context.params;
  try {
    const [rows] = await getDb().query<RowDataPacket[]>(
      `SELECT b.id, b.reservation_code, b.guest_name, b.email, b.phone, b.guests,
        DATE_FORMAT(b.checkin_date, '%Y-%m-%d') AS checkin_date,
        DATE_FORMAT(b.checkout_date, '%Y-%m-%d') AS checkout_date,
        b.nights, b.total_price, b.status, b.payment_method, b.created_at,
        r.name AS room_name, r.room_number, r.image_url
       FROM hotel_reservations b JOIN hotel_rooms r ON r.id = b.room_id
       WHERE b.reservation_code = ? LIMIT 1`, [code],
    );
    if (!rows.length) return NextResponse.json({ error: "Kode reservasi tidak ditemukan." }, { status: 404 });
    const reservation = rows[0];
    if (session.role !== "ADMIN" && reservation.email !== session.email) return NextResponse.json({ error: "Anda tidak memiliki akses ke reservasi ini." }, { status: 403 });
    return NextResponse.json({ reservation: { ...reservation, total_price: Number(reservation.total_price), guests: Number(reservation.guests), nights: Number(reservation.nights) } });
  } catch (error) {
    return apiError(error, "Detail reservasi belum dapat dimuat.", 503);
  }
}
