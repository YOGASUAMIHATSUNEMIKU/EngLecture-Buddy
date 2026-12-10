# Rancangan: tiga perbaikan prioritas tinggi (format audio, lanjutkan proses, cadangan catatan)

Tanggal: 2026-12-04. Ukuran: **perubahan menengah, hanya di sisi browser** (tanpa endpoint, penyimpanan server, atau pustaka baru). Disetujui pemilik: kerjakan prioritas tinggi dari tabel saran.

## Maksud
Mencegah pengguna kehilangan waktu, jatah, atau catatan.

1. **Format .m4a dan .mp4** diterima (rekaman HP/Zoom). Server tetap hanya menerima potongan WAV; dekode terjadi di browser (WebAudio), jadi tidak ada perubahan server. Pesan format: "Format harus .mp3, .wav, .m4a, atau .mp4."
2. **Lanjutkan proses yang gagal:** hasil potongan yang sudah berhasil disimpan di memori halaman; bila potongan berikutnya gagal, muncul tombol "Lanjutkan dari potongan X dari N" yang hanya memproses sisa potongan, tanpa menghitung unggahan harian baru dan tanpa memakai kuota untuk potongan yang sudah berhasil. Hilang bila halaman dimuat ulang atau berkas baru dipilih.
3. **Cadangan catatan:** "Cadangkan semua" mengunduh satu berkas JSON; "Pulihkan dari file" menggabungkan isinya (catatan dengan id yang sudah ada dilewati, entri rusak dibuang, berkas rusak ditolak tanpa mengubah apa pun).

## Anti-tujuan
Mengubah arti kode akses atau penyimpanan server; menimpa catatan yang ada saat memulihkan; meloloskan berkas cadangan berisi data rusak ke penyimpanan; menghitung ulang kuota/unggahan saat melanjutkan; menghapus catatan lama bila berkas pemulihan kosong/rusak.

## Keputusan saya (dapat dikoreksi)
Cadangan berformat JSON bernama `englecture-cadangan-YYYY-MM-DD.json` dengan `{app, version:1, exportedAt, notes}`; batas baca berkas pemulihan 20 MB; progres lanjutan hanya di memori (tidak di penyimpanan browser) agar sederhana; pesan hasil pemulihan "Memulihkan N catatan (M sudah ada dilewati)".
