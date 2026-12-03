// État du tournoi, en mémoire (pas de BDD pour l'instant, voir docs/MAP.md).
// Le `bus` est le point central : chaque changement y est émis, et chaque technique
// temps réel (SSE, long polling, WebSocket) s'y abonne pour prévenir ses clients.

import { EventEmitter } from 'node:events';
import {
  MATCH_DURATION_MS,
  WINNING_SCORE,
  clockRemaining,
  type Convocation,
  type MatchId,
  type MatchState,
  type ScorerAction,
  type StandingRow,
  type Team,
  type TeamId,
} from '@buzzer/shared';

interface BusEvents {
  match: [MatchState];
  convocation: [Convocation];
}

export const bus = new EventEmitter<BusEvents>();
// Un abonné par client SSE / long polling connecté : on lève la limite par défaut (10).
bus.setMaxListeners(0);

// ---------------------------------------------------------------------------
// Données de démo : 8 équipes, 2 poules, 4 terrains
// ---------------------------------------------------------------------------

const teams: Team[] = [
  { id: 'dunkers', name: 'Les Dunkers', pool: 'A' },
  { id: 'paniers', name: 'Paniers Percés', pool: 'A' },
  { id: 'rebonds', name: 'Rebond Club', pool: 'A' },
  { id: 'airball', name: 'Airball FC', pool: 'A' },
  { id: 'crossover', name: 'Crossover', pool: 'B' },
  { id: 'buzzerbeaters', name: 'Buzzer Beaters', pool: 'B' },
  { id: 'streetkings', name: 'Street Kings', pool: 'B' },
  { id: 'alleyoop', name: 'Alley-Oop', pool: 'B' },
];

function newMatch(id: MatchId, court: number, home: TeamId, away: TeamId): MatchState {
  return {
    id,
    court,
    home,
    away,
    score: { home: 0, away: 0 },
    fouls: { home: 0, away: 0 },
    clock: { running: false, remainingMs: MATCH_DURATION_MS, startedAt: null },
    status: 'scheduled',
    version: 1,
  };
}

const matches = new Map<MatchId, MatchState>(
  [
    newMatch('m1', 1, 'dunkers', 'paniers'),
    newMatch('m2', 2, 'rebonds', 'airball'),
    newMatch('m3', 3, 'crossover', 'buzzerbeaters'),
    newMatch('m4', 4, 'streetkings', 'alleyoop'),
  ].map((m) => [m.id, m]),
);

const convocations: Convocation[] = [];

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export const listTeams = (): Team[] => teams;
export const listMatches = (): MatchState[] => [...matches.values()];
export const getMatch = (id: MatchId): MatchState | undefined => matches.get(id);
export const teamName = (id: TeamId): string => teams.find((t) => t.id === id)?.name ?? id;

export function convocationsAfter(teamId: TeamId, afterId: number): Convocation[] {
  return convocations.filter((c) => c.teamId === teamId && c.id > afterId);
}

export function computeStandings(): StandingRow[] {
  const rows = new Map<TeamId, StandingRow>(
    teams.map((t) => [
      t.id,
      { teamId: t.id, name: t.name, pool: t.pool, played: 0, wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0 },
    ]),
  );
  for (const m of matches.values()) {
    if (m.status !== 'finished') continue;
    const home = rows.get(m.home)!;
    const away = rows.get(m.away)!;
    home.played++;
    away.played++;
    home.pointsFor += m.score.home;
    home.pointsAgainst += m.score.away;
    away.pointsFor += m.score.away;
    away.pointsAgainst += m.score.home;
    const homeWins = m.score.home > m.score.away;
    (homeWins ? home : away).wins++;
    (homeWins ? away : home).losses++;
  }
  return [...rows.values()].sort(
    (a, b) =>
      a.pool.localeCompare(b.pool) ||
      b.wins - a.wins ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst),
  );
}

// ---------------------------------------------------------------------------
// Écriture : chaque modification incrémente la version et est émise sur le bus
// ---------------------------------------------------------------------------

function commit(match: MatchState): MatchState {
  match.version++;
  bus.emit('match', match);
  return match;
}

/** Applique une action du marqueur (reçue en WebSocket). Lève une erreur si l'action est invalide. */
export function applyScorerAction(action: ScorerAction): MatchState {
  const match = matches.get(action.matchId);
  if (!match) throw new Error(`Match inconnu : ${action.matchId}`);
  if (match.status === 'finished') throw new Error('Match déjà terminé');

  const now = Date.now();
  switch (action.type) {
    case 'score':
      match.score[action.side] += action.points;
      match.status = 'live';
      break;
    case 'foul':
      match.fouls[action.side]++;
      break;
    case 'clock':
      if (action.action === 'start' && !match.clock.running) {
        match.clock = { running: true, remainingMs: match.clock.remainingMs, startedAt: now };
        match.status = 'live';
      } else if (action.action === 'stop' && match.clock.running) {
        match.clock = { running: false, remainingMs: clockRemaining(match.clock, now), startedAt: null };
      }
      break;
  }

  // Fin du match : premier à 21 points (la fin au chrono reste à gérer, voir docs/MAP.md).
  if (match.score.home >= WINNING_SCORE || match.score.away >= WINNING_SCORE) {
    match.status = 'finished';
    match.clock = { running: false, remainingMs: clockRemaining(match.clock, now), startedAt: null };
  }
  return commit(match);
}

let lastConvocationId = 0;

/** Convoque les deux équipes d'un match sur leur terrain (déclenché par l'organisation). */
export function convokeMatch(matchId: MatchId): Convocation[] {
  const match = matches.get(matchId);
  if (!match) throw new Error(`Match inconnu : ${matchId}`);
  const created = [match.home, match.away].map((teamId) => {
    const opponent = teamName(teamId === match.home ? match.away : match.home);
    const convocation: Convocation = {
      id: ++lastConvocationId,
      teamId,
      matchId,
      court: match.court,
      message: `Votre match contre ${opponent} commence sur le terrain ${match.court}`,
      at: Date.now(),
    };
    convocations.push(convocation);
    bus.emit('convocation', convocation);
    return convocation;
  });
  return created;
}
