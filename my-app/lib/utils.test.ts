import { expect, test, describe } from "bun:test";
import { cn } from "./utils";

describe("cn", () => {
  test("merges basic classes", () => {
    expect(cn("bg-red-500", "text-white")).toBe("bg-red-500 text-white");
  });

  test("resolves Tailwind conflicts using twMerge", () => {
    expect(cn("bg-red-500", "bg-blue-500")).toBe("bg-blue-500");
    expect(cn("px-2 py-1", "p-4")).toBe("p-4");
  });

  test("handles conditional classes using clsx", () => {
    expect(cn("bg-red-500", { "text-white": true, "text-black": false })).toBe("bg-red-500 text-white");
  });

  test("handles arrays and nested arrays", () => {
    expect(cn(["bg-red-500", "text-white"])).toBe("bg-red-500 text-white");
    expect(cn(["bg-red-500", ["text-white", "font-bold"]])).toBe("bg-red-500 text-white font-bold");
  });

  test("handles null, undefined, and boolean values gracefully", () => {
    expect(cn("bg-red-500", null, undefined, false, true && "text-white")).toBe("bg-red-500 text-white");
  });
});
