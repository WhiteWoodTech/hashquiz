export interface PlayerState {
  /**
   * Private id: the player's browser draws it (`newPlayerId`) and only that browser and the
   * server or host know it. Whoever presents it is treated as this player, so it is never
   * broadcast to the room: events carry `publicId` instead.
   */
  id: string
  /** Public alias the room sees in its events, set by `GameEngine.addPlayer`. */
  publicId?: string
  pseudo: string
  email: string
  score: number
  joinedAt: number  // Unix ms
  /** Unix ms when the socket closed; absent while connected. Used for grace-period cleanup. */
  disconnectedAt?: number
}

/**
 * What the rest of the room may see about a player: `id` is the public alias, never the
 * private id, and the email stays on the host side.
 */
export interface PublicPlayer {
  id: string
  pseudo: string
  score: number
  joinedAt: number
}

/** A player the engine has admitted, so with a public alias. */
export type RoomPlayer = PlayerState & { publicId: string }

export const toPublicPlayer = (p: RoomPlayer): PublicPlayer =>
  ({ id: p.publicId, pseudo: p.pseudo, score: p.score, joinedAt: p.joinedAt })

const PLAYER_ID_RE = /^[0-9a-f]{32}$/

const randomHex = (bytes: number): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('')

/**
 * Draw a private player id: 128 random bits, hex. `crypto.getRandomValues` and not
 * `crypto.randomUUID`, which browsers only expose on HTTPS or localhost pages, while players
 * open the app on the LAN over plain http.
 */
export const newPlayerId = (): string => randomHex(16)

/** True for an id shaped like `newPlayerId`'s; anything else is refused. */
export const isPlayerId = (v: unknown): v is string => typeof v === 'string' && PLAYER_ID_RE.test(v)

/** Draw a public alias. Short: it only needs to be unique within a room. */
export const newPublicId = (): string => randomHex(6)

export interface Score {
  /** The player's public alias (`PublicPlayer.id`), never the private id. */
  playerId: string
  pseudo: string
  score: number
  delta: number     // points gained this round
}

export interface PodiumEntry {
  rank: number
  /** The player's public alias (`PublicPlayer.id`), never the private id. */
  playerId: string
  pseudo: string
  score: number
}

/** Question as sent to players (no isCorrect info) */
export interface QuestionPublic {
  idx: number
  type: 'single' | 'multiple'
  timer: number
  difficulty: 'easy' | 'medium' | 'hard'
  text: string
  choices: Array<{ id: string; text: string }>  // isCorrect stripped
  oneShoot: boolean
  tags: string[]
}

export type GameStatus = 'idle' | 'lobby' | 'active' | 'finished'

export interface GameState {
  sessionId: string
  joinCode: string
  status: GameStatus
  /** Keyed by private id. */
  players: Map<string, RoomPlayer>
  currentQuestionIdx: number
  totalQuestions: number
  /** Unix ms at which the current question's timer expires. Absent outside the question phase. */
  currentQuestionDeadlineMs?: number
}

export interface QuizInfo {
  title: string
  description?: string
  tags: string[]
  totalQuestions: number
  targetDifficulty?: 'easy' | 'medium' | 'hard'
  /** Each value is a percentage in [0, 100]; the three values must sum to 100 */
  difficultyDistribution: {
    easy: number
    medium: number
    hard: number
  }
  /** Questions in the deck; above `totalQuestions` when a game plays only part of them. */
  poolSize?: number
  /** Questions drawn at random from the deck (max-questions, max-time or target-difficulty), not a fixed list. */
  randomDraw?: boolean
  /** one-shoot: the first answer is final. */
  oneShoot?: boolean
}
