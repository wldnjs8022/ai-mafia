import { useSettled } from '../art/pictures.ts';

/** 종이 인형 한 장. 표정이 바뀌면 새 그림을 다 읽은 뒤에, after가 있으면 그만큼 더 있다가 갈아 끼운다 */
export function Puppet({ name, after }: { name: string; after?: number }) {
  return <img className="puppet" src={useSettled(name, after)} alt="" draggable={false} />;
}

/** 죽은 사람의 자리에 놓이는 영정 */
export function Memorial({ name }: { name: string }) {
  return (
    <span className="memorial">
      <Puppet name={name} />
    </span>
  );
}
