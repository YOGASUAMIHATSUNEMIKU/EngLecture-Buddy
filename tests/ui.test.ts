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
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

const wavBuffer = async () => Buffer.from(await encodeWav(new Float32Array(16000 * 3), 16000).arrayBuffer());
const j = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

type Mocks = { transcribe?: () => any; chat?: (q: string) => any; translate?: (n: number, body: any) => any };
async function open(opts: { width?: number } & Mocks = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: opts.width ?? 1280, height: 900 } });
  page.setDefaultTimeout(8000);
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
  await page.goto(base);
  return page;
}

async function login(page: Page, code = "kelas-d") {
  await page.getByPlaceholder("Kode akses kelas").fill(code);
  await page.getByRole("button", { name: "Masuk" }).click();
}
async function upload(page: Page) {
  await page.getByLabel(/Saya punya izin merekam/).check();
  await page.getByTestId("file-input").setInputFiles({ name: "kuliah.wav", mimeType: "audio/wav", buffer: await wavBuffer() });
}

describe("UI", () => {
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
    assert.equal((page as any).__transcribeCalls ?? 0, 0);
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
