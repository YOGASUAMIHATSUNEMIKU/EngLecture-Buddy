import { describe, it, expect } from "vitest";
import { formatMinute, parseMinute } from "../src/lib/format";

describe("format", () => {
  it("formats seconds as MM:SS", () => {
    expect(formatMinute(135)).toBe("02:15");
  });
  it("allows minutes above 59", () => {
    expect(formatMinute(3725)).toBe("62:05");
  });
  it("parses MM:SS back to seconds", () => {
    expect(parseMinute("02:15")).toBe(135);
  });
});
