import { useEffect, useRef, useState } from "react";
import { formatMinute } from "../lib/format";

const RATES = [0.75, 1, 1.25, 1.5];
const rateLabel = (r: number) => `${String(r).replace(".", ",")}x`;

export type SeekRequest = { sec: number; nonce: number };

export function AudioPlayer(p: { src: string; seekTo: SeekRequest | null; onTime: (sec: number) => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => { if (ref.current) ref.current.playbackRate = rate; }, [rate]);

  useEffect(() => {
    const a = ref.current;
    if (!a || !p.seekTo) return;
    // A minute beyond the audio's length cannot be played; leave playback where it is.
    if (Number.isFinite(a.duration) && p.seekTo.sec > a.duration) return;
    a.currentTime = p.seekTo.sec;
    a.play().catch(() => { /* autoplay refused: the user can press Putar */ });
  }, [p.seekTo?.nonce]);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  };
  const skip = (d: number) => {
    const a = ref.current;
    if (a) a.currentTime = Math.max(0, Math.min(Number.isFinite(a.duration) ? a.duration : Infinity, a.currentTime + d));
  };

  return (
    <section className="card player" data-testid="panel-player">
      <h2>Pemutar</h2>
      <audio
        ref={ref}
        data-testid="audio"
        src={p.src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => { setTime(e.currentTarget.currentTime); if (!e.currentTarget.paused) p.onTime(e.currentTarget.currentTime); }}
      />
      <div className="player-time">
        <span>{formatMinute(time)}</span>
        <span>{formatMinute(Number.isFinite(duration) ? duration : 0)}</span>
      </div>
      <input
        type="range"
        aria-label="Posisi audio"
        min={0}
        max={Number.isFinite(duration) && duration > 0 ? duration : 0}
        step={0.1}
        value={Math.min(time, Number.isFinite(duration) ? duration : 0)}
        onChange={(e) => { if (ref.current) ref.current.currentTime = Number(e.target.value); }}
      />
      <div className="player-controls">
        <button aria-label="Mundur 10 detik" onClick={() => skip(-10)}>−10</button>
        <button className="primary" aria-label={playing ? "Jeda" : "Putar"} onClick={toggle}>{playing ? "Jeda" : "Putar"}</button>
        <button aria-label="Maju 10 detik" onClick={() => skip(10)}>+10</button>
      </div>
      <div className="player-rates" role="group" aria-label="Kecepatan">
        {RATES.map((r) => (
          <button key={r} aria-pressed={rate === r} className={rate === r ? "chip active" : "chip"} onClick={() => setRate(r)}>{rateLabel(r)}</button>
        ))}
      </div>
    </section>
  );
}
