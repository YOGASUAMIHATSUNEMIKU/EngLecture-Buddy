import { useState } from "react";
import { AccessGate } from "./components/AccessGate";
import { ChatPanel, type ChatMessage } from "./components/ChatPanel";
import { ConfirmBar } from "./components/ConfirmBar";
import { KeyPoints } from "./components/KeyPoints";
import { TranscriptView } from "./components/TranscriptView";
import { SavedNotes } from "./components/SavedNotes";
import { UploadPanel } from "./components/UploadPanel";
import { ApiError, askChat, makeKeyPoints, transcribeAudio, translateSegments } from "./lib/api";
import { getDurationSeconds, validateFile } from "./lib/audio";
import { allTerms, loadExtraTerms, parseTerms, saveExtraTerms } from "./lib/glossary";
import { canUpload, recordUpload } from "./lib/limits";
import { deleteNote, exportMarkdown, listNotes, saveNote } from "./lib/storage";
import type { KeyPoint, Note, Segment } from "./lib/types";

const store = (): Storage | null => { try { return localStorage; } catch { return null; } };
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
  const [extraText, setExtraText] = useState(() => loadExtraTerms(store()).join(", "));
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [notes, setNotes] = useState(() => listNotes());
  const terms = allTerms(parseTerms(extraText));
  const onExtra = (t: string) => { setExtraText(t); saveExtraTerms(parseTerms(t), store()); };

  const enter = (c: string) => { writeCode(c); setCode(c); setGateError(null); };
  // A 401 sends the user back to the access-code field with the server's message.
  const onApiError = (e: unknown, setLocal: (m: string) => void) => {
    if (e instanceof ApiError && e.status === 401) { writeCode(null); setCode(null); setGateError(e.message); return; }
    setLocal(e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.");
  };

  const translate = async (segs: Segment[]) => {
    setBusy(true); setTranslateError(null); setStatus("Menerjemahkan…");
    try {
      await translateSegments(segs, terms, code!, (d, t, current) => { setStatus(`Menerjemahkan… ${d}/${t}`); setSegments(current); });
    } catch (e) {
      onApiError(e, setTranslateError);
    } finally {
      setBusy(false); setStatus(null);
    }
  };

  const onFile = async (file: File) => {
    if (!canUpload(store())) { setUploadError("Batas unggah harian di browser ini sudah tercapai. Coba lagi besok."); return; }
    setBusy(true); setUploadError(null); setStatus("Membaca audio…");
    let segs: Segment[] | null = null;
    try {
      const err = validateFile(file, await getDurationSeconds(file));
      if (err) { setUploadError(err); return; }
      recordUpload(store());
      segs = await transcribeAudio(file, code!, (d, t) => setStatus(`Memproses audio… ${d}/${t}`), undefined, terms);
      if (!segs.some((s) => !s.unclear)) { setUploadError("Tidak ada ucapan yang bisa dikenali. Coba audio lain."); segs = null; return; }
      setFileName(file.name.replace(/\.[^.]+$/, ""));
      setMessages([]); setPoints([]); setSaveMsg(null); setSaveErr(null); setTranslateError(null);
      setSegments(segs); // keep the paid-for English transcript even if translation fails below
    } catch (e) {
      onApiError(e, setUploadError);
      segs = null;
    } finally {
      setBusy(false); setStatus(null);
    }
    if (segs) await translate(segs);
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
    setNotes(listNotes());
  };

  const download = (n: Note) => {
    const url = URL.createObjectURL(new Blob([exportMarkdown(n)], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${n.title}.md` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const openNote = (n: Note) => {
    setSegments(n.segments); setPoints(n.keyPoints); setFileName(n.title);
    setMessages([]); setSaveMsg(null); setSaveErr(null); setTranslateError(null); setActiveIdx(null);
  };

  if (!code) return <main className="app"><h1>EngLecture Buddy</h1><AccessGate error={gateError} onEnter={enter} /></main>;

  return (
    <main className="app">
      <header><h1>EngLecture Buddy</h1><p className="hint">1 Transkripsi › 2 Terjemahan › 3 Tanya Materi</p></header>
      {translateError && (
        <div className="card" role="alert">
          <span className="error">{translateError}</span>{" "}
          <button disabled={busy} onClick={() => translate(segments!)}>Coba terjemahkan lagi</button>
        </div>
      )}
      <div className="grid">
        <div className="side">
          <UploadPanel consent={consent} onConsent={setConsent} busy={busy} status={status} error={uploadError} onFile={onFile} extraTerms={extraText} onExtraTerms={onExtra} />
          <SavedNotes notes={notes} onOpen={openNote} onExport={download} onDelete={(id) => { deleteNote(id); setNotes(listNotes()); }} />
        </div>
        {segments && (
          <>
            <TranscriptView
              segments={segments}
              glossary={terms}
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
        <ConfirmBar message={saveMsg} error={saveErr} onConfirm={confirm} onExport={() => download(note())} onCancel={() => { setSegments(null); setMessages([]); setPoints([]); }} />
      )}
    </main>
  );
}
