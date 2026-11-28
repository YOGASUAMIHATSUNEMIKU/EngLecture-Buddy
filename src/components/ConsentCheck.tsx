export function ConsentCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="consent">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Saya punya izin merekam/menggunakan audio ini. Audio diproses oleh layanan pihak ketiga (Groq untuk transkripsi, Google
        untuk terjemahan dan chat). Aplikasi ini tidak menyimpan audio.
      </span>
    </label>
  );
}
