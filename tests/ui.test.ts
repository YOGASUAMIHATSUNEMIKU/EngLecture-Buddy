import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { buildApp } from "../build.mjs";
import { encodeWav } from "../src/lib/audio";

let server: http.Server, base: string, browser: Browser;
const DIST = path.resolve("dist");

before(async () => {
  await buildApp();
  server = http.createServer((req, res) => {
    const p = req.url === "/" ? "/index.html" : req.url!.split("?")[0];
    const f = path.join(DIST, p);
    if (!existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader("content-type", f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : "text/html");
    res.end(readFileSync(f));
  }).listen(0);
  base = `http://127.0.0.1:${(server.address() as any).port}`;
  browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
});
after(async () => { await browser?.close(); server?.close(); });

const wavBuffer = async () => Buffer.from(await encodeWav(new Float32Array(16000 * 3), 16000).arrayBuffer());
const j = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

type Mocks = { transcribe?: () => any; chat?: (q: string) => any; translate?: (n: number, body: any) => any; quota?: () => any; cards?: () => any; sections?: () => any };
// A brand-new browser is taken to the interactive guide on entering; every test except the first-visit ones plays a returning user.
async function open(opts: { width?: number; colorScheme?: "dark" | "light"; firstVisit?: boolean } & Mocks = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: opts.width ?? 1280, height: 900 }, ...(opts.colorScheme ? { colorScheme: opts.colorScheme } : {}) });
  page.setDefaultTimeout(8000);
  if (!opts.firstVisit) await page.addInitScript(() => { try { localStorage.setItem("englecture:tour-seen", "1"); } catch { /* ignore */ } });
  await page.route("**/api/transcribe", (r) =>
    r.fulfill(opts.transcribe?.() ?? j({ segments: [
      { start: 1, end: 3, text: "Um, hello class.", noSpeechProb: 0.01, avgLogprob: -0.2 },
      { start: 135, end: 140, text: "An array is fixed.", noSpeechProb: 0.01, avgLogprob: -0.2 },
    ] })));
  let translateCalls = 0;
  await page.route("**/api/transcribe", (r) => { (page as any).__transcribeCalls = ((page as any).__transcribeCalls ?? 0) + 1; r.fallback(); });
  await page.route("**/api/translate", (r) => {
    const body = JSON.parse(r.request().postData()!);
    const custom = opts.translate?.(++translateCalls, body);
    if (custom) return r.fulfill(custom);
    r.fulfill(j({ translations: body.segments.map((s: any) => ({ idx: s.idx, idn: `ID:${s.en}` })) }));
  });
  await page.route("**/api/chat", (r) => {
    const { question } = JSON.parse(r.request().postData()!);
    r.fulfill(opts.chat?.(question) ?? (question.includes("array")
      ? j({ answer: "Array ukurannya tetap.", sources: [135] })
      : j({ answer: "tidak ada di materi", sources: [] })));
  });
  await page.route("**/api/cards", (r) => r.fulfill(opts.cards?.() ?? j({ cards: [] })));
  await page.route("**/api/sections", (r) => r.fulfill(opts.sections?.() ?? j({ sections: [] })));
  if (opts.quota) await page.route("**/api/quota", (r) => r.fulfill(opts.quota!()));
  await page.goto(base);
  return page;
}

// Fills the code and presses Masuk; for tests where the gate is expected to keep the user out.
async function tryLogin(page: Page, code = "kelas-d") {
  await page.getByPlaceholder("Kode akses kelas").fill(code);
  await page.getByRole("button", { name: "Masuk" }).click();
}
// Entering now checks the code with the server first, so wait until the gate is gone.
async function login(page: Page, code = "kelas-d") {
  await tryLogin(page, code);
  await page.getByPlaceholder("Kode akses kelas").waitFor({ state: "detached" });
}
async function upload(page: Page) {
  await page.getByLabel(/Saya punya izin merekam/).check();
  await page.getByTestId("file-input").setInputFiles({ name: "kuliah.wav", mimeType: "audio/wav", buffer: await wavBuffer() });
}

describe("UI", () => {
  it("records from the microphone, stops, and runs the same pipeline as an upload", async () => {
    const page = await open();
    await login(page);
    assert.equal(await page.getByTestId("record-start").isDisabled(), true);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await page.getByTestId("record-start").click();
    await page.getByTestId("record-timer").waitFor();
    await page.waitForFunction(() => /00:0[2-9]/.test(document.querySelector('[data-testid="record-timer"]')?.textContent ?? ""));
    await page.getByTestId("record-pause").click();
    assert.equal(await page.getByText("Dijeda").count(), 1);
    await page.getByTestId("record-pause").click();
    await page.getByTestId("record-stop").click();
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByTestId("record-timer").count(), 0);
    await page.close();
  });

  it("a recording stopped too early is refused with a clear message and nothing is sent", async () => {
    const page = await open();
    await login(page);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await page.getByTestId("record-start").click();
    await page.getByTestId("record-stop").click();
    await page.getByText(/Rekaman terlalu pendek/).waitFor();
    assert.equal((page as any).__transcribeCalls ?? 0, 0);
    await page.close();
  });

  it("cancelling a recording discards it and returns to the start button", async () => {
    const page = await open();
    await login(page);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await page.getByTestId("record-start").click();
    await page.getByTestId("record-cancel").click();
    await page.getByTestId("record-start").waitFor();
    assert.equal((page as any).__transcribeCalls ?? 0, 0);
    await page.close();
  });

  it("upload stays disabled until the consent box is ticked", async () => {
    const page = await open();
    await login(page);
    assert.equal(await page.getByTestId("file-input").isDisabled(), true);
    await page.getByLabel(/Saya punya izin merekam/).check();
    assert.equal(await page.getByTestId("file-input").isDisabled(), false);
    await page.close();
  });

  it("consent text honestly discloses third-party processing, Google's possible reuse and human review", async () => {
    const page = await open();
    await login(page);
    const text = (await page.locator("label.consent").innerText()).toLowerCase();
    for (const must of ["groq", "google", "meningkatkan", "peninjau manusia", "tidak menyimpan audio"]) assert.ok(text.includes(must), `consent text should mention "${must}"`);
    await page.close();
  });

  it("a 401 shows 'Kode akses salah.' and returns to the access code field", async () => {
    const page = await open({ transcribe: () => j({ error: "Kode akses salah." }, 401) });
    await login(page, "salah");
    await upload(page);
    await page.getByText("Kode akses salah.").waitFor();
    assert.equal(await page.getByPlaceholder("Kode akses kelas").isVisible(), true);
    await page.close();
  });

  it("a 429 shows the daily-limit message", async () => {
    const page = await open({ transcribe: () => j({ error: "Batas pemakaian harian kelas sudah tercapai. Coba lagi besok." }, 429) });
    await login(page);
    await upload(page);
    await page.getByText("Batas pemakaian harian kelas sudah tercapai. Coba lagi besok.").waitFor();
    await page.close();
  });

  it("nothing is stored until Konfirmasi dan Simpan Catatan is pressed", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByText("Periksa terjemahan sebelum melanjutkan").isVisible(), true);
    assert.equal(await page.evaluate(() => localStorage.getItem("englecture:notes")), null);
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    const notes = JSON.parse((await page.evaluate(() => localStorage.getItem("englecture:notes")))!);
    assert.equal(notes.length, 1);
    assert.equal(notes[0].segments[0].en, "Hello class.");
    await page.close();
  });

  it("a user correction to the Indonesian text is what gets saved", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:Hello class.").waitFor();
    await page.getByRole("button", { name: "Edit terjemahan 0" }).click();
    await page.getByLabel("Terjemahan 0").fill("Halo kelas.");
    await page.getByRole("button", { name: "Selesai edit 0" }).click();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    const notes = JSON.parse((await page.evaluate(() => localStorage.getItem("englecture:notes")))!);
    assert.equal(notes[0].segments[0].idn, "Halo kelas.");
    await page.close();
  });

  it("chat answer shows a clickable minute chip; 'tidak ada di materi' shows none", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByPlaceholder("Tulis pertanyaan...").fill("Apa itu array?");
    await page.getByRole("button", { name: "Kirim" }).click();
    const chip = page.getByRole("button", { name: "Sumber: menit 02:15" });
    await chip.waitFor();
    await chip.click();
    assert.equal(await page.locator('[data-seg="1"]').getAttribute("data-active"), "true");
    await page.getByPlaceholder("Tulis pertanyaan...").fill("Siapa presiden?");
    await page.getByRole("button", { name: "Kirim" }).click();
    await page.getByText("tidak ada di materi").waitFor();
    assert.equal(await page.getByRole("button", { name: /Sumber: menit/ }).count(), 1);
    await page.close();
  });

  it("puts transcript and chat side by side on a wide screen (CSS is loaded)", async () => {
    const page = await open({ width: 1280 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const a = (await page.getByTestId("panel-transcript").boundingBox())!;
    const b = (await page.getByTestId("panel-chat").boundingBox())!;
    assert.ok(b.x >= a.x + a.width - 1, "chat panel should sit to the right of the transcript panel");
    await page.close();
  });

  it("stacks the columns on a phone-width screen", async () => {
    const page = await open({ width: 390 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const a = (await page.getByTestId("panel-transcript").boundingBox())!;
    const b = (await page.getByTestId("panel-chat").boundingBox())!;
    assert.ok(b.y >= a.y + a.height - 1, "chat panel should sit below the transcript panel");
    await page.close();
  });

  it("keeps the English transcript when translation fails and lets the user retry (review: Important 3)", async () => {
    const page = await open({ translate: (n) => (n === 1 ? j({ error: "Terjemahan gagal. Coba lagi." }, 502) : null) });
    await login(page);
    await upload(page);
    await page.getByText("An array is fixed.").waitFor();
    await page.getByText("Terjemahan gagal. Coba lagi.").waitFor();
    await page.getByRole("button", { name: "Coba terjemahkan lagi" }).click();
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Coba terjemahkan lagi" }).count(), 0);
    await page.close();
  });

  it("lists saved notes after saving, survives reload, and can delete (review: Important 7)", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    await page.reload();
    await page.getByRole("heading", { name: "Catatan Anda" }).waitFor();
    await page.getByText("kuliah", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Hapus kuliah" }).click();
    await page.getByText("Belum ada catatan.").waitFor();
    assert.equal(JSON.parse((await page.evaluate(() => localStorage.getItem("englecture:notes")))!).length, 0);
    await page.close();
  });

  it("can reopen a saved note", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    await page.reload();
    await page.getByRole("button", { name: "Buka kuliah" }).click();
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.close();
  });

  it("sends the user's extra glossary terms to the translator (spec 5.7a)", async () => {
    let sent: any;
    const page = await open({ translate: (_n, body) => { sent = body; return null; } });
    await login(page);
    await page.getByLabel("Istilah tambahan").fill("pointer, heap");
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.ok(sent.glossary.includes("pointer") && sent.glossary.includes("heap") && sent.glossary.includes("array"));
    await page.close();
  });

  it("blocks uploads past the per-browser daily limit without calling the server (spec 6b)", async () => {
    const page = await open();
    await login(page);
    await page.evaluate(() => {
      const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
      localStorage.setItem("englecture:uploads", JSON.stringify({ day, count: 99 }));
    });
    await upload(page);
    await page.getByText("Batas unggah harian di browser ini sudah tercapai.").waitFor();
    const msg = await page.getByText("Batas unggah harian di browser ini sudah tercapai.").innerText();
    assert.ok(/Dihitung ulang pukul 00\.00 WIB \(±\d+ (jam|menit) lagi\)/.test(msg), msg); // same reset hint as the quota messages
    assert.ok(msg.includes("catatan tersimpan"), msg);
    assert.equal((page as any).__transcribeCalls ?? 0, 0);
    await page.close();
  });

  const uploads = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("englecture:uploads") ?? "null")?.count ?? 0);

  it("does not use up a daily upload when the transcription fails", async () => {
    const page = await open({ transcribe: () => j({ error: "gagal" }, 500) });
    await login(page);
    await upload(page);
    await page.getByRole("alert").first().waitFor();
    assert.equal(await uploads(page), 0);
    await page.close();
  });

  it("counts one daily upload once the transcription succeeded", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByTestId("session-card").waitFor();
    assert.equal(await uploads(page), 1);
    await page.close();
  });

  it("asks before the tab is closed or refreshed while audio is being processed, and not otherwise", async () => {
    const page = await open();
    const closing = () => page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    await login(page);
    assert.equal(await closing(), false);
    let release!: () => void;
    const hold = new Promise<void>((r) => { release = r; });
    await page.route("**/api/transcribe", async (r) => { await hold; r.fulfill(j({ segments: [{ start: 1, end: 3, text: "Hello class.", noSpeechProb: 0.01, avgLogprob: -0.2 }] })); });
    await upload(page);
    await page.getByText(/Memproses audio/).waitFor();
    assert.equal(await closing(), true);
    release();
    await page.getByTestId("session-card").waitFor();
    // The translation still counts as processing for a moment after the card appears, so wait until the warning stops instead of assuming it already has.
    await page.waitForFunction(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return !e.defaultPrevented; });
    assert.equal(await closing(), false);
    await page.close();
  });

  it("shows an Indonesian message, not raw English, when the audio cannot be decoded (review: Critical 2)", async () => {
    const page = await open();
    await login(page);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await page.getByTestId("file-input").setInputFiles({ name: "rusak.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("bukan audio") });
    await page.getByRole("alert").filter({ hasText: /Audio/ }).waitFor();
    const text = await page.getByRole("alert").first().innerText();
    assert.ok(!/decode|Unable|DOMException|Failed/i.test(text), text);
    await page.close();
  });
});

const spyBlobUrls = () => {
  const created: string[] = [], revoked: string[] = [];
  (window as any).__created = created; (window as any).__revoked = revoked;
  const c = URL.createObjectURL.bind(URL), r = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b: any) => { const u = c(b); created.push(u); return u; };
  URL.revokeObjectURL = (u: string) => { revoked.push(u); r(u); };
};
async function openSpied(width?: number): Promise<Page> {
  const page = await open({ width });
  await page.addInitScript(spyBlobUrls);
  await page.reload();
  return page;
}
const audioProp = (page: Page, prop: string) => page.evaluate((p) => (document.querySelector('[data-testid="audio"]') as any)?.[p], prop);

describe("UI audio player (local playback)", () => {
  it("pressing a minute badge plays the audio from that second", async () => {
    const page = await openSpied();
    await login(page);
    await upload(page);
    await page.getByText("ID:Hello class.").waitFor();
    await page.getByRole("button", { name: "Putar dari menit 00:01" }).click();
    await page.waitForFunction(() => Math.abs((document.querySelector('[data-testid="audio"]') as HTMLAudioElement).currentTime - 1) < 0.5);
    await page.close();
  });

  it("a minute beyond the audio length does not throw or move playback", async () => {
    const page = await openSpied();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Putar dari menit 02:15" }).click();
    assert.equal(await audioProp(page, "currentTime"), 0);
    assert.deepEqual(errors, []);
    await page.close();
  });

  it("speed buttons set playbackRate and aria-pressed", async () => {
    const page = await openSpied();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const b = page.getByRole("button", { name: "1,5x" });
    await b.click();
    assert.equal(await audioProp(page, "playbackRate"), 1.5);
    assert.equal(await b.getAttribute("aria-pressed"), "true");
    await page.close();
  });

  it("choosing a second file releases the first audio URL", async () => {
    const page = await openSpied();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const first = (await audioProp(page, "src")) as string;
    assert.ok(first.startsWith("blob:"));
    await page.getByTestId("file-input").setInputFiles({ name: "dua.wav", mimeType: "audio/wav", buffer: await wavBuffer() });
    await page.waitForFunction((u) => (window as any).__revoked.includes(u), first);
    await page.close();
  });

  it("Batal releases the audio URL and removes the player", async () => {
    const page = await openSpied();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const url = (await audioProp(page, "src")) as string;
    await page.getByRole("button", { name: "Batal" }).click();
    assert.equal(await page.getByTestId("audio").count(), 0);
    assert.ok(await page.evaluate((u) => (window as any).__revoked.includes(u), url));
    await page.close();
  });

  it("a reopened saved note has no player, says so, and source chips still highlight the row", async () => {
    const page = await openSpied();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    await page.reload();
    await page.getByRole("button", { name: "Buka kuliah" }).click();
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByTestId("audio").count(), 0);
    await page.getByText("Audio tidak tersimpan; hanya teks.").waitFor();
    await page.getByPlaceholder("Tulis pertanyaan...").fill("Apa itu array?");
    await page.getByRole("button", { name: "Kirim" }).click();
    await page.getByRole("button", { name: "Sumber: menit 02:15" }).click();
    assert.equal(await page.locator('[data-seg="1"]').getAttribute("data-active"), "true");
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("UI header, session card and footer", () => {
  it("step bar starts at step 1 and reaches step 3 after translation", async () => {
    const page = await open();
    await login(page);
    assert.match(await page.locator("[aria-current=step]").innerText(), /1 Transkripsi/);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.match(await page.locator("[aria-current=step]").innerText(), /3 Tanya Materi/);
    await page.close();
  });

  it("the footer states the real data handling and the page makes no false claims", async () => {
    const page = await open();
    await login(page);
    const text = await page.locator("body").innerText();
    assert.match(text, /Suara diproses Groq, teks oleh Google\. Rekaman tidak disimpan di server\./);
    assert.ok(!/\b(AES|GPT|GPU)\b|kuota mingguan/i.test(text), text);
    await page.close();
  });

  it("the session card shows the file name, the duration and an export button", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const card = page.getByTestId("session-card");
    const t = await card.innerText();
    assert.match(t, /kuliah/);
    assert.match(t, /02:20/);
    await card.getByRole("button", { name: "Ekspor Catatan" }).waitFor();
    await page.close();
  });
});

const drop = (page: Page, name: string, type: string) =>
  page.evaluate(([n, t]) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(2000)], n, { type: t }));
    document.querySelector('[data-testid="dropzone"]')!.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [name, type]);

describe("UI upload screen", () => {
  it("dropping a .txt shows the format message and starts nothing", async () => {
    const page = await open();
    await login(page);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await drop(page, "catatan.txt", "text/plain");
    await page.getByRole("alert").filter({ hasText: "Format harus .mp3, .wav, .m4a, atau .mp4." }).waitFor();
    assert.ok(!(page as any).__transcribeCalls);
    await page.close();
  });

  it("dropping audio before consent is ticked starts nothing and asks for consent", async () => {
    const page = await open();
    await login(page);
    await drop(page, "kuliah.wav", "audio/wav");
    await page.getByRole("alert").filter({ hasText: "persetujuan" }).waitFor();
    assert.ok(!(page as any).__transcribeCalls);
    await page.close();
  });

  it("the process card shows the three honest stages while working", async () => {
    const page = await open();
    await page.route("**/api/transcribe", () => { /* held open on purpose */ });
    await login(page);
    await upload(page);
    for (const l of ["Membaca audio", "Mengubah suara menjadi teks", "Menerjemahkan"]) await page.getByText(l, { exact: true }).waitFor();
    assert.equal(await page.locator('[data-stage-state="active"]').count(), 1);
    await page.close();
  });

  it("shows a file info card with name and size after choosing a file", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const t = await page.getByTestId("file-info").innerText();
    assert.match(t, /kuliah\.wav/);
    assert.match(t, /\d+ KB|\d+,\d MB/);
    await page.close();
  });

  it("the landing screen offers recording tips including no background music", async () => {
    const page = await open();
    await login(page);
    await page.getByRole("heading", { name: "Tips Rekaman" }).waitFor();
    assert.match(await page.getByTestId("tips").innerText(), /tanpa musik latar/i);
    await page.close();
  });

  it("the file input keeps its test id and stays disabled without consent", async () => {
    const page = await open();
    await login(page);
    assert.equal(await page.getByTestId("file-input").isDisabled(), true);
    await page.close();
  });
});

describe("UI result screen", () => {
  it("search filters rows, treats array[0] literally and restores all rows when cleared", async () => {
    const page = await open();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const box = page.getByLabel("Cari di transkrip");
    await box.fill("array[0]");
    await page.getByText("Tidak ada yang cocok.").waitFor();
    await box.fill("hello");
    assert.equal(await page.locator(".row[data-seg]").count(), 1);
    await box.fill("");
    assert.equal(await page.locator(".row[data-seg]").count(), 2);
    assert.deepEqual(errors, []);
    await page.close();
  });

  it("chat bubbles are labelled Anda and AI Tutor and the answer has a Salin button", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByPlaceholder("Tulis pertanyaan...").fill("Apa itu array?");
    await page.getByRole("button", { name: "Kirim" }).click();
    await page.getByText("Array ukurannya tetap.").waitFor();
    await page.getByText("AI Tutor", { exact: true }).waitFor();
    await page.getByText("Anda", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Salin" }).waitFor();
    await page.close();
  });

  it("Salin does not throw when navigator.clipboard is unavailable", async () => {
    const page = await open();
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
    await page.reload();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByPlaceholder("Tulis pertanyaan...").fill("Apa itu array?");
    await page.getByRole("button", { name: "Kirim" }).click();
    await page.getByRole("button", { name: "Salin" }).click();
    assert.deepEqual(errors, []);
    await page.close();
  });

  it("390 px: no horizontal page scroll and the confirm bar does not float over the chat", async () => {
    const page = await open({ width: 390 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const m = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      pos: getComputedStyle(document.querySelector("footer.confirm")!).position,
    }));
    assert.ok(m.overflow <= 0, `page overflows by ${m.overflow}px`);
    assert.ok(m.pos !== "fixed" && m.pos !== "sticky", m.pos);
    await page.close();
  });
});

describe("UI phone order", () => {
  it("390 px: the transcript comes before the upload card once results exist", async () => {
    const page = await open({ width: 390 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const y = (id: string) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    assert.ok((await y("panel-transcript")) < (await y("panel-input")), "transcript should precede the upload card on phones");
    assert.ok((await y("panel-chat")) < (await y("panel-input")), "chat should precede the upload card on phones");
    await page.close();
  });
});

describe("UI final-review fixes", () => {
  it("a file dropped outside the dropzone is cancelled so the browser does not navigate away", async () => {
    const page = await open();
    await login(page);
    const prevented = await page.evaluate(() => {
      const ev = new DragEvent("drop", { bubbles: true, cancelable: true });
      document.querySelector("h1")!.dispatchEvent(ev);
      const over = new DragEvent("dragover", { bubbles: true, cancelable: true });
      document.querySelector("h1")!.dispatchEvent(over);
      return ev.defaultPrevented && over.defaultPrevented;
    });
    assert.equal(prevented, true);
    await page.close();
  });

  it("dropping a file while processing says to wait, not to tick consent", async () => {
    const page = await open();
    await page.route("**/api/transcribe", () => { /* held open on purpose */ });
    await login(page);
    await upload(page);
    await page.getByTestId("process-card").waitFor();
    await drop(page, "dua.wav", "audio/wav");
    const alert = await page.getByRole("alert").first().innerText();
    assert.match(alert, /Tunggu/);
    assert.ok(!/persetujuan/.test(alert), alert);
    await page.close();
  });

  it("820 px: the layout stacks so the transcript stays readable", async () => {
    const page = await open({ width: 820 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const w = await page.getByTestId("panel-transcript").evaluate((el) => el.getBoundingClientRect().width);
    assert.ok(w > 500, `transcript is only ${w}px wide`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.close();
  });

  it("the chat scrolls to the newest answer", async () => {
    const long = "Jawaban panjang. ".repeat(40);
    const page = await open({ chat: () => j({ answer: long, sources: [] }) });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    for (let i = 0; i < 3; i++) {
      await page.getByPlaceholder("Tulis pertanyaan...").fill(`Pertanyaan ${i} tentang array`);
      await page.getByRole("button", { name: "Kirim" }).click();
      await page.locator(".bubble.bot").nth(i).waitFor();
    }
    await page.waitForFunction(() => { const c = document.querySelector(".chat")!; return c.scrollTop + c.clientHeight >= c.scrollHeight - 2; });
    await page.close();
  });
});

describe("UI quota", () => {
  const q = (used: number) => j({ available: true, capSeconds: 25000, usedSeconds: used, remainingSeconds: Math.max(0, 25000 - used) });
  const countQuotaCalls = (page: Page) => { const n = { v: 0 }; page.on("request", (r) => { if (r.url().endsWith("/api/quota")) n.v++; }); return n; };

  it("shows the approximate class-wide quota with a progress bar and the Groq hourly note", async () => {
    const page = await open({ quota: () => q(5000) });
    await login(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    await page.getByText("sisa ±333 menit dari 416 menit").waitFor();
    await page.getByText("Groq juga memiliki batas per jam.").waitFor();
    assert.equal(await page.getByRole("progressbar").getAttribute("aria-valuenow"), "20");
    await page.close();
  });

  it("says when the empty quota comes back and that saved notes still open", async () => {
    const page = await open({ quota: () => q(25000) });
    await login(page);
    await page.getByText(/Kuota hari ini habis\. Dihitung ulang pukul 00\.00 WIB \(±\d+ (jam|menit) lagi\)\. Catatan tersimpan tetap bisa dibuka\./).waitFor();
    await page.close();
  });

  it("hides the indicator when the quota is unknown (available:false and a 500)", async () => {
    for (const mock of [() => j({ available: false }), () => j({ error: "boom" }, 500)]) {
      const page = await open({ quota: mock });
      const done = page.waitForResponse("**/api/quota");
      await login(page);
      await done;
      await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => res(null))));
      assert.equal(await page.getByText("Kuota audio hari ini").count(), 0);
      await page.close();
    }
  });

  it("warns and starts nothing when the recording is longer than what is left", async () => {
    const page = await open({ quota: () => q(24998) });
    await login(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    await upload(page);
    await page.getByText(/Kuota hari ini tinggal ±0 menit, rekaman ini 1 menit\. Kuota dihitung ulang pukul 00\.00 WIB \(±\d+ (jam|menit) lagi\)\. Sementara itu, pakai rekaman yang lebih pendek atau buka catatan tersimpan\./).waitFor();
    assert.equal((page as any).__transcribeCalls ?? 0, 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("englecture:uploads")), null);
    await page.close();
  });

  it("does not block the upload when the quota is unknown", async () => {
    const page = await open({ quota: () => j({ available: false }) });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.close();
  });

  it("reads the quota once after login and again after an upload", async () => {
    const page = await open({ quota: () => q(5000) });
    const calls = countQuotaCalls(page);
    await login(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    assert.equal(calls.v, 1);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(calls.v, 2);
    await page.close();
  });

});

describe("UI study cards", () => {
  const CARDS = [
    { front: "Array", back: "Struktur data berukuran tetap.", start: 135 },
    { front: "Pointer", back: "Alamat memori.", start: 1 },
    { front: "Heap", back: "Memori dinamis.", start: 135 },
  ];
  const ready = async (opts: Parameters<typeof open>[0] = {}) => {
    const page = await open({ cards: () => j({ cards: CARDS }), ...opts });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    return page;
  };
  const make = (page: Page) => page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
  const front = (page: Page) => page.getByTestId("card-front");
  const btn = (page: Page, name: string) => page.getByRole("button", { name });

  it("creates cards, shows the front first and the answer only after flipping", async () => {
    const page = await ready();
    await make(page);
    await page.getByText("Kartu 1 dari 3").waitFor();
    assert.equal(await front(page).innerText(), "Array");
    assert.equal(await page.getByTestId("card-back").count(), 0);
    await btn(page, "Tampilkan jawaban").click();
    assert.equal(await page.getByTestId("card-back").innerText(), "Struktur data berukuran tetap.");
    await page.getByTestId("panel-cards").getByRole("button", { name: "menit 02:15" }).waitFor();
    await btn(page, "Sudah paham").waitFor();
    await btn(page, "Ulangi").waitFor();
    await page.close();
  });

  it("repeat sends a card to the end, and finishing offers to start again", async () => {
    const page = await ready();
    await make(page);
    await btn(page, "Tampilkan jawaban").click();
    await btn(page, "Ulangi").click();
    assert.equal(await front(page).innerText(), "Pointer");
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByText("Paham 0 dari 3").waitFor();
    await btn(page, "Tampilkan jawaban").click(); await btn(page, "Sudah paham").click();
    assert.equal(await front(page).innerText(), "Heap");
    await page.getByText("Kartu 2 dari 3").waitFor();
    await page.getByText("Paham 1 dari 3").waitFor();
    await btn(page, "Tampilkan jawaban").click(); await btn(page, "Sudah paham").click();
    assert.equal(await front(page).innerText(), "Array");
    await page.getByText("Paham 2 dari 3").waitFor();
    await btn(page, "Tampilkan jawaban").click(); await btn(page, "Sudah paham").click();
    await page.getByText("Selesai: 3 kartu paham").waitFor();
    await btn(page, "Mulai lagi").click();
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByText("Paham 0 dari 3").waitFor();
    assert.equal(await front(page).innerText(), "Array");
    await page.close();
  });

  it("the minute chip plays the audio from that second", async () => {
    const page = await ready();
    await make(page);
    await btn(page, "Tampilkan jawaban").click(); await btn(page, "Ulangi").click(); // now on Pointer (start 1)
    await btn(page, "Tampilkan jawaban").click();
    await page.getByTestId("panel-cards").getByRole("button", { name: "menit 00:01" }).click();
    await page.waitForFunction(() => Math.abs((document.querySelector('[data-testid="audio"]') as HTMLAudioElement).currentTime - 1) < 0.5);
    await page.close();
  });

  it("says so when the lecture is too short for cards", async () => {
    const page = await ready({ cards: () => j({ cards: [] }) });
    await make(page);
    await page.getByText("Materi terlalu pendek untuk membuat kartu.").waitFor();
    await page.close();
  });

  it("shows the error on a 502 and lets the user try again", async () => {
    const page = await ready({ cards: () => j({ error: "Kartu belajar gagal dibuat. Coba lagi." }, 502) });
    await make(page);
    await page.getByRole("alert").filter({ hasText: "Kartu belajar gagal dibuat. Coba lagi." }).waitFor();
    assert.equal(await btn(page, "Buat Kartu Belajar").isDisabled(), false);
    await page.close();
  });

  it("a 401 returns to the access code field with the server's message", async () => {
    const page = await ready({ cards: () => j({ error: "Kode akses salah." }, 401) });
    await make(page);
    await page.getByText("Kode akses salah.").waitFor();
    assert.equal(await page.getByPlaceholder("Kode akses kelas").isVisible(), true);
    await page.close();
  });

  it("disables the button while generating, so a double click sends one request", async () => {
    const page = await open();
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((res) => { release = res; });
    await page.route("**/api/cards", async (r) => { calls++; await gate; r.fulfill(j({ cards: CARDS })); });
    await login(page); await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await btn(page, "Buat Kartu Belajar").dblclick();
    assert.equal(await btn(page, "Buat Kartu Belajar").isDisabled(), true);
    release();
    await page.getByText("Kartu 1 dari 3").waitFor();
    assert.equal(calls, 1);
    await page.close();
  });

  it("making cards again replaces them and resets the progress", async () => {
    const page = await ready();
    await make(page);
    await btn(page, "Tampilkan jawaban").click(); await btn(page, "Sudah paham").click();
    await page.getByText("Paham 1 dari 3").waitFor();
    await make(page);
    await page.getByText("Paham 0 dari 3").waitFor();
    await page.getByText("Kartu 1 dari 3").waitFor();
    assert.equal(await front(page).innerText(), "Array");
    await page.close();
  });

  it("works from the keyboard: Enter on the focused button flips the card", async () => {
    const page = await ready();
    await make(page);
    await btn(page, "Tampilkan jawaban").focus();
    await page.keyboard.press("Enter");
    await page.getByTestId("card-back").waitFor();
    await page.close();
  });

  it("390 px: a long unbroken answer does not make the page scroll sideways", async () => {
    const page = await ready({ width: 390, cards: () => j({ cards: [{ front: "Panjang", back: "x".repeat(300), start: 135 }] }) });
    await make(page);
    await btn(page, "Tampilkan jawaban").click();
    await page.getByTestId("card-back").waitFor();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `page overflows by ${over}px`);
    await page.close();
  });
});

describe("UI cards persistence", () => {
  const CARDS = [
    { front: "Array", back: "Struktur data berukuran tetap.", start: 135 },
    { front: "Pointer", back: "Alamat memori.", start: 1 },
    { front: "Heap", back: "Memori dinamis.", start: 135 },
  ];
  const segs = [
    { idx: 0, start: 1, end: 3, en: "Hello class.", idn: "Halo kelas.", unclear: false },
    { idx: 1, start: 135, end: 140, en: "An array is fixed.", idn: "Array tetap.", unclear: false },
  ];
  const mkNote = (title: string, extra: Record<string, unknown> = {}) => ({ id: `id-${title}`, title, createdAt: "2026-11-30T10:00:00Z", segments: segs, keyPoints: [], ...extra });
  const seed = async (page: Page, notes: unknown[]) => {
    await page.evaluate((n) => localStorage.setItem("englecture:notes", JSON.stringify(n)), notes);
    await page.reload();
  };
  const withNotes = async (notes: unknown[]) => {
    const page = await open();
    await login(page);
    await seed(page, notes);
    return page;
  };
  const make = (page: Page) => page.getByRole("button", { name: "Buat Kartu Belajar" }).click();

  it("saves the cards with the note, and a note without cards has no cards field", async () => {
    const page = await open({ cards: () => j({ cards: CARDS }) });
    await login(page); await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    const first = JSON.parse((await page.evaluate(() => localStorage.getItem("englecture:notes")))!)[0];
    assert.equal("cards" in first, false);
    await make(page);
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    const notes = JSON.parse((await page.evaluate(() => localStorage.getItem("englecture:notes")))!);
    const saved = notes.find((n: any) => n.cards);
    assert.deepEqual(saved.cards, CARDS);
    await page.close();
  });

  it("an old note without cards opens normally and offers to make them", async () => {
    const page = await withNotes([mkNote("lama")]);
    await page.getByRole("button", { name: "Buka lama" }).click();
    await page.getByText("Array tetap.").waitFor();
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).waitFor();
    assert.equal(await page.getByText(/Kartu \d+ dari/).count(), 0);
    await page.close();
  });

  it("a note with cards opens with a fresh study run", async () => {
    const page = await withNotes([mkNote("berkartu", { cards: CARDS })]);
    await page.getByRole("button", { name: "Buka berkartu" }).click();
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByText("Paham 0 dari 3").waitFor();
    await page.close();
  });

  it("notes with damaged cards open without errors and without cards", async () => {
    const errors: string[] = [];
    const page = await open();
    page.on("pageerror", (e) => errors.push(e.message));
    await login(page);
    await seed(page, [mkNote("rusak", { cards: "rusak" }), mkNote("cacat", { cards: [{ front: 1 }] })]);
    for (const title of ["rusak", "cacat"]) {
      await page.getByRole("button", { name: `Buka ${title}` }).click();
      await page.getByText("Array tetap.").waitFor();
      assert.equal(await page.getByText(/Kartu \d+ dari/).count(), 0);
      await page.getByRole("button", { name: "Batal" }).click();
    }
    assert.deepEqual(errors, []);
    await page.close();
  });

  it("Ekspor Catatan includes the cards", async () => {
    const page = await open({ cards: () => j({ cards: CARDS }) });
    await login(page); await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await make(page);
    await page.getByText("Kartu 1 dari 3").waitFor();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Ekspor Catatan" }).click()]);
    const md = readFileSync((await download.path())!, "utf8");
    assert.ok(md.includes("## Kartu Belajar"), md);
    assert.ok(md.includes("- **Array** — Struktur data berukuran tetap. (02:15)"), md);
    await page.close();
  });

  it("cards of an earlier lecture never carry over to a new upload or another opened note", async () => {
    const page = await open({ cards: () => j({ cards: CARDS }) });
    await login(page);
    await seed(page, [mkNote("lain")]);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await make(page);
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByRole("button", { name: "Buka lain" }).click();
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).waitFor();
    assert.equal(await page.getByText(/Kartu \d+ dari/).count(), 0);
    await make(page);
    await page.getByText("Kartu 1 dari 3").waitFor();
    await page.getByRole("button", { name: "Batal" }).click();
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByText(/Kartu \d+ dari/).count(), 0);
    await page.close();
  });
});

describe("UI final-review fixes (quota and cards)", () => {
  const q = (remaining: number) => j({ available: true, capSeconds: 25000, usedSeconds: 25000 - remaining, remainingSeconds: remaining });
  const CARDS = [{ front: "Array", back: "Tetap.", start: 135 }, { front: "Pointer", back: "Alamat.", start: 1 }];

  it("a stale quota does not block: it is re-read first and the upload goes ahead if the server now has room", async () => {
    let n = 0;
    const page = await open({ quota: () => (n++ === 0 ? q(2) : q(20000)) });
    await login(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    assert.equal(await page.getByText(/Kuota hari ini tinggal/).count(), 0);
    await page.close();
  });

  it("a card request that finishes after another note was opened does not replace that note's cards", async () => {
    const page = await open();
    let release!: () => void;
    const gate = new Promise<void>((res) => { release = res; });
    await page.route("**/api/cards", async (r) => { await gate; r.fulfill(j({ cards: CARDS })); });
    await login(page); await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Konfirmasi dan Simpan Catatan" }).click();
    await page.getByText("Catatan tersimpan").waitFor();
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByRole("button", { name: "Buka kuliah" }).click();
    const done = page.waitForResponse("**/api/cards");
    release();
    await done;
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => res(null))));
    assert.equal(await page.getByText(/Kartu \d+ dari/).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Buat Kartu Belajar" }).isDisabled(), false);
    await page.close();
  });

  it("keyboard focus follows the card: answer button, then the next card, then the finish message", async () => {
    const page = await open({ cards: () => j({ cards: [CARDS[0]] }) });
    await login(page); await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByRole("button", { name: "Tampilkan jawaban" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "Sudah paham");
    await page.keyboard.press("Enter");
    await page.getByText("Selesai: 1 kartu paham").waitFor();
    await page.waitForFunction(() => !!document.activeElement?.closest('[data-testid="panel-cards"]') && document.activeElement !== document.body);
    await page.getByRole("button", { name: "Mulai lagi" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-testid") === "card-front");
    await page.close();
  });
});

describe("UI access check", () => {
  const WRONG = "Kode akses salah. Periksa lagi kode dari ketua kelas.";
  const ok = () => j({ available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
  const field = (page: Page) => page.getByPlaceholder("Kode akses kelas");
  const inApp = (page: Page) => page.getByText("Catatan Anda").waitFor();

  it("a wrong code stays on the gate with a message and keeps what was typed", async () => {
    const page = await open({ quota: () => j({ error: "Kode akses salah." }, 401) });
    await tryLogin(page);
    await page.getByRole("alert").filter({ hasText: WRONG }).waitFor();
    assert.equal(await field(page).inputValue(), "kelas-d");
    assert.equal(await page.getByText("Catatan Anda").count(), 0);
    await page.close();
  });

  it("typing the right code after a wrong one gets in and clears the message", async () => {
    const page = await open({ quota: () => j({ error: "x" }, 401) });
    await tryLogin(page);
    await page.getByRole("alert").filter({ hasText: WRONG }).waitFor();
    await page.route("**/api/quota", (r) => r.fulfill(ok()));
    await field(page).fill("kelas-benar");
    await page.getByRole("button", { name: "Masuk" }).click();
    await inApp(page);
    assert.equal(await page.getByText(WRONG).count(), 0);
    await page.close();
  });

  it("a server error or a network failure still lets the user in", async () => {
    const p1 = await open({ quota: () => j({ error: "boom" }, 500) });
    await login(p1); await inApp(p1); await p1.close();
    const p2 = await open();
    await p2.route("**/api/quota", (r) => r.abort());
    await login(p2); await inApp(p2);
    assert.equal(await p2.getByRole("button", { name: /Memeriksa/ }).count(), 0);
    await p2.close();
  });

  it("available:false is a right code without a quota indicator", async () => {
    const page = await open({ quota: () => j({ available: false }) });
    await login(page); await inApp(page);
    assert.equal(await page.getByText("Kuota audio hari ini").count(), 0);
    await page.close();
  });

  it("shows Memeriksa… while checking and sends one request even on a double Enter", async () => {
    const page = await open();
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((res) => { release = res; });
    await page.route("**/api/quota", async (r) => { calls++; await gate; r.fulfill(ok()); });
    await field(page).fill("kelas-d");
    await page.keyboard.press("Enter");
    const busy = page.getByRole("button", { name: "Memeriksa…" });
    await busy.waitFor();
    assert.equal(await busy.isDisabled(), true);
    await page.keyboard.press("Enter");
    release();
    await inApp(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    assert.equal(calls, 1);
    await page.close();
  });
});

describe("UI access screen", () => {
  const field = (page: Page) => page.getByPlaceholder("Kode akses kelas");
  const ok = () => j({ available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
  // Longest animation or transition (seconds) running on any element of the page.
  // (a string, because the test runner's transpiler adds helpers that do not exist inside the browser)
  const maxMotion = (page: Page): Promise<number> => page.evaluate(`(() => {
    var secs = function (v) { return Math.max.apply(null, [0].concat(v.split(",").map(function (x) { return parseFloat(x) || 0; }))); };
    var m = 0;
    document.querySelectorAll("*").forEach(function (el) { var cs = getComputedStyle(el); m = Math.max(m, secs(cs.animationDuration), secs(cs.transitionDuration)); });
    return m;
  })()`);

  it("introduces the app and its three steps on the gate", async () => {
    const page = await open();
    await page.getByRole("heading", { name: "EngLecture Buddy" }).waitFor();
    await page.getByText("Pahami materi kuliah berbahasa Inggris").waitFor();
    for (const t of ["1 Unggah rekaman", "2 Baca terjemahan", "3 Tanya AI"]) await page.getByText(t).waitFor();
    await page.getByRole("heading", { name: "Masuk ke kelas" }).waitFor();
    await page.close();
  });

  it("the eye button shows and hides the code without submitting the form", async () => {
    const page = await open();
    let quotaCalls = 0;
    page.on("request", (r) => { if (r.url().endsWith("/api/quota")) quotaCalls++; });
    await field(page).fill("rahasia");
    assert.equal(await field(page).getAttribute("type"), "password");
    await page.getByRole("button", { name: "Tampilkan kode" }).click();
    assert.equal(await field(page).getAttribute("type"), "text");
    const hide = page.getByRole("button", { name: "Sembunyikan kode" });
    assert.equal(await hide.getAttribute("aria-pressed"), "true");
    await hide.click();
    assert.equal(await field(page).getAttribute("type"), "password");
    assert.equal(quotaCalls, 0);
    await page.close();
  });

  it("Tab goes from the field to the eye button to Masuk", async () => {
    const page = await open();
    await field(page).focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Tampilkan kode");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Masuk");
    await page.close();
  });

  it("with reduced motion nothing animates or transitions, on the gate or in the app", async () => {
    const page = await open({ quota: ok });
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.ok((await maxMotion(page)) <= 0.001, "gate still moves");
    await login(page);
    await page.getByText("Kuota audio hari ini (perkiraan, seluruh kelas)").waitFor();
    assert.ok((await maxMotion(page)) <= 0.001, "app still moves");
    await page.close();
  });

  it("without that preference the card animates briefly (under half a second)", async () => {
    const page = await open();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const d = await page.getByTestId("gate-card").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
    assert.ok(d > 0.001 && d <= 0.5, `duration ${d}s`);
    await page.close();
  });

  it("after a wrong code the field has focus so the user can correct it", async () => {
    const page = await open({ quota: () => j({ error: "x" }, 401) });
    await tryLogin(page);
    await page.getByRole("alert").waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("placeholder") === "Kode akses kelas");
    await page.close();
  });

  it("390 px: a very long error does not make the page scroll sideways", async () => {
    const page = await open({ width: 390, transcribe: () => j({ error: "x".repeat(300) }, 401) });
    await login(page); await upload(page);
    await page.getByRole("alert").filter({ hasText: "xxxx" }).waitFor();
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
    await page.close();
  });
});

describe("UI access screen (final review)", () => {
  it("retrying after a wrong code does not replay the entrance fade (no blink)", async () => {
    const page = await open({ quota: () => j({ error: "x" }, 401) });
    await tryLogin(page);
    await page.getByRole("alert").waitFor();
    await page.waitForTimeout(450); // let the shake end
    let release!: () => void;
    const hold = new Promise<void>((res) => { release = res; });
    await page.route("**/api/quota", async (r) => { await hold; r.fulfill(j({ error: "x" }, 401)); });
    await page.getByRole("button", { name: "Masuk" }).click(); // error clears, the check is pending
    await page.getByRole("button", { name: "Memeriksa…" }).waitFor();
    const name = await page.locator("form.gate").evaluate((el) => getComputedStyle(el).animationName);
    assert.notEqual(name, "rise");
    release();
    await page.close();
  });

  it("the code field is not auto-capitalised, auto-corrected or spell-checked (phones, when the code is shown)", async () => {
    const page = await open();
    const f = page.getByPlaceholder("Kode akses kelas");
    assert.equal(await f.getAttribute("autocapitalize"), "none");
    assert.equal(await f.getAttribute("autocorrect"), "off");
    assert.equal(await f.getAttribute("spellcheck"), "false");
    await page.close();
  });
});

describe("UI color refresh", () => {
  const ok = () => j({ available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
  const style = (page: Page, sel: string, prop: string, pseudo?: string): Promise<string> =>
    page.locator(sel).first().evaluate((el, a) => getComputedStyle(el, a.pseudo ?? null).getPropertyValue(a.prop), { prop, pseudo });

  it("the header has a blue gradient and cards have colored icons without changing their titles", async () => {
    const page = await open({ quota: ok });
    await login(page);
    await page.getByTestId("panel-input").waitFor();
    assert.ok((await style(page, ".topbar", "background-image")).includes("gradient"));
    for (const [tid, title] of [["panel-input", "Input Audio Kuliah"], ["tips", "Tips Rekaman"]] as const) {
      const sel = `[data-testid="${tid}"] > h2`;
      assert.ok((await style(page, sel, "background-image", "::before")).includes("url("), `${tid} has no icon`);
      assert.equal((await page.locator(sel).innerText()).trim(), title);
    }
    assert.ok((await style(page, '[data-testid="panel-saved"] > h2', "background-image", "::before")).includes("url("));
    await page.close();
  });

  it("the file button stays blue before consent, but the input is still disabled", async () => {
    const page = await open({ quota: ok });
    await login(page);
    assert.equal(await page.getByTestId("file-input").isDisabled(), true);
    assert.equal(await style(page, ".upload", "background-color"), "rgb(37, 99, 235)");
    await page.close();
  });

  it("the consent note sits in a tinted box", async () => {
    const page = await open({ quota: ok });
    await login(page);
    const bg = await style(page, ".consent", "background-color");
    assert.ok(bg !== "rgba(0, 0, 0, 0)" && bg !== "rgb(255, 255, 255)", bg);
    await page.close();
  });

  it("the colored header and cards cause no horizontal scroll at 390 px", async () => {
    const page = await open({ quota: ok, width: 390 });
    await login(page);
    await page.getByTestId("panel-input").waitFor();
    assert.ok((await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")) as number <= 0);
    await page.close();
  });
});

describe("UI motion", () => {
  const ok = () => j({ available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
  const CARDS = [{ front: "Array", back: "Struktur data berukuran tetap.", start: 135 }];
  const anim = (page: Page, sel: string): Promise<{ name: string; dur: number }> =>
    page.locator(sel).first().evaluate((el) => { const c = getComputedStyle(el); return { name: c.animationName, dur: parseFloat(c.animationDuration) }; });
  const ready = async (opts: Parameters<typeof open>[0] = {}) => {
    const page = await open({ quota: ok, cards: () => j({ cards: CARDS }), ...opts });
    await login(page);
    return page;
  };
  const uploaded = async (page: Page) => { await upload(page); await page.getByText("ID:An array is fixed.").waitFor(); };

  it("main-screen cards rise in briefly", async () => {
    const page = await ready();
    const a = await anim(page, '[data-testid="panel-input"]');
    assert.equal(a.name, "rise");
    assert.ok(a.dur > 0.001);
    assert.equal((await anim(page, ".topbar .logo")).name, "bob");
    await page.close();
  });

  it("shows a typing indicator while the answer loads, and answers rise in", async () => {
    const page = await ready();
    await uploaded(page);
    let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    await page.route("**/api/chat", async (r) => { await gate; r.fulfill(j({ answer: "Array ukurannya tetap.", sources: [135] })); });
    await page.getByLabel("Pertanyaan").fill("apa itu array");
    await page.getByRole("button", { name: "Kirim" }).click();
    await page.locator(".typing").waitFor();
    release();
    await page.locator(".bubble.bot").waitFor();
    assert.equal(await page.locator(".typing").count(), 0);
    assert.equal((await anim(page, ".bubble.bot")).name, "rise");
    await page.close();
  });

  it("the process bar shimmers while working", async () => {
    const page = await ready();
    let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    await page.route("**/api/transcribe", async (r) => { await gate; r.fallback(); });
    await upload(page);
    await page.locator(".process .bar span").waitFor();
    assert.equal((await anim(page, ".process .bar span")).name, "shimmer");
    release();
    await page.close();
  });

  it("the card answer flips in and finishing pops", async () => {
    const page = await ready();
    await uploaded(page);
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByRole("button", { name: "Tampilkan jawaban" }).click();
    assert.equal((await anim(page, '[data-testid="card-back"]')).name, "flipin");
    await page.getByRole("button", { name: "Sudah paham" }).click();
    await page.locator(".study-done").waitFor();
    assert.equal((await anim(page, ".study-done")).name, "pop");
    await page.close();
  });

  it("the row being played glows", async () => {
    const page = await ready();
    await uploaded(page);
    await page.locator('.row[data-seg="1"]').waitFor();
    await page.evaluate(`document.querySelector('.row[data-seg="1"]').setAttribute("data-active","true")`);
    assert.equal((await anim(page, '.row[data-active="true"]')).name, "glow");
    await page.close();
  });

  it("with reduced motion none of the new animations run", async () => {
    const page = await open({ quota: ok, cards: () => j({ cards: CARDS }) });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    await uploaded(page);
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByRole("button", { name: "Tampilkan jawaban" }).click();
    for (const sel of ['[data-testid="panel-input"]', '[data-testid="card-back"]']) assert.ok((await anim(page, sel)).dur <= 0.001, sel);
    await page.close();
  });

  it("the eye button does not move when hovered", async () => {
    const page = await open();
    const eye = page.getByRole("button", { name: "Tampilkan kode" });
    const before = await eye.evaluate((el) => getComputedStyle(el).transform);
    await eye.hover();
    assert.equal(await eye.evaluate((el) => getComputedStyle(el).transform), before);
    await page.close();
  });
});

describe("UI color and motion (final review)", () => {
  const ok = () => j({ available: true, capSeconds: 25000, usedSeconds: 5000, remainingSeconds: 20000 });
  const lum = (c: number[]) => { const f = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const contrastWithWhite = (c: number[]) => 1.05 / (lum(c) + 0.05);
  const nums = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);

  it("white text on the header and its step pills keeps at least 4.5:1 contrast", async () => {
    const page = await open({ quota: ok });
    await login(page);
    await page.locator(".topbar").waitFor();
    const grad = await page.locator(".topbar").evaluate((el) => getComputedStyle(el).backgroundImage);
    const stops = [...grad.matchAll(/rgb\(([^)]*)\)/g)].map((m) => nums(m[1]));
    assert.ok(stops.length >= 2);
    for (const c of stops) assert.ok(contrastWithWhite(c) >= 4.5, `gradient stop ${c} is too light`);
    const lightest = stops.sort((a, b) => lum(b) - lum(a))[0];
    for (const cls of ["next"]) { // "done" is darker still
      const bg = nums(await page.locator(`.topbar .step.${cls}`).first().evaluate((el) => getComputedStyle(el).backgroundColor));
      const a = bg[3] ?? 1;
      const mixed = [0, 1, 2].map((i) => bg[i] * a + lightest[i] * (1 - a));
      assert.ok(contrastWithWhite(mixed) >= 4.5, `${cls} pill is too light (${mixed})`);
    }
    await page.close();
  });

  it("a disabled dropzone still looks and behaves disabled, even while a file is dragged over it", async () => {
    const page = await open({ quota: ok });
    await login(page);
    const up = page.locator(".upload");
    assert.equal(await up.evaluate((el) => getComputedStyle(el).cursor), "not-allowed");
    assert.equal(await up.evaluate((el) => getComputedStyle(el).boxShadow), "none");
    await page.evaluate(`document.querySelector('[data-testid="dropzone"]').dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true }))`);
    const dz = page.getByTestId("dropzone");
    assert.equal(await dz.evaluate((el) => getComputedStyle(el).borderStyle), "dashed");
    await page.close();
  });

  it("the eye button does not move when pressed with the keyboard either", async () => {
    const page = await open();
    const eye = page.getByRole("button", { name: "Tampilkan kode" });
    await eye.focus();
    const before = await eye.evaluate((el) => getComputedStyle(el).transform);
    await page.keyboard.down("Space");
    await page.waitForTimeout(300); // longer than the .15s transition
    assert.equal(await eye.evaluate((el) => getComputedStyle(el).transform), before);
    await page.keyboard.up("Space");
    await page.close();
  });
});

describe("UI chat memory", () => {
  it("sends the previous exchanges with a follow-up, but leaves out 'tidak ada di materi' answers", async () => {
    const bodies: any[] = [];
    const page = await open({ chat: (q) => (q.includes("array") ? j({ answer: "Array ukurannya tetap.", sources: [135] }) : j({ answer: "tidak ada di materi", sources: [] })) });
    await page.route("**/api/chat", (r) => { bodies.push(JSON.parse(r.request().postData()!)); r.fallback(); });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const ask = async (q: string, wait: string) => {
      await page.getByLabel("Pertanyaan").fill(q);
      await page.getByRole("button", { name: "Kirim" }).click();
      await page.getByText(wait, { exact: true }).last().waitFor();
    };
    await ask("Apa itu array?", "Array ukurannya tetap.");
    await ask("benarkah?", "tidak ada di materi");
    await ask("jelaskan lagi", "tidak ada di materi");
    assert.deepEqual(bodies[0].history ?? [], []);
    assert.deepEqual(bodies[1].history, [{ question: "Apa itu array?", answer: "Array ukurannya tetap." }]);
    assert.deepEqual(bodies[2].history, [{ question: "Apa itu array?", answer: "Array ukurannya tetap." }]);
    await page.close();
  });
});

describe("UI chat full screen", () => {
  const ready = async (opts: Parameters<typeof open>[0] = {}) => {
    const page = await open(opts);
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    return page;
  };
  const expand = (page: Page) => page.getByRole("button", { name: "Perbesar Tanya Materi" });
  const dialog = (page: Page) => page.getByRole("dialog", { name: "Tanya Materi" });
  const ask = async (page: Page, q: string) => { await page.getByLabel("Pertanyaan").fill(q); await page.getByRole("button", { name: "Kirim" }).click(); };

  it("is a normal panel until expanded, then a floating dialog covering most of the screen", async () => {
    const page = await ready();
    assert.equal(await page.getByRole("dialog").count(), 0);
    await expand(page).click();
    await dialog(page).waitFor();
    await page.waitForTimeout(400); // let the short pop-in finish before measuring
    const box = (await dialog(page).boundingBox())!;
    assert.ok(box.width >= 1280 * 0.9 && box.height >= 900 * 0.85, `${box.width}x${box.height}`);
    assert.equal(await page.evaluate("document.body.style.overflow"), "hidden");
    await page.getByRole("button", { name: "Tutup Tanya Materi" }).click();
    assert.equal(await page.getByRole("dialog").count(), 0);
    assert.equal(await page.evaluate("document.body.style.overflow"), "");
    await page.close();
  });

  it("keeps the conversation: ask, expand, ask again in the dialog, close", async () => {
    const page = await ready();
    await ask(page, "Apa itu array?");
    await page.getByText("Array ukurannya tetap.").waitFor();
    await expand(page).click();
    await dialog(page).getByText("Array ukurannya tetap.").waitFor();
    await ask(page, "apa itu heap");
    await dialog(page).getByText("tidak ada di materi").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 0);
    assert.equal(await page.getByText("Array ukurannya tetap.").count(), 1);
    assert.equal(await page.getByText("tidak ada di materi").count(), 1);
    await page.close();
  });

  it("moves focus into the question box, keeps Tab inside, and Esc returns focus to the button", async () => {
    const page = await ready();
    await expand(page).click();
    await dialog(page).waitFor();
    assert.equal(await page.evaluate(`document.activeElement.getAttribute("aria-label")`), "Pertanyaan");
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(`!!document.activeElement.closest('[role="dialog"]')`), true, `Tab ${i} left the dialog`);
    }
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(`!!document.activeElement.closest('[role="dialog"]')`), true);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(`document.activeElement.getAttribute("aria-label")`), "Perbesar Tanya Materi");
    await page.close();
  });

  it("fills a phone screen without horizontal scroll", async () => {
    const page = await open({ width: 390 });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await expand(page).click();
    await dialog(page).waitFor();
    await page.waitForTimeout(400); // let the short pop-in finish before measuring
    const box = (await dialog(page).boundingBox())!;
    assert.ok(box.width >= 380, `${box.width}`);
    assert.ok((await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")) as number <= 0);
    await page.close();
  });

  it("the Tanya Materi title keeps its colored icon in both states", async () => {
    const page = await ready();
    const icon = () => page.locator('[data-testid="panel-chat"] h2').evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    assert.ok((await icon()).includes("url("));
    await expand(page).click();
    assert.ok((await icon()).includes("url("));
    await page.close();
  });

  it("with reduced motion the dialog does not animate", async () => {
    const page = await open();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await expand(page).click();
    const d = await dialog(page).evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
    assert.ok(d <= 0.001, `${d}`);
    await page.close();
  });
});

describe("UI chat answer formatting", () => {
  it("shows a numbered answer as a real list", async () => {
    const page = await open({ chat: () => j({ answer: "Bagiannya:\n1. Pembuka\n2. **Isi**\n3. Penutup", sources: [135] }) });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    await page.getByLabel("Pertanyaan").fill("apa saja");
    await page.getByRole("button", { name: "Kirim" }).click();
    const items = page.locator(".bubble.bot li");
    await items.first().waitFor();
    assert.equal(await items.count(), 3);
    assert.equal(await page.locator(".bubble.bot li strong").innerText(), "Isi");
    assert.equal(await page.locator(".bubble.bot ol").count(), 1);
    await page.close();
  });
});

describe("UI full screen panels", () => {
  const CARDS = [{ front: "Array", back: "Struktur data berukuran tetap.", start: 135 }];
  const ready = async (width = 1280) => {
    const page = await open({ width, cards: () => j({ cards: CARDS }) });
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    return page;
  };
  const PANELS = ["Transkrip Dua Bahasa", "Ringkasan Per Bagian", "Poin Kunci", "Kartu Belajar"];

  for (const name of PANELS) {
    it(`"${name}" opens as a floating dialog, Esc closes it and focus returns to its button`, async () => {
      const page = await ready();
      const btn = page.getByRole("button", { name: `Perbesar ${name}` });
      await btn.click();
      const dlg = page.getByRole("dialog", { name });
      await dlg.waitFor();
      await page.waitForTimeout(400); // let the short pop-in finish before measuring
      const box = (await dlg.boundingBox())!;
      assert.ok(box.width >= 1280 * 0.9, `${name}: ${box.width}`);
      assert.equal(await page.getByRole("dialog").count(), 1);
      await page.keyboard.press("Escape");
      assert.equal(await page.getByRole("dialog").count(), 0);
      assert.equal(await page.evaluate(`document.activeElement.getAttribute("aria-label")`), `Perbesar ${name}`);
      await page.close();
    });
  }

  it("closing a full-screen panel keeps its content: search text and a flipped card", async () => {
    const page = await ready();
    await page.getByLabel("Cari di transkrip").fill("array");
    await page.getByRole("button", { name: "Perbesar Transkrip Dua Bahasa" }).click();
    await page.getByRole("dialog", { name: "Transkrip Dua Bahasa" }).waitFor();
    assert.equal(await page.getByLabel("Cari di transkrip").inputValue(), "array");
    await page.keyboard.press("Escape");
    assert.equal(await page.getByLabel("Cari di transkrip").inputValue(), "array");
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByRole("button", { name: "Tampilkan jawaban" }).click();
    await page.getByRole("button", { name: "Perbesar Kartu Belajar" }).click();
    await page.getByRole("dialog", { name: "Kartu Belajar" }).getByTestId("card-back").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("card-back").count(), 1);
    await page.close();
  });

  it("each full-screen panel fits a phone without horizontal scroll", async () => {
    const page = await ready(390);
    await page.getByRole("button", { name: "Buat Kartu Belajar" }).click();
    await page.getByTestId("card-front").waitFor();
    for (const name of PANELS) {
      await page.getByRole("button", { name: `Perbesar ${name}` }).click();
      await page.getByRole("dialog", { name }).waitFor();
      await page.waitForTimeout(350);
      assert.ok((await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")) as number <= 0, name);
      await page.keyboard.press("Escape");
    }
    await page.close();
  });
});

describe("UI buddy logo and header", () => {
  const anim = (page: Page, sel: string) =>
    page.locator(sel).first().evaluate((el) => { const c = getComputedStyle(el); return { name: c.animationName, dur: parseFloat(c.animationDuration) }; });

  it("the header keeps its texts and has a Panduan button", async () => {
    const page = await open();
    await login(page);
    await page.getByText("EngLecture Buddy").first().waitFor();
    await page.getByText("Pahami materi kuliah berbahasa Inggris").first().waitFor();
    await page.locator(".topbar").getByRole("button", { name: "Panduan" }).waitFor();
    await page.close();
  });

  it("the buddy blinks and bobs gently", async () => {
    const page = await open();
    await login(page);
    const eye = await anim(page, ".topbar .buddy-eye");
    assert.equal(eye.name, "blink-eye");
    assert.ok(eye.dur > 0.001);
    assert.equal((await anim(page, ".topbar .logo")).name, "bob");
    await page.close();
  });

  it("with reduced motion the buddy stays still", async () => {
    const page = await open();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    assert.ok((await anim(page, ".topbar .buddy-eye")).dur <= 0.001);
    assert.ok((await anim(page, ".topbar .logo")).dur <= 0.001);
    await page.close();
  });

  it("the access screen shows the buddy too", async () => {
    const page = await open();
    assert.ok((await page.locator(".gate-hero .buddy-eye").count()) >= 2);
    await page.close();
  });
});

describe("UI guide", () => {
  const cfg = () => import("../src/config");
  const dlg = (page: Page) => page.getByRole("dialog", { name: "Panduan" });

  it("opens an interactive tour from the header and can switch to the full guide", async () => {
    const c = await cfg();
    const page = await open();
    await login(page);
    const btn = page.locator(".topbar").getByRole("button", { name: "Panduan" });
    await btn.click();
    await page.getByRole("dialog", { name: "Panduan langkah demi langkah" }).waitFor();
    await page.getByRole("button", { name: "Akses Panduan Lengkap" }).click();
    await dlg(page).waitFor();
    for (const h of ["Cara memakai", "Batasan"]) await dlg(page).getByRole("heading", { name: h }).waitFor();
    const text = await dlg(page).innerText();
    for (const part of [`${c.MAX_AUDIO_SECONDS / 60} menit`, `${c.MAX_FILE_BYTES / 1048576} MB`, `${c.MAX_UPLOADS_PER_DAY} kali`, `${c.MAX_QUESTION_CHARS} karakter`, `${c.MAX_HISTORY_TURNS} tanya-jawab`, ".mp3", "tidak ada di materi", "browser ini"]) {
      assert.ok(text.includes(part), `missing "${part}"`);
    }
    assert.equal(await page.getByRole("dialog").count(), 1);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 0);
    await page.close();
  });

  for (const width of [1280, 390]) {
    it(`keeps the tour bubble off the highlighted element at ${width}px (landing and results)`, async () => {
      const page = await open({ width });
      const check = async (label: string) => {
        await page.locator(".topbar").getByRole("button", { name: "Panduan" }).click();
        const bubble = page.locator(".tour-bubble");
        await bubble.waitFor();
        const next = page.getByRole("button", { name: /^(Lanjut|Selesai)$/ });
        for (let i = 0; i < 12; i++) {
          await page.waitForTimeout(700); // scrolling and placing settle
          const target = page.locator(".tour-target");
          if (await target.count()) {
            const t = (await target.first().boundingBox())!, b = (await bubble.boundingBox())!;
            const vh = page.viewportSize()!.height;
            const top = Math.max(t.y, 0), bottom = Math.min(t.y + t.height, vh);
            const overlap = Math.min(t.x + t.width, b.x + b.width) > Math.max(t.x, b.x) && Math.min(bottom, b.y + b.height) > Math.max(top, b.y);
            // the part of the element that is on screen must not sit under the bubble; a taller-than-screen element keeps its beginning visible instead
            const tall = t.height > vh - b.height - 48;
            assert.ok(!overlap || tall, `${label} step ${i + 1}: bubble covers the target`);
            if (tall) assert.ok(t.y >= -2 && t.y < vh - b.height, `${label} step ${i + 1}: top of the tall target is not visible`);
          }
          if (await page.getByRole("button", { name: "Selesai" }).count()) { await next.click(); break; }
          await next.click();
        }
      };
      await login(page);
      await check("landing");
      await upload(page);
      await page.getByTestId("session-card").waitFor();
      await check("results");
      await page.close();
    });
  }

  it("highlights each target and moves through the tour with the bubble", async () => {
    const page = await open();
    await login(page);
    await page.locator(".topbar").getByRole("button", { name: "Panduan" }).click();
    await page.getByRole("dialog", { name: "Panduan langkah demi langkah" }).waitFor();
    await page.locator(".tour-cutout").waitFor();
    assert.equal(await page.locator(".tour-backdrop").count(), 1);
    await page.getByRole("button", { name: "Lanjut" }).click();
    await page.getByText("Langkah 2 dari").waitFor();
    await page.keyboard.press("ArrowLeft");
    await page.getByText("Langkah 1 dari").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 0);
    await page.close();
  });
});

describe("UI first visit", () => {
  const tour = (page: Page) => page.getByRole("dialog", { name: "Panduan langkah demi langkah" });
  const welcome = (page: Page) => page.getByRole("dialog", { name: /Selamat datang/ });
  const wrong = () => ({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Kode akses salah." }) });

  it("a new user is offered the interactive guide right after entering the class, not forced into it", async () => {
    const page = await open({ firstVisit: true });
    await login(page);
    await welcome(page).waitFor();
    assert.equal(await tour(page).count(), 0);
    await page.getByRole("button", { name: /Mulai panduan/ }).waitFor();
    await page.getByRole("button", { name: "Lewati dulu" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("englecture:tour-seen")), "1");
    await page.close();
  });

  it("skipping the offer leaves the app ready to use and opens no guide", async () => {
    const page = await open({ firstVisit: true });
    await login(page);
    await welcome(page).waitFor();
    await page.getByRole("button", { name: "Lewati dulu" }).click();
    await welcome(page).waitFor({ state: "detached" });
    assert.equal(await tour(page).count(), 0);
    await page.getByLabel(/Saya punya izin merekam/).check(); // the page behind is not locked
    await page.close();
  });

  it("Escape also skips the offer", async () => {
    const page = await open({ firstVisit: true });
    await login(page);
    await welcome(page).waitFor();
    await page.keyboard.press("Escape");
    await welcome(page).waitFor({ state: "detached" });
    assert.equal(await tour(page).count(), 0);
    await page.close();
  });

  it("accepting the offer starts the guide, with the spotlight exactly on the highlighted element", async () => {
    const page = await open({ firstVisit: true });
    await login(page);
    await welcome(page).waitFor();
    await page.getByRole("button", { name: /Mulai panduan/ }).click();
    await tour(page).waitFor();
    await page.getByText("Langkah 1 dari").waitFor();
    assert.equal(await welcome(page).count(), 0);
    await page.waitForTimeout(900); // the entrance animation has finished
    const t = (await page.locator(".tour-target").first().boundingBox())!;
    const c = (await page.locator(".tour-cutout").boundingBox())!;
    assert.ok(Math.abs(c.x + 7 - t.x) <= 2 && Math.abs(c.y + 7 - t.y) <= 2, `cutout (${c.x},${c.y}) is off the target (${t.x},${t.y})`);
    await page.close();
  });

  it("the offer does not come back for someone who has already seen it", async () => {
    const page = await open({ firstVisit: true });
    await login(page);
    await welcome(page).waitFor();
    await page.getByRole("button", { name: "Lewati dulu" }).click();
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await login(page);
    await page.waitForTimeout(1500);
    assert.equal(await welcome(page).count(), 0);
    assert.equal(await tour(page).count(), 0);
    await page.close();
  });

  it("a wrong code keeps the user at the gate and does not use up the offer", async () => {
    const page = await open({ firstVisit: true, quota: wrong });
    await tryLogin(page, "salah");
    await page.getByText(/Kode akses salah/).waitFor();
    await page.waitForTimeout(1500);
    assert.equal(await welcome(page).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("englecture:tour-seen")), null);
    await page.close();
  });
});

describe("UI hints for first-time users", () => {
  it("the access screen says where the code comes from", async () => {
    const page = await open();
    await page.getByText("Kode akses diberikan oleh ketua kelas atau dosen").waitFor();
    await page.close();
  });

  it("while the consent box is empty the upload area says why its buttons are grey, and the hint goes away once ticked", async () => {
    const page = await open();
    await login(page);
    const hint = page.getByTestId("consent-hint");
    await hint.waitFor();
    assert.match(await hint.innerText(), /Centang kotak izin/);
    await page.getByLabel(/Saya punya izin merekam/).check();
    assert.equal(await hint.count(), 0);
    await page.close();
  });

  it("pressing the grey upload button explains what to do instead of doing nothing", async () => {
    const page = await open();
    await login(page);
    await page.locator("label.upload").dispatchEvent("click");
    await page.getByRole("alert").filter({ hasText: "Centang kotak persetujuan dulu" }).waitFor();
    await page.close();
  });

  it("the transcript explains the minute buttons while there is audio to play", async () => {
    const page = await open();
    await login(page);
    await upload(page);
    await page.getByText("ID:An array is fixed.").waitFor();
    const hint = page.getByText(/Tekan angka menit/);
    await hint.waitFor();
    // The example in the hint must look like the real buttons, or the hint teaches the wrong thing.
    const example = (await hint.innerText()).match(/\[\d+:\d+\]/)?.[0];
    const label = (await page.locator("button.min").first().innerText()).trim();
    assert.ok(example, "the hint gives no example of a minute button");
    assert.equal(example.replace(/\d/g, "9"), label.replace(/\d/g, "9"), `the hint shows ${example} but the real button reads ${label}`);
    await page.close();
  });

  it("a file the browser cannot decode gets a message that says what to try next", async () => {
    const page = await open();
    await login(page);
    await page.addInitScript(() => { AudioContext.prototype.decodeAudioData = () => Promise.reject(new DOMException("boom", "EncodingError")); });
    await page.reload();
    await upload(page);
    const alert = page.getByRole("alert").filter({ hasText: "tidak bisa diproses" });
    await alert.waitFor();
    const text = await alert.innerText();
    for (const part of ["memori", "potong", ".mp3", "Salin info masalah"]) assert.ok(text.includes(part), `missing "${part}" in: ${text}`);
    await page.close();
  });

  it("a file the browser cannot even open says it may be damaged and suggests converting it", async () => {
    const page = await open();
    await login(page);
    await page.getByLabel(/Saya punya izin merekam/).check();
    await page.getByTestId("file-input").setInputFiles({ name: "rusak.m4a", mimeType: "audio/mp4", buffer: Buffer.from("bukan audio") });
    const alert = page.getByRole("alert").filter({ hasText: "tidak bisa dibuka" });
    await alert.waitFor();
    const text = await alert.innerText();
    for (const part of ["rusak", ".mp3", ".wav"]) assert.ok(text.includes(part), `missing "${part}" in: ${text}`);
    await page.close();
  });
});
