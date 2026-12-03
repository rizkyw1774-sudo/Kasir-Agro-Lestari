# Casheirs — POS Toko Pertanian

Aplikasi Point of Sale (POS) khusus toko sarana pertanian (benih, pupuk, pestisida, herbisida, fungisida, ZPT, alat semprot, media tanam, hingga kemasan repack curah) berbasis React, TypeScript, Tailwind CSS, Motion, dan penyimpanan offline IndexedDB.

## Fitur Utama

- **Kasir Cepat (POS)**: Pencarian cepat (shortcut `/`), filter kategori agro, varian & harga bertingkat, item cepat custom, diskon per item/nota, PPN opsional, biaya lain, dan shortcut bayar (`F8`).
- **Bon / Bayar Nanti**: Simpan nota petani yang belum lunas dan lunasi kapan saja dari daftar Pesanan Tersimpan.
- **Katalog, Bahan Curah & Riwayat Kulakan**: Kelola produk ecer/karungan/repack dengan Auto-SKU per kategori, pantau stok bahan induk curah, catat stok masuk, serta impor/ekspor CSV.
- **Transfer & Sinkronisasi Gudang**: Impor/ekspor data katalog atau stok antar cabang/gudang dalam format CSV dan JSON.
- **Dompet & Arus Kas**: Pantau saldo kas tunai, transfer bank, QRIS, transfer antardompet, dan buku kas masuk/keluar.
- **Laporan & Database Pelanggan**: Ringkasan penjualan, laba bersih, grafik penjualan 7 hari interaktif, peringatan stok menipis, serta manajemen kontak petani/kios.
- **Cetak Struk Thermal & A5**: Dukungan ukuran kertas 58mm, 80mm, dan A5, logo toko terkompresi, serta ekspor struk gambar PNG/JPG siap kirim.
- **100% Offline-First**: Seluruh script, stylesheet, font (`@fontsource/plus-jakarta-sans` & `@fontsource/jetbrains-mono`), dan aset dibundel secara lokal ke dalam file HTML tunggal (tanpa ketergantungan `virtual:pwa-register` atau CDN eksternal), sementara seluruh transaksi dan master data tersimpan lokal di perangkat menggunakan IndexedDB (`CasheirsAgroDB`) dengan fallback `localStorage`, lengkap dengan backup & restore JSON.

## Teknologi

- React 19 + TypeScript
- Vite 8 + `vite-plugin-singlefile` (bundel file HTML tunggal siap jalan di browser maupun Android WebView HTML-to-APK)
- Tailwind CSS v4
- Font lokal `@fontsource/plus-jakarta-sans` & `@fontsource/jetbrains-mono`
- Motion (`motion/react`) untuk animasi pop-up spring, bottom-sheet responsif, popover, picker, dan transisi antar tab
- Lucide React Icons
- Browser IndexedDB + Multi-Transport ESC/POS Bluetooth Printer

## Menjalankan Secara Lokal

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan mode pengembangan (port 3000)
npm run dev

# 3. Build versi tunggal offline (dist/index.html)
npm run build

# 4. Build khusus Android HTML-to-APK bersih (dist-apk/index.html)
npm run build:apk
```

## Build APK Android (HTML-to-APK Wrapper)

Baik **`dist/index.html`** maupun **`dist-apk/index.html`** sudah dibundel menjadi 1 file HTML tunggal tanpa import `virtual:*`, tanpa service worker wajib, dan tanpa masalah CORS `file://` di WebView Android:

1. Jalankan `npm run build` (atau `npm run build:apk`) — ambil file **`dist/index.html`** atau **`dist-apk/index.html`**.
2. Pada aplikasi builder HTML-to-APK di Android, aktifkan izin **Bluetooth** (`BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN`, `BLUETOOTH`, `ACCESS_FINE_LOCATION`) dan dukungan skema Intent/URI (`rawbt:*`, `my.bluetoothprint.scheme:*`) bila tersedia (lihat contoh di `android-wrapper/config.xml`).
3. Di menu **Pengaturan Aplikasi → Printer Thermal Bluetooth**, pilih metode koneksi:
   - **Otomatis**: Mendeteksi otomatis Bridge JS bawaan APK (`Android`, `AndroidPrinter`, `BTPrinter`, `bluetoothSerial`, `AppInventor`), Web Bluetooth BLE, atau RawBT Android.
   - **Web Bluetooth BLE**: Koneksi langsung tanpa aplikasi tambahan (Chrome/WebView dengan BLE aktif).
   - **Bridge Bawaan HTML-to-APK**: Mengirim data ESC/POS Base64 / teks ke antarmuka JS builder APK Anda (bisa diisi nama objek bridge khusus).
   - **RawBT / Aplikasi Bluetooth Print**: Cocok untuk semua printer thermal Bluetooth Klasik 58mm/80mm di Android.

## Skrip Tersedia

- `npm run dev` — Menjalankan server pengembangan Vite.
- `npm run build` — Menghasilkan bundel 1 file tunggal offline di `dist/index.html`.
- `npm run build:apk` — Menghasilkan 1 file tunggal bersih khusus HTML-to-APK di `dist-apk/index.html`.
- `npm run lint` — Menjalankan pengecekan tipe TypeScript (`tsc --noEmit`).
