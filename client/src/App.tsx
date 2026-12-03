// Page de démo : un panneau par technique temps réel.
// Les vrais écrans (d'après les maquettes) remplaceront ces panneaux au fur et à mesure.

import type { MatchesResponse } from '@buzzer/shared';
import { Convocations } from './components/Convocations';
import { LiveScores } from './components/LiveScores';
import { MatchRoom } from './components/MatchRoom';
import { Standings } from './components/Standings';
import { usePolling } from './realtime/usePolling';

export function App() {
  // Liste des équipes et des matchs : change rarement, donc polling court.
  const { data } = usePolling<MatchesResponse>('/api/matches');
  const teams = data?.teams ?? [];
  const matches = data?.matches ?? [];

  return (
    <main>
      <h1>
        🏀 Buzzer <small>tournoi 3x3 en direct</small>
      </h1>
      <div className="grid">
        <LiveScores teams={teams} />
        <Standings />
        <Convocations teams={teams} />
        <MatchRoom matches={matches} teams={teams} />
      </div>
    </main>
  );
}
