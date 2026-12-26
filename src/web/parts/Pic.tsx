import { CARD_BACK } from '../art/names.ts';
import { pictureUrl } from '../art/pictures.ts';

interface PicProps {
  /** art/names.ts가 돌려준 이름 */
  name: string;
  className?: string;
}

/** 곁에는 언제나 글이 있다. 읽어 주는 프로그램이 같은 말을 두 번 하지 않게 그림의 이름은 비워 둔다 */
export function Pic({ name, className = '' }: PicProps) {
  // 카드는 뒷면으로 한꺼번에 놓인다. 천천히 풀면 그동안 빈 종이가 보인다
  const decoding = name === CARD_BACK ? 'sync' : 'async';
  return <img className={`pic ${className}`} src={pictureUrl(name)} alt="" draggable={false} decoding={decoding} />;
}
