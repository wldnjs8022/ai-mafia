// 낮의 무대. 종이 인형들과 그 앞에 놓인 대사판.

import { Fragment, type MouseEvent } from 'react';
import type { PlayerId } from '../../core/types.ts';
import type { Session, Snapshot } from '../session.ts';
import type { Blocking } from './arrange.ts';
import { Cast } from './Cast.tsx';
import { Evidence } from './Evidence.tsx';
import { Foot } from './Foot.tsx';
import { goOn } from './goOn.ts';
import { reveals } from './Reveal.tsx';
import { keyOf, personIn, propIn, type Scene } from './scene.ts';
import { isPrivate, isUnveiling, sheetOf } from './sheet.tsx';
import { useFit } from './useFit.ts';
import { useRoom } from './useRoom.ts';
import './stage.css';
import './sheet.css';
import './ballots.css';

interface StageProps {
  session: Session;
  snap: Snapshot;
  scene: Scene;
  pick: PlayerId | null;
  sent: boolean;
  onPress: (id: PlayerId) => void;
  /** 줄에 걸린 단서를 눌렀을 때 */
  onClue: (seq: number) => void;
  onBack: () => void;
}

function blockingOf(scene: Scene): Blocking {
  if (scene.kind === 'choosing' || (scene.kind === 'event' && scene.event.type === 'nominated')) return 'line-up';
  return personIn(scene) || propIn(scene) ? 'talk' : 'idle';
}

/** 등불이 비추는 사람. 내가 고른 사람, 표를 가장 많이 받은 사람, 처형대에 오른 사람 */
function litIn(snap: Snapshot, scene: Scene, pick: PlayerId | null): PlayerId | null {
  if (scene.kind === 'choosing') return pick;
  if (scene.kind !== 'event') return null;
  const { event } = scene;
  if (event.type === 'nominated') {
    if (!scene.counting) return event.nomineeId;
    const count = new Map<PlayerId, number>();
    for (const { targetId } of event.ballots.slice(0, snap.revealed)) {
      if (targetId) count.set(targetId, (count.get(targetId) ?? 0) + 1);
    }
    const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
    return first && first[1] !== second?.[1] ? first[0] : null;
  }
  if (event.type === 'judged') return event.nomineeId;
  if (event.type === 'said' || event.type === 'silent') return event.kind === 'defense' ? event.playerId : null;
  return null;
}

/** 무대가 이보다 낮으면 머리만 보인다. 이름표와 등불은 서로 겹치기만 하니 치운다 */
const LOW = 130;

export function Stage({ session, snap, scene, pick, sent, onPress, onClue, onBack }: StageProps) {
  const key = keyOf(scene);
  // 열쇠는 그대로인데 글만 바뀌는 때를 모두 적는다: 표를 한 장 더 열었다, 고르라는 물음이 왔다, 표를 냈다
  const fit = useFit(key, [snap.revealed, snap.seeAll, pick, snap.ask?.kind, sent].join('/'));
  const { ref: floor, room } = useRoom(snap.seeAll);
  const sheet = sheetOf({ snap, scene, pick, sent });
  const litId = litIn(snap, scene, pick);
  const blocking = blockingOf(scene);
  const replaying = scene.kind === 'event' && scene.replay;
  const speaking = scene.kind === 'event' && scene.event.type === 'said';
  const classes = [
    'stage',
    `on-${blocking}`,
    (blocking === 'line-up' || litId) && 'dark',
    reveals(scene) && 'dim',
    replaying && 'replay',
  ];
  const paper = ['line', isPrivate(scene) && 'private', speaking && 'spoken', isUnveiling(scene) && 'unveiling'];

  const onPaper = (event: MouseEvent) => {
    // 글을 긁어 고르는 중이거나 안쪽 단추를 누른 것이면 넘기지 않는다
    if (!window.getSelection()?.isCollapsed || (event.target as HTMLElement).closest('button')) return;
    if (scene.kind === 'intro' || replaying) onBack();
    else goOn(session);
  };

  return (
    <section ref={fit} className={classes.filter(Boolean).join(' ')} aria-label="무대">
      <Evidence
        snap={snap}
        onStage={scene.kind === 'event' ? scene.event.seq : null}
        width={room.w}
        onPress={onClue}
      />
      <div className={`floor ${room.wide ? '' : 'tall'} ${room.h < LOW ? 'low' : ''}`} ref={floor}>
        {room.w > 0 && (
          <Cast
            snap={snap}
            scene={scene}
            room={room}
            blocking={blocking}
            prop={propIn(scene)}
            litId={litId}
            pick={pick}
            sent={sent}
            onPress={onPress}
          />
        )}
      </div>
      <div className="voice" aria-live="polite">
        {sheet && (
          <div className={paper.filter(Boolean).join(' ')} onClick={onPaper}>
            {/* 종이는 놓아둔 채 적힌 것만 갈아 끼운다. 종이까지 새로 놓으면 한마디마다 그 자리가 비어 번쩍인다 */}
            <Fragment key={key}>
              <p className="who">
                <b>{sheet.name}</b>
                {sheet.how && <span className="how">{typeof sheet.how === 'string' ? <span>{sheet.how}</span> : sheet.how}</span>}
              </p>
              <div className="words">{sheet.body}</div>
              <Foot session={session} snap={snap} scene={scene} onBack={onBack} />
            </Fragment>
          </div>
        )}
      </div>
    </section>
  );
}
