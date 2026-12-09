# Kopi Nusantara — E-commerce Kopi Bubuk + GA4

Situs statis (HTML/CSS/JS) + Supabase. Bisa di-host di GitHub Pages, Netlify, atau Vercel.

## 1. Supabase
1. Buat project di supabase.com.
2. SQL Editor → tempel & jalankan `supabase/schema.sql` (tabel, RLS, fungsi, data contoh).
3. Authentication → Users → buat akun admin, lalu jalankan:
   `insert into user_profiles(id,role) select id,'admin' from auth.users where email='EMAIL_ANDA';`
4. Settings → API → salin **Project URL** dan **anon key** ke `js/config.js`.

## 2. Konfigurasi
Edit `js/config.js`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GA4_MEASUREMENT_ID` (G-XXXXXXXXXX), `WHATSAPP`, `EMAIL`, rekening/QRIS.
Anon key bersifat publik; data dilindungi RLS. **Jangan pernah** menaruh `service_role` key di repo.
Ongkir di `SHIPPING` harus sama dengan fungsi `create_order` di SQL (harga & ongkir dihitung ulang di server).

## 3. Menjalankan
`python3 -m http.server 8000` lalu buka http://localhost:8000. Deploy: GitHub → Settings → Pages → branch `main` / root.

## 4. Google Analytics 4
1. analytics.google.com → Admin → Create property → Web data stream → salin **Measurement ID**.
2. Tempel ke `GA4_MEASUREMENT_ID`. Aktifkan **Enhanced Measurement** (default aktif).
3. Pengunjung harus menekan **Izinkan** di banner consent; sebelum itu tidak ada data dikirim.
4. Dengan GTM (opsional): isi `GTM_ID`. Di GTM buat tag *Google tag* (Measurement ID) + tag *GA4 Event* untuk tiap event ecommerce dengan trigger *Custom Event* bernama sama (`view_item`, `add_to_cart`, dst.), centang "Send Ecommerce data → Data Layer". Jangan isi ganda: dengan GTM, kode situs tidak memuat gtag langsung.
5. Admin → Data display → Events: tandai `purchase` sebagai **key event**.

### Cek DebugView & Realtime
- Pasang ekstensi Chrome "Google Analytics Debugger" (atau buka GTM Preview), lalu Admin → DebugView.
- Uji alur: buka beranda → produk (`view_item_list`) → klik Lihat Detail (`select_item`, `view_item`) → Add to Cart → keranjang (`view_cart`) → checkout (`begin_checkout`) → pilih ongkir & pembayaran (`add_shipping_info`, `add_payment_info`) → buat pesanan.
- **`purchase` tidak muncul saat pesanan dibuat.** Ia terkirim setelah admin memverifikasi: di SQL Editor jalankan `select admin_mark_paid('KN-xxxx');` (atau lewat panel admin), lalu buka tautan konfirmasi pesanan. `purchase` hanya terkirim sekali per `transaction_id` (dijaga localStorage dan dedup GA4).
- Laporan: Reports → Monetization → Ecommerce purchases (produk dilihat, ditambah ke keranjang, dibeli, revenue); Explore → Funnel exploration dengan langkah `page_view` → `view_item_list` → `view_item` → `add_to_cart` → `begin_checkout` → `add_payment_info` → `purchase`.
- Nilai `value` purchase = total dari database (subtotal + ongkir).

## Belum dibuat
Panel admin (UI), login/sign_up pelanggan, dan gateway pembayaran otomatis. Fungsi `GA.login()`, `GA.signUp()`, `GA.refund()` sudah tersedia untuk dihubungkan. Sementara, kelola produk/pesanan lewat Supabase Table Editor dan `admin_mark_paid`.
