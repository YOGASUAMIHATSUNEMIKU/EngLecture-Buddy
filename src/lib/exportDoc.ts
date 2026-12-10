import { UNCLEAR_LABEL } from "../config";
import { sanitizeCards } from "./cards";
import { formatMinute } from "./format";
import type { Note, Section } from "./types";

// Study notes as a Word file (HTML with a .doc name, which Word opens) or a PDF (the browser's print dialog, "Save as PDF").
// Everything that comes from a lecture goes through escapeHtml: transcripts and AI answers are text, never markup.

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const STYLE = `body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#111;margin:24px}
h1{font-size:20pt;margin:0 0 12px}h2{font-size:14pt;margin:22px 0 8px;color:#1e40af}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:5px 7px;vertical-align:top;text-align:left}
th{background:#e8eefc}td:first-child{white-space:nowrap;width:56px}tr{page-break-inside:avoid}li{margin:3px 0}`;

/** A whole HTML page for one note. Section summaries are optional: they are not stored in notes, so the caller passes what is on screen. */
export function exportHtml(note: Note, sections?: Section[] | null): string {
  const e = escapeHtml;
  const rows = note.segments.map((s) =>
    `<tr><td>${formatMinute(s.start)}</td><td>${s.unclear ? UNCLEAR_LABEL : e(s.en)}</td><td>${s.unclear || !s.idn ? "" : e(s.idn)}</td></tr>`);
  const parts = [
    `<h1>${e(note.title)}</h1>`,
    `<h2>Transkrip Dua Bahasa</h2><table><thead><tr><th>Menit</th><th>English</th><th>Indonesia</th></tr></thead><tbody>${rows.join("")}</tbody></table>`,
  ];
  if (note.keyPoints.length) parts.push(`<h2>Poin Kunci</h2><ul>${note.keyPoints.map((k) => `<li>${e(k.text)} (${formatMinute(k.start)})</li>`).join("")}</ul>`);
  if (sections?.length) parts.push(`<h2>Ringkasan Per Bagian</h2><ul>${sections.map((s) => `<li><strong>${e(s.title)}</strong> (${formatMinute(s.start)}) — ${e(s.summary)}</li>`).join("")}</ul>`);
  const cards = sanitizeCards(note.cards); // stored notes can be old or damaged
  if (cards) parts.push(`<h2>Kartu Belajar</h2><ul>${cards.map((c) => `<li><strong>${e(c.front)}</strong> — ${e(c.back)} (${formatMinute(c.start)})</li>`).join("")}</ul>`);
  return `<!DOCTYPE html>\n<html lang="id"><head><meta charset="utf-8"><title>${e(note.title)}</title><style>${STYLE}</style></head><body>${parts.join("")}</body></html>`;
}

/** A safe file name: no characters a file system rejects, at most 100 characters, "catatan" when nothing is left. */
export function docFileName(title: string, ext: string): string {
  const base = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().replace(/^\.+/, "").slice(0, 100).trim();
  return `${base || "catatan"}.${ext}`;
}

/** Downloads the note as a Word file (HTML inside; a byte order mark makes Word read it as UTF-8). */
export function downloadWord(note: Note, sections?: Section[] | null): void {
  const url = URL.createObjectURL(new Blob(["﻿", exportHtml(note, sections)], { type: "application/msword" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: docFileName(note.title, "doc") });
  a.click();
  URL.revokeObjectURL(url);
}

/** Opens the browser's print dialog for the note from a hidden frame; "Save as PDF" there makes the PDF. */
export function printPdf(note: Note, sections?: Section[] | null): void {
  document.querySelectorAll("iframe[data-print]").forEach((f) => f.remove());
  const frame = document.createElement("iframe");
  frame.setAttribute("data-print", "");
  frame.setAttribute("aria-hidden", "true");
  frame.title = "Dokumen untuk dicetak";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.addEventListener("afterprint", () => frame.remove());
    w.focus();
    w.print();
  };
  frame.srcdoc = exportHtml(note, sections);
  document.body.appendChild(frame);
  setTimeout(() => frame.remove(), 5 * 60 * 1000); // some browsers never report that printing ended
}
