"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, BedDouble, CalendarDays, Check, ChevronRight, CircleDollarSign,
  Download, FileBarChart, LayoutDashboard, LogOut, Mail, Menu, RefreshCw,
  ShieldCheck, Users, X, LockKeyhole, Eye, EyeOff,
} from "lucide-react";

type Tab = "dashboard" | "rooms" | "reservations" | "payments" | "guests" | "reports";
type AdminUser = { name: string; email: string; role: "ADMIN" | "GUEST" };
type RoomRow = { id: number; room_number: string; room_type: string; name: string; nightly_price: number; capacity: number; is_active: boolean };
type ReservationRow = { id: number; reservation_code: string; guest_name: string; email: string; phone: string; guests: number; checkin_date: string; checkout_date: string; nights: number; total_price: number; status: string; room_name: string; room_number: string; room_type: string; created_at: string };
type GuestRow = { email: string; guest_name: string; phone: string; is_verified: number; reservation_count: number; last_booking: string | null };
type DashboardData = { stats: { totalRooms: number; activeRooms: number; totalReservations: number; pending: number; paid: number; cancelled: number; revenue: number; totalGuests: number }; rooms: RoomRow[]; reservations: ReservationRow[]; guests: GuestRow[]; monthly: Array<{ month: string; total_reservations: number; revenue: number }> };
const money = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v || 0);
const date = (v: string) => v ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(v.includes("T") ? v : `${v}T00:00:00`)) : "—";
const tabs: Array<{ id: Tab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "rooms", label: "Kamar", icon: BedDouble },
  { id: "reservations", label: "Reservasi", icon: CalendarDays },
  { id: "payments", label: "Pembayaran", icon: CircleDollarSign },
  { id: "guests", label: "Data Tamu", icon: Users },
  { id: "reports", label: "Laporan", icon: FileBarChart },
];

export default function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/dashboard", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Data dashboard gagal dimuat.");
      setData(json);
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).then((r) => {
      if (r.user?.role === "ADMIN") setUser(r.user);
    }).catch(() => undefined).finally(() => setChecking(false));
  }, []);
  useEffect(() => { if (user?.role === "ADMIN") void loadData(); }, [user, loadData]);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const json = await response.json(); if (!response.ok) throw new Error(json.error || "Login admin gagal.");
      setUser(json.user); setPassword(""); setMessage("Berhasil masuk ke dashboard Omah Sare.");
    } catch (err) { setError(err instanceof Error ? err.message : "Login admin gagal."); }
    finally { setBusy(false); }
  };

  const logout = async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined); setUser(null); setData(null); };

  const patchData = async (payload: Record<string, string | number | boolean>) => {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/dashboard", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await response.json(); if (!response.ok) throw new Error(json.error || "Perubahan gagal disimpan.");
      setMessage(json.message || "Perubahan tersimpan."); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "Perubahan gagal disimpan."); }
    finally { setBusy(false); }
  };

  const downloadReport = () => {
    if (!data) return;
    const rows = [["Kode Reservasi", "Nama Tamu", "Email", "Kamar", "Check-in", "Check-out", "Malam", "Total", "Status"], ...data.reservations.map((r) => [r.reservation_code, r.guest_name, r.email, `${r.room_name} ${r.room_number}`, r.checkin_date, r.checkout_date, String(r.nights), String(r.total_price), r.status])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a"); a.href = url; a.download = `laporan-reservasi-omah-sare-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const paymentRows = useMemo(() => data?.reservations.filter((r) => r.status !== "CANCELLED") || [], [data]);

  if (checking) return <div className="admin-loading">Memeriksa sesi administrator...</div>;
  if (!user) return <main className="admin-login-page"><div className="admin-login-card"><a href="/" className="admin-back">← Kembali ke website</a><div className="admin-login-logo"><img src="/omah-sare-logo.webp" alt="Omah Sare Hotel" /></div><span className="admin-kicker">ADMINISTRATOR AREA</span><h1>Masuk ke<br /><em>dashboard.</em></h1><p>Halaman ini khusus pengelola Omah Sare Hotel. Gunakan kredensial admin yang disimpan di environment variables Vercel.</p><form onSubmit={handleLogin} className="admin-login-form"><label>EMAIL ADMIN</label><div className="admin-input"><Mail size={17} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@omahsare.com" required /></div><label>PASSWORD</label><div className="admin-input"><LockKeyhole size={17} /><input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password admin" required /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>{error && <div className="admin-alert error">{error}</div>}<button className="admin-primary" type="submit" disabled={busy}>{busy ? "Memeriksa..." : "Masuk administrator"}<ChevronRight size={16} /></button></form><div className="admin-login-note"><ShieldCheck size={14} /> Akses admin dipisahkan dari akun tamu.</div></div></main>;

  return <main className="admin-app">
    <aside className={`admin-sidebar ${mobileOpen ? "open" : ""}`}><div className="admin-brand"><a href="/" aria-label="Omah Sare"><img src="/omah-sare-logo.webp" alt="Omah Sare Hotel" /></a><button className="admin-close-mobile" onClick={() => setMobileOpen(false)}><X size={18} /></button></div><div className="admin-nav-caption">MENU UTAMA</div><nav>{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => { setTab(item.id); setMobileOpen(false); }}><Icon size={17} />{item.label}{tab === item.id && <ChevronRight size={14} />}</button>; })}</nav><div className="admin-sidebar-foot"><span className="admin-avatar">OS</span><div><strong>{user.name}</strong><small>Administrator</small></div><button onClick={logout} title="Keluar"><LogOut size={16} /></button></div></aside>
    {mobileOpen && <button className="admin-overlay" onClick={() => setMobileOpen(false)} aria-label="Tutup menu" />}
    <section className="admin-main"><header className="admin-topbar"><button className="admin-menu-toggle" onClick={() => setMobileOpen(true)}><Menu size={20} /></button><div><span>OMAH SARE HOTEL</span><small> / Administrator</small></div><div className="admin-top-actions"><button onClick={() => void loadData()} disabled={loading}><RefreshCw size={15} /> Segarkan</button><a href="/" target="_blank" rel="noreferrer">Lihat website <ChevronRight size={14} /></a></div></header>
      <div className="admin-content"><div className="admin-page-heading"><div><span className="admin-kicker">MANAGEMENT SYSTEM</span><h1>{tabs.find((t) => t.id === tab)?.label}</h1><p>Ringkasan operasional dan pengelolaan Omah Sare Hotel.</p></div><div className="admin-date-label"><CalendarDays size={15} /> {new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(new Date())}</div></div>
        {error && <div className="admin-alert error">{error}</div>}{message && <div className="admin-alert success"><Check size={15} /> {message}</div>}
        {loading && !data ? <div className="admin-empty">Memuat data dari TiDB...</div> : !data ? <div className="admin-empty">Data dashboard belum tersedia. Periksa koneksi database TiDB.</div> : <>
          {tab === "dashboard" && <><div className="admin-stat-grid"><StatCard icon={<BedDouble />} label="Total unit kamar" value={`${data.stats.totalRooms}`} hint={`${data.stats.activeRooms} unit aktif`} /><StatCard icon={<CalendarDays />} label="Total reservasi" value={`${data.stats.totalReservations}`} hint={`${data.stats.pending} menunggu pembayaran`} /><StatCard icon={<Users />} label="Data tamu" value={`${data.stats.totalGuests}`} hint="Email tamu unik" /><StatCard icon={<CircleDollarSign />} label="Pendapatan terverifikasi" value={money(data.stats.revenue)} hint={`${data.stats.paid} reservasi telah dibayar`} /></div><div className="admin-dashboard-grid"><section className="admin-panel"><div className="admin-panel-head"><div><h2>Reservasi terbaru</h2><p>Aktivitas pemesanan terakhir</p></div><button onClick={() => setTab("reservations")}>Lihat semua <ChevronRight size={14} /></button></div><ReservationTable rows={data.reservations.slice(0, 6)} compact /></section><section className="admin-panel"><div className="admin-panel-head"><div><h2>Status kamar</h2><p>Ringkasan inventaris per tipe</p></div><button onClick={() => setTab("rooms")}>Kelola <ChevronRight size={14} /></button></div><div className="admin-type-list">{[...new Set(data.rooms.map((r) => r.room_type))].map((type) => { const group = data.rooms.filter((r) => r.room_type === type); return <div key={type}><span>{type.replaceAll("-", " ")}</span><strong>{group.filter((r) => r.is_active).length} / {group.length} aktif</strong><i><b style={{ width: `${group.length ? group.filter((r) => r.is_active).length / group.length * 100 : 0}%` }} /></i></div>; })}</div></section></div></>}
          {tab === "rooms" && <section className="admin-panel"><div className="admin-panel-head"><div><h2>Inventaris kamar</h2><p>Ubah harga per unit dan status aktif kamar. Maksimal enam unit per tipe, Royal Suite dua unit.</p></div><span className="admin-count">{data.rooms.length} unit</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nomor</th><th>Tipe kamar</th><th>Harga / malam</th><th>Kapasitas</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{data.rooms.map((room) => <RoomAdminRow key={room.id} room={room} onSave={(price, active) => patchData({ action: "update-room", roomId: room.id, nightlyPrice: price, isActive: active })} busy={busy} />)}</tbody></table></div></section>}
          {tab === "reservations" && <section className="admin-panel"><div className="admin-panel-head"><div><h2>Semua reservasi</h2><p>Kelola status, tamu, periode menginap, dan unit kamar.</p></div><span className="admin-count">{data.reservations.length} data</span></div><div className="admin-table-wrap"><ReservationTable rows={data.reservations} onStatusChange={(id, status) => patchData({ action: "update-reservation", reservationId: id, status })} busy={busy} /></div></section>}
          {tab === "payments" && <section className="admin-panel"><div className="admin-panel-head"><div><h2>Verifikasi pembayaran</h2><p>Konfirmasi transfer secara manual. Status PAID menambah pendapatan terverifikasi.</p></div><span className="admin-count">{paymentRows.length} transaksi</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Kode</th><th>Tamu</th><th>Kamar</th><th>Total</th><th>Status pembayaran</th><th>Aksi</th></tr></thead><tbody>{paymentRows.map((r) => <tr key={r.id}><td><strong>{r.reservation_code}</strong></td><td>{r.guest_name}<small>{r.email}</small></td><td>{r.room_number} · {r.room_name}</td><td>{money(r.total_price)}</td><td><Status status={r.status} /></td><td>{r.status === "PENDING_PAYMENT" ? <button className="admin-action" disabled={busy} onClick={() => patchData({ action: "update-reservation", reservationId: r.id, status: "PAID" })}>Tandai lunas</button> : <span className="admin-muted">—</span>}</td></tr>)}</tbody></table></div></section>}
          {tab === "guests" && <section className="admin-panel"><div className="admin-panel-head"><div><h2>Database tamu</h2><p>Daftar email tamu yang pernah membuat reservasi.</p></div><span className="admin-count">{data.guests.length} tamu</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nama tamu</th><th>Email</th><th>Telepon</th><th>Verifikasi</th><th>Jumlah reservasi</th><th>Terakhir memesan</th></tr></thead><tbody>{data.guests.map((g) => <tr key={g.email}><td><strong>{g.guest_name}</strong></td><td>{g.email}</td><td>{g.phone}</td><td>{g.is_verified ? "Terverifikasi" : "Belum verifikasi"}</td><td>{g.reservation_count}</td><td>{g.last_booking ? date(g.last_booking) : "Belum memesan"}</td></tr>)}</tbody></table></div></section>}
          {tab === "reports" && <><div className="admin-report-top"><div><span className="admin-kicker">BUSINESS REPORT</span><h2>Laporan reservasi & pendapatan</h2><p>Omzet hanya menghitung reservasi dengan status PAID, CHECKED_IN, atau COMPLETED.</p></div><button className="admin-primary small" onClick={downloadReport}><Download size={15} /> Ekspor CSV</button></div><div className="admin-stat-grid report-stats"><StatCard icon={<CircleDollarSign />} label="Pendapatan terverifikasi" value={money(data.stats.revenue)} hint="Bukan total pesanan pending" /><StatCard icon={<Activity />} label="Reservasi dibayar" value={`${data.stats.paid}`} hint="PAID, CHECKED_IN, COMPLETED" /><StatCard icon={<CalendarDays />} label="Menunggu pembayaran" value={`${data.stats.pending}`} hint="Belum dihitung sebagai omzet" /></div><section className="admin-panel"><div className="admin-panel-head"><div><h2>Ringkasan bulanan</h2><p>Data dihitung dari tanggal pembuatan reservasi.</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Bulan</th><th>Jumlah reservasi</th><th>Pendapatan terverifikasi</th></tr></thead><tbody>{data.monthly.map((r) => <tr key={r.month}><td><strong>{r.month}</strong></td><td>{r.total_reservations}</td><td>{money(r.revenue)}</td></tr>)}{!data.monthly.length && <tr><td colSpan={3}>Belum ada data laporan.</td></tr>}</tbody></table></div></section></>}
        </>}
        <footer className="admin-footer"><span>© 2026 Omah Sare Hotel · Admin Console</span><span><ShieldCheck size={13} /> Protected administrator area</span></footer>
      </div></section>
  </main>;
}

function StatCard({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint: string }) {
  return <article className="admin-stat-card"><span className="admin-stat-icon">{icon}</span><span className="admin-stat-label">{label}</span><strong>{value}</strong><small>{hint}</small></article>;
}
function Status({ status }: { status: string }) {
  const label: Record<string, string> = { PENDING_PAYMENT: "Menunggu bayar", PAID: "Lunas", CANCELLED: "Dibatalkan", CHECKED_IN: "Check-in", COMPLETED: "Selesai" };
  return <span className={`admin-status ${status.toLowerCase()}`}>{label[status] || status}</span>;
}
function ReservationTable({ rows, onStatusChange, busy = false, compact = false }: { rows: ReservationRow[]; onStatusChange?: (id: number, status: string) => void; busy?: boolean; compact?: boolean }) {
  return <div className={compact ? "admin-table-wrap compact" : "admin-table-wrap"}><table className="admin-table"><thead><tr><th>Kode reservasi</th><th>Nama tamu</th><th>Kamar</th><th>Tanggal</th><th>Total</th><th>Status</th>{onStatusChange && <th>Ubah status</th>}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><strong>{r.reservation_code}</strong><small>{date(r.created_at)}</small></td><td>{r.guest_name}<small>{r.email}</small></td><td>{r.room_number} · {r.room_name}</td><td>{date(r.checkin_date)}<small>s.d. {date(r.checkout_date)} · {r.nights} malam</small></td><td>{money(r.total_price)}</td><td><Status status={r.status} /></td>{onStatusChange && <td><select value={r.status} disabled={busy} onChange={(e) => onStatusChange(r.id, e.target.value)}><option value="PENDING_PAYMENT">Menunggu bayar</option><option value="PAID">Lunas</option><option value="CANCELLED">Dibatalkan</option><option value="CHECKED_IN">Check-in</option><option value="COMPLETED">Selesai</option></select></td>}</tr>)}{!rows.length && <tr><td colSpan={onStatusChange ? 7 : 6} className="admin-muted">Belum ada data reservasi.</td></tr>}</tbody></table></div>;
}
function RoomAdminRow({ room, onSave, busy }: { room: RoomRow; onSave: (price: number, active: boolean) => void; busy: boolean }) {
  const [price, setPrice] = useState(String(room.nightly_price));
  const [active, setActive] = useState(room.is_active);
  return <tr><td><strong>{room.room_number}</strong></td><td>{room.name}<small>{room.room_type}</small></td><td><input className="admin-price-input" type="number" min="1000" value={price} onChange={(e) => setPrice(e.target.value)} /></td><td>{room.capacity} tamu</td><td><label className="admin-toggle"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span>{active ? "Aktif" : "Nonaktif"}</span></label></td><td><button className="admin-action" disabled={busy || !Number.isFinite(Number(price)) || Number(price) < 1000} onClick={() => onSave(Number(price), active)}>Simpan</button></td></tr>;
}
