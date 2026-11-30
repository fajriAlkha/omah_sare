import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireGuest } from "@/lib/auth";
import { apiError, isDatabaseConfigError } from "@/lib/http";
export const runtime = "nodejs";

const createSchema = z.object({
  roomId: z.number().int().positive(),
  checkin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkout: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.number().int().min(1).max(8),
  phone: z.string().trim().min(8).max(24),
});
type RoomRow = RowDataPacket & { id: number; room_number: string; room_type: string; name: string; nightly_price: string | number; capacity: number };
type ConflictRow = RowDataPacket & { id: number };
function isValidDateOnly(value: string) {
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}
function daysBetween(start: string, end: string) {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
}

export async function POST(request: NextRequest) {
  const session = await requireGuest();
  if (!session) return NextResponse.json({ error: "Silakan login terlebih dahulu sebelum melakukan reservasi.", needsLogin: true }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data reservasi belum lengkap atau tidak valid." }, { status: 400 });
  const data = parsed.data;
  if (!isValidDateOnly(data.checkin) || !isValidDateOnly(data.checkout)) return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
  const nights = daysBetween(data.checkin, data.checkout);
  const todayParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const today = `${todayParts.find((p) => p.type === "year")?.value}-${todayParts.find((p) => p.type === "month")?.value}-${todayParts.find((p) => p.type === "day")?.value}`;
  if (nights < 1 || data.checkout <= data.checkin) return NextResponse.json({ error: "Tanggal check-out harus minimal satu malam setelah check-in." }, { status: 400 });
  if (data.checkin < today) return NextResponse.json({ error: "Tanggal check-in tidak boleh berada di masa lalu." }, { status: 400 });

  let connection: PoolConnection | undefined;
  try {
    connection = await getDb().getConnection();
    await connection.query("BEGIN PESSIMISTIC");
    const [candidateRows] = await connection.query<RoomRow[]>(
      `SELECT id, room_number, room_type, name, nightly_price, capacity
       FROM hotel_rooms WHERE id = ? AND is_active = 1 AND capacity >= ? FOR UPDATE`,
      [data.roomId, data.guests],
    );
    const selectedRoom = candidateRows[0];
    if (!selectedRoom) {
      await connection.rollback();
      return NextResponse.json({ error: "Kamar tidak ditemukan, tidak aktif, atau kapasitasnya tidak mencukupi." }, { status: 404 });
    }
    const [conflicts] = await connection.query<ConflictRow[]>(
      `SELECT id FROM hotel_reservations
       WHERE room_id = ? AND status IN ('PENDING_PAYMENT','PAID','CHECKED_IN')
         AND checkin_date < ? AND checkout_date > ? LIMIT 1 FOR UPDATE`,
      [selectedRoom.id, data.checkout, data.checkin],
    );
    if (conflicts.length) {
      await connection.rollback();
      return NextResponse.json({ error: "Kamar ini sudah dipesan pada tanggal tersebut. Silakan pilih unit lain." }, { status: 409 });
    }
    const totalPrice = Number(selectedRoom.nightly_price) * nights;
    const reservationCode = `OS-${Date.now().toString(36).toUpperCase()}-${randomBytes(6).toString("hex").toUpperCase()}`;
    await connection.execute("UPDATE hotel_users SET phone = ? WHERE id = ?", [data.phone, session.userId]);
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO hotel_reservations
       (reservation_code, room_id, guest_name, email, phone, guests, checkin_date, checkout_date, nights, total_price, status, payment_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', 'BANK_TRANSFER')`,
      [reservationCode, selectedRoom.id, session.name, session.email, data.phone, data.guests, data.checkin, data.checkout, nights, totalPrice],
    );
    await connection.commit();
    return NextResponse.json({ reservation: {
      id: result.insertId, reservation_code: reservationCode, guest_name: session.name, email: session.email,
      phone: data.phone, guests: data.guests, checkin_date: data.checkin, checkout_date: data.checkout,
      nights, total_price: totalPrice, status: "PENDING_PAYMENT", room_name: selectedRoom.name,
      room_number: selectedRoom.room_number, room_type: selectedRoom.room_type,
    } }, { status: 201 });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => undefined);
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi. Isi environment variables TiDB terlebih dahulu." : "Reservasi belum dapat diproses. Periksa koneksi database dan coba lagi.", 503);
  } finally {
    connection?.release();
  }
}

export async function GET(_request: NextRequest) {
  const session = await requireGuest();
  if (!session) return NextResponse.json({ error: "Login diperlukan untuk melihat riwayat reservasi." }, { status: 401 });
  try {
    const [rows] = await getDb().query<RowDataPacket[]>(
      `SELECT b.id, b.reservation_code, b.guest_name, b.email, b.phone, b.guests,
        DATE_FORMAT(b.checkin_date, '%Y-%m-%d') AS checkin_date,
        DATE_FORMAT(b.checkout_date, '%Y-%m-%d') AS checkout_date,
        b.nights, b.total_price, b.status, b.payment_method, b.created_at,
        r.name AS room_name, r.room_number, r.image_url
       FROM hotel_reservations b JOIN hotel_rooms r ON r.id = b.room_id
       WHERE b.email = ?
       ORDER BY b.created_at DESC LIMIT 50`,
      [session.email],
    );
    return NextResponse.json({ reservations: rows.map((row) => ({ ...row, total_price: Number(row.total_price), guests: Number(row.guests), nights: Number(row.nights) })) });
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi." : "Riwayat reservasi belum dapat dimuat.", 503);
  }
}
