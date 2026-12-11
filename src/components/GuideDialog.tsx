import { useEffect, useRef, useState, type RefObject } from "react";
import { MAX_AUDIO_SECONDS, MAX_FILE_BYTES, MAX_HISTORY_TURNS, MAX_QUESTION_CHARS, MAX_UPLOADS_PER_DAY } from "../config";
import { dialogProps, useDialog } from "../lib/useDialog";

// Every number below comes from src/config.ts, so the guide can never disagree with what the app really enforces.
export function GuideDialog(p: { open: boolean; onClose: () => void; onStartTour: () => void; returnFocusRef: RefObject<HTMLElement | null>; onReport: () => string }) {
  const panelRef = useRef<HTMLElement>(null);
  useDialog(p.open, p.onClose, panelRef, p.returnFocusRef);
  // "Salin info masalah": the text is shown in a box and put on the clipboard; if the browser refuses, the box is selected for a manual copy.
  const [report, setReport] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!p.open) { setReport(null); setCopied(null); } }, [p.open]);
  useEffect(() => { if (copied === false) areaRef.current?.select(); }, [copied, report]);
  const copy = async () => {
    const text = p.onReport();
    setReport(text); setCopied(null);
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };
  if (!p.open) return null;
  return (
    <section className="card panel-full guide" ref={panelRef} {...dialogProps(true, "guide-title")}>
      <div className="panel-head">
        <h2 id="guide-title">Panduan</h2>
        <button className="chat-toggle" data-autofocus aria-label="Tutup Panduan" onClick={p.onClose}>Tutup</button>
      </div>
      <div className="guide-body">
        <div className="tour-intro">
          <div>
            <strong>Pengenalan langkah demi langkah</strong>
            <p className="hint">Fitur yang dijelaskan akan disorot dan sisanya akan ditutup oleh lapisan gelap.</p>
          </div>
          <button className="primary" onClick={p.onStartTour}>Mulai panduan interaktif</button>
        </div>
        <h3>Cara memakai</h3>
        <ol>
          <li>Masukkan kode akses dari ketua kelas.</li>
          <li>Centang izin, lalu unggah rekaman kuliah berbahasa Inggris (.mp3, .wav, .m4a, atau .mp4; dari video hanya suaranya yang dipakai), atau tekan "Rekam Langsung" untuk merekam lewat mikrofon perangkat. Isi "Istilah tambahan" bila ada istilah teknis yang jangan diterjemahkan.</li>
          <li>Tunggu transkrip dan terjemahannya, lalu periksa. Terjemahan bisa diedit dan diputar ulang dari menit mana pun. Simpan atau ekspor catatannya.</li>
          <li>Tanyakan isi materi lewat Tanya Materi, buat Poin Kunci atau Ringkasan Per Bagian, atau latihan dengan Kartu Belajar (kartu yang sering diulang muncul lebih dulu).</li>
          <li>Simpan hasilnya sebagai catatan (Markdown), file Word, atau PDF (lewat "Simpan sebagai PDF" di dialog cetak browser).</li>
        </ol>
        <h3>Batasan</h3>
        <ul>
          <li><strong>Durasi:</strong> maksimal {MAX_AUDIO_SECONDS / 60} menit per rekaman.</li>
          <li><strong>Berkas:</strong> maksimal {MAX_FILE_BYTES / 1048576} MB, format .mp3, .wav, .m4a, atau .mp4.</li>
          <li><strong>Unggahan:</strong> maksimal {MAX_UPLOADS_PER_DAY} kali per hari di setiap browser (kembali normal tengah malam WIB).</li>
          <li><strong>Kuota audio harian</strong> dipakai bersama seluruh kelas. Sisanya tampil di kartu unggah (perkiraan). Bila habis, kuota dihitung ulang tengah malam WIB; sementara itu catatan tersimpan tetap bisa dibuka. Layanan suara juga membatasi per jam.</li>
          <li><strong>Pertanyaan:</strong> maksimal {MAX_QUESTION_CHARS} karakter. AI mengingat {MAX_HISTORY_TURNS} tanya-jawab terakhir saja.</li>
          <li><strong>Jawaban AI</strong> hanya berdasarkan isi rekaman dan selalu menyebut menit sumbernya. Bila topiknya tidak dibahas, jawabannya "tidak ada di materi". AI bisa keliru, jadi periksa terjemahan dan klik menit sumbernya.</li>
          <li><strong>Kualitas rekaman:</strong> musik latar atau suara yang jauh membuat transkrip salah atau mengarang. Bagian yang tidak jelas ditandai.</li>
          <li><strong>Catatan</strong> tersimpan hanya di browser ini. Jika data browser dihapus atau berganti perangkat, catatan hilang, jadi gunakan Ekspor Catatan atau "Cadangkan semua" (lalu "Pulihkan dari file" di perangkat baru).</li>
          <li><strong>Proses terputus:</strong> bila koneksi putus di tengah, tombol "Lanjutkan dari potongan …" melanjutkan dari bagian terakhir yang berhasil, tanpa menghitung unggahan baru. Tombol ini hilang bila halaman dimuat ulang.</li>
          <li><strong>Privasi:</strong> rekaman tidak disimpan di server. Suara diproses Groq, teks diterjemahkan dan dijawab oleh Google.</li>
        </ul>
        <h3>Ada masalah?</h3>
        <p>Tekan tombol di bawah lalu kirim hasilnya ke ketua kelas atau pembuat aplikasi. Isinya hanya versi, browser, ukuran layar, dan pesan kesalahan; tidak memuat isi rekaman atau kode akses.</p>
        <button onClick={copy}>Salin info masalah</button>
        {report !== null && <textarea ref={areaRef} className="report-box" readOnly rows={9} aria-label="Info masalah" value={report} />}
        {copied === true && <p role="status" className="hint">Info disalin. Tempel di pesan ke ketua kelas atau pembuat aplikasi.</p>}
        {copied === false && <p role="status" className="hint">Tidak bisa menyalin otomatis. Tekan Ctrl+C pada kotak di atas.</p>}
      </div>
    </section>
  );
}
