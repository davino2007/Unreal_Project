# Graduation Favorites App

Web sederhana untuk hari kelulusan sekolah:
- Siswa wajib submit total 10 favorit.
- Komposisi wajib: 5 `public` + 5 `private`.
- Tiap favorit punya: foto, catatan kecil, dan link lagu Spotify.
- Slot 1-5 otomatis `public` (tampil di halaman profil publik).
- Slot 6-10 otomatis `private` (tetap tersimpan di server/database, tapi tidak ditampilkan).

## Tech Stack
- HTML, CSS, JavaScript (frontend)
- Node.js + Express (backend API)
- SQLite (database)
- Multer (upload gambar)

## Cara Jalankan
1. Install dependency:
   ```bash
   npm install
   ```
2. Jalankan server:
   ```bash
   npm start
   ```
3. Buka:
   [http://localhost:3000](http://localhost:3000)

## Catatan Spotify
- Isi URL track Spotify (contoh: `https://open.spotify.com/track/...`).
- Di halaman publik akan muncul Spotify Embed Player.
- Untuk autoplay penuh kadang dibatasi browser karena policy audio autoplay.
