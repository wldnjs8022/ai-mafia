// 밤. 붉은 하늘과 달 아래에서 누군가는 고르고, 누군가는 자고, 누군가는 다 지켜본다.

import { isLockedNight } from '../../core/rules.ts';
import { Asleep } from '../night/Asleep.tsx';
import { MyErrand } from '../night/MyErrand.tsx';
import { Watching } from '../night/Watching.tsx';
import type { Session, Snapshot } from '../session.ts';
import '../styles/night.css';

interface NightProps {
  session: Session;
  snap: Snapshot;
  onNotebook: () => void;
}

export function Night({ session, snap, onNotebook }: NightProps) {
  const { view } = snap;
  const next = () => session.next();
  if (snap.seeAll) return <Watching snap={snap} onNext={next} />;
  const me = view.players.find((player) => player.id === view.meId);
  // 모두 방문을 잠근 밤에는 의사도 할 일이 없다
  const resting = me?.role === 'doctor' && isLockedNight(view);
  if (me?.alive && me.role && me.role !== 'citizen' && !resting) {
    return <MyErrand session={session} snap={snap} me={me} role={me.role} />;
  }
  return <Asleep snap={snap} onNext={next} onNotebook={onNotebook} />;
}
