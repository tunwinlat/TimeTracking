import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, test, expect, beforeEach, mock, afterEach } from 'bun:test';
import { GlobalWindow } from 'happy-dom';

const window = new GlobalWindow();
global.document = window.document as any;
global.window = window as any;
global.navigator = window.navigator as any;
global.Error = window.Error as any;

import SetupPage from './page';

mock.module('next/navigation', () => ({
  useRouter: () => ({
    push: mock(),
  }),
}));

const mockToastSuccess = mock();
const mockToastError = mock();

mock.module('sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
  },
}));

describe('SetupPage', () => {
  let mockFetch: any;

  beforeEach(() => {
    mockToastSuccess.mockClear();
    mockToastError.mockClear();

    mockFetch = mock().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ needsSetup: true }),
    });
    global.fetch = mockFetch;
  });

  afterEach(() => {
    mock.restore();
    document.body.innerHTML = '';
  });

  test('handles form submission error gracefully with provided error message', async () => {
    const user = userEvent.setup({ document: global.document as any });
    const { container } = render(<SetupPage />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    const usernameInput = container.querySelector('input#username') as HTMLInputElement;
    const emailInput = container.querySelector('input#email') as HTMLInputElement;
    const passwordInput = container.querySelector('input#password') as HTMLInputElement;
    const confirmPasswordInput = container.querySelector('input#confirmPassword') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    await user.type(usernameInput, 'testadmin');
    await user.type(emailInput, 'admin@test.com');
    await user.type(passwordInput, 'longpassword123');
    await user.type(confirmPasswordInput, 'longpassword123');

    // Mock fetch to fail for the form submission
    mockFetch.mockImplementation(async (url: string, options: any) => {
      if (options?.method === 'POST') {
        return {
          ok: false,
          json: () => Promise.resolve({ error: "Custom setup error" }),
        };
      }
      return { ok: true, json: () => Promise.resolve({ needsSetup: true }) };
    });

    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Custom setup error");
    });
  });

  test('handles default form submission error when missing error property', async () => {
    const user = userEvent.setup({ document: global.document as any });
    const { container } = render(<SetupPage />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    const usernameInput = container.querySelector('input#username') as HTMLInputElement;
    const emailInput = container.querySelector('input#email') as HTMLInputElement;
    const passwordInput = container.querySelector('input#password') as HTMLInputElement;
    const confirmPasswordInput = container.querySelector('input#confirmPassword') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    await user.type(usernameInput, 'testadmin');
    await user.type(emailInput, 'admin@test.com');
    await user.type(passwordInput, 'longpassword123');
    await user.type(confirmPasswordInput, 'longpassword123');

    // Mock fetch to fail for the form submission without error message
    mockFetch.mockImplementation(async (url: string, options: any) => {
      if (options?.method === 'POST') {
        return {
          ok: false,
          json: () => Promise.resolve({}), // missing error property
        };
      }
      return { ok: true, json: () => Promise.resolve({ needsSetup: true }) };
    });

    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("Failed to complete setup");
    });
  });

  test('handles general fetch errors during form submission', async () => {
    const user = userEvent.setup({ document: global.document as any });
    const { container } = render(<SetupPage />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    const usernameInput = container.querySelector('input#username') as HTMLInputElement;
    const emailInput = container.querySelector('input#email') as HTMLInputElement;
    const passwordInput = container.querySelector('input#password') as HTMLInputElement;
    const confirmPasswordInput = container.querySelector('input#confirmPassword') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    await user.type(usernameInput, 'testadmin');
    await user.type(emailInput, 'admin@test.com');
    await user.type(passwordInput, 'longpassword123');
    await user.type(confirmPasswordInput, 'longpassword123');

    // Mock fetch to throw an error completely
    mockFetch.mockImplementation(async (url: string, options: any) => {
      if (options?.method === 'POST') {
        throw new Error("Network failure");
      }
      return { ok: true, json: () => Promise.resolve({ needsSetup: true }) };
    });

    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
    });

    const errorMsg = mockToastError.mock.calls[0][0];
    expect(errorMsg === "Network failure" || errorMsg === "Setup failed").toBe(true);
  });
});
