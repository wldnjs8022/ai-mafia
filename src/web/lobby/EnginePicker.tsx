import { Fragment, useState } from 'react';
import type { Connection } from '../../llm/connections.ts';
import type { Engine } from '../setup.ts';
import '../styles/grained.css';
import { copyText } from './copy.ts';
import { engineOf } from './engine.ts';

/** 누르면 복사되는 명령. 복사가 막혀 있으면 눈으로 옮겨 적게 한다 */
function Command({ command }: { command: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <button
      type="button"
      className="player-command"
      aria-label={`명령 복사하기: ${command}`}
      onClick={() => void copyText(command).then(setCopied)}
    >
      <span className="player-command-copy" aria-live="polite">
        {copied === null ? '복사하기' : copied ? '복사했어요' : '직접 옮겨 적어 주세요'}
      </span>
      <code>
        {command.split(' ').map((word, i) => (
          <Fragment key={i}>
            <span>{word}</span>{' '}
          </Fragment>
        ))}
      </code>
    </button>
  );
}

interface EnginePickerProps {
  /** 찾는 중이면 null */
  connections: Connection[] | null;
  engine: Engine;
  /** 찾는 동안에는 아직 정해지지 않았다 */
  settled: boolean;
  onPick: (engine: Engine) => void;
  onSearchAgain: () => void;
}

/** 배역을 맡길 곳을 적은 종이. 고른 칸에는 밀랍 도장이 찍힌다 */
export function EnginePicker({ connections, engine, settled, onPick, onSearchAgain }: EnginePickerProps) {
  const script = settled && engine === null;
  const pickScript = () => onPick(null);
  return (
    <section className="players panel grained" aria-labelledby="players-title">
      <h2 id="players-title" className="plaque">
        누가 연기할까요?
      </h2>
      <header className="players-head">
        <p>AI가 맡으면 한 판에 40~100번쯤 AI를 불러요.</p>
        <button type="button" className="ink-link" disabled={connections === null} onClick={onSearchAgain}>
          AI 다시 찾기
        </button>
      </header>
      <div className="player-list" role="radiogroup" aria-labelledby="players-title">
        {connections === null && (
          <div className="player off">
            <p className="player-name">AI 연결을 찾는 중</p>
            <p>이 컴퓨터에서 쓸 수 있는 AI가 있는지 보고 있어요.</p>
          </div>
        )}
        {connections?.length === 0 && (
          <div className="player off">
            <p className="player-name">연결된 AI가 없어요</p>
            <p>
              내 컴퓨터에서 npm start로 열면 Claude Code나 Anthropic API를 연결할 수 있어요. 지금은 연습 모드로 바로 할 수
              있어요.
            </p>
          </div>
        )}
        {connections?.map((connection) => {
          const { id, name, note, command, models, ready } = connection;
          if (!ready) {
            return (
              <div key={id} className="player off">
                <p className="player-name">
                  {name} <span className="tag red">준비 안 됨</span>
                </p>
                <p>{note}</p>
                {command && <Command command={command} />}
              </div>
            );
          }
          const on = settled && engine?.connection === id;
          const pick = () => onPick(on ? engine : engineOf(connection));
          return (
            <div key={id} className={`player ${on ? 'on' : ''}`}>
              <label>
                {/* 알아서 찍혀 있던 도장도 눌러 주면 직접 고른 것으로 친다. onChange는 바뀔 때만 온다 */}
                <input type="radio" name="engine" checked={on} onChange={pick} onClick={pick} />
                <b className="player-name">{name}</b>
                <span>{note}</span>
              </label>
              {models.length > 0 && (
                <select
                  aria-label={`${name}에서 쓸 모델`}
                  value={on ? engine.model : models[0]?.id}
                  onChange={(event) => onPick({ connection: id, model: event.target.value })}
                >
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name}, {model.note}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
        <div className={`player ${script ? 'on' : ''}`}>
          <label>
            <input type="radio" name="engine" checked={script} onChange={pickScript} onClick={pickScript} />
            <b className="player-name">연습 모드</b>
            <span>AI 없이 미리 써 둔 대사로 해요. 무료이고 로그인도 필요 없어요.</span>
          </label>
        </div>
      </div>
    </section>
  );
}
