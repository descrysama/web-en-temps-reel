// Classement des poules (polling court + ETag).

import type { StandingsResponse } from '@buzzer/shared';
import { usePolling } from '../realtime/usePolling';
import { ago, useNow } from '../realtime/useNow';

export function Standings() {
  const { data, checkedAt, error } = usePolling<StandingsResponse>('/api/standings');
  const now = useNow();

  return (
    <section className="panel">
      <header>
        <h2>Classement</h2>
        <span className="tech">Polling court</span>
      </header>
      {error && <p className="banner">Connexion perdue : affichage du dernier classement connu</p>}
      <table className={error ? 'stale' : ''}>
        <thead>
          <tr>
            <th>Poule</th>
            <th>Équipe</th>
            <th>J</th>
            <th>V</th>
            <th>D</th>
            <th>+/-</th>
          </tr>
        </thead>
        <tbody>
          {data?.standings.map((row) => (
            <tr key={row.teamId}>
              <td>{row.pool}</td>
              <td>{row.name}</td>
              <td>{row.played}</td>
              <td>{row.wins}</td>
              <td>{row.losses}</td>
              <td>{row.pointsFor - row.pointsAgainst}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer>Mis à jour {ago(checkedAt, now)}</footer>
    </section>
  );
}
