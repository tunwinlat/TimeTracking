import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from './page'

const mockPush = vi.fn()
const mockCheckAuth = vi.fn()
const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()

// Mock next/navigation
vi.mock('next/navigation', () => {
  return {
    useRouter: vi.fn(),
  }
})

// Mock auth provider
vi.mock('@/components/auth-provider', () => {
  return {
    useAuth: vi.fn(),
  }
})

// Mock sonner toast
vi.mock('sonner', () => {
  return {
    toast: {
      success: vi.fn(),
      error: vi.fn(),
    },
  }
})

import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { toast } from 'sonner'

describe('LoginPage', () => {
  let globalFetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockPush.mockReset()
    vi.mocked(useRouter).mockReturnValue({ push: mockPush } as unknown as ReturnType<typeof useRouter>)

    mockCheckAuth.mockReset()
    vi.mocked(useAuth).mockReturnValue({ checkAuth: mockCheckAuth } as unknown as ReturnType<typeof useAuth>)

    mockToastSuccess.mockReset()
    vi.mocked(toast.success).mockImplementation(mockToastSuccess)

    mockToastError.mockReset()
    vi.mocked(toast.error).mockImplementation(mockToastError)

    // Mock the initial fetch call for setup check
    globalFetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ needsSetup: false })
    })
    globalThis.fetch = globalFetchMock as unknown as typeof fetch
  })

  afterEach(() => {
  })

  it('renders loading state initially while checking setup', () => {
    // We delay the fetch resolution to ensure the component is stuck in loading
    let resolveFetch: (value: unknown) => void = () => {}
    globalFetchMock.mockReturnValue(new Promise(resolve => {
      resolveFetch = resolve
    }))

    render(<LoginPage />)

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    resolveFetch({ json: () => Promise.resolve({ needsSetup: false }) })
  })

  it('redirects to setup if needsSetup is true', async () => {
    globalFetchMock.mockResolvedValueOnce({
      json: () => Promise.resolve({ needsSetup: true })
    })

    render(<LoginPage />)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/setup')
    })
  })

  it('renders the login form after setup check', async () => {
    render(<LoginPage />)

    // Wait for the form to appear (setup check resolves)
    await waitFor(() => {
      expect(screen.getByText('Time Tracker')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument()
  })

  it('handles successful login and redirects', async () => {
    const user = userEvent.setup()
    globalFetchMock.mockImplementation((url) => {
      if (url === '/api/auth/setup') return Promise.resolve({ json: () => Promise.resolve({ needsSetup: false }) })
      if (url === '/api/auth/login') return Promise.resolve({ ok: true })
      return Promise.reject()
    })

    render(<LoginPage />)

    // Wait for form to appear
    await screen.findByRole('button', { name: 'Sign In' })

    await user.type(screen.getByLabelText('Username'), 'testuser')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(globalFetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: 'testuser', password: 'password123' }),
    })

    await waitFor(() => {
      expect(mockCheckAuth).toHaveBeenCalled()
      expect(toast.success).toHaveBeenCalledWith('Logged in successfully')
      expect(mockPush).toHaveBeenCalledWith('/')
    })
  })

  it('handles login failure and shows error toast', async () => {
    const user = userEvent.setup()
    globalFetchMock.mockImplementation((url) => {
      if (url === '/api/auth/setup') return Promise.resolve({ json: () => Promise.resolve({ needsSetup: false }) })
      if (url === '/api/auth/login') return Promise.resolve({ ok: false, json: () => Promise.resolve({ error: 'Invalid credentials' }) })
      return Promise.reject()
    })

    render(<LoginPage />)

    // Wait for form to appear
    await screen.findByRole('button', { name: 'Sign In' })

    await user.type(screen.getByLabelText('Username'), 'testuser')
    await user.type(screen.getByLabelText('Password'), 'wrongpassword')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(globalFetchMock).toHaveBeenCalledWith('/api/auth/login', {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: 'testuser', password: 'wrongpassword' }),
    })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Invalid credentials')
      expect(mockPush).not.toHaveBeenCalled()
    })
  })
})