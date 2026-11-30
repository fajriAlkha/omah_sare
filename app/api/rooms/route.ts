import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { apiError, isDatabaseConfigError } from "@/lib/http";
export const runtime = "nodejs";

const querySchema = z.object({
  checkin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkout: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  guests: z.coerce.number().int().min(1).max(8).default(1),
  type: z.string().max(40).optional(),
});

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Parameter tanggal atau jumlah tamu tidak valid." }, { status: 400 });
  const { checkin, checkout, guests, type } = parsed.data;
  const validDate = (value: string) => {
    const timestamp = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
  };
  if ((checkin && !validDate(checkin)) || (checkout && !validDate(checkout))) return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
  if ((checkin && !checkout) || (!checkin && checkout)) return NextResponse.json({ error: "Tanggal check-in dan check-out harus diisi bersamaan." }, { status: 400 });
  if (checkin && checkout && checkout <= checkin) return NextResponse.json({ error: "Tanggal check-out harus setelah check-in." }, { status: 400 });
  try {
    const db = getDb();
    const whereType = type ? " AND r.room_type = ?" : "";
    const params: (string | number)[] = [];
    let availabilitySql = "0 AS booked";
    if (checkin && checkout) {
      availabilitySql = `(
        SELECT COUNT(*) FROM hotel_reservations b
        WHERE b.room_id = r.id AND b.status IN ('PENDING_PAYMENT','PAID','CHECKED_IN')
          AND b.checkin_date < ? AND b.checkout_date > ?
      ) AS booked`;
      params.push(checkout, checkin);
    }
    params.push(guests);
    if (type) params.push(type);
    const [rows] = await db.query<(RowDataPacket & {
      id: number; room_number: string; room_type: string; name: string; description: string;
      nightly_price: string | number; capacity: number; bed_label: string; size_sqm: number;
      image_url: string; amenities: string | string[]; booked: number;
    })[]>(
      `SELECT r.*, ${availabilitySql}
       FROM hotel_rooms r
       WHERE r.is_active = 1 AND r.capacity >= ?${whereType}
       ORDER BY r.room_type, r.nightly_price, r.room_number`, params,
    );
    const rooms = rows.map((room) => ({
      id: Number(room.id), room_number: room.room_number, room_type: room.room_type,
      name: room.name, description: room.description, nightly_price: Number(room.nightly_price),
      capacity: Number(room.capacity), bed_label: room.bed_label, size_sqm: Number(room.size_sqm),
      image_url: room.image_url,
      amenities: Array.isArray(room.amenities) ? room.amenities : (typeof room.amenities === "string" ? JSON.parse(room.amenities) : []),
      available: Number(room.booked || 0) === 0,
    }));
    return NextResponse.json({ rooms, inventory: { total: rooms.length, available: rooms.filter((r) => r.available).length } });
  } catch (error) {
    return apiError(error, isDatabaseConfigError(error) ? "Database belum dikonfigurasi. Isi environment variables TiDB terlebih dahulu." : "Kamar belum dapat dimuat. Periksa koneksi database TiDB.", 503);
  }
}
