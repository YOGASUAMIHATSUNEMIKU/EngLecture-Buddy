# Rancangan: Tanya Materi layar penuh mengambang

Tanggal: 2026-12-03. Ukuran: **perubahan kecil** (satu komponen + CSS). Bagian dari permintaan pemilik yang lebih besar; sekarang hanya Tanya Materi, sisanya (bagian hasil lain, logo bergambar, header, buku panduan) menunggu tinjauan pemilik.

## Maksud
Chat sempit (±320 px di kolom kanan) sulit dibaca. Pemilik ingin Tanya Materi bisa dibuka sebagai layar penuh yang mengambang di atas layar utama.

## Perilaku
- Tombol "Perbesar" di panel Tanya Materi membuka chat sebagai jendela mengambang hampir layar penuh (laptop: sisa jarak tipis di tepi; HP: benar-benar penuh) dengan latar gelap di belakangnya. Tombol yang sama berubah menjadi "Tutup".
- Chat yang sama (bukan salinan): pesan, isian, dan status menunggu tetap utuh saat dibuka/ditutup.
- `role="dialog"` + `aria-modal` + nama "Tanya Materi" hanya saat terbuka. Fokus pindah ke kolom pertanyaan saat dibuka; Tab berputar di dalam jendela; Esc atau "Tutup" menutup dan fokus kembali ke tombol. Halaman di belakang tidak bergulir saat terbuka.
- Gerak: muncul `pop` singkat; mati di "kurangi gerakan" (aturan global).

## Bukan tujuan / anti-tujuan
Bukan layar penuh untuk bagian lain; tanpa pustaka; teks dan label lama tidak berubah; tidak ada geseran mendatar di 390 px; menutup tidak menghilangkan percakapan.

## Pendekatan
Dipilih: satu komponen, kelas `chat-full` membuat panel `position: fixed` (latar gelap lewat `box-shadow` besar). Ditolak: portal/salinan chat (dua keadaan yang harus disinkronkan).
