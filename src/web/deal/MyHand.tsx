// 함께 하기. 내 역할과 비밀, 그리고 그것이 무엇인지 적힌 종이 두 장.

import type { CSSProperties } from 'react';
import { castMember, secretCard, secretPlace, secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import { nameIn } from '../../core/narrate.ts';
import { locksFirstNight } from '../../core/rules.ts';
import type { GameView, Role, ViewPlayer } from '../../core/types.ts';
import { CARD_BACK, headArt, personArt, placeArt, roleArt, secretArt } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';
import { myStory } from '../parts/my-story.ts';
import { Photo } from '../parts/Photo.tsx';
import { useTitle } from '../parts/title.ts';
import { Flip, Turn } from './Flip.tsx';
import { Go } from './Go.tsx';
import { useFlips } from './useFlips.ts';
import './my-hand.css';
import './my-hand-sizes.css';

const DUTIES: Record<Role, string> = {
  mafia: '밤마다 한 사람을 없애요. 낮에는 시치미를 떼고, 다른 사람이 의심받게 만드세요.',
  police: '밤마다 한 사람이 마피아인지 알아내요. 정체를 밝히면 마피아가 먼저 찾아오기 쉬워요.',
  doctor: '밤마다 한 사람을 골라 마피아에게서 지켜요. 나를 지켜도 되지만, 같은 사람을 이틀 연달아 지킬 수는 없어요.',
  citizen: '밤에 하는 일은 없어요. 낮에 거짓말을 가려내고, 투표로 마피아를 내보내세요.',
};

interface MyHandProps {
  view: GameView;
  me: ViewPlayer;
  onDone: () => void;
}

export function MyHand({ view, me, onDone }: MyHandProps) {
  const title = useTitle();
  const [open, flip] = useFlips(2, 900);
  const role = me.role ?? 'citizen';
  const secret = me.secret!;
  const card = secretCard(secret.cardId);
  const place = secretPlace(secret);
  const nameOf = nameIn(view);
  const secretName = secretTitle(secret, nameOf);
  const { truth, stake } = myStory(secret, nameOf);
  const others = view.players.filter((player) => player.id !== me.id);
  const partners = role === 'mafia' ? others.filter((player) => player.role === 'mafia') : [];
  const called = me.name === NO_NAME ? '나는' : `${me.name} 님은`;

  return (
    <>
      <p className="plaque deal-sign">나만 보는 카드</p>
      <div className="deal-mine">
        <div className="deal-left">
          <section className={`deal-me ${open[0] ? '' : 'wait'}`}>
            <h1 className="deal-title" ref={title} tabIndex={-1}>
              <span style={{ '--letters': called.length } as CSSProperties}>{called}</span>{' '}
              <span>{ROLE_NAMES[role]}입니다</span>
            </h1>
            <div className="deal-duty">
              <p>{DUTIES[role]}</p>
              {locksFirstNight(view.players.length) && (
                <p>첫날 밤에는 모두 방문을 걸어 잠가요. 그 밤에는 아무도 죽지 않아요.</p>
              )}
              {role === 'mafia' && partners.length === 0 && <p>동료는 없어요. 혼자 모두를 속여야 해요.</p>}
              {partners.map((partner) => (
                <div className="deal-partner" key={partner.id}>
                  <Card pic={personArt(partner.id, 'smug')} />
                  <p>
                    <b>동료는 {partner.name}</b>{' '}
                    <span>서로 정체를 알고, 밤마다 귓속말을 나눠요. 다른 사람은 아무도 몰라요.</span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="deal-cards">
          <Flip
            className="deal-card"
            open={open[0]!}
            name={`역할 카드, ${ROLE_NAMES[role]}`}
            hidden="덮인 카드"
            onFlip={() => flip(0)}
          >
            <Turn>
              <Card pic={roleArt(role)} plate={ROLE_NAMES[role]} />
            </Turn>
          </Flip>
          <Flip
            className="deal-card"
            open={open[1]!}
            name={`비밀 카드, ${secretName}. 밤에 가는 곳은 ${place}`}
            hidden="덮인 카드"
            onFlip={() => flip(1)}
          >
            <Turn>
              <Card pic={secretArt(card.id)} plate="비밀" />
            </Turn>
          </Flip>
        </div>

        <section className={`deal-secret ${open[1] ? '' : 'wait'}`}>
          <h2>{secretName}</h2>
          <p>{truth}</p>
          <p>
            <b>숨기고 싶은 까닭</b>
            {stake}
          </p>
          <div className="deal-place">
            <figure>
              <Photo name={placeArt(card.place)} />
              <figcaption>{place}</figcaption>
            </figure>
            <p>
              <b>밤에 가는 곳은 {place}</b>
              다녀오다 누군가의 눈에 띌 수 있어요. 이 비밀은 역할과 상관없어요. 의심받을 때는 카드를 뒤집어 보일 수 있어요.
            </p>
          </div>
        </section>

        <ul className="deal-others" aria-label="함께 앉은 사람들">
          {others.map((player) => (
            <li key={player.id}>
              <span className="deal-pair">
                <Card pic={CARD_BACK} />
                <Card pic={headArt(player.id)} />
              </span>
              <b className="label">{player.name}</b>
              <small>{castMember(player.id)?.job}</small>
            </li>
          ))}
        </ul>
      </div>
      <Go label="자리에 앉기" below={open[1] ? '아래에 더 있어요' : null} onDone={onDone} />
    </>
  );
}
