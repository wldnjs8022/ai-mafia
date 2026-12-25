// 내 카드 두 장을 책상 위에 크게 펼친 창. 둘러대든 털어놓든 이야기를 다시 읽어야 말이 된다.

import { secretCard, secretPlace, secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { Role } from '../../core/types.ts';
import { placeArt, roleArt, secretArt } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';
import { Dialog } from '../parts/Dialog.tsx';
import '../parts/my-cards.css';
import { myStory } from '../parts/my-story.ts';
import { Photo } from '../parts/Photo.tsx';
import { Roll } from '../parts/Roll.tsx';
import type { Snapshot } from '../session.ts';
import { Face } from './Face.tsx';

const DUTY: Record<Role, string> = {
  mafia: '밤마다 한 사람을 없앤다. 낮에는 들키지 않는다.',
  police: '밤마다 한 사람이 마피아인지 알아낸다.',
  doctor: '밤마다 한 사람을 지킨다.',
  citizen: '마피아를 찾아 투표로 내보낸다.',
};

export function MyCardsDialog({ snap: { view, outings }, onClose }: { snap: Snapshot; onClose: () => void }) {
  const me = view.players.find((player) => player.id === view.meId);
  if (!me?.role || !me.secret) return null;
  const { role, secret } = me;
  const nameOf = nameIn(view);
  const { truth, stake } = myStory(secret, nameOf);
  const partner = view.players.find((player) => player.id !== me.id && role === 'mafia' && player.role === 'mafia');
  let duty = DUTY[role];
  if (partner?.alive) duty = `동료는 ${partner.name}. 서로 모르는 척한다.`;
  else if (partner) duty = `동료 ${josa(partner.name, '은/는')} 죽었다.`;
  // 어젯밤에 어디 있었느냐는 물음을 받고서야 저도 모른다는 것을 알게 되면 안 된다
  const went = outings.some((walk) => walk.day === view.day && walk.why === 'secret');
  return (
    <Dialog title="내 카드" onClose={onClose} thing="tabletop">
      <Roll label="내 역할과 비밀">
        <div className="tabletop-spread">
          <section className="tabletop-paper panel grained">
            <h3>{ROLE_NAMES[role]}</h3>
            {partner && (
              <span className={`tabletop-partner ${partner.alive ? '' : 'gone'}`}>
                <Face id={partner.id} emotion={partner.alive ? 'smug' : 'calm'} />
              </span>
            )}
            <p>{duty}</p>
            <i className="tabletop-hills" />
          </section>
          <div className="tabletop-cards">
            <Card pic={roleArt(role)} plate={ROLE_NAMES[role]} />
            <Card pic={secretArt(secret.cardId)} plate="비밀" />
          </div>
          <section className="tabletop-paper tabletop-story panel grained">
            <h3>{secretTitle(secret, nameOf)}</h3>
            <p>{truth}</p>
            <p>
              <b>숨기고 싶은 까닭</b> {stake}
            </p>
            <p className="tabletop-place">
              <Photo name={placeArt(secretCard(secret.cardId).place)} />
              <span>
                <b>밤에 가는 곳</b> {secretPlace(secret)}, {me.confessed ? '이제 모두가 안다' : went ? '간밤에 다녀왔다' : '간밤엔 안 갔다'}
              </span>
            </p>
          </section>
        </div>
      </Roll>
    </Dialog>
  );
}
