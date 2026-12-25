import { secretCard, secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { Emotion, GameEvent, GameView, ViewPlayer } from '../../core/types.ts';
import { CARD_BACK, placeArt, portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { moodOf } from './scene.ts';

interface PersonCardProps {
  player: ViewPlayer;
  view: GameView;
  /** 이 사람이 지금 무대에 오른 까닭. 자리에 앉아만 있으면 null */
  event: GameEvent | null;
  big?: boolean;
}

/** 사람이 곧 패다. 살아 있으면 얼굴, 죽으면 뒷면. 정체나 비밀이 드러나는 순간에는 뒤집힌다 */
export function PersonCard({ player, view, event, big = false }: PersonCardProps) {
  const mine = player.id === view.meId;
  let emotion: Emotion = moodOf(view, player.id);
  if (event?.type === 'said') emotion = event.emotion;
  else if (event?.type === 'morning') emotion = 'surprised';
  const face = <Card svg={portrait(player.id, emotion)} band={player.name} mine={mine} big={big} />;

  if (event?.type === 'confessed') {
    const title = secretTitle(event.secret, nameIn(view));
    return (
      <Turning from={face}>
        <Card svg={placeArt(secretCard(event.secret.cardId).place)} band="비밀" mine={mine} big={big}>
          <span className={`card-words ${title.length > 30 ? 'long' : ''}`}>{title}</span>
        </Card>
      </Turning>
    );
  }
  if (player.alive) return face;

  const back = (
    <Card svg={CARD_BACK} band={player.name} mine={mine} big={big}>
      <span className="was">
        {player.role && ROLE_NAMES[player.role]}
        <br />
        사망
      </span>
    </Card>
  );
  return event?.type === 'died' ? <Turning from={face}>{back}</Turning> : back;
}

/** 앞에 있던 면이 돌아가고 새 면이 나온다 */
function Turning({ from, children }: { from: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="turning">
      <span className="side old">{from}</span>
      <span className="side">{children}</span>
    </span>
  );
}
