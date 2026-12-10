# Hasil uji spike (Task 4, langkah 5)

**Status: SUDAH DIJALANKAN (30 November 2026)** oleh pemilik proyek di aplikasi yang sudah dideploy (`englecture-buddy.pages.dev`), memakai kunci Groq/Gemini asli. Angka di bawah dicatat dari hasil uji dan dasbor penyedia. Yang tidak dicatat ditulis apa adanya sebagai "tidak dicatat".

## Hasil

| Pertanyaan | Hasil |
|---|---|
| Rekaman ±27 menit di HP | Berhasil penuh sampai menit 27:26. Waktu proses sekitar 5 menit. Halaman tidak macet dan tidak memuat ulang sendiri. |
| Rekaman ±10 menit (laptop dan HP) | Berhasil (pidato bahasa Inggris, transkrip dan terjemahan lengkap sampai 08:05). Waktu persisnya tidak dicatat. |
| Rekaman lebih dari 30 menit | Ditolak di browser dengan pesan "Durasi melebihi batas 30 menit". Tidak ada kuota terpakai. Sesuai rancangan. |
| Rekaman 60 menit | Tidak diuji, karena batas aplikasi 30 menit. |
| Waktu proses di laptop | Tidak dicatat. |
| HP kehabisan memori? | Tidak pada rekaman 27 menit di HP pemilik. HP yang lebih lemah belum diuji. |
| Kualitas audio kelas yang jelas | Baik. Noise latar kadang menyebabkan salah 1-2 kata. |
| Kualitas audio dengan musik latar | Buruk: Whisper banyak mengarang kalimat. Peringatan "tanpa musik latar" ditambahkan di halaman unggah. |
| Tanda menit | Sumber chat menyorot baris transkrip yang benar (diuji pada menit 00:30). |
| Poin Kunci | Berfungsi. |
| Kalimat berulang di transkrip (27:11 dan 27:23) | Ternyata memang diucapkan di rekaman, bukan halusinasi. |
| Ucapan penutup video ("Remember to subscribe") | Muncul di transkrip. Pengguna bisa menghapusnya lewat tombol pensil. |

## Kuota yang terpakai (dasbor penyedia, 30 November 2026)

- **Groq Whisper (`whisper-large-v3-turbo`):** sekitar 13 permintaan dan sekitar 3,4 ribu detik audio pada hari uji.
- **Gemini (`gemini-3.5-flash-lite`):** 26 permintaan, 19.601 token masuk, 16.030 token keluar (akumulasi seluruh uji). Beberapa 503 ServiceUnavailable berasal dari model lama `gemini-4-hydrogen` dan satu kejadian sesudahnya; aplikasi menyediakan "Coba terjemahkan lagi".

## Batas gratis yang berlaku (akun Groq pemilik)

- Whisper turbo: 20 permintaan/menit, 2.000 permintaan/hari, **7.200 detik audio/jam**, **28.800 detik audio/hari**.
- Konsekuensi: sekitar 14 kuliah 30 menit per hari, atau sekitar 4 kuliah 30 menit per jam untuk seluruh kelas.
- `DAILY_AUDIO_SECONDS_CAP` diturunkan dari 72000 ke 25000 agar pembatas aplikasi menahan lebih dulu daripada Groq.

## Keputusan

- **`MAX_AUDIO_SECONDS` tetap 1800 (30 menit).** Berhasil di HP pemilik pada 27 menit; tidak perlu dinaikkan.
- `TRANSLATE_BATCH` tetap **40**. Sempat dinaikkan ke 100 untuk menghemat permintaan Gemini, tetapi pada kuliah 8 menit (84 segmen) server mengembalikan 502 "Terjemahan gagal" (dua percobaan gagal dalam ±10 detik). Dikembalikan ke 40, dan kuliah yang sama terjemahannya lengkap. Perkiraan: sekitar 10 permintaan Gemini per kuliah 27 menit, masih jauh di bawah batas 500 permintaan per hari.
- Pendekatan A (Whisper di browser) tidak diperlukan.
- Build di Windows: `npm run build` sempat tidak membangun apa pun karena pemeriksaan jalur di `build.mjs` (diperbaiki, ada tesnya). Tampilan baru tayang 2026-12-01.
- Bila HP teman sekelas ternyata gagal pada durasi panjang, turunkan `MAX_AUDIO_SECONDS` ke 900.

## Belum terjawab

- Waktu proses di laptop dan rekaman 10 menit secara persis.
- Perilaku pada HP kelas bawah. Akan terlihat dari uji kelas kecil (`docs/uji-kelas.md`).
