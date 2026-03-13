import { describe, test, expect } from "bun:test";
import { formatDuration, formatTime, formatDate, toDateTimeLocal } from "./time-utils";

describe("time-utils", () => {
  describe("formatDuration", () => {
    test("formats 0 seconds correctly", () => {
      expect(formatDuration(0)).toBe("00:00:00");
    });

    test("formats seconds under a minute", () => {
      expect(formatDuration(45)).toBe("00:00:45");
    });

    test("formats exactly one minute", () => {
      expect(formatDuration(60)).toBe("00:01:00");
    });

    test("formats minutes and seconds", () => {
      expect(formatDuration(125)).toBe("00:02:05");
    });

    test("formats exactly one hour", () => {
      expect(formatDuration(3600)).toBe("01:00:00");
    });

    test("formats hours, minutes, and seconds", () => {
      expect(formatDuration(3665)).toBe("01:01:05");
      expect(formatDuration(36000)).toBe("10:00:00");
    });
  });

  describe("formatTime", () => {
    test("formats date to en-US local time string", () => {
      const date = new Date(2024, 0, 1, 14, 30, 45);
      const formatted = formatTime(date);

      // Expected format like "02:30:45 PM"
      expect(formatted).toMatch(/^(0[1-9]|1[0-2]):[0-5]\d:[0-5]\d (AM|PM)$/);

      // Verify against exact expected output from Intl
      const expected = new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(date);
      expect(formatted).toBe(expected);
    });
  });

  describe("formatDate", () => {
    test("formats date to en-US local date string", () => {
      const date = new Date(2024, 0, 15);
      const formatted = formatDate(date);

      // Verify against exact expected output from Intl
      const expected = new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(date);
      expect(formatted).toBe(expected);

      // Example of expected pattern matching for extra safety
      expect(formatted).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    });
  });

  describe("toDateTimeLocal", () => {
    test("formats date to datetime-local input string with single-digit values padded", () => {
      const date = new Date(2024, 2, 5, 9, 5); // March 5, 2024, 09:05
      const formatted = toDateTimeLocal(date);
      expect(formatted).toBe("2024-03-05T09:05");
    });

    test("formats date to datetime-local input string with double-digit values", () => {
      const date = new Date(2024, 11, 31, 23, 59); // Dec 31, 2024, 23:59
      const formatted = toDateTimeLocal(date);
      expect(formatted).toBe("2024-12-31T23:59");
    });
  });
});
