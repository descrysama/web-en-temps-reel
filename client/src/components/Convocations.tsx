// Convocations d'une équipe (long polling).

import { useState } from 'react';
import type { Team } from '@buzzer/shared';
import { useConvocations } from '../realtime/useConvocations';

export function Convocations({ teams }: { teams: Team[] }) {
  const [teamId, setTeamId] = useState<string>('dunkers');
  const { convocations, status } = useConvocations(teamId);
  const latest = convocations.at(-1);

  return (
    <section className="panel">
      <header>
        <h2>Mes convocations</h2>
        <span className="tech">Long polling</span>
      </header>
      <label>
        Mon équipe{' '}
        <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </label>

      {status === 'error' && <p className="banner">Connexion perdue, nouvelle tentative…</p>}

      {latest ? (
        <p key={latest.id} className="convocation flash">
          📣 {latest.message}
        </p>
      ) : (
        <p className="muted">{status === 'waiting' ? 'En attente de votre convocation…' : '—'}</p>
      )}
      {convocations.length > 1 && (
        <ul className="muted">
          {convocations
            .slice(0, -1)
            .reverse()
            .map((c) => (
              <li key={c.id}>{c.message}</li>
            ))}
        </ul>
      )}
    </section>
  );
}
