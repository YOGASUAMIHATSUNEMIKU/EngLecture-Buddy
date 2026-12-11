export function TipsCard() {
  return (
    <section className="card tips" data-tour="tips" data-testid="tips">
      <h2>Tips Rekaman</h2>
      <ul>
        <li>Dekatkan perekam ke dosen supaya suaranya jelas.</li>
        <li>Pakai rekaman <strong>tanpa musik latar</strong>; musik membuat transkrip bisa mengarang kalimat.</li>
        <li>Merekam langsung dari browser? Taruh perangkat dekat dosen, biarkan tab terbuka dan layar menyala.</li>
        <li>Isi "Istilah tambahan" agar istilah teknis tidak diterjemahkan.</li>
      </ul>
      <p className="hint">Suara diproses Groq dan teks oleh Google. Rekaman tidak disimpan di server.</p>
    </section>
  );
}
