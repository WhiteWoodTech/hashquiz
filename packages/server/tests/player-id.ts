/** A valid private player id (32 hex) derived from a short readable name, for tests. */
export const pid = (name: string): string =>
  Buffer.from(name).toString('hex').padEnd(32, '0').slice(0, 32)
