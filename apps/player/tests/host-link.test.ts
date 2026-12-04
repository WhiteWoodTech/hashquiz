import { describe, expect, test } from 'bun:test'
import { hostUrl } from '../src/host-link'

describe('hostUrl', () => {
  test('points to the host dev server from the player dev port', () => {
    expect(hostUrl({ protocol: 'http:', hostname: '192.168.1.10', port: '3032' })).toBe('http://192.168.1.10:3031/host/')
  })
  test('uses the same origin in production', () => {
    expect(hostUrl({ protocol: 'https:', hostname: 'quiz.example.com', port: '' })).toBe('/host/')
  })
})
