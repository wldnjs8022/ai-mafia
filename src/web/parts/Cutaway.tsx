// 산장을 반으로 가른 단면. 어느 방이 몇 층에 있는지 인형의 집처럼 들여다본다.

import type { PlaceId, PlayerId } from '../../core/types.ts';
import { placeArt, sleepArt } from '../art/names.ts';
import './cutaway.css';
import { Pic } from './Pic.tsx';

const ASLEEP: PlayerId[] = ['bokja', 'sera', 'manseok'];

function Room({ id, name }: { id: PlaceId; name: string }) {
  return (
    <span className={`cut-room ${id}`}>
      <Pic name={placeArt(id)} />
      <b>{name}</b>
    </span>
  );
}

export function Cutaway() {
  return (
    <div className="cut">
      <i className="cut-moon" />
      <i className="cut-pine" />
      <i className="cut-pine" />
      <dl>
        <div className="cut-floor attic">
          <dt>꼭대기</dt>
          <dd>
            <i className="cut-chimney" />
            <i className="cut-roof" />
            <Room id="attic" name="다락방" />
          </dd>
        </div>
        <div className="cut-floor second">
          <dt>2층</dt>
          <dd>
            <span className="cut-room beds">
              {ASLEEP.map((id) => (
                <span key={id} className="cut-bed">
                  <Pic name={sleepArt(id)} />
                </span>
              ))}
              <b>손님방</b>
            </span>
            <Room id="corridor" name="앞 복도" />
          </dd>
        </div>
        <div className="cut-floor first">
          <dt>1층</dt>
          <dd>
            <Room id="porch" name="현관" />
            <Room id="library" name="서재" />
            <Room id="bath" name="욕실" />
            <Room id="kitchen" name="부엌" />
          </dd>
          <dd className="behind">
            <span className="sr">부엌 뒤로</span>
            <Room id="yard" name="뒷마당" />
          </dd>
        </div>
        <div className="cut-floor below">
          <dt>지하</dt>
          <dd>
            <Room id="cellar" name="창고" />
            <Room id="boiler" name="보일러실" />
          </dd>
        </div>
      </dl>
    </div>
  );
}
