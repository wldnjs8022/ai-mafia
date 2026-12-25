import type { Awards } from '../../core/awards.ts';
import type { NameOf } from '../../core/narrate.ts';
import type { PlayerId } from '../../core/types.ts';
import { CARD_BACK, portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';

interface Prize {
  title: string;
  ids: PlayerId[];
  why: string;
  art: string;
}

function prizesOf({ liar, scapegoat, sleuth, keepers }: Awards): Prize[] {
  const prizes: Prize[] = [];
  const times = (score: number, ids: PlayerId[]) => `${score}번${ids.length > 1 ? '씩' : ''}`;
  if (liar) {
    const { ids, score } = liar;
    prizes.push({
      title: '가장 많이 속인 사람',
      ids,
      why: `거짓말을 ${times(score, ids)} 했다.`,
      art: portrait(ids[0]!, 'smug'),
    });
  }
  if (scapegoat) {
    const { ids, score } = scapegoat;
    prizes.push({
      title: '가장 억울한 사람',
      ids,
      why: `마피아가 아닌데 표를 ${times(score, ids)} 받았다.`,
      art: portrait(ids[0]!, 'sad'),
    });
  }
  if (sleuth) {
    prizes.push({
      title: '가장 눈이 밝은 사람',
      ids: sleuth.ids,
      why: '마피아와 아닌 사람을 가장 또렷하게 갈라 봤다.',
      art: portrait(sleuth.ids[0]!, 'calm'),
    });
  }
  if (keepers.length > 0) {
    prizes.push({
      title: '끝까지 카드를 덮어 둔 사람',
      ids: keepers,
      why: '비밀 카드를 뒤집지 않고 살아남았다.',
      art: CARD_BACK,
    });
  }
  return prizes;
}

export function AwardList({ awards, nameOf }: { awards: Awards; nameOf: NameOf }) {
  const prizes = prizesOf(awards);
  if (prizes.length === 0) return null;
  return (
    <section className="result-part" aria-labelledby="awards-title">
      <h2 id="awards-title">산장이 주는 상</h2>
      <ul className="awards">
        {prizes.map(({ title, ids, why, art }) => (
          <li key={title} className="award">
            <Card svg={art} />
            <div>
              <p className="award-title">{title}</p>
              <h3 className={ids.length > 2 ? 'many' : ''}>{ids.map(nameOf).join(', ')}</h3>
              <p>{why}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
