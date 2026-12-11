import { MAX_AUDIO_SECONDS } from "../config";

export const REC_RATE = 16000;
export const MIN_RECORD_SECONDS = 2;

/** Turns audio frames at any sample rate into 16 kHz mono Int16 (linear interpolation), block by block. */
export class Resampler {
  private buf = new Float32Array(0);
  private pos = 0;
  constructor(private inRate: number, private outRate: number = REC_RATE) {}

  push(frame: Float32Array): Int16Array {
    const merged = new Float32Array(this.buf.length + frame.length);
    merged.set(this.buf); merged.set(frame, this.buf.length);
    const step = this.inRate / this.outRate;
    const out: number[] = [];
    let pos = this.pos;
    while (pos + 1 < merged.length) {
      const i = Math.floor(pos), f = pos - i;
      const s = merged[i] * (1 - f) + merged[i + 1] * f;
      out.push(Math.round(Math.max(-1, Math.min(1, s)) * 0x7fff));
      pos += step;
    }
    const drop = Math.min(Math.floor(pos), merged.length);
    this.buf = merged.slice(drop);
    this.pos = pos - drop;
    return Int16Array.from(out);
  }
}

/** WAV file (16-bit mono PCM) from Int16 blocks. The blocks are not copied together: a Blob takes them as parts. */
export function wavFromInt16(blocks: Int16Array[], sampleRate: number = REC_RATE): Blob {
  const n = blocks.reduce((a, b) => a + b.length, 0);
  const head = new ArrayBuffer(44);
  const v = new DataView(head);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  return new Blob([head, ...blocks], { type: "audio/wav" });
}

export function recordFileName(now: Date = new Date()): string {
  const p = (x: number) => String(x).padStart(2, "0");
  return `rekaman-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.wav`;
}

export class RecordError extends Error {}

export function explainMicError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (e instanceof RecordError) return e.message;
  if (name === "NotAllowedError" || name === "SecurityError") return "Izin mikrofon ditolak. Izinkan mikrofon untuk situs ini di pengaturan browser, lalu coba lagi.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Mikrofon tidak ditemukan. Sambungkan mikrofon atau unggah berkas rekaman.";
  if (name === "NotReadableError") return "Mikrofon sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
  return "Perekaman tidak bisa dimulai di browser ini. Unggah berkas rekaman sebagai gantinya.";
}

const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(4096);this.n=0}
process(i){const c=i[0]&&i[0][0];if(!c)return true;for(let k=0;k<c.length;k++){this.b[this.n++]=c[k];if(this.n===4096){this.port.postMessage(this.b.slice(0));this.n=0}}return true}}
registerProcessor("rec-tap",P);`;

export type RecState = "idle" | "recording" | "paused";

/** Records the microphone straight to 16 kHz mono PCM, so the result is a plain WAV the existing pipeline already understands. */
export class Recorder {
  state: RecState = "idle";
  level = 0;
  /** Called once when the maximum length is reached; the recording has already been stopped for the caller to collect with stop(). */
  onLimit: (() => void) | null = null;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private rs: Resampler | null = null;
  private blocks: Int16Array[] = [];
  private samples = 0;
  private limitHit = false;

  get seconds(): number { return this.samples / REC_RATE; }

  async start(): Promise<void> {
    if (this.state !== "idle") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined")
      throw new RecordError("Browser ini belum mendukung perekaman langsung. Unggah berkas rekaman sebagai gantinya.");
    if (!window.isSecureContext) throw new RecordError("Perekaman langsung hanya jalan di alamat https. Unggah berkas rekaman sebagai gantinya.");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    try {
      const ctx = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
      const src = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "rec-tap", { numberOfOutputs: 0 });
      this.rs = new Resampler(ctx.sampleRate);
      node.port.onmessage = (e: MessageEvent<Float32Array>) => this.onFrame(e.data);
      src.connect(node);
      if (ctx.state === "suspended") await ctx.resume();
      this.ctx = ctx; this.stream = stream; this.src = src; this.node = node;
      this.blocks = []; this.samples = 0; this.limitHit = false; this.level = 0;
      this.state = "recording";
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      throw e;
    }
  }

  private onFrame(frame: Float32Array): void {
    if (this.state !== "recording" || !this.rs) return;
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    this.level = Math.min(1, Math.sqrt(sum / frame.length) * 4);
    const out = this.rs.push(frame);
    const room = MAX_AUDIO_SECONDS * REC_RATE - this.samples;
    const part = out.length > room ? out.subarray(0, Math.max(0, room)) : out;
    if (part.length) { this.blocks.push(part.slice()); this.samples += part.length; }
    if (this.samples >= MAX_AUDIO_SECONDS * REC_RATE && !this.limitHit) {
      this.limitHit = true;
      this.state = "paused";
      this.onLimit?.();
    }
  }

  pause(): void { if (this.state === "recording") { this.state = "paused"; this.level = 0; } }
  resume(): void { if (this.state === "paused" && !this.limitHit) this.state = "recording"; }

  private release(): void {
    this.node?.port && (this.node.port.onmessage = null);
    try { this.src?.disconnect(); this.node?.disconnect(); } catch { /* already gone */ }
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.ctx?.close().catch(() => {});
    this.ctx = null; this.stream = null; this.node = null; this.src = null; this.rs = null;
    this.state = "idle"; this.level = 0;
  }

  /** Stops and returns the WAV, or throws RecordError when it is too short. */
  stop(): File {
    const seconds = this.seconds;
    const blocks = this.blocks;
    this.release();
    this.blocks = []; this.samples = 0;
    if (seconds < MIN_RECORD_SECONDS) throw new RecordError("Rekaman terlalu pendek. Rekam minimal beberapa detik.");
    return new File([wavFromInt16(blocks)], recordFileName(), { type: "audio/wav" });
  }

  cancel(): void { this.release(); this.blocks = []; this.samples = 0; }
}
