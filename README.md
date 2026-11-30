# Omah Sare Hotel — Hotel Booking Website

Aplikasi reservasi hotel responsif menggunakan **Next.js App Router + TypeScript + TiDB Cloud (MySQL) + Vercel**.

## Fitur pengunjung

- Landing page Omah Sare dengan identitas hijau-teal, penjelasan konsep, konsep alur pemesanan, dan peta Kampus 3 UIN Walisongo sebagai titik referensi yang diminta.
- Pemilihan tanggal check-in/check-out dan jumlah tamu dari beranda, termasuk tombol durasi cepat.
- Alur katalog bertahap: pilih tipe kamar → daftar unit kamar → detail unit dan tarif → login/registrasi → konfirmasi → kode reservasi.
- Enam tipe kamar: Standard, Deluxe, Superior, Suite, Junior Suite, dan Royal Suite.
- Enam unit untuk setiap tipe biasa dan dua unit Royal Suite (32 unit contoh total). Setiap nomor kamar memiliki harga sendiri.
- Registrasi akun, login, verifikasi email demo, lupa password, dan reset password demo.
- Riwayat reservasi dilindungi sesi login dan hanya menampilkan data email akun yang sedang masuk.
- Booking menyimpan unit fisik terpilih, bukan hanya tipe kamar.

## Fitur administrator

Dashboard terpisah pada **`/admin`**, terdiri dari:

- Dashboard ringkasan unit kamar, reservasi, tamu, dan pendapatan terverifikasi.
- Kamar: ubah harga per unit dan aktif/nonaktifkan unit.
- Reservasi: lihat daftar dan ubah status.
- Pembayaran: tandai reservasi sebagai lunas setelah transfer diverifikasi secara manual.
- Data tamu: daftar email, kontak, dan jumlah reservasi.
- Laporan: ringkasan pendapatan bulanan dan ekspor CSV.

Akun admin terpisah dari akun tamu. Kredensial admin diatur melalui `ADMIN_EMAIL` dan `ADMIN_PASSWORD` pada environment variables; tidak ada halaman pendaftaran admin publik.

## Teknologi

- Next.js App Router (Node.js runtime)
- React 19 + TypeScript
- TiDB Cloud compatible MySQL + `mysql2/promise`
- Zod validation
- Node.js `scrypt` for password hashing
- Opaque random session token stored as SHA-256 hash in TiDB and sent as HttpOnly cookie
- CSS responsive + Lucide React

## 1. Persiapkan database TiDB

1. Buka TiDB Cloud dan pilih cluster/branch untuk Omah Sare.
2. Buat database bernama `omah_sare` melalui SQL Editor, atau pilih database proyek yang sudah disediakan.
3. Jalankan seluruh isi `database/schema.sql` pada database tersebut.
4. Pastikan tabel `hotel_rooms`, `hotel_reservations`, `hotel_users`, dan `hotel_sessions` tersedia.
5. Jalankan pemeriksaan berikut:

```sql
SELECT room_type, COUNT(*) AS jumlah_unit,
       MIN(nightly_price) AS harga_terendah,
       MAX(nightly_price) AS harga_tertinggi
FROM hotel_rooms
WHERE is_active = 1
GROUP BY room_type
ORDER BY room_type;
```

Jumlah contoh yang diharapkan: Standard 6, Deluxe 6, Superior 6, Suite 6, Junior Suite 6, Royal Suite 2.

**Catatan seed:** schema menggunakan `ON DUPLICATE KEY UPDATE` berdasarkan `room_number`. Jika nomor kamar sudah ada, data deskripsi, harga contoh, dan fasilitas pada nomor tersebut diperbarui. Tinjau SQL sebelum menjalankannya pada database yang telah berisi data operasional.

## 2. Konfigurasi lokal

Persyaratan: Node.js 20.9+ (disarankan Node.js 22) dan npm.

```bash
npm install
cp .env.example .env.local
```

Isi `.env.local` dengan kredensial TiDB dari menu **Connect → General**:

```env
TIDB_HOST=alamat-gateway-tidb
TIDB_PORT=4000
TIDB_USER=username-tidb
TIDB_PASSWORD=password-tidb
TIDB_DATABASE=omah_sare
TIDB_ENABLE_SSL=true

AUTH_DEMO_MODE=true
AUTH_CODE_SECRET=ganti-dengan-random-secret-panjang
ADMIN_EMAIL=admin@domain-anda.com
ADMIN_PASSWORD=ganti-dengan-password-admin-unik
NEXT_PUBLIC_HOTEL_NAME=OMAH SARE HOTEL
```

Untuk endpoint publik TiDB Cloud, gunakan TLS. Jangan pernah menggunakan awalan `NEXT_PUBLIC_` untuk variabel kredensial database atau password admin. Jangan mengunggah `.env.local` ke GitHub.

Jalankan aplikasi:

```bash
npm run dev
```

Buka `http://localhost:3000`. Dashboard admin tersedia pada `http://localhost:3000/admin`.

Pemeriksaan:

```bash
npm run typecheck
npm run build
```

## 3. Alur akun demo

- Registrasi menyimpan akun dengan password yang di-hash menggunakan `scrypt`.
- Sistem membuat kode verifikasi enam digit dengan masa berlaku 15 menit.
- Karena ini mode demo, kode ditampilkan di halaman setelah registrasi. Kode **tidak dikirim ke email**.
- Login hanya berhasil setelah akun diverifikasi.
- Lupa password membuat kode reset demo enam digit yang juga ditampilkan pada layar, dengan masa berlaku 15 menit.
- Password baru di-hash sebelum disimpan.

`AUTH_DEMO_MODE=true` sengaja mengaktifkan alur kode demo. **Jangan gunakan cara ini sebagai verifikasi email produksi.** Untuk penggunaan nyata, integrasikan penyedia email, kirim kode melalui email, jangan mengembalikan kode pada response API, tambahkan rate limiting, dan terapkan kebijakan anti-abuse.

## 4. Sesi dan akses

- Session token acak disimpan ke browser sebagai cookie `HttpOnly`, `SameSite=Lax`, dan `Secure` pada production.
- Database hanya menyimpan hash token sesi; masa berlaku sesi adalah tujuh hari.
- Endpoint reservasi dan riwayat memeriksa sesi guest di server.
- Admin memiliki login terpisah yang dicocokkan dengan environment variables `ADMIN_EMAIL` dan `ADMIN_PASSWORD`.
- Halaman admin dan endpoint dashboard memverifikasi role admin di sisi server.
- Tidak ada kredensial admin default yang ditanam dalam source code.

## 5. Alur kamar dan reservasi

1. Tamu memilih tanggal, durasi, dan jumlah tamu.
2. Tamu memilih salah satu dari enam tipe kamar.
3. Aplikasi menampilkan unit fisik pada tipe tersebut (nomor kamar dan harga berbeda) atau semua unit.
4. Tamu membuka detail unit tertentu.
5. Tombol reservasi meminta login jika sesi belum tersedia.
6. Server memeriksa ulang ketersediaan unit dan kapasitas.
7. TiDB memulai transaksi `BEGIN PESSIMISTIC`, mengunci row unit dengan `SELECT ... FOR UPDATE`, memeriksa benturan tanggal, dan menyimpan reservasi.
8. Sistem mengeluarkan kode reservasi dengan status `PENDING_PAYMENT`.

Konflik periode memakai kondisi `checkin_date < checkout_baru` dan `checkout_date > checkin_baru`, sehingga check-out dan check-in pada tanggal yang sama dapat dilakukan.

Status yang memblokir unit: `PENDING_PAYMENT`, `PAID`, dan `CHECKED_IN`. Status `COMPLETED` dan `CANCELLED` tidak memblokir ketersediaan.

## 6. Dashboard admin

Masuk melalui `https://domain-anda/admin` menggunakan `ADMIN_EMAIL` dan `ADMIN_PASSWORD`.

- **Dashboard:** ringkasan inventaris, reservasi, data tamu, dan revenue terverifikasi.
- **Kamar:** harga dan status aktif/nonaktif setiap nomor unit.
- **Reservasi:** daftar reservasi dan perubahan status.
- **Pembayaran:** tandai `PAID` hanya setelah admin memeriksa bukti transfer melalui proses di luar aplikasi.
- **Data Tamu:** daftar tamu yang muncul pada reservasi.
- **Laporan:** rekap bulanan berbasis tanggal pembuatan reservasi dan ekspor data reservasi ke CSV.

Dashboard ini adalah fondasi administrasi. Belum ada unggah bukti transfer, payment gateway, notifikasi email, audit log perubahan, atau pembagian hak akses beberapa admin.

## 7. Deploy ke Vercel

1. Buat repository GitHub baru dan push isi folder proyek.
2. Buka Vercel → Add New → Project, lalu import repository.
3. Biarkan framework preset Next.js dan Build Command default.
4. Pada **Project → Settings → Environment Variables**, tambahkan seluruh variabel `TIDB_*`, `AUTH_DEMO_MODE`, `AUTH_CODE_SECRET`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
5. Terapkan pada Production dan Preview sesuai kebutuhan.
6. Deploy. Jika mengubah environment variables, lakukan redeploy.

Vercel menggunakan Node.js Functions untuk route handlers yang berkomunikasi dengan TiDB melalui TLS.

## 8. Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/rooms` | Daftar unit kamar dan ketersediaan |
| POST | `/api/reservations` | Membuat reservasi, wajib login |
| GET | `/api/reservations` | Riwayat akun yang login |
| GET | `/api/reservations/{code}` | Detail reservasi untuk pemilik akun/admin |
| POST | `/api/auth/register` | Registrasi akun |
| POST | `/api/auth/verify-email` | Verifikasi kode demo |
| POST | `/api/auth/resend-verification` | Membuat ulang kode verifikasi demo |
| POST | `/api/auth/login` | Login tamu |
| POST | `/api/auth/forgot-password` | Membuat kode reset demo |
| POST | `/api/auth/reset-password` | Mengubah password dengan kode demo |
| GET | `/api/auth/me` | Memeriksa sesi aktif |
| POST | `/api/auth/logout` | Menghapus sesi |
| POST | `/api/admin/login` | Login administrator |
| GET/PATCH | `/api/admin/dashboard` | Membaca data admin dan mengubah status/harga |

## 9. Data contoh dan hal yang harus disesuaikan

- Harga 32 unit pada seed adalah **harga simulasi**, bukan tarif resmi Omah Sare. Atur harga sebenarnya melalui menu Kamar di dashboard admin atau SQL.
- Foto kamar menggunakan foto stok Unsplash. Lihat `IMAGE-CREDITS.md`; ganti dengan foto aktual properti sebelum peluncuran.
- Peta beranda menunjuk ke **Kampus 3 UIN Walisongo Semarang** sebagai titik referensi sesuai permintaan. Ini bukan pernyataan bahwa hotel berada di dalam area kampus atau alamat resmi properti.
- Isi alamat dan kontak hotel yang sebenarnya sebelum website dipublikasikan.
- Belum ada payment gateway, email sungguhan, audit log, autentikasi dua faktor admin, maupun rate limiting. Lakukan hardening keamanan sebelum menerima transaksi komersial.
