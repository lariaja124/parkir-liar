# PARKIR LIAR 🅿️

Game web 3D (Three.js + Vite): jadi tukang parkir minimarket, parkirkan kendaraan sebelum jalanan macet.
Aset 3D dari Meshy. Bisa dimainkan di desktop & HP, bisa di-install (PWA).

## Jalankan lokal

```
npm install
npm run dev
```

Leaderboard di mode dev memakai memori sementara (hilang saat server di-restart).

## Deploy ke Vercel

1. Upload repo ke GitHub.
2. Di Vercel: **Add New → Project** → pilih repo → **Deploy** (pengaturan sudah ada di `vercel.json`).

## Aktifkan leaderboard online (gratis)

1. Buka project di dashboard Vercel → tab **Storage** → **Create Database** → pilih **Upstash (Redis)** → paket **Free**.
2. Hubungkan database ke project ini (centang semua environment).
   Vercel otomatis menambah env `KV_REST_API_URL` dan `KV_REST_API_TOKEN`.
3. Buka tab **Deployments** → **Redeploy** deployment terakhir.

Tanpa langkah ini game tetap jalan, hanya menu Peringkat menampilkan "belum bisa dimuat".

## Kontrol — Mode FPP

| Aksi | Desktop | HP |
|---|---|---|
| Jalan | WASD | joystick (sentuh sisi kiri) |
| Menoleh | mouse / panah ← → | geser sisi kanan |
| Pilih petak | klik kiri di lantai | ketuk sisi kanan |
| Putar arah panah | R | tombol ⟳ |
| Konfirmasi petak | Spasi | tombol 📣 |
| Peluit: panggil kendaraan ke petak | tahan Spasi | tahan 📣 |
| Mundur | klik kanan / Shift / Q | tahan ⏪ |
| Petunjuk (game dijeda) | Tab / tombol ! | tombol ! |
## Kontrol — Mode Klasik

| Aksi | Desktop | HP |
|---|---|---|
| Parkir | seret kendaraan | seret |
| Putar | R | tombol ⟳ |
| Pause | Esc / P | tombol ❚❚ |
| Mode rekam (HUD hilang, 9:16) | V | – |

## Struktur

- `src/main.js` gameplay · `src/world.js` lingkungan · `src/audio.js` suara & musik
- `src/meta.js` dompet, toko, misi · `src/accessories.js` aksesori tukang parkir
- `src/share.js` kartu skor · `src/leaderboard.js` klien peringkat · `api/leaderboard.js` server peringkat
- `public/models/` model .glb (sudah dioptimasi) · `public/sw.js` offline
