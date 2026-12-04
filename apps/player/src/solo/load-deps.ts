import { setSoloDeps } from '../stores/solo'

let loading: Promise<void> | null = null

/**
 * Loads the real solo dependencies once, in their own chunk: on the first solo route, or when the gallery's
 * "Créer mes quiz en ligne" form sends a lead before any deck was opened.
 */
export function loadSoloDeps(): Promise<void> {
  loading ??= import('./deps').then(({ defaultSoloDeps }) => setSoloDeps(defaultSoloDeps()))
  return loading
}
