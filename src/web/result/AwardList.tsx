import type { CSSProperties } from 'react';
import type { Awards } from '../../core/awards.ts';
import type { NameOf } from '../../core/narrate.ts';
import type { Emotion, PlayerId } from '../../core/types.ts';
import { CARD_BACK, personArt } from '../art/names.ts';
import { LateCard, LatePic } from './Late.tsx';
import { Storey } from './Storey.tsx';
import './awards.css';

interface Prize {
  title: string;
  ids: PlayerId[];
  why: string;
  /** 상을 받는 얼굴 */
  emotion: Emotion;
  /** 덮어 둔 카드를 함께 붙일지 */
  card?: boolean;
}

/** 상장 뒤에 한꺼번에 설 수 있는 사람 수 */
const ROOM = 3;

function prizesOf({ liar, scapegoat, sleuth, keepers }: Awards): Prize[] {
  const prizes: Prize[] = [];
  if (liar) {
    const { ids, score } = liar;
    prizes.push({ title: '가장 많이 속인 사람', ids, why: `거짓말을 ${score}번${ids.length > 1 ? '씩' : ''} 했다.`, emotion: 'smug' });
  }
  if (scapegoat) {
    const { ids, score } = scapegoat;
    prizes.push({
      title: '가장 억울한 사람',
      ids,
      why: `마피아가 아닌데 ${score}표${ids.length > 1 ? '씩' : '를'} 받았다.`,
      emotion: 'sad',
    });
  }
  if (sleuth) {
    prizes.push({
      title: '가장 눈이 밝은 사람',
      ids: sleuth.ids,
      why: '누가 마피아인지 가장 잘 가려냈다.',
      emotion: 'calm',
    });
  }
  if (keepers.length > 0) {
    prizes.push({
      title: '끝까지 카드를 덮어 둔 사람',
      ids: keepers,
      why: '비밀 카드를 뒤집지 않고 살아남았다.',
      emotion: 'smug',
      card: true,
    });
  }
  return prizes;
}

export function AwardList({ awards, nameOf }: { awards: Awards; nameOf: NameOf }) {
  const prizes = prizesOf(awards);
  if (prizes.length === 0) return null;
  return (
    <Storey id="awards-title" title="산장이 주는 상" className="awards-storey">
      <ul className="awards" style={{ '--n': prizes.length } as CSSProperties}>
        {prizes.map(({ title, ids, why, emotion, card }) => (
          <li key={title} className="award">
            <div className={`award-winners of-${Math.min(ids.length, ROOM)}`}>
              {ids.slice(0, ROOM).map((id) => (
                <LatePic key={id} name={personArt(id, emotion)} />
              ))}
            </div>
            <div className="award-paper">
              <p className="award-title">{title}</p>
              <h3 className={ids.length > 2 ? 'many' : ''}>{ids.map(nameOf).join(', ')}</h3>
              <p className="award-why">{why}</p>
            </div>
            {card && <LateCard name={CARD_BACK} className="award-card" />}
          </li>
        ))}
      </ul>
    </Storey>
  );
}
