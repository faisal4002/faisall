// Isi nilai di bawah. Anon key Supabase memang publik; keamanan data dijaga oleh RLS di schema.sql.
window.APP_CONFIG = {
  SUPABASE_URL: "https://XXXX.supabase.co",
  SUPABASE_ANON_KEY: "ISI_ANON_KEY",
  GA4_MEASUREMENT_ID: "G-XXXXXXXXXX", // format G-XXXXXXXXXX
  GTM_ID: "",                          // opsional, mis. GTM-XXXXXXX. Jika diisi, GA4 dimuat lewat GTM
  WHATSAPP: "6281234567890",
  EMAIL: "halo@kopinusantara.id",
  PAYMENT: {
    transfer_bank: { label: "Transfer Bank", info: "BCA 1234567890 a.n. Kopi Nusantara" },
    qris: { label: "QRIS", info: "Scan QRIS toko (ganti dengan gambar QRIS Anda di folder images/)." }
  },
  SHIPPING: { "JNE": 15000, "J&T": 18000, "SiCepat": 16000 } // harus sama dengan fungsi create_order di SQL
};
