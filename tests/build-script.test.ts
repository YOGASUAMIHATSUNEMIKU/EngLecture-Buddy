import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, symlinkSync, existsSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// On Windows `process.argv[1]` ("C:\...") never equals `import.meta.url` ("file:///C:/..."),
// which silently made `npm run build` do nothing. A symlinked entry path reproduces the same
// argv-vs-url mismatch on any OS: the script must build no matter how it is invoked.
describe("build script", () => {
  it("builds dist/app.js even when invoked through a path that differs from the module URL", () => {
    const root = process.cwd();
    const dir = mkdtempSync(path.join(tmpdir(), "eb-build-"));
    const link = path.join(dir, "build-link.mjs");
    symlinkSync(path.join(root, "build.mjs"), link);
    const out = path.join(root, "dist", "app.js");
    if (existsSync(out)) rmSync(out);
    try {
      execFileSync(process.execPath, [link], { cwd: root, stdio: "pipe" });
      assert.ok(existsSync(out), "dist/app.js was not produced");
      assert.ok(statSync(out).size > 100_000);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
