# Rancangan: Indikator Kuota Harian dan Kartu Belajar

Tanggal: 2026-12-01. Ukuran: **perubahan menengah** (dua fitur terpisah, satu endpoint baru untuk masing-masing). Rancangan singkat ini tidak melewati pemeriksaan pembangun terpisah; pemilik proyek dapat memintanya.

## Maksud dan alasan

Aplikasi sudah tayang dan teruji. Risiko terbesar saat dibagikan ke kelas 40 orang adalah **kuota gratis yang habis** sementara pengguna bingung, dan nilai tambah terbesar adalah **mengubah aplikasi dari penerjemah menjadi alat belajar**. Pemilik proyek memilih dua fitur ini, dengan bentuk kartu balik (bukan kuis pilihan ganda).

## Tujuan

1. Pengguna tahu perkiraan sisa kuota audio hari ini sebelum mengunggah, dan diperingatkan bila rekamannya lebih panjang dari sisa kuota.
2. Pengguna dapat membuat 6-10 kartu belajar dari transkrip, membaliknya, menandai paham atau ulangi, dan melompat ke menit sumbernya.

## Bukan tujuan

- Kuota per pengguna, pelacakan batas per jam Groq, atau kuota Gemini.
- Kuis pilihan ganda, skor, atau tantangan waktu.
- Menyimpan kemajuan belajar (status paham) atau menyimpan apa pun di server.
- Pustaka baru, layanan baru, atau perubahan pada transkripsi dan terjemahan.

## Anti-tujuan (dianggap gagal walau tampak bagus)

- Kartu berisi fakta yang tidak ada di transkrip (pengetahuan luar), atau menit sumber yang tidak sesuai kalimat nyata.
- Indikator yang menampilkan angka palsu: bila KV tidak bisa dibaca, indikator disembunyikan, bukan diisi nol atau penuh.
- Indikator yang membuat pengguna mengira tidak ada batas lain. Teksnya harus menyebut bahwa angka itu perkiraan dan bahwa Groq punya batas per jam sendiri.
- Memblokir unggahan hanya karena indikator gagal dimuat. Server tetap penentu akhir.
- Merusak 156 tes yang ada tanpa alasan yang dicatat.

## Pendekatan yang dipertimbangkan

**Kuota:** (a) endpoint baca KV `GET /api/quota` — **dipilih**: menunjukkan pemakaian seluruh kelas, hanya butuh satu pembacaan KV; (b) hitung di browser — menyesatkan karena hanya melihat unggahan satu browser; (c) sisipkan sisa kuota di respons `/api/transcribe` — baru terlihat setelah mengunggah, terlambat untuk peringatan.

**Kartu:** (A) kartu balik — **dipilih pemilik**: murah, jawabannya bersumber dari materi dan dapat dijaga server; (B) pilihan ganda — ditolak untuk sekarang karena model harus mengarang jawaban salah yang tidak dapat kita periksa otomatis.

## Keputusan rancangan

Pilihan pemilik: indikator kuota (1) dan kartu balik (2). Selebihnya adalah keputusan saya (dapat dikoreksi).

### Indikator kuota

1. `GET /api/quota` (`functions/api/quota.ts`, `onRequestGet`), dilindungi kode akses seperti endpoint lain. Mengembalikan `{ available: true, capSeconds, usedSeconds, remainingSeconds }` dari kunci KV `budget:<hari Jakarta>` yang sama dengan `consumeBudget`; kunci belum ada berarti terpakai 0. Bila KV galat, tidak ada binding `BUDGET`, atau `DAILY_AUDIO_SECONDS_CAP` bukan angka valid, mengembalikan `{ available: false }` dengan status 200. Tanpa kode akses yang benar: 401.
2. Klien: `getQuota(accessCode)` di `src/lib/api.ts` mengembalikan data atau `null` pada kegagalan apa pun; tidak pernah melempar galat.
3. `quotaView(q)` di `src/lib/ui.ts` (fungsi murni): persen terpakai, menit tersisa (dibulatkan ke bawah), dan tingkat `"ok"` (sisa lebih dari 20%), `"low"` (20% atau kurang, masih ada), `"empty"` (habis).
4. Komponen `QuotaBadge` di panel unggah: "Kuota audio hari ini (perkiraan, seluruh kelas): sisa ±N menit dari M menit", bilah progres, dan keterangan "Groq juga memiliki batas per jam." Dimuat saat panel muncul dan diperbarui setelah setiap unggahan selesai atau gagal. Disembunyikan bila `null`.
5. Pemeriksaan sebelum unggah: setelah durasi berkas diketahui, bila kuota diketahui dan durasi lebih besar dari sisa, tampilkan pesan "Kuota hari ini tinggal ±N menit, rekaman ini M menit. Coba lagi besok atau pakai rekaman yang lebih pendek." dan jangan mulai proses. Bila kuota tidak diketahui, lanjutkan seperti biasa.

### Kartu belajar

6. Tipe `Card = { front: string; back: string; start: number }` di `src/lib/types.ts`.
7. `POST /api/cards` (`functions/api/cards.ts`), memakai `parseTimedSegments` dan `callGemini`, seperti `/api/keypoints`. Prompt (`buildCardsPrompt`): 6-10 kartu; `front` istilah teknis atau pertanyaan singkat dalam bahasa Indonesia (istilah dalam glosarium tetap bahasa Inggris); `back` jawaban singkat bahasa Indonesia; **hanya dari transkrip**, tanpa pengetahuan luar; `start` detik awal kalimat sumber. Materi terlalu pendek: kartu lebih sedikit atau kosong.
8. `guardCards(parsed, starts)` di `functions/api/_guards.ts`: menerima hanya larik; tiap item wajib `front` dan `back` string tidak kosong setelah dipangkas (`front` maksimal 120 karakter, `back` maksimal 300, selebihnya dibuang); `start` diambil ke awal kalimat nyata terdekat dalam `SNAP_SECONDS` (2 detik), bila tidak ada maka kartu dibuang; kartu dengan `front` sama (tanpa peduli huruf besar-kecil) dibuang; maksimal 10 kartu. Kegagalan memanggil atau mengurai: 502 dengan pesan "Kartu belajar gagal dibuat. Coba lagi."
9. Klien: `makeCards(segs, accessCode)` di `src/lib/api.ts`.
10. UI `CardsPanel` di kolom kanan di bawah Poin Kunci: tombol "Buat Kartu Belajar" (nonaktif saat berjalan). Setelah kartu ada: "Kartu n dari N", teks depan, tombol "Tampilkan jawaban"; setelah dibalik tampil jawaban, chip "menit mm:ss" (melompat ke menit dan memutar bila ada audio, seperti chip sumber chat), serta tombol "Sudah paham" dan "Ulangi". "Ulangi" memindahkan kartu ke akhir antrean; "Sudah paham" mengeluarkannya. Kemajuan "Paham x dari N". Saat antrean habis: "Selesai: x kartu paham" dan tombol "Mulai lagi". Bisa dipakai dengan papan ketik (tombol fokusable). Bila server mengembalikan nol kartu: "Materi terlalu pendek untuk membuat kartu."
11. Kartu ikut tersimpan bersama catatan sebagai kolom opsional `cards?: Card[]`. Catatan lama tanpa kolom itu tetap terbuka normal. `exportMarkdown` menambah bagian "Kartu Belajar" bila ada kartu. Status paham tidak disimpan.
12. Biaya kuota: satu permintaan Gemini per pembuatan kartu.

## Verifikasi

- Tes node:test untuk `quotaView`, `guardCards` (larik salah, item tidak lengkap, duplikat, menit di luar kalimat, batas panjang, batas 10), endpoint `/api/quota` (401, KV terbaca, kunci kosong, KV galat, tanpa binding, cap bukan angka) dan `/api/cards` (401, 400, 502, sukses) seperti pola tes `/api/keypoints`.
- Tes Playwright: indikator tampil dan tersembunyi saat tidak tersedia; peringatan kuota mencegah unggahan yang terlalu panjang dan membiarkan unggahan bila kuota tidak diketahui; alur kartu (buat, balik, paham, ulangi, selesai, mulai lagi, nol kartu); catatan lama tanpa `cards` tetap terbuka; kartu ikut tersimpan dan diekspor.
- Seluruh suite tetap hijau; tangkapan layar laptop dan HP dikirim ke pemilik sebelum deploy.

## Diserahkan kepada pembangun

Nama komponen dan kelas CSS, teks galat selain yang tertulis, dan tata letak persisnya.
