// 낮의 무대. 패 한 줄과 그 옆으로 미끄러져 나오는 종이, 반대쪽의 단서 쪽지.

import type { CSSProperties, MouseEvent } from 'react';
import type { PlayerId } from '../../core/types.ts';
import { Card } from '../parts/Card.tsx';
import type { Session, Snapshot } from '../session.ts';
import { ClueNotes } from './ClueNotes.tsx';
import { Foot } from './Foot.tsx';
import { isPrivate, Paper, RoleRow } from './Paper.tsx';
import { PersonCard } from './PersonCard.tsx';
import { keyOf, personIn, propIn, type Scene } from './scene.ts';
import { Seats } from './Seats.tsx';
import { useFit } from './useFit.ts';
import './stage.css';
import './paper.css';
import './ballots.css';

interface StageProps {
  session: Session;
  snap: Snapshot;
  scene: Scene;
  pick: PlayerId | null;
  sent: boolean;
  onPress: (id: PlayerId) => void;
  onBack: () => void;
}

export function Stage({ session, snap, scene, pick, sent, onPress, onBack }: StageProps) {
  const { view } = snap;
  const key = keyOf(scene);
  const fit = useFit(key, `${snap.revealed}/${snap.seeAll}/${pick}`);

  const prop = propIn(scene);
  const personId = personIn(scene);
  const person = view.players.find((player) => player.id === personId) ?? null;
  const big = prop !== null || person !== null;
  const slots = view.players.length + (prop ? 1 : 0);
  const at = prop ? Math.floor(view.players.length / 2) : Math.max(0, view.players.indexOf(person!));
  // 종이는 넓은 쪽으로 나온다. 단서 쪽지는 그 반대쪽에 놓되, 좁으면 종이 너머로 간다
  const right = at <= (slots - 1) / 2;
  const beside = right ? at : slots - 1 - at;
  const classes = [
    'stage',
    big ? 'solo' : 'even',
    right ? 'right' : 'left',
    big && beside < 2 && 'far',
    scene.kind === 'event' && scene.replay && 'replay',
  ];

  const onPaper = (event: MouseEvent) => {
    // 글을 긁어 고르는 중이거나 안쪽 단추를 누른 것이면 넘기지 않는다
    if (!window.getSelection()?.isCollapsed || (event.target as HTMLElement).closest('button')) return;
    if (scene.kind === 'intro' || (scene.kind === 'event' && scene.replay)) onBack();
    else session.next();
  };

  return (
    <section
      ref={fit}
      className={classes.filter(Boolean).join(' ')}
      aria-label="판"
      style={{ '--i': at, '--slots': slots, '--people': view.players.length, '--beside': beside } as CSSProperties}
    >
      <Seats snap={snap} scene={scene} prop={prop} propAt={at} pick={pick} onPress={onPress} />
      <div className="voice" aria-live="polite">
        {scene.kind !== 'empty' && (
          <div key={key} className={`line ${isPrivate(scene) ? 'private' : ''}`} onClick={onPaper}>
            <div className="words">
              {big && (
                <span className="pic" aria-hidden="true">
                  {prop ? (
                    <Card svg={prop.svg} band={prop.band} big />
                  ) : (
                    <PersonCard player={person!} view={view} event={scene.kind === 'event' ? scene.event : null} big />
                  )}
                </span>
              )}
              <Paper snap={snap} scene={scene} pick={pick} sent={sent} />
            </div>
            <Foot session={session} snap={snap} scene={scene} onBack={onBack} />
          </div>
        )}
      </div>
      {scene.kind === 'event' && scene.event.type === 'opening' ? (
        <div className="clues">
          <RoleRow counts={scene.event.counts} />
        </div>
      ) : (
        <ClueNotes snap={snap} onStage={scene.kind === 'event' ? scene.event.seq : null} />
      )}
    </section>
  );
}
