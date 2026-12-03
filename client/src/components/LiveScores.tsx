// Score live (SSE) des terrains suivis.

import { useState } from 'react';
import { clockRemaining, formatClock, type MatchState, type Team } from '@buzzer/shared';
import { useLiveMatches } from '../realtime/useLiveMatches';
import { ago, useNow } from '../realtime/useNow';

const COURTS = [1, 2, 3, 4];

export function LiveScores({ teams }: { teams: Team[] }) {
  const [courts, setCourts] = useState<number[]>(COURTS);
  const { matches, status, receivedAt } = useLiveMatches(courts);
  const now = useNow();
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? id;

  const toggle = (court: number) =>
    setCourts((current) =>
      current.includes(court) ? current.filter((c) => c !== court) : [...current, court].sort((a, b) => a - b),
    );

  return (
    <section className="panel">
      <header>
        <h2>Score live</h2>
        <span className="tech">SSE</span>
      </header>

      {status !== 'open' && <p className="banner">Connexion perdue, reconnexion…</p>}

      <div className="courts">
        {COURTS.map((court) => (
          <label key={court}>
            <input type="checkbox" checked={courts.includes(court)} onChange={() => toggle(court)} /> T{court}
          </label>
        ))}
      </div>

      <div className={`cards ${status !== 'open' ? 'stale' : ''}`}>
        {Object.values(matches)
          .sort((a, b) => a.court - b.court)
          .map((match: MatchState) => (
            // key avec la version : la carte est recréée à chaque changement, ce qui rejoue l'animation.
            <article key={`${match.id}-${match.version}`} className="card flash">
              <small>
                Terrain {match.court} · {match.status === 'live' ? '🔴 en direct' : match.status === 'finished' ? 'terminé' : 'à venir'}
              </small>
              <div className="score">
                <span>{name(match.home)}</span>
                <strong>
                  {match.score.home} – {match.score.away}
                </strong>
                <span>{name(match.away)}</span>
              </div>
              <small>⏱ {formatClock(clockRemaining(match.clock, now))}</small>
            </article>
          ))}
      </div>
      <footer>Dernier événement : {ago(receivedAt, now)}</footer>
    </section>
  );
}
