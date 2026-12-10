import { useEffect, useMemo, useRef, useState, type RefObject } from "react";

export type TourMode = "gate" | "landing" | "results";

type TourStep = { selector: string; title: string; body: string };

type Rect = { top: number; left: number; width: number; height: number };

export function InteractiveTour(p: {
  open: boolean;
  mode: TourMode;
  onClose: () => void;
  onFullGuide: () => void;
  returnFocusRef: RefObject<HTMLElement | null>; 
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [position, setPosition] = useState({ top: 100, left: 16 });
  const nextRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(p.onClose);
  closeRef.current = p.onClose;

  const steps = useMemo<TourStep[]>(() => {
    if (p.mode === "gate") return [
      { selector: '[data-tour="access-code"]', title: "1. Masukkan kode kelas", body: "Ketik kode akses yang diberikan ketua kelas pada kolom ini." },
      { selector: '[data-tour="login-button"]', title: "2. Masuk ke aplikasi", body: "Tekan tombol Masuk. Jika kode benar, halaman unggahan akan terbuka." },
    ];
    if (p.mode === "landing") return [
      { selector: '[data-tour="consent"]', title: "1. Beri izin audio", body: "Centang kotak izin sebelum memilih rekaman kuliah." },
      { selector: '[data-tour="terms"]', title: "2. Tambahkan istilah khusus", body: "Isi bagian ini bila ada istilah teknis yang sebaiknya tidak diterjemahkan secara bebas." },
      { selector: '[data-tour="dropzone"]', title: "3. Unggah rekaman", body: "Seret berkas ke area ini, atau tekan Pilih Berkas dari Komputer." },
      { selector: '[data-tour="saved"]', title: "4. Buka catatan tersimpan", body: "Catatan yang sudah disimpan dan cadangan dapat dibuka kembali di bagian ini." },
    ];
    return [
      { selector: '[data-testid="panel-transcript"]', title: "1. Periksa transkrip", body: "Baca teks Inggris dan terjemahan Indonesia. Anda juga bisa mengedit terjemahan atau menekan menit untuk memutar audio." },
      { selector: '[data-testid="panel-chat"]', title: "2. Tanya Materi", body: "Ketik pertanyaan yang hanya terkait isi kuliah. Jawaban AI akan menyertakan sumber menit." },
      { selector: '[data-testid="panel-sections"]', title: "3. Buat ringkasan bagian", body: "Tekan Buat Ringkasan Per Bagian untuk mendapatkan ringkasan yang bisa melompat ke menit tertentu." },
      { selector: '[data-testid="panel-keypoints"]', title: "4. Buat poin kunci", body: "Tekan Buat Poin Kunci untuk mengubah materi menjadi daftar pokok pembahasan." },
      { selector: '[data-testid="panel-cards"]', title: "5. Latihan kartu belajar", body: "Buat kartu depan-belakang, tampilkan jawaban, lalu pilih Sudah paham atau Ulangi." },
      { selector: '[data-tour="save-note"]', title: "6. Simpan atau ekspor", body: "Konfirmasi untuk menyimpan catatan di browser, atau ekspor sebagai Markdown, Word, dan PDF." },
    ];
  }, [p.mode]);

  useEffect(() => {
    if (!p.open) return;
    setIndex(0);
  }, [p.open, p.mode]);

  useEffect(() => {
    if (!p.open) return;
    const update = () => {
      const step = steps[index];
      const target = step ? document.querySelector<HTMLElement>(step.selector) : null;
      if (!target) { setRect(null); return; }
      const r = target.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });

      const bubbleWidth = Math.min(360, window.innerWidth - 32);
      const bubbleHeight = 210;
      let left = r.left + r.width / 2 - bubbleWidth / 2;
      left = Math.max(16, Math.min(window.innerWidth - bubbleWidth - 16, left));
      const below = r.bottom + 16;
      const above = r.top - bubbleHeight - 16;
      const top = below + bubbleHeight <= window.innerHeight - 16 ? below : Math.max(16, above);
      setPosition({ top, left });
    };

    const step = steps[index];
    const target = step ? document.querySelector<HTMLElement>(step.selector) : null;
    if (target) {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      window.setTimeout(update, 260);
    } else {
      update();
    }

    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [p.open, index, steps]);

  useEffect(() => {
    if (!p.open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nextRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); }
      if (event.key === "ArrowRight") setIndex((i) => Math.min(i + 1, steps.length - 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      p.returnFocusRef.current?.focus();
    };
  }, [p.open, p.onClose, p.returnFocusRef, steps.length]);

  if (!p.open) return null;

  const step = steps[index];
  if (!step) return null;

  const close = () => p.onClose();
  const next = () => index === steps.length - 1 ? close() : setIndex((i) => i + 1);

  return (
    <div className="tour-layer" aria-live="polite">
      {rect && (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{ top: rect.top - 8, left: rect.left - 8, width: rect.width + 16, height: rect.height + 16 }}
        />
      )}
      <section
        className="tour-bubble"
        role="dialog"
        aria-modal="true"
        aria-label="Panduan langkah demi langkah"
        style={{ top: position.top, left: position.left }}
      >
        <div className="tour-progress">Langkah {index + 1} dari {steps.length}</div>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="tour-actions">
          <button type="button" onClick={() => p.onFullGuide()} className="tour-guide">Lihat panduan lengkap</button>
          <button type="button" onClick={close} className="tour-skip">Lewati</button>
          {index > 0 && <button type="button" onClick={() => setIndex((i) => i - 1)}>Kembali</button>}
          <button type="button" ref={nextRef} className="primary" onClick={next}>{index === steps.length - 1 ? "Selesai" : "Lanjut"}</button>
        </div>
      </section>
    </div>
  );
}
