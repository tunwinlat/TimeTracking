import { describe, it, expect } from 'bun:test'
import { isExternalUrl } from '../validation'

describe('isExternalUrl (SSRF protection)', () => {
  it('allows normal external URLs', () => {
    expect(isExternalUrl('https://example.com')).toBe(true)
    expect(isExternalUrl('http://google.com')).toBe(true)
    expect(isExternalUrl('https://api.craft.do')).toBe(true)
  })

  it('blocks basic localhost variants', () => {
    expect(isExternalUrl('http://localhost')).toBe(false)
    expect(isExternalUrl('http://127.0.0.1')).toBe(false)
    expect(isExternalUrl('http://[::1]')).toBe(false)
  })

  it('blocks standard IPv4 private/reserved ranges', () => {
    expect(isExternalUrl('http://10.0.0.1')).toBe(false)
    expect(isExternalUrl('http://172.16.0.1')).toBe(false)
    expect(isExternalUrl('http://192.168.1.1')).toBe(false)
    expect(isExternalUrl('http://169.254.169.254')).toBe(false)
    expect(isExternalUrl('http://0.0.0.0')).toBe(false)
  })

  it('blocks IPv4-mapped IPv6 address variants (loopback)', () => {
    expect(isExternalUrl('http://[::ffff:127.0.0.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:7f00:1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:127.1.0.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:7f01:1]/')).toBe(false)
  })

  it('blocks IPv4-mapped IPv6 address variants (private)', () => {
    // 10.0.0.0/8
    expect(isExternalUrl('http://[::ffff:10.0.0.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:a00:1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:0a00:1]/')).toBe(false)

    // 172.16.0.0/12
    expect(isExternalUrl('http://[::ffff:172.16.0.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:ac10:1]/')).toBe(false)

    // 192.168.0.0/16
    expect(isExternalUrl('http://[::ffff:192.168.1.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:c0a8:101]/')).toBe(false)
  })

  it('blocks IPv4-mapped IPv6 address variants (link-local/unspecified)', () => {
    // 169.254.0.0/16
    expect(isExternalUrl('http://[::ffff:169.254.1.1]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:a9fe:101]/')).toBe(false)

    // 0.0.0.0
    expect(isExternalUrl('http://[::ffff:0.0.0.0]/')).toBe(false)
    expect(isExternalUrl('http://[::ffff:0:0]/')).toBe(false)
  })
})
