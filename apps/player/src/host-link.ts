/** Ports of the dev servers (`hashquiz dev`, the apps' vite.config.ts). */
export const PLAYER_DEV_PORT = '3032'
export const HOST_DEV_PORT = '3031'

/**
 * URL of the host app, for « Créer un salon »: on the player dev port the host runs on :3031
 * (`/host/`); in production both apps share the origin (player at `/`, host at `/host/`).
 */
export function hostUrl(loc: Pick<Location, 'protocol' | 'hostname' | 'port'>): string {
  if (loc.port === PLAYER_DEV_PORT) return `${loc.protocol}//${loc.hostname}:${HOST_DEV_PORT}/host/`
  return '/host/'
}
