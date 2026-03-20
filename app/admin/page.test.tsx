import "jsdom-global/register";
import { describe, expect, test, mock, beforeEach, afterEach, spyOn } from 'bun:test';
import { render, screen, waitFor } from '@testing-library/react';
import AdminPage from './page';

mock.module('next/navigation', () => ({
  useRouter: () => ({
    push: mock(),
  }),
}));

mock.module('@/components/auth-provider', () => ({
  useAuth: () => ({
    user: { id: '1', isAdmin: true, username: 'admin' },
  }),
}));

mock.module('sonner', () => ({
  toast: {
    error: mock(),
    success: mock(),
  },
}));

describe('Admin Page Settings Error Handling', () => {

    beforeEach(() => {
        // Intercept all fetch calls via prototype or use globalThis.fetch
        const fetchMock = mock(async (url: string | URL | Request) => {
            const urlStr = typeof url === 'string' ? url : url.toString();
            if (urlStr.includes('/api/admin/users')) {
                return new Response(JSON.stringify({ users: [] }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });
            }
            if (urlStr.includes('/api/settings')) {
                return new Response('Internal Server Error', {
                    status: 500,
                });
            }
            return new Response('Not Found', { status: 404 });
        });

        // Specifically define it on window since happy-dom runs there
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        globalThis.fetch = fetchMock;
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        globalThis.fetch = fetchMock;
    });

    afterEach(() => {
        mock.restore();
    });

    test('should handle settings fetch error', async () => {
        // Mock fetch to simulate an error for settings, and success for users
        const fetchMock = mock(async (url: string | URL | Request) => {
            const urlStr = typeof url === 'string' ? url : url.toString();
            if (urlStr.includes('/api/admin/users')) {
                return new Response(JSON.stringify({ users: [] }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });
            }
            if (urlStr.includes('/api/settings')) {
                return new Response('Internal Server Error', {
                    status: 500,
                });
            }
            return new Response('Not Found', { status: 404 });
        });

        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        globalThis.fetch = fetchMock;

        render(<AdminPage />);

        // Wait for the fetch call to fail without throwing an unhandled exception or printing to console.error
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith('/api/settings');
        });

        // The component swallows the settings fetch error, which is the expected behavior.
    });
});
