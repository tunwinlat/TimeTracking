import { expect, test, describe } from "bun:test";
import { cn } from "./utils";

describe("cn", () => {
  test("merges string classes", () => {
    expect(cn("a", "b")).toBe("a b");
    expect(cn("bg-red-500", "text-white")).toBe("bg-red-500 text-white");
  });

  test("handles conditional classes", () => {
    expect(cn("a", true && "b", false && "c")).toBe("a b");
    expect(cn("a", undefined, null, "", 0, "b")).toBe("a b");
  });

  test("handles arrays", () => {
    expect(cn(["a", "b"])).toBe("a b");
    expect(cn(["a", ["b", "c"]])).toBe("a b c");
  });

  test("handles objects", () => {
    expect(cn({ a: true, b: false, c: true })).toBe("a c");
  });

  test("resolves tailwind class conflicts", () => {
    expect(cn("px-2 py-1", "p-4")).toBe("p-4");
    expect(cn("bg-red-500", "bg-blue-500")).toBe("bg-blue-500");
    expect(cn("text-sm text-center", "text-lg")).toBe("text-center text-lg");
  });
});
