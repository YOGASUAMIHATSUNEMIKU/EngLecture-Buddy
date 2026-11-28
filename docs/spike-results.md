# Hasil uji spike (Task 4, langkah 5)

**Status: BELUM DIJALANKAN.** Uji ini butuh kunci API Groq/Gemini asli, jaringan keluar, dan rekaman kuliah asli di laptop dan HP. Sesi pembuatan tidak punya satu pun dari itu.

Yang harus dicatat di sini setelah dijalankan (lihat Task 4 langkah 5 di rencana):
- Waktu proses rekaman 10 menit dan 60 menit (laptop dan HP kelas menengah)
- Apakah HP kehabisan memori atau gagal pada 60 menit
- Sisa kuota Groq setelah satu rekaman 60 menit
- Kualitas transkrip dan akurasi tanda menit; bagian yang salah ditandai `[audio tidak jelas]`
- Keputusan: tetap `MAX_AUDIO_SECONDS = 3600`, atau turun ke `1800` (ubah di `src/config.ts`). Bila 30 menit pun tidak layak, hentikan dan bahas pendekatan A (Whisper di browser) dengan pemilik proyek.
