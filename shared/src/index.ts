// Types et helpers partagés entre le serveur et le client.
// Toute forme de message qui circule sur le réseau est définie ici, à un seul endroit.

export type TeamId = string;
export type MatchId = string;
export type CourtId = number;
export type Side = 'home' | 'away';

/** Règles 3x3 : match en 10 min ou premier à 21 points. */
export const MATCH_DURATION_MS = 10 * 60 * 1000;
export const WINNING_SCORE = 21;

export interface Team {
  id: TeamId;
  name: string;
  pool: string;
}

/**
 * Chrono : on ne transmet que les start/stop horodatés par le serveur,
 * chaque client calcule lui-même le temps restant (voir clockRemaining).
 * Optimisation : ~2 messages par minute au lieu d'un « tick » par seconde.
 */
export interface ClockState {
  running: boolean;
  /** Temps restant au moment de startedAt (ou temps figé si le chrono est arrêté). */
  remainingMs: number;
  /** Timestamp serveur (ms) du dernier start, null si arrêté. */
  startedAt: number | null;
}

export type MatchStatus = 'scheduled' | 'live' | 'finished';

export interface MatchState {
  id: MatchId;
  court: CourtId;
  home: TeamId;
  away: TeamId;
  score: Record<Side, number>;
  fouls: Record<Side, number>;
  clock: ClockState;
  status: MatchStatus;
  /** Incrémentée à chaque changement : sert aux accusés de réception et à ignorer les états périmés. */
  version: number;
}

export function clockRemaining(clock: ClockState, now = Date.now()): number {
  if (!clock.running || clock.startedAt === null) return clock.remainingMs;
  return Math.max(0, clock.remainingMs - (now - clock.startedAt));
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Polling court : classement des poules
// ---------------------------------------------------------------------------

export interface StandingRow {
  teamId: TeamId;
  name: string;
  pool: string;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
}

export interface StandingsResponse {
  standings: StandingRow[];
}

export interface MatchesResponse {
  teams: Team[];
  matches: MatchState[];
}

// ---------------------------------------------------------------------------
// Long polling : convocations (« Votre match commence sur le terrain 3 »)
// ---------------------------------------------------------------------------

export interface Convocation {
  /** Identifiant croissant : sert de curseur (?after=) pour ne rien perdre entre deux requêtes. */
  id: number;
  teamId: TeamId;
  matchId: MatchId;
  court: CourtId;
  message: string;
  at: number;
}

// ---------------------------------------------------------------------------
// SSE : score live pour les spectateurs
// ---------------------------------------------------------------------------

/** Nom de l'événement SSE qui transporte un MatchState (champ `event:` du flux). */
export const SSE_MATCH_EVENT = 'match';
/** Envoyé avant un état complet (pas de rattrapage possible) : le client repart de zéro. */
export const SSE_RESET_EVENT = 'reset';

// ---------------------------------------------------------------------------
// WebSocket : table de marque + tribune
// ---------------------------------------------------------------------------

export const REACTIONS = ['🔥', '👏', '😱', '🏀'] as const;
export type Reaction = (typeof REACTIONS)[number];

export type Role = 'scorer' | 'fan';

/** Actions du marqueur : chacune porte un numéro de séquence pour l'accusé de réception. */
export type ScorerAction =
  | { type: 'score'; seq: number; matchId: MatchId; side: Side; points: 1 | 2 }
  | { type: 'foul'; seq: number; matchId: MatchId; side: Side }
  | { type: 'clock'; seq: number; matchId: MatchId; action: 'start' | 'stop' };

/** Messages client -> serveur. */
export type ClientMessage =
  | { type: 'join'; matchId: MatchId; role: Role }
  | ScorerAction
  | { type: 'reaction'; matchId: MatchId; emoji: Reaction }
  | { type: 'chat'; matchId: MatchId; author: string; text: string };

/** Messages serveur -> client. */
export type ServerMessage =
  | { type: 'ack'; seq: number; version: number }
  | { type: 'error'; seq?: number; message: string }
  | { type: 'match'; match: MatchState }
  | { type: 'reactions'; matchId: MatchId; counts: Partial<Record<Reaction, number>> }
  | { type: 'chat'; matchId: MatchId; author: string; text: string; at: number };
