import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameView } from '../../core/types.ts';
import { Badge } from './Badge.tsx';
import { Storey } from './Storey.tsx';
import './tales.css';

/** 난롯가에서 들은 뒷이야기를 다시 읽는 곳 */
export function Tales({ view, tales }: { view: GameView; tales: EventOf<'said'>[] }) {
  if (tales.length === 0) return null;
  const nameOf = nameIn(view);
  const mafia = new Set(view.players.filter((player) => player.role === 'mafia').map((player) => player.id));
  return (
    <Storey id="tales-title" title="난롯가 뒷이야기" className="tales-storey">
      <ul className="tale-list">
        {tales.map((tale) => (
          <li key={tale.seq} className="tale-card">
            <Badge id={tale.playerId} emotion={tale.emotion} mafia={mafia.has(tale.playerId)} />
            <p className="tale-who">
              <b>{nameOf(tale.playerId)}</b>
              {tale.gesture}
            </p>
            <p className="tale-say">{tale.text}</p>
            {tale.inner?.aside && (
              <p className="aside">
                <b>속마음</b>
                {tale.inner.aside}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Storey>
  );
}
