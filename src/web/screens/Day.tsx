// 낮. 위에는 무대, 아래 왼쪽에는 기록, 오른쪽에는 내 자리.

import { useCallback, useState } from 'react';
import type { PlayerId } from '../../core/types.ts';
import { Hand } from '../day/Hand.tsx';
import { keyOf, lastSceneOf, personIn, sceneFrom, type Look } from '../day/scene.ts';
import { Script } from '../day/Script.tsx';
import { Stage } from '../day/Stage.tsx';
import { useKeyboard } from '../day/useKeyboard.ts';
import type { Session, Snapshot } from '../session.ts';
import '../styles/day.css';
import '../day/phone.css';
import '../day/phone-short.css';

interface DayProps {
  session: Session;
  snap: Snapshot;
}

interface Ballot {
  /** 투표를 시작했을 때의 기록 길이 */
  at: number;
  pick: PlayerId | null;
  sent: boolean;
  /** 투표를 미루고 한마디 더 하려는 중인지 */
  talking: boolean;
}

export function Day({ session, snap }: DayProps) {
  const { view, now, ask, counting } = snap;
  const [look, setLook] = useState<Look | null>(null);
  /** 투표는 기록이 그대로인 동안만 이어진다. 누가 한마디 더 하면 처음부터 다시 고른다 */
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const keyboard = useKeyboard();

  const at = view.log.length;
  const vote = ballot?.at === at ? ballot : { at, pick: null, sent: false, talking: false };
  const scene = sceneFrom(snap, look);
  const stageSeq = scene.kind === 'event' ? scene.event.seq : null;
  const replaying = scene.kind === 'event' && scene.replay;

  const press = (id: PlayerId) => {
    if (ask?.kind === 'nominate') {
      // 지난 말을 다시 보던 중이면 걷고 고른다. 이미 고른 사람이어도 풀지 않는다
      setBallot({ ...vote, pick: vote.pick === id && !replaying ? null : id });
      setLook(null);
      return;
    }
    const event = lastSceneOf(view, id);
    const already = !replaying && event?.seq === stageSeq;
    setLook(already ? null : { during: keyOf(sceneFrom(snap, null)), playerId: id, seq: event?.seq ?? null });
  };
  const replay = useCallback(
    (seq: number) => {
      const current = session.snapshot();
      const event = current.view.log.find((one) => one.seq === seq);
      if (event?.type !== 'said') return;
      setLook({ during: keyOf(sceneFrom(current, null)), playerId: event.playerId, seq });
    },
    [session],
  );

  const lastSpeaker = view.log.findLast((event) => event.type === 'said');
  const focusId =
    personIn(scene) ?? (lastSpeaker?.type === 'said' ? lastSpeaker.playerId : null) ?? view.players[0]!.id;

  return (
    <main className={`day-room ${keyboard ? 'with-keyboard' : ''}`} style={keyboard ?? undefined}>
      <Stage
        session={session}
        snap={snap}
        scene={scene}
        pick={vote.pick}
        sent={vote.sent}
        onPress={press}
        onBack={() => setLook(null)}
      />
      <div className="below">
        <Script
          snap={snap}
          hiddenSeq={counting && now ? now.seq : replaying ? null : stageSeq}
          replaySeq={replaying ? stageSeq : null}
          onReplay={replay}
        />
        <Hand
          session={session}
          snap={snap}
          focusId={focusId}
          vote={{
            ...vote,
            onSend: (pick) => {
              setBallot({ ...vote, pick, sent: true });
              session.nominate(pick);
            },
            onTalk: (talking) => setBallot({ ...vote, talking }),
          }}
        />
      </div>
    </main>
  );
}
