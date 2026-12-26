import type { GameEvent } from '../../core/types.ts';
import { personArt, placeArt } from '../art/names.ts';
import { Photo } from '../parts/Photo.tsx';
import { cluesIn } from '../parts/clues.ts';
import type { Snapshot } from '../session.ts';

/** 먼저 걸 차례. 자리가 모자라면 뒤에서부터 빠진다. 나머지는 수첩에 있다 */
const ORDER: GameEvent['type'][] = ['trace', 'checked', 'sighting', 'walked'];
const MOST = 4;
/** 오른쪽 위 도구 단추 넷의 폭과, 속마음 단추까지 다섯일 때의 폭 */
const TOOLS = 270;
const TOOLS_WITH_MIND = 345;
/** 이름판의 가운데에서 첫 사진까지, 사진 한 장과 그 사이 */
const FROM = 126;
const EACH = 92;

interface EvidenceProps {
  snap: Snapshot;
  /** 무대에 올라 있는 단서는 줄에 또 걸지 않는다 */
  onStage: number | null;
  /** 무대의 폭 */
  width: number;
  onPress: (seq: number) => void;
}

function pictureOf(event: GameEvent): string {
  switch (event.type) {
    case 'trace':
    case 'walked':
    case 'sighting':
      return placeArt(event.place);
    case 'checked':
      return personArt(event.targetId);
    default:
      return '';
  }
}

/** 천장에 매어 둔 줄. 오늘의 흔적과 나만 아는 것이 집게에 걸려 있다. 누르면 다시 펼쳐 본다 */
export function Evidence({ snap, onStage, width, onPress }: EvidenceProps) {
  const { view, seeAll } = snap;
  const eventAt = new Map(view.log.map((event) => [event.seq, event]));
  const typeOf = (seq: number) => eventAt.get(seq)!.type;
  // 때를 적은 이름판과 도구 단추 사이에 걸리는 만큼만 건다
  const space = Math.floor((width / 2 - FROM - (snap.canSeeAll ? TOOLS_WITH_MIND : TOOLS)) / EACH);
  const clues = cluesIn(view)
    .filter((clue) => clue.day === view.day && clue.seq !== onStage)
    // 다 볼 때는 모두의 발걸음이 다 나와서 줄에 걸기에는 너무 많다
    .filter((clue) => !seeAll || typeOf(clue.seq) !== 'walked')
    .sort((a, b) => ORDER.indexOf(typeOf(a.seq)) - ORDER.indexOf(typeOf(b.seq)))
    .slice(0, Math.max(0, Math.min(MOST, space)));
  if (clues.length === 0) return null;
  return (
    <ul className="evidence" aria-label="오늘의 단서">
      {clues.map((clue) => (
        <li key={clue.seq}>
          <button
            type="button"
            className={clue.secret ? 'private' : ''}
            title={clue.text}
            aria-label={clue.heading}
            onClick={() => onPress(clue.seq)}
          >
            <Photo name={pictureOf(eventAt.get(clue.seq)!)} />
            <span className="evidence-name">{clue.heading.replace('흔적, ', '').replace('의 조사 결과', '의 조사')}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
