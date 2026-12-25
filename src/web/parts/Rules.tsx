// 처음 하는 사람이 1분 안에 읽는 규칙. 글마다 곁에 그림이 있다.

import type { ReactNode } from 'react';
import { ROLE_NAMES } from '../../content/words.ts';
import { rolesFor } from '../../core/rules.ts';
import type { Role } from '../../core/types.ts';
import { CARD_BACK, headArt, personArt, placeArt, roleArt, secretArt } from '../art/names.ts';
import { Card } from './Card.tsx';
import { Cutaway } from './Cutaway.tsx';
import { Dolls } from './Doll.tsx';
import { Pic } from './Pic.tsx';
import './rules.css';
import './rules-scenes.css';

const ROLES: { role: Role; does: string }[] = [
  { role: 'mafia', does: '밤마다 한 사람을 없애요. 둘이면 서로를 알고 귓속말을 나눠요.' },
  { role: 'police', does: '밤마다 한 사람이 마피아인지 알아내요.' },
  { role: 'doctor', does: '밤마다 한 사람을 지켜요. 이틀 연달아 같은 사람은 안 돼요.' },
  { role: 'citizen', does: '특별한 힘 없이 눈썰미와 말솜씨로 버텨요.' },
];

const SIZES: { size: number; note: string }[] = [
  { size: 5, note: '마피아가 하나인 대신 경찰도 없어요.' },
  { size: 6, note: '첫날 밤에 다들 문을 잠가 아무도 죽지 않아요.' },
  { size: 7, note: '여섯일 때보다 시민이 하나 많아요.' },
];

const DAY: { name: string; scene: ReactNode; text: ReactNode }[] = [
  {
    name: '아침',
    scene: <Pic name="bg/dawn" />,
    text: '밤사이 일어난 일과 누군가 남긴 흔적이 드러나요.',
  },
  {
    name: '토론',
    scene: (
      <>
        <Pic name="bg/lounge" />
        <Pic name={personArt('sera', 'angry')} />
        <Pic name={personArt('doyun', 'surprised')} />
        <Pic name={personArt('bokja', 'smug')} />
      </>
    ),
    text: '서로 캐묻고 둘러대요. 표를 열기 전까지 언제든 끼어들 수 있고, 그러면 누군가 꼭 대꾸해요. 내가 끼어든 말은 “투표까지 N마디”에 들지 않고, 대꾸만 한 마디로 쳐요.',
  },
  {
    name: '투표',
    scene: (
      <>
        <Pic name={personArt('manseok', 'surprised')} />
        <Pic name="ui/hand" />
        <Pic name="ui/hand" />
        <Pic name="ui/hand" />
      </>
    ),
    text: '두 표 이상으로 가장 많이 받은 사람이 지목돼요. 동점이면 아무도 지목되지 않아요.',
  },
  {
    name: '변론과 찬반',
    scene: (
      <>
        <Pic name={personArt('duchil', 'nervous')} />
        <Pic name="ui/lamp" />
      </>
    ),
    text: '지목된 사람의 마지막 말을 듣고 찬성이 더 많으면 처형해요.',
  },
  {
    name: '밤',
    scene: <Pic name="bg/title" />,
    text: '마피아, 경찰, 의사가 움직여요.',
  },
];

function Rule({ title, name, children }: { title: string; name: string; children: ReactNode }) {
  return (
    <section className={`rule rules-${name}`}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function Rules() {
  return (
    <div className="rules">
      <div className="rules-opening">
        <Pic name="bg/dusk" />
        <p>
          폭설로 길이 끊긴 산장에서 주인이 죽었어요. 손님들 틈에 섞인 마피아를 이야기로 가려내, 투표로 내보내요.
        </p>
      </div>

      <Rule title="이기는 법" name="wins">
        <ul>
          <li>
            <Pic name="ui/town" />
            <span className="rules-out">
              <Dolls roles={['mafia', 'mafia']} />
            </span>
            <p>
              <span>마피아를 모두 처형하면 시민 편이 이겨요.</span> 경찰과 의사도 시민 편이에요.
            </p>
          </li>
          <li>
            <Pic name="ui/mafia" />
            <span className="rules-equal" aria-hidden="true">
              <Dolls roles={['mafia', 'mafia']} />=<Dolls roles={['doctor', 'citizen']} />
            </span>
            <p>
              <span>살아남은 마피아와 나머지의 수가</span> 같아지면 마피아가 이겨요.
            </p>
          </li>
        </ul>
      </Rule>

      <Rule title="역할" name="roles">
        <ul>
          {ROLES.map(({ role, does }) => (
            <li key={role}>
              <Card pic={roleArt(role)} plate={ROLE_NAMES[role]} />
              <p>{does}</p>
            </li>
          ))}
        </ul>
      </Rule>

      <Rule title="사람 수" name="sizes">
        <p>마피아는 둘이고, 모두 다섯일 때만 하나예요. 함께 하면 나도 그 수에 들어가요.</p>
        <ul>
          {SIZES.map(({ size, note }) => (
            <li key={size}>
              <h4>{size}명</h4>
              <Line size={size} />
              <p>{note}</p>
            </li>
          ))}
        </ul>
      </Rule>

      <Rule title="하루" name="day">
        <ol>
          {DAY.map(({ name, scene, text }, i) => (
            <li key={name}>
              <i aria-hidden="true">{i + 1}</i>
              <span className="rules-scene">{scene}</span>
              <div>
                <h4>{name}</h4>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Rule>

      <Rule title="비밀 카드" name="secrets">
        <div className="rules-pair">
          <Card pic={CARD_BACK} />
          <Card pic={secretArt('cake-thief')} plate="비밀" />
        </div>
        <div>
          <p>
            역할과는 별개로 모두 창피한 비밀을 하나씩 숨기고 있어요. 그 때문에 이따금 밤에 나섰다가 흔적을 남기거나
            남의 눈에 띄기도 해요.
          </p>
          <p>
            카드를 뒤집으면 그 비밀과 “밤에 가는 곳”이 증명돼요. 토론에서는 모두 합쳐 하루에 한 장만, 변론에서는
            언제나 뒤집을 수 있어요.
          </p>
        </div>
      </Rule>

      <Rule title="밤에 누구를 봤다면" name="seen">
        <p>
          본 것은 본 사람만 알아요. 잠을 설쳤거나 제 볼일로 오가다 본 것이니, 봤다는 것만으로 수상해지지는 않아요.
          눈에 띄었다고 다 마피아인 것도 아니에요. 마피아는 어디서든 보일 수 있지만, 시민 편이 보이는 곳은 둘뿐이에요.
        </p>
        <ul>
          <li>
            <span className="rules-scene">
              <Pic name={secretArt('cake-thief')} />
              <Dolls roles={['citizen', 'citizen']} />
            </span>
            <h4>밤에 가는 곳</h4>
            <p>
              비밀 때문에 나온 사람이 보여요. 어디인지는 그 사람이 카드를 뒤집어야 알 수 있고, 두 사람이 같은 곳일
              수도 있어요.
            </p>
          </li>
          <li>
            <span className="rules-scene">
              <Pic name={placeArt('corridor')} />
              <Dolls roles={['police', 'doctor']} />
            </span>
            <h4>2층 복도</h4>
            <p>
              일하러 나온 경찰과 의사가 보여요. 같은 밤에 제 비밀 때문에 한 번 더 나가기도 해요. 주인이 죽은 밤에는
              둘 다 일하지 않았어요.
            </p>
          </li>
          <li>
            <span className="rules-scene">
              <Pic name={placeArt('yard')} />
              <Dolls roles={['mafia']} />
            </span>
            <h4>그 밖의 곳</h4>
            <p>그 사람이 마피아이거나 봤다는 말이 거짓이에요.</p>
          </li>
        </ul>
      </Rule>

      <Rule title="산장" name="house">
        <Cutaway />
      </Rule>

      <Rule title="눈썰미 한 가지" name="tell">
        <p>사람마다 거짓말할 때만 나오는 버릇이 하나씩 있어요. 찾아보세요.</p>
        <span className="rules-faces">
          <Pic name={headArt('duchil')} />
          <Pic name={headArt('duchil', 'nervous')} />
        </span>
      </Rule>
    </div>
  );
}

/** 그 수로 하는 판에 누가 몇인지. 역할표는 진짜로 쓰는 것을 그대로 읽는다 */
function Line({ size }: { size: number }) {
  const roles = rolesFor(size);
  return (
    <ul className="rules-line">
      {[...new Set(roles)].map((role) => {
        const same = roles.filter((one) => one === role);
        return (
          <li key={role}>
            <Dolls roles={same} />
            {ROLE_NAMES[role]} {same.length}
          </li>
        );
      })}
    </ul>
  );
}
