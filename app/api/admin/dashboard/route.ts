import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { apiError } from "@/lib/http";
export const runtime = "nodejs";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const db = getDb();
    const [[roomStats]] = await db.query<(RowDataPacket & { total_rooms: number; active_rooms: number })[]>(
      "SELECT COUNT(*) AS total_rooms, SUM(is_active = 1) AS active_rooms FROM hotel_rooms",
    );
    const [[reservationStats]] = await db.query<(RowDataPacket & { total_reservations: number; pending: number; paid: number; cancelled: number; revenue: string | number })[]>(
      `SELECT COUNT(*) AS total_reservations,
        SUM(status = 'PENDING_PAYMENT') AS pending,
        SUM(status IN ('PAID','CHECKED_IN','COMPLETED')) AS paid,
        SUM(status = 'CANCELLED') AS cancelled,
        COALESCE(SUM(CASE WHEN status IN ('PAID','CHECKED_IN','COMPLETED') THEN total_price ELSE 0 END),0) AS revenue
       FROM hotel_reservations`,
    );
    const [[guestStats]] = await db.query<(RowDataPacket & { total_guests: number })[]>(
      "SELECT COUNT(*) AS total_guests FROM hotel_users",
    );
    const [rooms] = await db.query<RowDataPacket[]>(
      `SELECT id, room_number, room_type, name, nightly_price, capacity, is_active
       FROM hotel_rooms ORDER BY room_type, room_number`,
    );
    const [reservations] = await db.query<RowDataPacket[]>(
      `SELECT b.id, b.reservation_code, b.guest_name, b.email, b.phone, b.guests,
        DATE_FORMAT(b.checkin_date, '%Y-%m-%d') AS checkin_date,
        DATE_FORMAT(b.checkout_date, '%Y-%m-%d') AS checkout_date,
        b.nights, b.total_price, b.status, b.payment_method, b.created_at,
        r.name AS room_name, r.room_number, r.room_type
       FROM hotel_reservations b JOIN hotel_rooms r ON r.id = b.room_id
       ORDER BY b.created_at DESC LIMIT 300`,
    );
    const [guests] = await db.query<RowDataPacket[]>(
      `SELECT u.email, u.name AS guest_name, u.phone, u.is_verified,
        COUNT(b.id) AS reservation_count, MAX(b.created_at) AS last_booking
       FROM hotel_users u LEFT JOIN hotel_reservations b ON b.email = u.email
       GROUP BY u.id, u.email, u.name, u.phone, u.is_verified
       ORDER BY last_booking DESC, u.created_at DESC LIMIT 300`,
    );
    const [monthly] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_reservations,
        SUM(CASE WHEN status IN ('PAID','CHECKED_IN','COMPLETED') THEN total_price ELSE 0 END) AS revenue
       FROM hotel_reservations GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC LIMIT 12`,
    );
    return NextResponse.json({
      stats: {
        totalRooms: Number(roomStats.total_rooms || 0), activeRooms: Number(roomStats.active_rooms || 0),
        totalReservations: Number(reservationStats.total_reservations || 0), pending: Number(reservationStats.pending || 0),
        paid: Number(reservationStats.paid || 0), cancelled: Number(reservationStats.cancelled || 0),
        revenue: Number(reservationStats.revenue || 0), totalGuests: Number(guestStats.total_guests || 0),
      },
      rooms: rooms.map((r) => ({ ...r, nightly_price: Number(r.nightly_price), capacity: Number(r.capacity), is_active: Boolean(r.is_active) })),
      reservations: reservations.map((r) => ({ ...r, guests: Number(r.guests), nights: Number(r.nights), total_price: Number(r.total_price) })),
      guests,
      monthly: monthly.map((r) => ({ ...r, total_reservations: Number(r.total_reservations), revenue: Number(r.revenue) })),
    });
  } catch (error) {
    return apiError(error, "Data dashboard belum dapat dimuat. Periksa koneksi database TiDB.", 503);
  }
}

const roomUpdateSchema = z.object({
  action: z.literal("update-room"),
  roomId: z.number().int().positive(),
  nightlyPrice: z.number().min(1000).max(100_000_000),
  isActive: z.boolean(),
});
const reservationUpdateSchema = z.object({
  action: z.literal("update-reservation"),
  reservationId: z.number().int().positive(),
  status: z.enum(["PENDING_PAYMENT", "PAID", "CANCELLED", "CHECKED_IN", "COMPLETED"]),
});
export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const roomData = roomUpdateSchema.safeParse(body);
  const reservationData = reservationUpdateSchema.safeParse(body);
  try {
    if (roomData.success) {
      const { roomId, nightlyPrice, isActive } = roomData.data;
      const [existing] = await getDb().query<RowDataPacket[]>("SELECT id FROM hotel_rooms WHERE id = ? LIMIT 1", [roomId]);
      if (!existing.length) return NextResponse.json({ error: "Unit kamar tidak ditemukan." }, { status: 404 });
      await getDb().execute(
        "UPDATE hotel_rooms SET nightly_price = ?, is_active = ? WHERE id = ?",
        [nightlyPrice, isActive ? 1 : 0, roomId],
      );
      return NextResponse.json({ message: "Kamar berhasil diperbarui." });
    }
    if (reservationData.success) {
      const { reservationId, status } = reservationData.data;
      const [existing] = await getDb().query<RowDataPacket[]>("SELECT id FROM hotel_reservations WHERE id = ? LIMIT 1", [reservationId]);
      if (!existing.length) return NextResponse.json({ error: "Reservasi tidak ditemukan." }, { status: 404 });
      await getDb().execute(
        "UPDATE hotel_reservations SET status = ? WHERE id = ?",
        [status, reservationId],
      );
      return NextResponse.json({ message: "Status reservasi berhasil diperbarui." });
    }
    return NextResponse.json({ error: "Permintaan perubahan tidak valid." }, { status: 400 });
  } catch (error) {
    return apiError(error, "Perubahan data belum dapat disimpan.", 503);
  }
}
