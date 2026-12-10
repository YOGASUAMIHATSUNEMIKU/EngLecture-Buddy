// Dikurangi dari 3600 sampai uji spike (docs/spike-results.md) membuktikan 60 menit layak di HP kelas menengah.
export const MAX_AUDIO_SECONDS = 1800;
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const CHUNK_SECONDS = 300;
export const MAX_CHUNK_SECONDS = 600; // batas server per potongan (CHUNK_SECONDS + kelonggaran)
export const MAX_CHUNK_BYTES = 12 * 1024 * 1024; // 300 dtk WAV 16 kHz mono ≈ 9,6 MB
export const NO_SPEECH_THRESHOLD = 0.6;
export const LOGPROB_THRESHOLD = -1.0;
export const UNCLEAR_LABEL = "[audio tidak jelas]";
export const NOT_IN_MATERIAL = "tidak ada di materi";
export const TRANSLATE_BATCH = 40;
export const SNAP_SECONDS = 2;
export const MAX_SEGMENTS = 3000;
export const MAX_SENTENCE_CHARS = 1000;
export const MAX_QUESTION_CHARS = 500;
export const MAX_HISTORY_TURNS = 3;
export const MAX_HISTORY_ANSWER_CHARS = 800;
export const MAX_UPLOADS_PER_DAY = 3; // per browser, per hari Asia/Jakarta (spec 6b); hanya pelindung ringan

// Ready-made questions shown while the chat is empty (each goes through the normal ask path).
export const SUGGESTED_QUESTIONS = [
  "Rangkum materi ini",
  "Apa saja istilah pentingnya?",
  "Jelaskan inti materi dengan bahasa sederhana",
  "Apa kesimpulan utamanya?",
];
