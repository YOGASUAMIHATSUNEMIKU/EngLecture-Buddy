# EngLecture Buddy: Desain Realisasi Aplikasi

Tanggal: 2026-11-29 · Status: menunggu persetujuan pemilik proyek
Sumber: dokumen Revisi UTS Kelompok 10 (docx + slide PDF), percakapan brainstorming.

Tanda **[Pilihanku]** berarti keputusan yang kubuat sendiri, bukan sesuatu yang sudah disetujui pemilik proyek. Mohon diperiksa.

## 1. Maksud dan alasan

Mahasiswa Informatika sering menerima kuliah berbahasa Inggris (dosen, webinar, tutorial). Mereka kesulitan mencatat (ucapan cepat, ejaan istilah), memahami istilah teknis, dan menelusuri bagian yang terlewat. Rancangan di UTS (EngLecture Buddy) sudah mendefinisikan solusinya sebagai desain di atas kertas. Sekarang pemilik proyek ingin **merealisasikannya menjadi aplikasi web sungguhan yang dipakai teman-teman dan masyarakat umum**, dibuat dengan vibe coding (AI menulis kode), tanpa biaya, dalam **kurang lebih 3 minggu**.

**Definisi berhasil menurut pemilik:** tujuan utama aplikasi tercapai, yaitu pengguna bisa **menerjemahkan dan memahami materi kuliah lewat chatbot**.

## 2. Tujuan, bukan-tujuan, dan anti-tujuan

**Tujuan**
- Pengguna mengunggah audio kuliah Inggris dan mendapat transkrip Inggris + terjemahan Indonesia berdampingan, dengan tanda menit per kalimat.
- Pengguna bertanya soal materi lewat chat dan mendapat jawaban Indonesia yang diambil hanya dari transkrip, dengan rujukan menit.
- Berjalan di HP dan laptop biasa, tanpa biaya bagi pembuat maupun pengguna.

**Bukan-tujuan (versi 1)** **[Pilihanku]**
- Rekam suara langsung (ada di wireframe UTS, ditunda).
- Unggah slide/PDF materi (ada di tabel data UTS, ditunda).
- Akun, login, database server, sinkronisasi antarperangkat.
- Pemakaian publik skala besar (versi 1 untuk satu kelas ±40 orang; lihat 6b).
- Bahasa selain Inggris → Indonesia.
- Survei dan pengukuran formal di dalam aplikasi.

**Anti-tujuan (dianggap gagal walau secara teknis jalan)**
- Chat menjawab dengan karangan di luar transkrip.
- Terjemahan tampil tanpa teks asli di sampingnya, sehingga pengguna tidak bisa memeriksa.
- Catatan tersimpan tanpa konfirmasi pengguna.

## 3. Kendala

- **Biaya nol.** Hanya layanan dengan tier gratis atau open source. Kuota gratis berubah-ubah, jadi batas harus dites, bukan diasumsikan.
- **Vibe coding.** Pembuatan kode dibantu AI; desain harus dipecah dalam bagian kecil yang jelas.
- **Tenggat ±3 minggu.**
- **Kunci API tidak boleh ada di kode browser.** Perlu fungsi server kecil (serverless) sebagai perantara.
- **Privasi.** Audio kuliah berisi suara dosen/mahasiswa; izin rekaman harus jelas, dan aplikasi tidak menyimpan audio.
- Batas dari UTS tetap berlaku: audio maks. 60 menit, sumber Inggris, keluaran Indonesia.

## 4. Pendekatan yang dipertimbangkan

| | Cara | Kelebihan | Kekurangan |
|---|---|---|---|
| A | Whisper berjalan di browser pengguna; Gemini untuk terjemahan dan chat | Audio tidak keluar dari perangkat; privasi terkuat | Lambat/gagal di HP lemah untuk 60 menit; unduh model besar |
| **B (dipilih)** | Transkrip lewat layanan cloud gratis (Whisper di Groq); terjemahan dan chat lewat Gemini; semua lewat fungsi serverless | Cepat, jalan di semua perangkat, kode paling sederhana, tanda menit akurat dari Whisper | Audio lewat pihak ketiga; kuota gratis terbatas; audio panjang mungkin harus dipotong |
| C | Gemini menangani audio sampai chat | Kode paling sedikit | Tanda menit tidak bisa diandalkan padahal itu fitur inti |

Alasan memilih B: pengguna publik memakai perangkat beragam, dan tanda menit yang akurat adalah inti rancangan. A tetap menjadi cadangan kalau kuota cloud ternyata tidak cukup.

## 5. Desain yang diputuskan

### 5.1 Alur
Unggah audio → validasi (format .mp3/.wav, ≤60 menit; jika tidak jelas tampilkan pesan dan minta ulang) → transkrip Inggris dengan tanda menit → pembersihan → terjemahan Indonesia per kalimat → pengguna memeriksa dan mengoreksi terjemahan → tanya jawab → Konfirmasi dan Simpan.

### 5.2 Tiga tahap AI (dari kartu Microsoft AI Discovery Cards di UTS)
1. **Convert speech to text:** audio → transkrip Inggris + tanda waktu.
2. **Translate text:** transkrip → terjemahan Indonesia per kalimat; istilah teknis dari daftar istilah tidak diterjemahkan.
3. **Engage in natural conversations:** pertanyaan → jawaban Indonesia berdasarkan transkrip + rujukan menit.

Catatan: kartu UTS menyebut layanan Microsoft Azure. Realisasi memakai layanan gratis lain karena kendala biaya; kartu dipakai sebagai kerangka fungsi, bukan kewajiban memakai Azure. **[Pilihanku]**

### 5.3 Aturan inti (dari UTS, tidak berubah)
- Istilah dalam daftar istilah teknis tidak diterjemahkan.
- Setiap kalimat terjemahan menyimpan tanda waktu asal.
- Jawaban chat hanya dari isi transkrip.
- Jika tidak ada di transkrip, jawab "tidak ada di materi".

### 5.4 Pembersihan data (dari UTS)
Kurangi noise sebelum/sewaktu transkripsi bila memungkinkan; hapus kata pengisi ("um", "uh", "you know", "in this case"); hapus kalimat identik berurutan; bagian hening/terputus ditandai "audio tidak jelas", tidak ditebak; seragamkan istilah ("Java script" → "JavaScript") sesuai daftar istilah.

### 5.5 Tiga titik kendali pengguna (wajib)
1. Periksa dan koreksi terjemahan sebelum lanjut.
2. Setiap jawaban chat menampilkan sumber menit yang bisa diklik.
3. Tombol "Konfirmasi dan Simpan Catatan" wajib ditekan sebelum catatan disimpan.

### 5.6 Antarmuka (dari wireframe UTS)
Desktop tiga kolom: kiri input dan status proses; tengah transkrip dua kolom (Inggris | Indonesia) dengan ikon edit dan istilah teknis disorot; kanan chat "Tanya Materi" + "Poin Kunci". Footer: Konfirmasi dan Simpan, Batal. Teks antarmuka bahasa Indonesia. Harus responsif (HP: kolom bertumpuk) **[Pilihanku]** karena target publik.

### 5.7 Penyimpanan **[Pilihanku]**
Tanpa akun dan tanpa database. Catatan yang dikonfirmasi disimpan di browser pengguna dan bisa diekspor (mis. teks/Markdown). Audio tidak disimpan oleh aplikasi setelah transkrip jadi. Konsekuensi: catatan tidak berpindah antarperangkat dan hilang jika data browser dihapus; diterima untuk versi 1.

### 5.7a Daftar istilah teknis **[Pilihanku]**
Daftar awal kecil bawaan (mis. array, loop, recursion, stack, queue, JavaScript) ditambah kemampuan pengguna menambah istilah. Untuk pengguna di luar Informatika, daftar bisa kosong dan model diminta menjaga istilah teknis sebisanya.

### 5.8 Risiko etis dan mitigasi (dari UTS, disesuaikan)
- Salah dengar aksen/istilah → teks asli di samping terjemahan + koreksi manual.
- Terjemahan mengubah makna → daftar istilah + pengecekan pengguna.
- Halusinasi chat → wajib kutip transkrip; "tidak ada di materi".
- Privasi suara → pernyataan izin rekaman sebelum unggah; aplikasi tidak menyimpan audio; **perubahan dari UTS:** audio diproses oleh layanan pihak ketiga, jadi ini harus dinyatakan jujur di aplikasi, bukan "audio tidak pernah keluar".
- Bias aksen → uji pada beberapa pembicara.
- Ketergantungan berlebihan → aplikasi sebagai alat bantu.

### 5.9 Indikator keberhasilan
Definisi utama dari pemilik: pengguna bisa menerjemahkan dan memahami materi lewat chatbot. Target dari UTS dipertahankan sebagai ukuran uji, **belum pernah diuji**: waktu membuat catatan 30 menit turun ≥50%, ketepatan transkrip dan istilah teknis ≥90% menurut pengecekan manual, pada 2–3 mahasiswa penguji.

## 6. Usulan urutan kerja 3 minggu **[Pilihanku]**
- **Minggu 1:** uji kecil dengan satu rekaman kuliah asli (akurasi Whisper di Groq, batas ukuran/kuota, tanda menit); kerangka aplikasi dan fungsi serverless; unggah → transkrip tampil.
- **Minggu 2:** terjemahan per kalimat dengan daftar istilah; koreksi pengguna; chat berbasis transkrip dengan rujukan menit dan aturan "tidak ada di materi".
- **Minggu 3:** Konfirmasi dan Simpan, ekspor, tampilan HP, pernyataan privasi, uji dengan 2–3 teman, publikasi.
Jika minggu 1 menunjukkan kuota/akurasi tidak memadai, beralih ke pendekatan A atau menurunkan batas durasi.

## 6b. Jawaban pemilik proyek setelah pemeriksaan pembuat
- **Skala:** versi 1 dipakai **satu kelas, sekitar 40 orang**. Pembukaan ke masyarakat umum setelahnya adalah langkah terpisah, tidak termasuk 3 minggu ini. (Ini mempersempit kalimat "teman dan masyarakat" di bagian 1.)
- **Durasi:** batas 60 menit **boleh diturunkan** bila kuota gratis ketat. Aturan kerja **[Pilihanku]**: target tetap 60 menit; jika uji minggu 1 menunjukkan tidak muat, batas per unggahan turun ke 30 menit dan kuliah panjang diunggah dalam beberapa bagian.
- **Perlindungan kuota untuk 40 orang** **[Pilihanku]**: tanpa sistem bot yang rumit. Cukup kode akses kelas (satu kata sandi bersama agar orang luar tidak ikut memakai kuota) dan batas unggahan per hari per browser. Kuota dihitung untuk 40 orang, misalnya bila tiap orang mengunggah satu kuliah per hari.

## 6c. Perubahan setelah review akhir implementasi **[Pilihanku]**
- **Batas durasi bawaan 30 menit**, bukan 60, sampai uji spike dijalankan (sesuai izin pemilik di 6b: batas boleh turun). Ditambah batas file 60 MB.
- **Sumber chat divalidasi terhadap kalimat nyata:** menit yang dikutip harus berada dalam 2 detik dari awal kalimat transkrip, jika tidak jawaban menjadi "tidak ada di materi".
- **Istilah tambahan dari pengguna** dan **batas unggah harian per browser (3)** diimplementasikan (sebelumnya terlewat dari rencana).
- **Daftar "Catatan Anda"**: catatan tersimpan bisa dibuka, diekspor, dan dihapus.

## 6a. Keputusan kecil setelah pemeriksaan pembuat **[Pilihanku, semuanya]**
- **Poin Kunci:** masuk versi 1 sebagai tombol "Buat Poin Kunci" (sesuai permintaan, bukan otomatis), dibuat hanya dari transkrip dengan aturan yang sama dengan chat, dan ikut tersimpan di catatan.
- **Teks yang dipakai:** kolom Inggris menampilkan transkrip yang sudah dibersihkan (kata pengisi dan duplikat dihapus); teks mentah tidak disimpan. Hanya kolom Indonesia yang bisa dikoreksi pengguna. Chat memakai transkrip bersih dan koreksi pengguna.
- **Pengurangan noise:** tidak dibuat sebagai langkah terpisah; mengandalkan ketahanan Whisper. Jadi baris "mengurangi noise" di bagian 5.4 menjadi usaha terbaik, bukan komponen.
- **"Audio tidak jelas":** usaha terbaik memakai penanda tanpa-ucapan/keyakinan yang dikembalikan layanan transkripsi; bagian mencurigakan ditandai, tidak ditebak.
- **Target 50% dan 90%:** dilaporkan dari uji manual, bukan syarat tayang, dan tidak ada instrumentasi dalam aplikasi.
- **Peramban dan proses panjang:** peramban modern (Chrome, Safari, Firefox terbaru). Audio panjang dipotong dan diproses bertahap dengan indikator kemajuan; jika tab ditutup di tengah proses, pekerjaan hilang (diterima, karena penyimpanan hanya setelah konfirmasi).
- **Persetujuan dan privasi:** kotak centang wajib sebelum unggah (izin merekam dan pemberitahuan bahwa audio diproses pihak ketiga). Teks ditulis oleh pembuat dan menyebut layanan yang dipakai. Ketentuan penyimpanan/pelatihan data tiap layanan gratis harus dicek sebelum klaim privasi ditulis.

## 7. Diserahkan ke pembuat
Pilihan kerangka kerja web dan bahasa pemrograman, layanan hosting gratis dan fungsi serverless, cara memotong audio panjang, cara pencarian bagian transkrip yang relevan untuk chat, desain visual detail, dan ejaan teks antarmuka.
