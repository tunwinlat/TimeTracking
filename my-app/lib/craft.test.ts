import { test, expect, describe, mock, afterEach, beforeEach } from "bun:test";
import { getCraftFolders } from "./craft";

describe("getCraftFolders", () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test("handles fetch error appropriately", async () => {
    // Mock fetch to reject with an error
    global.fetch = mock().mockRejectedValue(new Error("Network connection failed"));

    const result = await getCraftFolders("https://api.craft.do", "fake-api-key");

    // As observed in the code read
    expect(result.success).toBe(false);
    expect(result.error).toBe("Network connection failed");
  });

  test("handles successful fetch with valid structure", async () => {
    const mockData = {
      items: [
        { id: "folder1", name: "Folder 1", folders: [] }
      ]
    };

    global.fetch = mock().mockResolvedValue({
      ok: true,
      json: async () => mockData
    } as Response);

    const result = await getCraftFolders("https://api.craft.do", "fake-api-key");

    expect(result.success).toBe(true);
    expect(result.folders).toBeDefined();
    expect(result.folders?.length).toBe(1);
  });
});
