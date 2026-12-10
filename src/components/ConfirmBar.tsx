export function ConfirmBar(p: { message: string | null; error: string | null; onConfirm: () => void; onCancel: () => void; onExport: () => void }) {
  return (
    <footer className="confirm" data-tour="save-note">
      {p.message && <span role="status">{p.message}</span>}
      {p.error && <span role="alert" className="error">{p.error}</span>}
      <button onClick={p.onExport}>Ekspor</button>
      <button onClick={p.onCancel}>Batal</button>
      <button className="primary" onClick={p.onConfirm}>Konfirmasi dan Simpan Catatan</button>
    </footer>
  );
}
