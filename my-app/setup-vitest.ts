import '@testing-library/jest-dom'
import { vi } from 'vitest'

global.fetch = vi.fn() as unknown as typeof fetch
