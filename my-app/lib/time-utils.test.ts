import { describe, it, expect } from "bun:test";
import { formatDuration } from "./time-utils";

describe("formatDuration", () => {
  it("formats 0 seconds correctly", () => {
    expect(formatDuration(0)).toBe("0s");
  });

  it("formats seconds only", () => {
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(1)).toBe("1s");
    expect(formatDuration(59)).toBe("59s");
  });

  it("formats minutes only", () => {
    expect(formatDuration(60)).toBe("1m");
    expect(formatDuration(120)).toBe("2m");
    expect(formatDuration(3540)).toBe("59m");
  });

  it("formats minutes and seconds", () => {
    expect(formatDuration(61)).toBe("1m 1s");
    expect(formatDuration(135)).toBe("2m 15s");
    expect(formatDuration(3599)).toBe("59m 59s");
  });

  it("formats hours only", () => {
    expect(formatDuration(3600)).toBe("1h");
    expect(formatDuration(7200)).toBe("2h");
  });

  it("formats hours and minutes", () => {
    expect(formatDuration(3660)).toBe("1h 1m");
    expect(formatDuration(3720)).toBe("1h 2m");
    expect(formatDuration(7260)).toBe("2h 1m");
  });

  it("formats hours and seconds", () => {
    expect(formatDuration(3601)).toBe("1h 1s");
    expect(formatDuration(3615)).toBe("1h 15s");
    expect(formatDuration(7205)).toBe("2h 5s");
  });

  it("formats hours, minutes, and seconds", () => {
    expect(formatDuration(3661)).toBe("1h 1m 1s");
    expect(formatDuration(3735)).toBe("1h 2m 15s");
    expect(formatDuration(7385)).toBe("2h 3m 5s");
  });
});
