import { useState } from "react";

export function AccessGate({ error, onEnter }: { error: string | null; onEnter: (code: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form className="card gate" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onEnter(value.trim()); }}>
      <h2>Masuk ke kelas</h2>
      {error && <p role="alert" className="error">{error}</p>}
      <input placeholder="Kode akses kelas" value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="primary" type="submit">Masuk</button>
    </form>
  );
}
