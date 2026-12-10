export function ConsentCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="consent" data-tour="consent">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Saya punya izin merekam/menggunakan audio ini. Audio dikirim ke Groq untuk diubah menjadi teks; Groq tidak menyimpan data
        permintaan secara bawaan, tetapi dapat mencatat sementara (hingga 30 hari) untuk keandalan dan pencegahan
        penyalahgunaan. Teks transkrip dikirim ke Google (Gemini, layanan gratis) untuk terjemahan dan chat; Google dapat
        menggunakan isinya untuk meningkatkan produknya dan peninjau manusia dapat membacanya. Jangan unggah materi yang
        rahasia. Aplikasi ini sendiri tidak menyimpan audio.
      </span>
    </label>
  );
}
