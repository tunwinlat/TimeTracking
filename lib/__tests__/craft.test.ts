import { describe, expect, test, mock, beforeEach, afterEach } from 'bun:test';
import { syncTaskToCraft } from '../craft';

const originalFetch = global.fetch;

describe('syncTaskToCraft error handling', () => {
  beforeEach(() => {
    // Basic mock for fetch
    global.fetch = mock(() => Promise.resolve(new Response(JSON.stringify({}), { status: 200 })));
  });

  afterEach(() => {
    global.fetch = originalFetch;
    mock.restore();
  });

  const getMockTask = () => ({
    id: 'task-1',
    title: 'Test Task',
    totalDuration: 3600,
    createdAt: new Date(),
    updatedAt: new Date(),
    userId: 'user-1',
    status: 'completed',
    dateStr: '2024-03-13',
    order: 0,
    startedAt: new Date(),
    endedAt: new Date(),
    notes: null,
    craftDocId: null,
    craftDocUrl: null,
    craftFolderId: null,
    craftSyncedAt: null,
    craftSyncStatus: null,
    craftSyncError: null
  } as any);

  test('should handle network errors gracefully and return formatted error', async () => {
    // Simulate a network failure before reaching the inner functions
    global.fetch = mock(() => Promise.reject(new Error('Network connection failed')));

    const result = await syncTaskToCraft(
      'https://api.craft.do',
      'fake-api-key',
      'folder-123',
      getMockTask()
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    // Error is caught by findOrCreateDateFolder and passed up
    expect(result.error).toContain('Network connection failed');
  });

  test('should catch unexpected synchronous errors in the main catch block', async () => {
    const mockTask = getMockTask();

    // Allow findOrCreateDateFolder to succeed by mocking a successful response for folder creation
    global.fetch = mock((url) => {
      if (url.toString().includes('/folders')) {
         return Promise.resolve(new Response(JSON.stringify({
           items: [{ id: 'folder-123', name: 'March 13, 2024' }]
         }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });

    // Simulate a missing startedAt/endedAt to trigger a TypeError during formatDate execution
    // inside the try block of syncTaskToCraft
    mockTask.startedAt = undefined;
    mockTask.endedAt = undefined;

    const result = await syncTaskToCraft(
      'https://api.craft.do',
      'fake-api-key',
      'folder-123',
      mockTask
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    // Our target error handling in craft.ts syncTaskToCraft main catch block catches this TypeError
    // Note: JS engines differ in message for this error. V8 (Node/Bun) throws "date.toISOString is not a function"
    expect(result.error).toMatch(/(undefined is not an object|is not a function)/);
  });

  test('should handle unknown errors thrown as strings', async () => {
    // We can simulate an unknown error by throwing a string in the fetch mock
    global.fetch = mock(() => {
      throw 'A string error';
    });

    const mockTask = getMockTask();

    const result = await syncTaskToCraft(
      'https://api.craft.do',
      'fake-api-key',
      'folder-123',
      mockTask
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    // Falls back to string representation or 'Unknown error'
    expect(typeof result.error).toBe('string');
  });

  test('should catch errors when deleting existing document fails but continue', async () => {
    let deleteCalled = false;
    global.fetch = mock((url, options) => {
      if (url.toString().includes('/folders')) {
         return Promise.resolve(new Response(JSON.stringify({
           items: [{ id: 'folder-123', name: 'March 13, 2024' }]
         }), { status: 200 }));
      }
      if (url.toString().includes('/documents') && options?.method === 'DELETE') {
         deleteCalled = true;
         return Promise.reject(new Error('Failed to delete document'));
      }
      if (url.toString().includes('/documents') && options?.method === 'POST') {
         // Return fake created document with items array (Craft API returns items array)
         return Promise.resolve(new Response(JSON.stringify({
           items: [{ id: 'new-doc-123', title: 'Test Task' }]
         }), { status: 200 }));
      }
      if (url.toString().includes('/blocks')) {
         // Mock insert result correctly
         return Promise.resolve(new Response(JSON.stringify({ items: [] }), { status: 200 }));
      }
      // For findDocumentByTitle
      return Promise.resolve(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    });

    const mockTask = getMockTask();

    const result = await syncTaskToCraft(
      'https://api.craft.do',
      'fake-api-key',
      'folder-123',
      mockTask,
      'existing-doc-123', // Pass existing doc ID
      undefined,
      undefined,
      true // updateMode = true
    );

    // It should have caught the delete error, logged a warning, and continued to succeed
    expect(deleteCalled).toBe(true);
    expect(result.success).toBe(true);
    expect(result.docId).toBe('new-doc-123');
  });
});
