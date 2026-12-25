// 내가 할 일이 없는 밤. 산장 어딘가에서 누군가 움직이지만 누구인지는 알 수 없다.

import { isLockedNight } from '../../core/rules.ts';
import type { Snapshot } from '../session.ts';
import { Art } from '../parts/Card.tsx';
import { lodgeArt, stepsArt } from './lodge.ts';
import { Scenery } from './Scenery.tsx';
import { recapOf, useMurmur } from './tonight.ts';

const LODGE = lodgeArt();
const STEPS = stepsArt();

interface AsleepProps {
  snap: Snapshot;
  onNext: () => void;
  /** 밤새 할 일이 없는 사람에게만 준다. 고르기 전에 잠깐 지나가는 화면이면 비운다 */
  onNotebook?: () => void;
}

export function Asleep({ snap, onNext, onNotebook }: AsleepProps) {
  const { view, paused } = snap;
  const murmur = useMurmur(view.day, paused);
  const recap = recapOf(view);
  const dead = view.players.some((player) => player.human && !player.alive);
  return (
    <Scenery
      className="asleep"
      paused={paused}
      onNext={onNext}
    >
      <div className="night-lodge">
        <Art svg={LODGE} />
      </div>
      <div className="night-steps">
        <Art svg={STEPS} />
      </div>
      <h2>{isLockedNight(view) ? '모두 문을 잠근 밤' : '모두 잠든 밤'}</h2>
      <p className="night-murmur" key={murmur}>
        {murmur}
      </p>
      {recap && <p className="night-recap">{recap}</p>}
      {dead && snap.canSeeAll && !snap.seeAll && (
        <p className="night-recap">위에서 속마음 보기를 켜면 누가 깨어 있는지 볼 수 있어요.</p>
      )}
      {onNotebook && (
        <button type="button" className="btn night-book" onClick={onNotebook}>
          수첩 펼치기
        </button>
      )}
    </Scenery>
  );
}
