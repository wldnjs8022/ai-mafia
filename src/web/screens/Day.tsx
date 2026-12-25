// 낮. 산장 거실이 무대이고, 아래 나무 틀이 내 자리다. 오간 말은 옆에서 나오는 기록에 모두 남는다.

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import type { PlayerId } from '../../core/types.ts';
import { Lounge } from '../day/Lounge.tsx';
import { Hand } from '../day/Hand.tsx';
import { keyOf, lastSceneOf, personIn, type Scene } from '../day/scene.ts';
import { Script } from '../day/Script.tsx';
import { Stage } from '../day/Stage.tsx';
import { useKeyboard } from '../day/useKeyboard.ts';
import { watchDepth } from '../parts/depth.ts';
import { useSecondPress } from '../parts/second.ts';
import type { Session, Snapshot } from '../session.ts';
import '../styles/day.css';

interface DayProps {
  session: Session;
  snap: Snapshot;
  /** 무대에 올릴 장면. 지난 장면을 다시 보는 중이면 그것이다 */
  scene: Scene;
  /** 지난 장면을 무대에 다시 올린다. 사람을 눌렀는데 아직 한 말이 없으면 seq가 null이다 */
  onLook: (playerId: PlayerId | null, seq: number | null) => void;
  /** 지금 장면으로 돌아온다 */
  onBack: () => void;
  /** 기록을 펼쳤는지 */
  logOpen: boolean;
  /** 펼친 기록이 무대를 다 가렸는지 */
  covered: boolean;
  onLog: (open: boolean) => void;
  onCards: () => void;
}

interface Ballot {
  /** 투표를 시작했을 때의 기록 길이 */
  at: number;
  pick: PlayerId | null;
  sent: boolean;
  /** 투표를 미루고 한마디 더 하려는 중인지 */
  talking: boolean;
}

export function Day({ session, snap, scene, onLook, onBack, logOpen, covered, onLog, onCards }: DayProps) {
  const { view, now, ask, counting } = snap;
  /** 투표는 기록이 그대로인 동안만 이어진다. 누가 한마디 더 하면 처음부터 다시 고른다 */
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const keyboard = useKeyboard();
  /** 무대를 다 가린 기록에서 지난 말을 골라 나가는 중인지 */
  const picked = useRef(false);

  const at = view.log.length;
  const vote = ballot?.at === at ? ballot : { at, pick: null, sent: false, talking: false };
  const stageSeq = scene.kind === 'event' ? scene.event.seq : null;
  const replaying = scene.kind === 'event' && scene.replay;
  const isSecond = useSecondPress(replaying || scene.kind === 'intro' ? keyOf(scene) : null);

  const press = (id: PlayerId) => {
    if (ask?.kind === 'nominate') {
      // 지난 말을 다시 보던 중이면 걷고 고른다. 이미 고른 사람이어도 풀지 않는다
      setBallot({ ...vote, pick: vote.pick === id && !replaying ? null : id });
      onBack();
      return;
    }
    onLook(id, lastSceneOf(view, id)?.seq ?? null);
  };
  const replay = useCallback(
    (seq: number) => {
      const event = session.snapshot().view.log.find((one) => one.seq === seq);
      if (event?.type !== 'said') return;
      onLook(event.playerId, seq);
      if (!covered) return;
      picked.current = true;
      onLog(false);
    },
    [session, onLook, covered, onLog],
  );
  // 기록은 걷히면서 초점을 '기록' 단추로 되돌린다. 거기서 스페이스를 누르면 지금으로 돌아오지 않고 기록이 또 펼쳐진다
  useEffect(() => {
    if (covered || !picked.current) return;
    picked.current = false;
    document.querySelector<HTMLElement>('.stage .foot-next')?.focus({ preventScroll: true });
  }, [covered]);
  const onPress = (event: MouseEvent) => {
    const target = event.target as Element;
    const button = target.closest<HTMLElement>('.stage button, .bust');
    // 누른 얼굴에 초점이 남으면 다음 스페이스가 그 얼굴을 또 누른다. 자판으로 누른 것은 detail이 0이다
    if (event.detail > 0) button?.blur();
    // 둘째 누름이 방금 편 것을 도로 걷거나, 걷자마자 지금 장면까지 넘기지 않게 한다
    if (isSecond(event) && (button || target.closest('.stage'))) event.stopPropagation();
  };

  const lastSpeaker = view.log.findLast((event) => event.type === 'said');
  const focusId =
    personIn(scene) ?? (lastSpeaker?.type === 'said' ? lastSpeaker.playerId : null) ?? view.players[0]!.id;
  const inHand = view.players.some((player) => player.id === view.meId && player.alive);

  return (
    <main
      ref={watchDepth}
      className={['day-room', keyboard && 'with-keyboard', logOpen && 'with-log', !inHand && 'watching'].filter(Boolean).join(' ')}
      style={keyboard ?? undefined}
      onClickCapture={onPress}
    >
      <Lounge />
      <div className="behind" inert={covered}>
        <Stage
          session={session}
          snap={snap}
          scene={scene}
          pick={vote.pick}
          sent={vote.sent}
          onPress={press}
          onClue={(seq) => onLook(null, seq)}
          onBack={onBack}
        />
        <Hand
          session={session}
          snap={snap}
          focusId={focusId}
          onCards={onCards}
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
      {logOpen && (
        <Script
          snap={snap}
          // 무대가 다 가렸으면 방금 한 말도 여기밖에 볼 데가 없다
          hiddenSeq={counting && now ? now.seq : replaying || covered ? null : stageSeq}
          replaySeq={replaying ? stageSeq : null}
          onReplay={replay}
          onClose={() => onLog(false)}
        />
      )}
    </main>
  );
}
