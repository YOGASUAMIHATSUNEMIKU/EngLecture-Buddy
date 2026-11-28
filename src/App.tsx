import { useState } from "react";
import { AccessGate } from "./components/AccessGate";
import { ChatPanel, type ChatMessage } from "./components/ChatPanel";
import { ConfirmBar } from "./components/ConfirmBar";
import { KeyPoints } from "./components/KeyPoints";
import { TranscriptView } from "./components/TranscriptView";
import { UploadPanel } from "./components/UploadPanel";
import { ApiError, askChat, makeKeyPoints, transcribeAudio, translateSegments } from "./lib/api";
import { getDurationSeconds, validateFile } from "./lib/audio";
import { DEFAULT_GLOSSARY } from "./lib/glossary";
import { exportMarkdown, saveNote } from "./lib/storage";
import type { KeyPoint, Note, Segment } from "./lib/types";

const CODE_KEY = "englecture:code";
const readCode = () => { try { return sessionStorage.getItem(CODE_KEY); } catch { return null; } };
const writeCode = (c: string | null) => { try { c ? sessionStorage.setItem(CODE_KEY, c) : sessionStorage.removeItem(CODE_KEY); } catch { /* ignore */ } };

export default function App() {
  const [code, setCode] = useState<string | null>(readCode);
  const [gateError, setGateError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("Catatan kuliah");
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [points, setPoints] = useState<KeyPoint[]>([]);
  const [kpBusy, setKpBusy] = useState(false);
  const [kpError, setKpError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const enter = (c: string) => { writeCode(c); setCode(c); setGateError(null); };
  // A 401 sends the user back to the access-code field with the server's message.
  const onApiError = (e: unknown, setLocal: (m: string) => void) => {
    if (e instanceof ApiError && e.status === 401) { writeCode(null); setCode(null); setGateError(e.message); return; }
    setLocal(e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.");
  };

  const onFile = async (file: File) => {
    setBusy(true); setUploadError(null); setStatus("Membaca audio…");
    try {
      const err = validateFile(file, await getDurationSeconds(file));
      if (err) { setUploadError(err); return; }
      const segs = await transcribeAudio(file, code!, (d, t) => setStatus(`Memproses audio… ${d}/${t}`));
      if (!segs.some((s) => !s.unclear)) { setUploadError("Tidak ada ucapan yang bisa dikenali. Coba audio lain."); return; }
      setStatus("Menerjemahkan…");
      setSegments(await translateSegments(segs, DEFAULT_GLOSSARY, code!));
      setFileName(file.name.replace(/\.[^.]+$/, ""));
      setMessages([]); setPoints([]); setSaveMsg(null); setSaveErr(null);
    } catch (e) {
      onApiError(e, setUploadError);
    } finally {
      setBusy(false); setStatus(null);
    }
  };

  const jump = (sec: number) => {
    if (!segments) return;
    const hit = [...segments].reverse().find((s) => s.start <= sec) ?? segments[0];
    setActiveIdx(hit.idx);
    document.querySelector(`[data-seg="${hit.idx}"]`)?.scrollIntoView?.({ block: "center" });
  };

  const ask = async (q: string) => {
    setChatBusy(true); setChatError(null);
    try {
      const r = await askChat(q, segments!, code!);
      setMessages((m) => [...m, { question: q, answer: r.answer, sources: r.sources }]);
    } catch (e) { onApiError(e, setChatError); } finally { setChatBusy(false); }
  };

  const makePoints = async () => {
    setKpBusy(true); setKpError(null);
    try { setPoints(await makeKeyPoints(segments!, code!)); } catch (e) { onApiError(e, setKpError); } finally { setKpBusy(false); }
  };

  const note = (): Note => ({ id: crypto.randomUUID(), title: fileName, createdAt: new Date().toISOString(), segments: segments!, keyPoints: points });

  const confirm = () => {
    const r = saveNote(note());
    setSaveMsg(r.ok ? "Catatan tersimpan" : null);
    setSaveErr(r.ok ? null : r.reason);
  };

  const exportNote = () => {
    const url = URL.createObjectURL(new Blob([exportMarkdown(note())], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${fileName}.md` });
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!code) return <main className="app"><h1>EngLecture Buddy</h1><AccessGate error={gateError} onEnter={enter} /></main>;

  return (
    <main className="app">
      <header><h1>EngLecture Buddy</h1><p className="hint">1 Transkripsi › 2 Terjemahan › 3 Tanya Materi</p></header>
      <div className="grid">
        <UploadPanel consent={consent} onConsent={setConsent} busy={busy} status={status} error={uploadError} onFile={onFile} />
        {segments && (
          <>
            <TranscriptView
              segments={segments}
              glossary={DEFAULT_GLOSSARY}
              activeIdx={activeIdx}
              onEdit={(idx, text) => setSegments((s) => s!.map((x) => (x.idx === idx ? { ...x, idn: text } : x)))}
            />
            <div className="side">
              <ChatPanel messages={messages} busy={chatBusy} error={chatError} onAsk={ask} onJump={jump} />
              <KeyPoints points={points} busy={kpBusy} error={kpError} onMake={makePoints} onJump={jump} />
            </div>
          </>
        )}
      </div>
      {segments && (
        <ConfirmBar message={saveMsg} error={saveErr} onConfirm={confirm} onExport={exportNote} onCancel={() => { setSegments(null); setMessages([]); setPoints([]); }} />
      )}
    </main>
  );
}
