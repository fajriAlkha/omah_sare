"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bath, BedDouble, CalendarDays, Check,
  CheckCircle2, ChevronDown, Clock3, Coffee, CreditCard, Eye, EyeOff, Headphones,
  LockKeyhole, LogIn, LogOut, Mail, MapPin, Menu, Search, ShieldCheck, Sparkles,
  Users, X, KeyRound, UserRound, Phone,
} from "lucide-react";
import type { Reservation, Room } from "@/lib/types";

type View = "home" | "types" | "units" | "detail" | "booking" | "success" | "history" | "login" | "register" | "verify" | "forgot" | "reset";
type AuthUser = { userId?: number | null; id?: number; name: string; email: string; phone: string; role: "GUEST" | "ADMIN" };
type RoomTypeMeta = { key: string; name: string; description: string; image: string; tagline: string };

const ROOM_TYPES: RoomTypeMeta[] = [
  { key: "standard", name: "Standard Room", tagline: "Sederhana dan nyaman", description: "Pilihan nyaman untuk istirahat berkualitas dengan fasilitas esensial.", image: "https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85" },
  { key: "deluxe", name: "Deluxe Room", tagline: "Ruang lebih lega", description: "Kenyamanan ekstra dengan interior hangat dan ruang yang lebih lapang.", image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85" },
  { key: "superior", name: "Superior Room", tagline: "Nyaman untuk lebih lama", description: "Area duduk dan fasilitas pilihan untuk perjalanan bisnis maupun liburan.", image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85" },
  { key: "suite", name: "Suite Room", tagline: "Tidur dan bersantai", description: "Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.", image: "https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85" },
  { key: "junior-suite", name: "Junior Suite", tagline: "Sentuhan premium", description: "Ruang terbuka dengan sentuhan elegan dan kenyamanan premium.", image: "https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85" },
  { key: "royal-suite", name: "Royal Suite", tagline: "Pengalaman eksklusif", description: "Pilihan eksklusif dengan ruang luas dan fasilitas premium.", image: "https://images.unsplash.com/photo-1601918774946-25832a4be0d6?auto=format&fit=crop&w=1200&q=85" },
];
const FALLBACK_PRICES = [
  [450000, 465000, 480000, 495000, 510000, 525000],
  [650000, 675000, 700000, 725000, 750000, 775000],
  [800000, 825000, 850000, 875000, 900000, 925000],
  [1150000, 1175000, 1200000, 1250000, 1300000, 1350000],
  [1450000, 1500000, 1550000, 1600000, 1650000, 1700000],
  [2200000, 2500000],
];
const FALLBACK_ROOMS: Room[] = ROOM_TYPES.flatMap((type, typeIndex) =>
  FALLBACK_PRICES[typeIndex].map((price, unitIndex) => ({
    id: 1000 + typeIndex * 10 + unitIndex + 1,
    room_number: String((typeIndex + 1) * 100 + unitIndex + 1),
    room_type: type.key,
    name: type.name,
    description: type.description,
    nightly_price: price,
    capacity: [2, 2, 2, 3, 3, 4][typeIndex],
    bed_label: typeIndex === 0 ? "2 Twin Beds" : typeIndex === 3 ? "1 King Bed + Sofa Bed" : typeIndex === 5 ? "1 King Bed + Living Room" : "1 King Bed",
    size_sqm: [22, 29, 34, 45, 52, 78][typeIndex],
    image_url: type.image,
    amenities: ["Wi-Fi gratis", "AC", "Smart TV", "Kamar mandi pribadi"],
    available: true,
  })),
);
const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
const dateISO = (offset = 0) => { const date = new Date(); date.setDate(date.getDate() + offset); const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 10); };
const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`)) : "—";
const addDays = (value: string, days: number) => { const date = new Date(`${value}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); };
const nightsBetween = (a: string, b: string) => Math.max(1, Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000));

export default function HomePage() {
  const [view, setView] = useState<View>("home");
  const [rooms, setRooms] = useState<Room[]>(FALLBACK_ROOMS);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [apiMessage, setApiMessage] = useState("");
  const [auth, setAuth] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<Room>(FALLBACK_ROOMS[0]);
  const [selectedType, setSelectedType] = useState("all");
  const [checkin, setCheckin] = useState(dateISO(1));
  const [checkout, setCheckout] = useState(dateISO(2));
  const [guests, setGuests] = useState(2);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [phone, setPhone] = useState("");
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [historyItems, setHistoryItems] = useState<Reservation[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [registerData, setRegisterData] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [loginData, setLoginData] = useState({ email: "", password: "" });

  const loadRooms = useCallback(async (withDates = false) => {
    setRoomsLoading(true);
    setApiMessage("");
    try {
      const params = new URLSearchParams();
      if (withDates) { params.set("checkin", checkin); params.set("checkout", checkout); params.set("guests", String(guests)); }
      const response = await fetch(`/api/rooms${params.size ? `?${params.toString()}` : ""}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kamar tidak dapat dimuat.");
      setRooms(data.rooms || []);
      setDatabaseReady(true);
    } catch (error) {
      setDatabaseReady(false);
      setApiMessage(error instanceof Error ? error.message : "Koneksi database belum tersedia.");
      setRooms((current) => current.length ? current : FALLBACK_ROOMS);
    } finally { setRoomsLoading(false); }
  }, [checkin, checkout, guests]);

  useEffect(() => { void loadRooms(true); }, [loadRooms]);
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).then((data) => { setAuth(data.user || null); }).catch(() => setAuth(null)).finally(() => setAuthChecking(false));
  }, []);

  const nights = useMemo(() => nightsBetween(checkin, checkout), [checkin, checkout]);
  const totalPrice = selectedRoom.nightly_price * nights;
  const roomsByType = useMemo(() => ROOM_TYPES.map((meta) => ({
    ...meta,
    rooms: rooms.filter((room) => room.room_type === meta.key),
    available: rooms.filter((room) => room.room_type === meta.key && room.available).length,
  })), [rooms]);
  const unitRooms = useMemo(() => selectedType === "all" ? rooms : rooms.filter((room) => room.room_type === selectedType), [rooms, selectedType]);

  const go = (next: View) => { setView(next); setMobileMenu(false); setAuthError(""); setBookingError(""); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const searchRooms = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!checkin || !checkout || checkout <= checkin || checkin < dateISO(0)) { setApiMessage("Periksa kembali tanggal check-in dan check-out."); return; }
    await loadRooms(true); setSelectedType("all"); go("types");
  };
  const openType = (type: string) => { setSelectedType(type); go("units"); };
  const openDetail = (room: Room) => { setSelectedRoom(room); go("detail"); };
  const startBooking = () => {
    if (!auth) { setPendingBooking(true); setAuthMessage("Login diperlukan sebelum reservasi dapat dilanjutkan."); go("login"); return; }
    setPhone(auth.phone || ""); go("booking");
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(loginData) });
      const data = await response.json();
      if (!response.ok) { if (data.needsVerification) { setAuthEmail(data.email); setAuthMessage("Akun ini belum diverifikasi. Gunakan kode demo dari proses registrasi."); setDemoCode(""); go("verify"); } throw new Error(data.error || "Login gagal."); }
      setAuth(data.user); setAuthMessage(""); setLoginData({ email: "", password: "" });
      if (pendingBooking) { setPendingBooking(false); setPhone(data.user.phone || ""); go("booking"); } else go("home");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Login gagal."); }
    finally { setAuthBusy(false); }
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError(""); setAuthMessage("");
    if (registerData.password !== registerData.confirmPassword) { setAuthError("Konfirmasi password belum sama."); setAuthBusy(false); return; }
    try {
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: registerData.name, email: registerData.email, phone: registerData.phone, password: registerData.password }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Registrasi gagal.");
      setAuthEmail(data.email); setDemoCode(data.demoCode || ""); setVerificationCode(""); setAuthMessage(data.message || "Masukkan kode verifikasi."); go("verify");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Registrasi gagal."); }
    finally { setAuthBusy(false); }
  };

  const resendVerification = async () => {
    setAuthBusy(true); setAuthError("");
    try {
      const response = await fetch("/api/auth/resend-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: authEmail }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Kode baru belum dapat dibuat.");
      setDemoCode(data.demoCode || ""); setAuthMessage(data.message || "Kode demo baru dibuat.");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Kode baru belum dapat dibuat."); }
    finally { setAuthBusy(false); }
  };

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const response = await fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: authEmail, code: verificationCode }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Verifikasi gagal.");
      setAuth(data.user); setDemoCode(""); setAuthMessage("Akun aktif. Selamat datang di Omah Sare.");
      if (pendingBooking) { setPendingBooking(false); setPhone(data.user.phone || ""); go("booking"); } else go("home");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Verifikasi gagal."); }
    finally { setAuthBusy(false); }
  };

  const handleForgot = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError(""); setAuthMessage("");
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: authEmail }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Permintaan reset gagal.");
      if (!data.demoCode) throw new Error(data.message || "Akun tidak ditemukan atau kode belum dapat dibuat.");
      setDemoCode(data.demoCode); setVerificationCode(""); setAuthMessage(data.message); go("reset");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Reset password gagal."); }
    finally { setAuthBusy(false); }
  };

  const handleReset = async (event: FormEvent) => {
    event.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: authEmail, code: verificationCode, password: newPassword }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Password tidak dapat diperbarui.");
      setAuthMessage(data.message); setDemoCode(""); setNewPassword(""); setLoginData((current) => ({ ...current, email: authEmail })); go("login");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Reset password gagal."); }
    finally { setAuthBusy(false); }
  };

  const logout = async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined); setAuth(null); setHistoryItems([]); go("home"); };

  const submitReservation = async (event: FormEvent) => {
    event.preventDefault(); if (!auth) { setPendingBooking(true); go("login"); return; }
    setBookingBusy(true); setBookingError("");
    try {
      const response = await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ roomId: selectedRoom.id, checkin, checkout, guests, phone }) });
      const data = await response.json();
      if (response.status === 401) { setPendingBooking(true); go("login"); throw new Error("Sesi login berakhir. Silakan login kembali."); }
      if (!response.ok) throw new Error(data.error || "Reservasi gagal dibuat.");
      setReservation(data.reservation); go("success"); void loadRooms(true);
    } catch (error) { setBookingError(error instanceof Error ? error.message : "Reservasi belum dapat diproses."); }
    finally { setBookingBusy(false); }
  };

  const loadHistory = async () => {
    if (!auth) { go("login"); return; }
    setHistoryBusy(true); setHistoryError("");
    try { const response = await fetch("/api/reservations", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Riwayat tidak dapat dimuat."); setHistoryItems(data.reservations || []); }
    catch (error) { setHistoryError(error instanceof Error ? error.message : "Riwayat belum dapat dimuat."); }
    finally { setHistoryBusy(false); }
  };
  useEffect(() => { if (view === "history" && auth) void loadHistory(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [view, auth]);

  const navItems = [
    { label: "Beranda", action: () => go("home"), active: view === "home" },
    { label: "Tipe Kamar", action: () => go("types"), active: ["types", "units", "detail", "booking"].includes(view) },
    { label: "Riwayat", action: () => { if (!auth) { go("login"); return; } go("history"); }, active: view === "history" },
  ];

  return <main>
    <div className="top-strip"><div className="container top-strip-inner"><span><Sparkles size={13} /> Nyaman seperti di rumah, di setiap perjalanan</span><span className="top-strip-right"><Sparkles size={13} /> Keramahan hangat untuk setiap tamu</span></div></div>
    <header className="site-header"><div className="container header-inner">
      <button className="brand" onClick={() => go("home")} aria-label="Omah Sare Hotel beranda"><img src="/omah-sare-logo.webp" alt="Omah Sare Hotel" className="brand-logo" /></button>
      <nav className={`main-nav ${mobileMenu ? "is-open" : ""}`}>{navItems.map((item) => <button key={item.label} className={item.active ? "nav-link active" : "nav-link"} onClick={item.action}>{item.label}</button>)}<button className="mobile-reserve" onClick={() => go("types")}>Pilih kamar <ArrowUpRight size={15} /></button></nav>
      <div className="header-actions">{auth ? <><span className="account-chip"><UserRound size={15} /> {auth.name.split(" ")[0]}</span><button className="button button-outline button-small" onClick={logout}><LogOut size={14} /> Keluar</button></> : <button className="button button-outline button-small" onClick={() => go("login")}><LogIn size={14} /> Masuk</button>}<button className="button button-dark button-small" onClick={() => go("types")}>Reservasi <ArrowUpRight size={15} /></button></div>
      <button className="menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X /> : <Menu />}</button>
    </div></header>

    {view === "home" && <>
      <section className="hero"><div className="hero-photo" /><div className="hero-shade" /><div className="container hero-content"><div className="eyebrow hero-eyebrow"><span /> A PLACE TO PAUSE</div><h1>Stay a while.<br /><em>Feel at home.</em></h1><p>Temukan ruang untuk beristirahat, menikmati waktu, dan menciptakan cerita baru di setiap perjalanan.</p><button className="button button-light" onClick={() => go("types")}>Jelajahi kamar <ArrowUpRight size={16} /></button></div><div className="hero-caption"><span>01 / 03</span><i /> <span>THE ART OF SLOW LIVING</span></div><div className="hero-bottom-label">OMAH SARE HOTEL <span>—</span> YOUR HOME AWAY FROM HOME</div></section>
      <section className="search-wrap container"><form className="search-panel search-panel-large" onSubmit={searchRooms}>
        <div className="search-field date-field"><label htmlFor="home-checkin">CHECK-IN</label><div className="field-control"><CalendarDays size={18} /><input id="home-checkin" type="date" min={dateISO(0)} value={checkin} onChange={(e) => { setCheckin(e.target.value); if (checkout <= e.target.value) setCheckout(addDays(e.target.value, 1)); }} required /></div></div>
        <div className="search-divider" />
        <div className="search-field date-field"><label htmlFor="home-checkout">CHECK-OUT</label><div className="field-control"><CalendarDays size={18} /><input id="home-checkout" type="date" min={checkin || dateISO(0)} value={checkout} onChange={(e) => setCheckout(e.target.value)} required /></div></div>
        <div className="search-divider" />
        <div className="search-field guest-field"><label htmlFor="home-guests">JUMLAH TAMU</label><div className="field-control"><Users size={18} /><select id="home-guests" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>{[1,2,3,4,5,6,7,8].map((n) => <option key={n} value={n}>{n} orang</option>)}</select><ChevronDown size={14} /></div></div>
        <button className="button button-gold search-submit" type="submit" disabled={roomsLoading}>{roomsLoading ? "Memeriksa..." : "Cari kamar"}<Search size={16} /></button>
      </form><div className="date-shortcuts"><span>Durasi cepat:</span>{[1,2,3].map((n) => <button key={n} type="button" onClick={() => setCheckout(addDays(checkin, n))}>{n} malam</button>)}</div>{apiMessage && !databaseReady && <div className="notice notice-soft"><span className="notice-dot" /> Pratinjau aktif. Hubungkan TiDB untuk mengaktifkan pemeriksaan ketersediaan.</div>}</section>

      <section className="intro-section section-pad container"><div className="section-kicker">01 <span>—</span> WELCOME TO OMAH SARE</div><div className="intro-grid"><h2>More than a stay.<br /><em>A feeling to remember.</em></h2><div className="intro-copy"><p>Omah Sare berangkat dari gagasan sederhana: menghadirkan tempat singgah yang terasa seperti rumah. “Omah” menggambarkan kehangatan rumah, sementara “Sare” menjadi inspirasi tentang istirahat dan ketenangan. Kami ingin setiap tamu punya ruang untuk berhenti sejenak, memulihkan energi, dan merasa disambut.</p><button className="text-link" onClick={() => go("types")}>Temukan pengalaman Anda <ArrowUpRight size={16} /></button></div></div><div className="feature-row"><div className="feature-item"><span className="feature-icon"><BedDouble size={22} /></span><div><strong>Rest deeply</strong><p>Ruang nyaman untuk rehat sepenuhnya.</p></div></div><div className="feature-item"><span className="feature-icon"><Coffee size={22} /></span><div><strong>Start slowly</strong><p>Nikmati pagi tanpa perlu terburu-buru.</p></div></div><div className="feature-item"><span className="feature-icon"><Headphones size={22} /></span><div><strong>Feel cared for</strong><p>Layanan hangat di setiap momen.</p></div></div></div></section>

      <section className="rooms-preview section-pad"><div className="container"><div className="section-heading"><div><div className="section-kicker">02 <span>—</span> OUR ROOMS</div><h2>Find your kind<br /><em>of comfort.</em></h2></div><div className="heading-side"><p>Pilih jenis kamar terlebih dahulu, lalu tentukan unit dan harga yang paling sesuai dengan kebutuhan Anda.</p><button className="text-link" onClick={() => go("types")}>Lihat semua tipe <ArrowUpRight size={16} /></button></div></div><TypeGrid items={roomsByType} onSelect={openType} /></div></section>

      <section className="quote-section"><div className="quote-image" /><div className="container quote-content"><div className="quote-mark">“</div><h2>Good places<br />make <em>good days.</em></h2><p>Ruang untuk kembali pada hal-hal sederhana yang paling berarti.</p><span>OMAH SARE HOTEL · NYAMAN SEPERTI DI RUMAH</span></div></section>
      <section className="section-pad container experience-section"><div className="section-kicker">03 <span>—</span> THE OMAH SARE EXPERIENCE</div><div className="experience-grid"><div className="experience-main"><div className="experience-photo experience-photo-one" /><div className="experience-text"><span>01 / COMFORT</span><h3>Quiet spaces.<br /><em>Restful moments.</em></h3><p>Interior hangat dan fasilitas esensial yang menemani waktu istirahat Anda.</p></div></div><div className="experience-secondary"><div className="experience-photo experience-photo-two" /><div className="experience-text"><span>02 / HOSPITALITY</span><h3>Thoughtful in<br /><em>every detail.</em></h3><p>Keramahan terasa dari hal-hal kecil yang dilakukan dengan sepenuh hati.</p></div></div></div></section>
      <section className="concept-section"><div className="container concept-grid"><div><div className="section-kicker">04 <span>—</span> HOW WE WELCOME YOU</div><h2>Simple steps.<br /><em>Comfortable stay.</em></h2></div><div className="concept-steps"><div><span>01</span><section><strong>Pilih tanggal dan tamu</strong><p>Tentukan waktu menginap dan jumlah orang sejak beranda.</p></section></div><div><span>02</span><section><strong>Pilih tipe dan unit kamar</strong><p>Bandingkan fasilitas, nomor kamar, ketersediaan, dan harga setiap unit.</p></section></div><div><span>03</span><section><strong>Login dan konfirmasi</strong><p>Masuk ke akun, periksa ringkasan pesanan, lalu buat reservasi.</p></section></div><div><span>04</span><section><strong>Simpan kode reservasi</strong><p>Gunakan kode untuk memeriksa status dan menyimpan informasi pemesanan.</p></section></div></div></div></section>
      <section className="location-section section-pad"><div className="container"><div className="section-heading"><div><div className="section-kicker">05 <span>—</span> FIND US</div><h2>Our <em>location.</em></h2></div><div className="heading-side"><p>Area peta yang ditampilkan sebagai titik acuan lokasi adalah Kampus 3 UIN Walisongo Semarang, sesuai permintaan. Lokasi ini bukan klaim alamat properti Omah Sare.</p><a className="text-link" href="https://www.google.com/maps/search/?api=1&query=Kampus+3+UIN+Walisongo+Semarang" target="_blank" rel="noreferrer">Buka petunjuk arah <ArrowUpRight size={16} /></a></div></div><div className="map-card"><div className="map-frame"><iframe title="Peta Kampus 3 UIN Walisongo Semarang" src="https://maps.google.com/maps?q=Kampus%203%20UIN%20Walisongo%20Semarang&t=&z=16&ie=UTF8&iwloc=&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></div><div className="map-caption"><span><MapPin size={17} /> Kampus 3 UIN Walisongo</span><small>Jl. Prof. Hamka, Ngaliyan, Kota Semarang 50185, Jawa Tengah</small></div></div></div></section>
      <section className="closing-cta"><div className="container closing-inner"><div><div className="section-kicker light-kicker">YOUR NEXT CHAPTER</div><h2>Make room for<br /><em>something good.</em></h2></div><button className="button button-light" onClick={() => go("types")}>Pesan masa inap <ArrowUpRight size={16} /></button></div></section>
    </>}

    {view === "types" && <section className="page-shell container"><PageBack onBack={() => go("home")} label="HOME / ROOM TYPES" /><div className="page-title-row"><div><div className="section-kicker">THE COLLECTION</div><h1>Pilih <em>tipe kamar.</em></h1><p className="page-lead">Kenali jenis kamar terlebih dahulu. Setelah itu, pilih nomor unit dan tarif yang tersedia.</p></div><div className="result-date"><CalendarDays size={17} /><span>{dateLabel(checkin)} — {dateLabel(checkout)}</span><i /><Users size={17} /><span>{guests} tamu</span></div></div><div className="type-all-action"><span>Enam kategori kamar tersedia</span><button className="button button-dark" onClick={() => openType("all")}>Lihat semua unit <ArrowRight size={16} /></button></div><TypeGrid items={roomsByType} onSelect={openType} /></section>}

    {view === "units" && <section className="page-shell container"><PageBack onBack={() => go("types")} label="ROOM TYPES / ROOM UNITS" /><div className="page-title-row"><div><div className="section-kicker">SELECT YOUR ROOM</div><h1>{selectedType === "all" ? <>Semua <em>unit kamar.</em></> : <>{ROOM_TYPES.find((t) => t.key === selectedType)?.name} <em>units.</em></>}</h1><p className="page-lead">Pilih unit tertentu. Harga setiap nomor kamar dapat berbeda.</p></div><div className="result-date"><CalendarDays size={17} /><span>{dateLabel(checkin)} — {dateLabel(checkout)}</span></div></div><div className="unit-filter"><button className={selectedType === "all" ? "filter-tab selected" : "filter-tab"} onClick={() => setSelectedType("all")}>Semua jenis</button>{ROOM_TYPES.map((type) => <button key={type.key} className={selectedType === type.key ? "filter-tab selected" : "filter-tab"} onClick={() => setSelectedType(type.key)}>{type.name.replace(" Room", "")}</button>)}<button className="edit-search" onClick={() => go("home")}><CalendarDays size={15} /> Ubah tanggal</button></div>{!databaseReady && <div className="notice notice-soft"><span className="notice-dot" /> Data ini adalah pratinjau. Hubungkan TiDB untuk ketersediaan dan reservasi yang nyata.</div>}{roomsLoading ? <div className="loading-state">Memeriksa ketersediaan kamar...</div> : <UnitGrid rooms={unitRooms} onSelect={openDetail} />}{!unitRooms.length && !roomsLoading && <div className="empty-state"><BedDouble size={30} /><h3>Belum ada unit yang sesuai</h3><p>Coba ubah tanggal atau jumlah tamu.</p><button className="button button-dark" onClick={() => go("home")}>Ubah pencarian</button></div>}</section>}

    {view === "detail" && <section className="page-shell container"><PageBack onBack={() => go("units")} label={`ROOMS / ${selectedRoom.name.toUpperCase()}`} /><div className="detail-layout"><div className="detail-main"><div className="detail-image-wrap"><img src={selectedRoom.image_url} alt={selectedRoom.name} className="detail-image" /><span className="image-tag">OMAH SARE SIGNATURE ROOM</span></div><div className="detail-heading"><div><div className="section-kicker">UNIT KAMAR {selectedRoom.room_number}</div><h1>{selectedRoom.name}</h1></div><p>{selectedRoom.description}</p></div><div className="room-specs"><div><MaximizeIcon /><span>{selectedRoom.size_sqm} m²</span></div><div><BedDouble size={18} /><span>{selectedRoom.bed_label}</span></div><div><Users size={18} /><span>Maks. {selectedRoom.capacity} tamu</span></div><div><Bath size={18} /><span>Kamar mandi pribadi</span></div></div><div className="detail-block"><h3>Fasilitas kamar</h3><div className="amenity-grid">{selectedRoom.amenities.map((amenity) => <span key={amenity}><Check size={15} />{amenity}</span>)}</div></div><div className="detail-block policy-block"><h3>Informasi menginap</h3><p><Clock3 size={16} /> Check-in mulai pukul 14.00 · Check-out sebelum pukul 12.00</p><p><ShieldCheck size={16} /> Reservasi menunggu pembayaran sampai diverifikasi admin.</p></div></div><aside className="booking-aside"><span className="summary-kicker">PILIHAN ANDA</span><div className="unit-number-large">{selectedRoom.room_number}</div><div className="unit-status"><span className={selectedRoom.available ? "room-available" : "room-unavailable"}>{selectedRoom.available ? "Tersedia untuk dipilih" : "Tidak tersedia pada tanggal ini"}</span></div><div className="detail-price"><strong>{money(selectedRoom.nightly_price)}</strong><span> / malam</span></div><div className="aside-date-row"><span>Check-in</span><strong>{dateLabel(checkin)}</strong></div><div className="aside-date-row"><span>Check-out</span><strong>{dateLabel(checkout)}</strong></div><div className="aside-date-row"><span>Jumlah tamu</span><strong>{guests} orang</strong></div><button className="button button-dark button-full" onClick={startBooking} disabled={!selectedRoom.available || !databaseReady || authChecking}>Lanjut reservasi <ArrowUpRight size={16} /></button>{!databaseReady && <small className="aside-note">Reservasi aktif setelah database TiDB terhubung.</small>}<p className="summary-secure"><ShieldCheck size={14} /> Login diperlukan untuk melanjutkan.</p></aside></div></section>}

    {view === "booking" && <section className="page-shell container"><PageBack onBack={() => go("detail")} label="ROOMS / BOOKING" /><div className="page-title-row booking-title"><div><div className="section-kicker">ALMOST THERE</div><h1>Konfirmasi <em>reservasi.</em></h1><p className="page-lead">Pastikan informasi kamar dan data tamu sudah benar.</p></div><div className="step-indicator"><span className="step-done"><Check size={13} /></span><i /><span className="step-current">02</span><i /><span>03</span></div></div><div className="booking-layout"><form className="guest-form" onSubmit={submitReservation}><div className="form-section-head"><span>01</span><div><h3>Informasi akun</h3><p>Data nama dan email mengikuti akun yang sedang login.</p></div></div><div className="form-grid"><div className="form-field"><label>NAMA LENGKAP</label><input value={auth?.name || ""} readOnly /></div><div className="form-field"><label>ALAMAT EMAIL</label><input value={auth?.email || ""} readOnly /></div><div className="form-field full-field"><label htmlFor="guest-phone">NOMOR TELEPON</label><input id="guest-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" minLength={8} maxLength={24} required /></div></div><div className="form-section-head form-section-second"><span>02</span><div><h3>Metode pembayaran</h3><p>Permintaan reservasi dibuat sebagai menunggu pembayaran.</p></div></div><div className="payment-choice"><span className="payment-icon"><CreditCard size={20} /></span><div><strong>Transfer bank</strong><p>Instruksi pembayaran mengikuti informasi resmi dari pengelola hotel.</p></div><span className="radio-selected"><i /></span></div><div className="form-disclaimer"><ShieldCheck size={17} /><p>Jangan melakukan transfer ke rekening yang belum dikonfirmasi oleh pengelola Omah Sare. Reservasi belum berstatus lunas.</p></div>{bookingError && <div className="notice notice-error">{bookingError}</div>}<button type="submit" className="button button-dark button-full submit-booking" disabled={bookingBusy || !databaseReady}>{bookingBusy ? "Memproses reservasi..." : "Buat kode reservasi"}<ArrowUpRight size={16} /></button></form><aside className="booking-summary"><span className="summary-kicker">RINGKASAN PESANAN</span><img src={selectedRoom.image_url} alt={selectedRoom.name} /><h3>{selectedRoom.name} · {selectedRoom.room_number}</h3><p className="summary-location"><MapPin size={14} /> Omah Sare Hotel</p><div className="summary-date-grid"><div><label>CHECK-IN</label><strong>{dateLabel(checkin)}</strong></div><div><label>CHECK-OUT</label><strong>{dateLabel(checkout)}</strong></div></div><div className="summary-line"><span>{money(selectedRoom.nightly_price)} × {nights} malam</span><strong>{money(totalPrice)}</strong></div><div className="summary-line"><span>{guests} tamu</span><strong>—</strong></div><div className="summary-total"><span>Total pembayaran</span><strong>{money(totalPrice)}</strong></div><p className="summary-secure"><ShieldCheck size={14} /> Harga mengikuti unit kamar yang dipilih.</p></aside></div></section>}

    {view === "success" && reservation && <section className="success-shell container"><div className="success-card"><div className="success-icon"><CheckCircle2 size={34} /></div><div className="section-kicker">RESERVATION RECEIVED</div><h1>Terima kasih telah<br /><em>memilih Omah Sare.</em></h1><p className="success-lead">Reservasi Anda berhasil dicatat. Simpan kode ini untuk melihat status pemesanan.</p><div className="reservation-code"><span>KODE RESERVASI</span><strong>{reservation.reservation_code}</strong><button onClick={() => navigator.clipboard?.writeText(reservation.reservation_code)} title="Salin kode">Salin</button></div><div className="success-details"><div><span>NAMA TAMU</span><strong>{reservation.guest_name}</strong></div><div><span>KAMAR</span><strong>{reservation.room_name} · {reservation.room_number}</strong></div><div><span>CHECK-IN</span><strong>{dateLabel(reservation.checkin_date)}</strong></div><div><span>CHECK-OUT</span><strong>{dateLabel(reservation.checkout_date)}</strong></div><div><span>LAMA MENGINAP</span><strong>{reservation.nights} malam</strong></div><div><span>TOTAL</span><strong>{money(reservation.total_price)}</strong></div></div><div className="payment-instruction"><span className="payment-instruction-icon"><Mail size={20} /></span><div><strong>Selanjutnya, selesaikan pembayaran</strong><p>Status reservasi saat ini <b>Menunggu pembayaran</b>. Pengelola hotel perlu memverifikasi pembayaran sebelum status dinyatakan lunas.</p></div></div><div className="success-actions"><button className="button button-dark" onClick={() => go("history")}>Lihat riwayat reservasi <ArrowUpRight size={16} /></button><button className="text-link" onClick={() => go("home")}>Kembali ke beranda</button></div></div><div className="success-side"><div className="success-side-photo" /><span>OMAH SARE HOTEL</span><h3>We look forward<br />to welcoming you.</h3><p>Kami menantikan kedatangan Anda dan berharap waktu istirahat terasa lebih nyaman.</p></div></section>}

    {view === "history" && <section className="page-shell container history-shell"><PageBack onBack={() => go("home")} label="ACCOUNT / RESERVATIONS" /><div className="history-heading"><div className="section-kicker">YOUR JOURNEY WITH OMAH SARE</div><h1>Riwayat <em>reservasi.</em></h1><p className="page-lead">Reservasi yang terhubung dengan akun {auth?.email}.</p></div>{historyError && <div className="notice notice-error history-notice">{historyError}</div>}{historyBusy ? <div className="loading-state">Memuat riwayat reservasi...</div> : historyItems.length > 0 ? <div className="history-results"><div className="history-results-head"><h3>Riwayat reservasi</h3><span>{historyItems.length} reservasi ditemukan</span></div>{historyItems.map((item) => <article className="history-card" key={item.reservation_code}><img src={item.image_url || FALLBACK_ROOMS[0].image_url} alt={item.room_name || "Kamar hotel"} /><div className="history-card-main"><span className="history-code">{item.reservation_code}</span><h3>{item.room_name} · {item.room_number}</h3><p>{dateLabel(item.checkin_date)} — {dateLabel(item.checkout_date)} · {item.nights} malam</p><span className={item.status === "PAID" ? "status-pill status-paid" : "status-pill"}>{item.status === "PAID" ? "Sudah dibayar" : item.status === "CANCELLED" ? "Dibatalkan" : item.status === "COMPLETED" ? "Selesai" : "Menunggu pembayaran"}</span></div><div className="history-card-price"><span>TOTAL</span><strong>{money(item.total_price)}</strong></div></article>)}</div> : <div className="history-empty"><div className="history-empty-icon"><CalendarDays size={26} /></div><h3>Belum ada reservasi.</h3><p>Reservasi yang dibuat melalui akun ini akan muncul di sini.</p><button className="button button-dark" onClick={() => go("types")}>Pilih kamar</button></div>}</section>}

    {view === "login" && <AuthShell title={<>Selamat <em>datang kembali.</em></>} subtitle="Masuk ke akun untuk melanjutkan proses reservasi dan mengelola perjalanan Anda."><form className="auth-form" onSubmit={handleLogin}><AuthField label="EMAIL" icon={<Mail size={17} />}><input type="email" value={loginData.email} onChange={(e) => setLoginData({ ...loginData, email: e.target.value })} placeholder="nama@email.com" required autoComplete="email" /></AuthField><AuthField label="PASSWORD" icon={<LockKeyhole size={17} />}><input type={showPassword ? "text" : "password"} value={loginData.password} onChange={(e) => setLoginData({ ...loginData, password: e.target.value })} placeholder="Masukkan password" required autoComplete="current-password" /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></AuthField><button type="button" className="auth-inline-link" onClick={() => { setAuthEmail(loginData.email); setAuthError(""); go("forgot"); }}>Lupa password?</button>{authError && <div className="notice notice-error">{authError}</div>}{authMessage && <div className="notice notice-soft">{authMessage}</div>}<button className="button button-dark button-full" type="submit" disabled={authBusy}>{authBusy ? "Memeriksa..." : "Masuk ke akun"}<ArrowUpRight size={16} /></button></form><div className="auth-switch">Belum punya akun? <button onClick={() => go("register")}>Daftar sekarang</button></div></AuthShell>}

    {view === "register" && <AuthShell title={<>Buat akun <em>Omah Sare.</em></>} subtitle="Daftar terlebih dahulu. Akun akan aktif setelah Anda memasukkan kode verifikasi demo."><form className="auth-form" onSubmit={handleRegister}><AuthField label="NAMA LENGKAP" icon={<UserRound size={17} />}><input value={registerData.name} onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })} placeholder="Nama lengkap" minLength={3} maxLength={100} required /></AuthField><AuthField label="EMAIL" icon={<Mail size={17} />}><input type="email" value={registerData.email} onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })} placeholder="nama@email.com" required autoComplete="email" /></AuthField><AuthField label="NOMOR TELEPON" icon={<Phone size={17} />}><input type="tel" value={registerData.phone} onChange={(e) => setRegisterData({ ...registerData, phone: e.target.value })} placeholder="08xxxxxxxxxx" minLength={8} required /></AuthField><AuthField label="PASSWORD" icon={<LockKeyhole size={17} />}><input type={showPassword ? "text" : "password"} value={registerData.password} onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })} placeholder="Minimal 8 karakter" minLength={8} maxLength={72} required autoComplete="new-password" /></AuthField><AuthField label="ULANGI PASSWORD" icon={<LockKeyhole size={17} />}><input type="password" value={registerData.confirmPassword} onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })} placeholder="Masukkan kembali password" minLength={8} required autoComplete="new-password" /></AuthField>{authError && <div className="notice notice-error">{authError}</div>}<button className="button button-dark button-full" type="submit" disabled={authBusy}>{authBusy ? "Membuat akun..." : "Daftar dan verifikasi"}<ArrowUpRight size={16} /></button></form><div className="auth-switch">Sudah punya akun? <button onClick={() => go("login")}>Masuk</button></div></AuthShell>}

    {view === "verify" && <AuthShell title={<>Verifikasi <em>akun Anda.</em></>} subtitle={`Masukkan kode enam digit untuk ${authEmail}. Pada mode demo, kode ditampilkan di layar dan tidak dikirim lewat email sungguhan.`}><div className="demo-code-panel"><span>KODE VERIFIKASI DEMO</span><strong>{demoCode || "Kode dari proses pendaftaran"}</strong><small>Gunakan kode ini untuk pengujian. Bukan email verifikasi asli.</small></div><form className="auth-form" onSubmit={handleVerify}><AuthField label="KODE VERIFIKASI" icon={<KeyRound size={17} />}><input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required /></AuthField>{authError && <div className="notice notice-error">{authError}</div>}{authMessage && <div className="notice notice-soft">{authMessage}</div>}<button className="button button-dark button-full" type="submit" disabled={authBusy || verificationCode.length !== 6}>{authBusy ? "Memverifikasi..." : "Verifikasi akun"}<CheckCircle2 size={16} /></button></form><div className="auth-switch"><button onClick={() => void resendVerification()} disabled={authBusy}>Buat ulang kode demo</button> · <button onClick={() => go("register")}>Kembali ke pendaftaran</button></div></AuthShell>}

    {view === "forgot" && <AuthShell title={<>Pulihkan <em>password.</em></>} subtitle="Masukkan email akun. Sistem demo akan menampilkan kode reset, bukan mengirim email sungguhan."><form className="auth-form" onSubmit={handleForgot}><AuthField label="EMAIL AKUN" icon={<Mail size={17} />}><input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="nama@email.com" required /></AuthField>{authError && <div className="notice notice-error">{authError}</div>}<button className="button button-dark button-full" type="submit" disabled={authBusy}>{authBusy ? "Menyiapkan kode..." : "Buat kode reset demo"}<ArrowUpRight size={16} /></button></form><div className="auth-switch"><button onClick={() => go("login")}>Kembali ke login</button></div></AuthShell>}

    {view === "reset" && <AuthShell title={<>Atur ulang <em>password.</em></>} subtitle="Gunakan kode reset demo dan buat password baru untuk akun Anda."><div className="demo-code-panel"><span>KODE RESET DEMO</span><strong>{demoCode}</strong><small>Kode ini tidak dikirim melalui email.</small></div><form className="auth-form" onSubmit={handleReset}><AuthField label="KODE RESET" icon={<KeyRound size={17} />}><input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required /></AuthField><AuthField label="PASSWORD BARU" icon={<LockKeyhole size={17} />}><input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimal 8 karakter" minLength={8} maxLength={72} required /></AuthField>{authError && <div className="notice notice-error">{authError}</div>}<button className="button button-dark button-full" type="submit" disabled={authBusy || verificationCode.length !== 6}>{authBusy ? "Memperbarui..." : "Simpan password baru"}<CheckCircle2 size={16} /></button></form></AuthShell>}

    <Footer goHome={() => go("home")} goRooms={() => go("types")} />
    {authChecking && <div className="auth-checking"><span className="spinner" /> Memeriksa sesi...</div>}
  </main>;
}

function TypeGrid({ items, onSelect }: { items: Array<RoomTypeMeta & { rooms: Room[]; available: number }>; onSelect: (key: string) => void }) {
  return <div className="type-grid">{items.map((item) => <article className="type-card" key={item.key}><button className="type-image-button" onClick={() => onSelect(item.key)}><img src={item.image} alt={item.name} /><span className="type-image-arrow"><ArrowUpRight size={18} /></span></button><div className="type-card-body"><span className="type-tag">{item.tagline}</span><h3>{item.name}</h3><p>{item.description}</p><div className="type-card-foot"><span>{item.rooms.length} unit · {item.available} tersedia</span><button className="text-link" onClick={() => onSelect(item.key)}>Lihat daftar unit <ArrowRight size={15} /></button></div></div></article>)}</div>;
}
function UnitGrid({ rooms, onSelect }: { rooms: Room[]; onSelect: (room: Room) => void }) {
  return <div className="room-grid unit-grid">{rooms.map((room) => <article className="room-card" key={room.id}><button className="room-image-button" onClick={() => onSelect(room)}><img src={room.image_url} alt={room.name} className="room-image" /><span className="room-number">KAMAR {room.room_number}</span><span className="room-image-arrow"><ArrowUpRight size={18} /></span></button><div className="room-card-content"><div className="room-card-top"><span>{room.size_sqm} m² <i /> {room.bed_label}</span><span className={room.available ? "room-available" : "room-unavailable"}>{room.available ? "Tersedia" : "Terpesan"}</span></div><h3>{room.name} · {room.room_number}</h3><p>{room.description}</p><div className="room-card-bottom"><div><strong>{money(room.nightly_price)}</strong><small> / malam</small></div><button className="text-link" onClick={() => onSelect(room)}>Detail unit <ArrowRight size={15} /></button></div></div></article>)}</div>;
}
function PageBack({ onBack, label }: { onBack: () => void; label: string }) { return <div className="page-back"><button className="text-link muted-link" onClick={onBack}><ArrowLeft size={16} /> Kembali</button><span>{label}</span></div>; }
function AuthShell({ title, subtitle, children }: { title: ReactNode; subtitle: string; children: ReactNode }) {
  return <section className="auth-page container"><div className="auth-card"><div className="auth-brand"><img src="/omah-sare-logo.webp" alt="Omah Sare Hotel" /></div><div className="section-kicker">OMAH SARE ACCOUNT</div><h1>{title}</h1><p className="auth-lead">{subtitle}</p>{children}<div className="auth-bottom"><ShieldCheck size={14} /> Password disimpan dalam bentuk hash. Jangan gunakan password utama Anda untuk akun demo.</div></div><div className="auth-side"><span>YOUR HOME AWAY FROM HOME</span><h2>A softer place<br /><em>to slow down.</em></h2><p>Masuk, pilih ruang istirahat, dan simpan setiap reservasi dalam satu akun.</p></div></section>;
}
function AuthField({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) { return <div className="auth-field"><label>{label}</label><div className="auth-input">{icon}{children}</div></div>; }
function MaximizeIcon() { return <span className="maximize-icon">↗</span>; }
function Footer({ goHome, goRooms }: { goHome: () => void; goRooms: () => void }) {
  return <footer className="site-footer"><div className="container footer-main"><div className="footer-brand"><button className="brand brand-footer" onClick={goHome}><img src="/omah-sare-logo.webp" alt="Omah Sare Hotel" className="brand-logo" /></button><p>Tempat untuk beristirahat,<br />menikmati waktu, dan merasa di rumah.</p></div><div className="footer-col"><span>JELAJAHI</span><button onClick={goHome}>Beranda</button><button onClick={goRooms}>Tipe kamar</button><button onClick={goRooms}>Reservasi</button></div><div className="footer-col"><span>INFORMASI MENGINAP</span><p><Clock3 size={14} /> Check-in mulai 14.00</p><p><Clock3 size={14} /> Check-out sebelum 12.00</p><p><ShieldCheck size={14} /> Reservasi online</p></div><div className="footer-note"><div className="footer-note-mark">“</div><p>Singgah dengan nyaman,<br /><em>pulang dengan cerita.</em></p><span>SELAMAT DATANG DI OMAH SARE.</span><a href="/admin">Area administrator <ArrowUpRight size={13} /></a></div></div><div className="container footer-bottom"><span>© 2026 OMAH SARE HOTEL. ALL RIGHTS RESERVED.</span><span>MADE FOR MEANINGFUL STAYS.</span></div></footer>;
}
