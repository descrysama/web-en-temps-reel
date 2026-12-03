// Salon d'un match (WebSocket) : table de marque + tribune live.

import { useState, type FormEvent } from 'react';
import { REACTIONS, clockRemaining, formatClock, type MatchState, type Team } from '@buzzer/shared';
import { useMatchSocket } from '../realtime/useMatchSocket';
import { useNow } from '../realtime/useNow';

export function MatchRoom({ matches, teams }: { matches: MatchState[]; teams: Team[] }) {
  const [matchId, setMatchId] = useState('m1');
  const [isScorer, setIsScorer] = useState(false);
  const room = useMatchSocket(matchId, isScorer ? 'scorer' : 'fan');
  const now = useNow();
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? id;
  const match = room.match;

  return (
    <section className="panel wide">
      <header>
        <h2>Salon du match</h2>
        <span className="tech">WebSocket</span>
      </header>

      <div className="row">
        <select value={matchId} onChange={(e) => setMatchId(e.target.value)}>
          {matches.map((m) => (
            <option key={m.id} value={m.id}>
              T{m.court} · {name(m.home)} – {name(m.away)}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={isScorer} onChange={(e) => setIsScorer(e.target.checked)} /> Je suis
          marqueur
        </label>
      </div>

      {room.status !== 'open' && <p className="banner">Connexion perdue, reconnexion…</p>}

      {match && (
        <div className="room">
          {isScorer && <ScorerPad match={match} room={room} now={now} />}
          <Tribune room={room} />
        </div>
      )}
    </section>
  );
}

type Room = ReturnType<typeof useMatchSocket>;

function ScorerPad({ match, room, now }: { match: MatchState; room: Room; now: number }) {
  const send = room.sendScorerAction;
  const sides = ['home', 'away'] as const;
  const unsent = [...room.pending.values()].filter((p) => !p.sent).length;

  return (
    <div className="scorer">
      <h3>Table de marque</h3>
      <div className="score big">
        {match.score.home} – {match.score.away}
      </div>
      <div className="row">
        <button onClick={() => send({ type: 'clock', action: match.clock.running ? 'stop' : 'start' })}>
          {match.clock.running ? '⏸' : '▶'} {formatClock(clockRemaining(match.clock, now))}
        </button>
      </div>
      {sides.map((side) => (
        <div key={side} className="row">
          <strong>{side === 'home' ? 'Domicile' : 'Extérieur'}</strong>
          <button onClick={() => send({ type: 'score', side, points: 1 })}>+1</button>
          <button onClick={() => send({ type: 'score', side, points: 2 })}>+2</button>
          <button onClick={() => send({ type: 'foul', side })}>Faute ({match.fouls[side]})</button>
        </div>
      ))}
      <small className="muted">
        {room.pending.size === 0
          ? '✔ Tout est synchronisé'
          : `🕓 ${room.pending.size} action(s) en attente${unsent ? ` dont ${unsent} hors ligne` : ''}`}
      </small>
      {room.lastError && <small className="error">⚠ {room.lastError}</small>}
    </div>
  );
}

function Tribune({ room }: { room: Room }) {
  const [author, setAuthor] = useState('');
  const [text, setText] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    room.sendChat(author || 'Anonyme', text);
    setText('');
  };

  return (
    <div className="tribune">
      <h3>Tribune</h3>
      <div className="row">
        {REACTIONS.map((emoji) => (
          <button key={emoji} onClick={() => room.sendReaction(emoji)}>
            {emoji} {room.reactions[emoji] ?? 0}
          </button>
        ))}
      </div>
      <ul className="chat">
        {room.chat.map((line) => (
          <li key={`${line.at}-${line.author}`}>
            <strong>{line.author}</strong> {line.text}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="row">
        <input placeholder="Pseudo" value={author} onChange={(e) => setAuthor(e.target.value)} size={8} />
        <input placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Envoyer</button>
      </form>
    </div>
  );
}
