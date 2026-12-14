import { useEffect, useMemo, useRef, useState } from "react";
import { AudioPlayer, type SeekRequest } from "./components/AudioPlayer";
import { AccessGate } from "./components/AccessGate";
import { ChatPanel, type ChatMessage } from "./components/ChatPanel";
import { ConfirmBar } from "./components/ConfirmBar";
import { GuideDialog } from "./components/GuideDialog";
import { WelcomeDialog } from "./components/WelcomeDialog";
import { TourOverlay, type TourStep } from "./components/TourOverlay";
import type { BackupMessage } from "./components/SavedNotes";
import { CardsPanel } from "./components/CardsPanel";
import { KeyPoints } from "./components/KeyPoints";
import { SectionsPanel } from "./components/SectionsPanel";
import { TranscriptView } from "./components/TranscriptView";
import { SavedNotes } from "./components/SavedNotes";
import { UploadPanel } from "./components/UploadPanel";
import { ApiError, askChat, checkCode, getQuota, makeCards, makeKeyPoints, makeSections, transcribeAudio, translateSegments, type TranscribeState } from "./lib/api";
import { MAX_HISTORY_TURNS, NOT_IN_MATERIAL } from "./config";
import { getDurationSeconds, validateFile } from "./lib/audio";
import { allTerms, loadExtraTerms, parseTerms, saveExtraTerms } from "./lib/glossary";
import { cardMisses, sanitizeCards, withMisses } from "./lib/cards";
import { downloadWord, printPdf } from "./lib/exportDoc";
import { APP_BUILD, buildReport } from "./lib/report";
import { useTheme } from "./lib/useTheme";
import { canUpload, recordUpload, resetHint } from "./lib/limits";
import { isFirstVisit, markTourSeen } from "./lib/firstRun";
import { formatMinute } from "./lib/format";
import { ProcessCard } from "./components/ProcessCard";
import { TipsCard } from "./components/TipsCard";
import { Header } from "./components/Header";
import { activeSegmentIdx, currentStep, quotaBlock, type Phase } from "./lib/ui";
import { BACKUP_MAX_BYTES, backupFileName, buildBackup, deleteNote, exportMarkdown, listNotes, parseBackup, restoreNotes, saveCardMisses, saveNote } from "./lib/storage";
import type { Card, KeyPoint, Note, Quota, Section, Segment } from "./lib/types";

const store = (): Storage | null => { try { return localStorage; } catch { return null; } };
const CODE_KEY = "englecture:code";
const readCode = () => { try { return sessionStorage.getItem(CODE_KEY); } catch { return null; } };
const writeCode = (c: string | null) => { try { c ? sessionStorage.setItem(CODE_KEY, c) : sessionStorage.removeItem(CODE_KEY); } catch { /* ignore */ } };

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [code, setCode] = useState<string | null>(readCode);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateBusy, setGateBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const guideReturn = useRef<HTMLElement | null>(null);
  const quotaFor = useRef<string | null>(null); // code whose quota was already read while entering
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
  const [cards, setCards] = useState<Card[] | null>(null);
  const [cardsBusy, setCardsBusy] = useState(false);
  const cardsGen = useRef(0); // bumped whenever the lecture changes, so a late card response is ignored
  const missesRef = useRef<number[]>([]); // "Ulangi" counts of the cards on screen, written into the note when it is saved
  const openId = useRef<string | null>(null); // id of the saved note these cards belong to (counts are kept up to date there)
  const [cardsError, setCardsError] = useState<string | null>(null);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [secBusy, setSecBusy] = useState(false);
  const [secError, setSecError] = useState<string | null>(null);
  const secGen = useRef(0); // bumped whenever the lecture changes, so a late summary is ignored
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [extraText, setExtraText] = useState(() => loadExtraTerms(store()).join(", "));
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [notes, setNotes] = useState(() => listNotes());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; duration: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  // Closing or refreshing the tab while audio is being processed throws the work away, so let the browser ask first.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [seekTo, setSeekTo] = useState<SeekRequest | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  // Swap (or clear) the local playback URL, always releasing the previous blob.
  const swapAudio = (next: string | null) => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = next; setAudioUrl(next); setSeekTo(null);
  };
  // A file released outside the dropzone must not make the browser open it and drop the session.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener("dragover", stop); window.addEventListener("drop", stop);
    return () => { window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop); };
  }, []);
  useEffect(() => () => { if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current); }, []);
  // Approximate class-wide quota; unknown (null) hides the indicator and never blocks anything.
  const refreshQuota = async () => { if (code) setQuota(await getQuota(code)); };
  useEffect(() => {
    if (!code) { setQuota(null); quotaFor.current = null; return; }
    if (quotaFor.current === code) return; // entering already read it: one request per login
    let live = true;
    getQuota(code).then((q) => { if (live) setQuota(q); });
    return () => { live = false; };
  }, [code]);
  const terms = allTerms(parseTerms(extraText));
  const onExtra = (t: string) => { setExtraText(t); saveExtraTerms(parseTerms(t), store()); };

  // The code is checked on entry. Only a clear "wrong" stops the user; anything unclear lets them in.
  const enter = async (c: string) => {
    if (gateBusy) return;
    setGateBusy(true); setGateError(null);
    let check: Awaited<ReturnType<typeof checkCode>> = { status: "unknown", quota: null };
    try { check = await checkCode(c); } finally { setGateBusy(false); }
    if (check.status === "wrong") { setGateError("Kode akses salah. Periksa lagi kode dari ketua kelas."); return; }
    quotaFor.current = c; setQuota(check.quota);
    writeCode(c); setCode(c);
    // Someone who has never seen the guide is offered it as soon as the class opens (never forced); it is remembered, so the offer comes only once.
    if (isFirstVisit(store())) { markTourSeen(store()); setWelcomeOpen(true); }
  };
  // A 401 sends the user back to the access-code field with the server's message.
  const onApiError = (e: unknown, setLocal: (m: string) => void) => {
    if (e instanceof ApiError && e.status === 401) { writeCode(null); setCode(null); setGateError(e.message); return; }
    setLocal(e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.");
  };

  const translate = async (segs: Segment[]) => {
    setBusy(true); setTranslateError(null); setStatus("Menerjemahkan…"); setPhase("translate"); setProgress(null);
    try {
      await translateSegments(segs, terms, code!, (d, t, current) => { setProgress({ done: d, total: t }); setStatus(`Menerjemahkan… ${d}/${t}`); setSegments(current); });
    } catch (e) {
      onApiError(e, setTranslateError);
    } finally {
      setBusy(false); setStatus(null); setPhase("idle");
    }
  };

  // Chunks already transcribed stay here, so a failure in the middle can continue instead of starting over.
  const resumeRef = useRef<{ file: File; state: TranscribeState } | null>(null);
  const [resumeInfo, setResumeInfo] = useState<{ done: number; total: number } | null>(null);
  const forgetResume = () => { resumeRef.current = null; setResumeInfo(null); };

  const run = async (file: File, state: TranscribeState, resumed: boolean) => {
    if (!resumed && !canUpload(store())) { setUploadError(`Batas unggah harian di browser ini sudah tercapai. Dihitung ulang pukul 00.00 WIB (${resetHint()}). Sementara itu, buka catatan tersimpan.`); return; }
    setBusy(true); setUploadError(null); setResumeInfo(null); setStatus("Membaca audio…"); setPhase("read"); setProgress(null);
    let segs: Segment[] | null = null;
    try {
      if (!resumed) {
        const dur = await getDurationSeconds(file);
        const err = validateFile(file, dur);
        if (err) { setUploadError(err); return; }
        // The quota on screen may be stale (another tab, a new day): confirm with the server before refusing.
        let blocked = quotaBlock(quota, dur);
        if (blocked) { const fresh = await getQuota(code!); setQuota(fresh); blocked = quotaBlock(fresh, dur); }
        if (blocked) { setUploadError(blocked); return; }
        setFileInfo({ name: file.name, size: file.size, duration: dur });
      }
      segs = await transcribeAudio(file, code!, (d, t) => { setPhase("transcribe"); setProgress({ done: d, total: t }); setStatus(`Memproses audio… ${d}/${t}`); }, undefined, terms, state);
      resumeRef.current = null;
      recordUpload(store()); // only a finished transcription uses up one of today's uploads; a failure or a refresh does not
      if (!segs.some((s) => !s.unclear)) { setUploadError("Tidak ada ucapan yang bisa dikenali. Coba audio lain."); segs = null; return; }
      setFileName(file.name.replace(/\.[^.]+$/, ""));
      setMessages([]); setPoints([]); resetCards(); resetSections(); setSaveMsg(null); setSaveErr(null); setTranslateError(null);
      swapAudio(URL.createObjectURL(file));
      setSegments(segs); // keep the paid-for English transcript even if translation fails below
    } catch (e) {
      onApiError(e, setUploadError);
      segs = null;
      if (state.total > 0 && state.done < state.total) { resumeRef.current = { file, state }; setResumeInfo({ done: state.done, total: state.total }); }
    } finally {
      setBusy(false); setStatus(null); setPhase("idle");
      void refreshQuota();
    }
    if (segs) await translate(segs);
  };

  const onFile = (file: File) => { forgetResume(); return run(file, { raw: [], done: 0, total: 0 }, false); };
  const resume = () => { const r = resumeRef.current; if (r && consent) void run(r.file, r.state, true); }; // never sends audio without the consent tick

  const [backupMsg, setBackupMsg] = useState<BackupMessage | null>(null);
  const backup = () => {
    const url = URL.createObjectURL(new Blob([buildBackup(listNotes())], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: backupFileName() });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg({ text: "Cadangan diunduh. Simpan berkasnya di tempat aman.", error: false });
  };
  const restore = async (file: File) => {
    if (file.size > BACKUP_MAX_BYTES) { setBackupMsg({ text: "Berkas terlalu besar untuk berkas cadangan (maksimal 20 MB).", error: true }); return; }
    let text: string;
    try { text = await file.text(); } catch { setBackupMsg({ text: "Berkas tidak bisa dibaca.", error: true }); return; }
    const parsed = parseBackup(text);
    if (!parsed.ok) { setBackupMsg({ text: parsed.reason, error: true }); return; }
    const done = restoreNotes(parsed.notes);
    if (!done.ok) { setBackupMsg({ text: done.reason, error: true }); return; }
    setNotes(listNotes());
    setBackupMsg({ text: `Memulihkan ${done.added} catatan${done.skipped ? ` (${done.skipped} sudah ada dilewati)` : ""}${parsed.dropped ? `. ${parsed.dropped} catatan rusak dibuang` : ""}.`, error: false });
  };

  const jump = (sec: number) => {
    if (!segments) return;
    const hit = [...segments].reverse().find((s) => s.start <= sec) ?? segments[0];
    setActiveIdx(hit.idx);
    document.querySelector(`[data-seg="${hit.idx}"]`)?.scrollIntoView?.({ block: "center" });
    if (audioUrlRef.current) setSeekTo((k) => ({ sec, nonce: (k?.nonce ?? 0) + 1 }));
  };

  const ask = async (q: string) => {
    setChatBusy(true); setChatError(null);
    try {
      // The last few real answers give a follow-up ("benarkah?") its context; "tidak ada di materi" answers carry none.
      const history = messages.filter((m) => m.answer !== NOT_IN_MATERIAL).slice(-MAX_HISTORY_TURNS).map((m) => ({ question: m.question, answer: m.answer }));
      const r = await askChat(q, segments!, code!, history);
      setMessages((m) => [...m, { question: q, answer: r.answer, sources: r.sources }]);
    } catch (e) { onApiError(e, setChatError); } finally { setChatBusy(false); }
  };

  const makePoints = async () => {
    setKpBusy(true); setKpError(null);
    try { setPoints(await makeKeyPoints(segments!, code!)); } catch (e) { onApiError(e, setKpError); } finally { setKpBusy(false); }
  };

  // Forget the cards of the current lecture and ignore any card request still in flight.
  const resetCards = (next: Card[] | null = null) => { cardsGen.current++; missesRef.current = cardMisses(next); openId.current = null; setCards(next); setCardsError(null); setCardsBusy(false); };
  const resetSections = () => { secGen.current++; setSections(null); setSecError(null); setSecBusy(false); };
  const makeSectionsFor = async () => {
    const gen = secGen.current;
    setSecBusy(true); setSecError(null);
    try {
      const made = await makeSections(segments!, code!);
      if (gen === secGen.current) setSections(made);
    } catch (e) {
      if (gen === secGen.current) onApiError(e, setSecError);
    } finally {
      if (gen === secGen.current) setSecBusy(false);
    }
  };
  const makeCardsFor = async () => {
    const gen = cardsGen.current;
    setCardsBusy(true); setCardsError(null);
    try {
      const made = await makeCards(segments!, code!);
      if (gen === cardsGen.current) { missesRef.current = []; openId.current = null; setCards(made); } // new cards: old counts and the old note no longer fit
    } catch (e) {
      if (gen === cardsGen.current) onApiError(e, setCardsError);
    } finally {
      if (gen === cardsGen.current) setCardsBusy(false);
    }
  };

  const note = (): Note => ({ id: crypto.randomUUID(), title: fileName, createdAt: new Date().toISOString(), segments: segments!, keyPoints: points, ...(cards?.length ? { cards: withMisses(cards, missesRef.current) } : {}) });

  const onMisses = (m: number[]) => { missesRef.current = m; if (openId.current) { saveCardMisses(openId.current, m); setNotes(listNotes()); } }; // the list on screen must see the new counts too

  const confirm = () => {
    const n = note();
    const r = saveNote(n);
    if (r.ok) openId.current = n.id;
    setSaveMsg(r.ok ? "Catatan tersimpan" : null);
    setSaveErr(r.ok ? null : r.reason);
    setNotes(listNotes());
  };

  // Section summaries are not stored in notes: only the lecture on screen can bring them along.
  const download = (n: Note, secs?: Section[] | null) => {
    const url = URL.createObjectURL(new Blob([exportMarkdown(n, secs)], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${n.title}.md` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const openNote = (n: Note) => {
    forgetResume(); setUploadError(null);
    setSegments(n.segments); setPoints(n.keyPoints); resetCards(sanitizeCards(n.cards)); openId.current = n.id; resetSections(); setFileName(n.title);
    setMessages([]); setSaveMsg(null); setSaveErr(null); setTranslateError(null); setActiveIdx(null);
    swapAudio(null);
  };

  const openGuide = () => { guideReturn.current = document.activeElement as HTMLElement | null; setGuideOpen(false); setTourOpen(true); };
  const startTour = () => { guideReturn.current = document.activeElement as HTMLElement | null; setGuideOpen(false); setTourOpen(true); };
  const openFullGuide = () => { guideReturn.current = document.activeElement as HTMLElement | null; setTourOpen(false); setGuideOpen(true); };
  const reportText = () => buildReport({ version: APP_BUILD, now: new Date(), userAgent: navigator.userAgent, width: window.innerWidth, height: window.innerHeight, phase, errors: [gateError, uploadError, translateError, chatError, kpError, cardsError, secError], quota });
  const tourSteps = useMemo<TourStep[]>(() => {
    if (!code) return [
      { target: "[data-tour='access-code']", title: "Masukkan kode akses", text: "Ketikan kode kelas yang diberikan ketua atau dosen pada kolom ini." },
      { target: "[data-tour='login-button']", title: "Masuk ke aplikasi", text: "Tekan Masuk. Setelah kode diterima, layar unggahan akan terbuka." },
      { target: ".gate-screen [data-tour='access-guide']", title: "Panduan tetap bisa dibuka", text: "Tombol ini berisi batasan dan penjelasan lengkap kapan pun Anda membutuhkannya." },
    ];
    if (!segments) return [
      { target: "[data-tour='consent']", title: "Berikan izin", text: "Centang bahwa Anda memiliki izin untuk merekam dan mengunggah rekaman kuliah." },
      { target: "[data-tour='extra-terms']", title: "Isi istilah tambahan", text: "Tambahkan istilah teknis yang tidak boleh diterjemahkan secara berlebihan, dipisahkan dengan koma." },
      { target: "[data-tour='quota']", title: "Periksa kuota kelas", text: "Lihat perkiraan sisa kuota audio harian. Indikator ini tidak menggantikan batas layanan asli." },
      { target: "[data-tour='dropzone']", title: "Unggah rekaman", text: "Seret berkas audio ke kotak ini atau tekan Pilih Berkas. Gunakan MP3, WAV, M4A, atau MP4." },
      { target: "[data-tour='tips']", title: "Ikuti tips rekaman", text: "Suara yang jelas dan tanpa musik latar membuat transkrip lebih akurat." },
      { target: "[data-tour='saved']", title: "Buka catatan lama", text: "Catatan yang pernah disimpan di browser ini dapat dibuka kembali tanpa mengunggah audio lagi." },
    ];
    return [
      { target: "[data-testid='panel-transcript']", title: "Periksa dua bahasa", text: "Di sini Anda membaca teks Inggris dan terjemahan Indonesia, mencari istilah, mengedit terjemahan, dan melompat ke menit audio." },
      { target: "[data-testid='panel-chat']", title: "Tanya materi", text: "Ajukan pertanyaan tentang rekaman. Jawaban mengikuti materi dan menampilkan sumber menit." },
      { target: "[data-testid='panel-sections']", title: "Buat ringkasan bagian", text: "Tekan tombol ini untuk membagi materi menjadi ringkasan pendek per bagian." },
      { target: "[data-testid='panel-keypoints']", title: "Ambil poin kunci", text: "Gunakan Poin Kunci untuk melihat inti materi beserta tombol lompat ke audio." },
      { target: "[data-testid='panel-cards']", title: "Latih dengan kartu", text: "Buat kartu belajar, tampilkan jawaban, lalu tandai Sudah paham atau Ulangi." },
      { target: ".confirm", title: "Simpan hasil", text: "Jika hasil sudah sesuai, konfirmasi untuk menyimpan catatan atau ekspor sebagai Markdown, Word, atau PDF." },
    ];
  }, [code, segments]);
  const guide = <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} onStartTour={startTour} returnFocusRef={guideReturn} onReport={reportText} />;
  const welcome = <WelcomeDialog open={welcomeOpen} onSkip={() => setWelcomeOpen(false)} onStart={() => { setWelcomeOpen(false); setTourOpen(true); }} />;
  const tour = <TourOverlay open={tourOpen} steps={tourSteps} onClose={() => setTourOpen(false)} onFullGuide={openFullGuide} />;

  if (!code) return <><AccessGate error={gateError} busy={gateBusy} onEnter={enter} onGuide={openFullGuide} theme={theme} onTheme={toggleTheme} />{guide}{tour}</>;

  return (
    <main className="app">
      <Header step={currentStep(phase, segments)} onGuide={openGuide} theme={theme} onTheme={toggleTheme} />
      {translateError && (
        <div className="card" role="alert">
          <span className="error">{translateError}</span>{" "}
          <button disabled={busy} onClick={() => translate(segments!)}>Coba terjemahkan lagi</button>
        </div>
      )}
      {segments && (
        <section className="card session" data-testid="session-card">
          <div>
            <h2>{fileName}</h2>
            <p className="hint">Durasi {formatMinute(segments.length ? segments[segments.length - 1].end : 0)} · {segments.length} segmen</p>
          </div>
          <div className="session-actions">
            <button onClick={() => download(note(), sections)}>Ekspor Catatan</button>
            <button onClick={() => downloadWord(note(), sections)}>Simpan sebagai Word</button>
            <button onClick={() => printPdf(note(), sections)}>Simpan sebagai PDF</button>
          </div>
        </section>
      )}
      <div className={segments ? "grid" : "grid landing"}>
        <div className="side">
          {segments && (audioUrl
            ? <AudioPlayer key={audioUrl} src={audioUrl} seekTo={seekTo} onTime={(sec) => setActiveIdx(activeSegmentIdx(segments, sec))} />
            : <section className="card player-note"><p className="hint">Audio tidak tersimpan; hanya teks.</p></section>)}
          <UploadPanel consent={consent} onConsent={setConsent} busy={busy} status={null} error={uploadError} onFile={onFile} onError={setUploadError} file={fileInfo} extraTerms={extraText} onExtraTerms={onExtra} quota={quota} resume={resumeInfo} onResume={resume} />
          {busy && <ProcessCard phase={phase} progress={progress} status={status} />}
          {segments && <SavedNotes notes={notes} onOpen={openNote} onExport={(n) => download(n)} onDelete={(id) => { deleteNote(id); setNotes(listNotes()); }} onBackup={backup} onRestore={restore} message={backupMsg} />}
        </div>
        {!segments && (
          <div className="side">
            <TipsCard />
            <SavedNotes notes={notes} onOpen={openNote} onExport={(n) => download(n)} onDelete={(id) => { deleteNote(id); setNotes(listNotes()); }} onBackup={backup} onRestore={restore} message={backupMsg} />
          </div>
        )}
        {segments && (
          <>
            <TranscriptView
              segments={segments}
              hasAudio={audioUrl !== null}
              glossary={terms}
              activeIdx={activeIdx}
              onSeek={jump}
              onEdit={(idx, text) => setSegments((s) => s!.map((x) => (x.idx === idx ? { ...x, idn: text } : x)))}
            />
            <div className="side">
              <ChatPanel messages={messages} busy={chatBusy} error={chatError} onAsk={ask} onJump={jump} />
              <SectionsPanel sections={sections} busy={secBusy} error={secError} onMake={makeSectionsFor} onJump={jump} />
              <KeyPoints points={points} busy={kpBusy} error={kpError} onMake={makePoints} onJump={jump} />
              <CardsPanel cards={cards} busy={cardsBusy} error={cardsError} onMake={makeCardsFor} onJump={jump} onMisses={onMisses} />
            </div>
          </>
        )}
      </div>
      {segments && (
        <ConfirmBar message={saveMsg} error={saveErr} onConfirm={confirm} onExport={() => download(note(), sections)} onCancel={() => { forgetResume(); setSegments(null); setMessages([]); setPoints([]); resetCards(); resetSections(); swapAudio(null); }} />
      )}
      <footer className="footer hint">Suara diproses Groq, teks oleh Google. Rekaman tidak disimpan di server.</footer>
      {guide}
      {tour}
      {welcome}
    </main>
  );
}
