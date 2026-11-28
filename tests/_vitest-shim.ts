// Minimal vitest-compatible API on node:test, used only while vitest cannot be installed.
// When real vitest is available: delete this file and the "paths" entry in tsconfig.json.
import { describe, it, test } from "node:test";
import assert from "node:assert/strict";

function matchers(actual: any, negate: boolean) {
  const check = (ok: boolean, msg: string) => {
    if (negate ? ok : !ok) assert.fail((negate ? "NOT " : "") + msg);
  };
  const m: any = {
    toBe: (e: any) => check(Object.is(actual, e), `expected ${JSON.stringify(actual)} to be ${JSON.stringify(e)}`),
    toEqual: (e: any) => {
      let ok = true;
      try { assert.deepStrictEqual(actual, e); } catch { ok = false; }
      check(ok, `expected ${JSON.stringify(actual)} to equal ${JSON.stringify(e)}`);
    },
    toContain: (e: any) => check(actual.includes(e), `expected ${JSON.stringify(actual)} to contain ${JSON.stringify(e)}`),
    toBeNull: () => check(actual === null, `expected ${JSON.stringify(actual)} to be null`),
    toBeTruthy: () => check(!!actual, `expected ${JSON.stringify(actual)} to be truthy`),
    toHaveLength: (n: number) => check(actual.length === n, `expected length ${actual?.length} to be ${n}`),
    toMatch: (re: RegExp) => check(re.test(actual), `expected ${JSON.stringify(actual)} to match ${re}`),
    toThrow: (msg?: string | RegExp) => {
      let thrown: any = null;
      try { actual(); } catch (e) { thrown = e; }
      const ok = thrown !== null && (msg === undefined || (msg instanceof RegExp ? msg.test(String(thrown.message)) : String(thrown.message).includes(msg)));
      check(ok, `expected function to throw${msg ? " " + msg : ""}`);
    },
  };
  return m;
}
export function expect(actual: any) {
  const m = matchers(actual, false);
  m.not = matchers(actual, true);
  return m;
}
export { describe, it, test };
