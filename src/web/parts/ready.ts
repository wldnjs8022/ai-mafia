/** 그림이 다 읽힐 때까지 기다린다. 늦거나 깨진 그림이 있어도 longest밀리초를 넘기지 않는다 */
export function picturesReady(pictures: Iterable<HTMLImageElement>, longest: number): Promise<unknown> {
  return Promise.race([
    Promise.all([...pictures].map((one) => one.decode().catch(() => {}))),
    new Promise((done) => setTimeout(done, longest)),
  ]);
}

/** 글꼴이 올 때마다 글의 길이를 다시 재게 한다. 한글 글꼴은 여러 조각이라 처음 나오는 글자가 있으면 판이 한창일 때도 새로 온다 */
export function whenFontsCome(measure: () => void): () => void {
  document.fonts.addEventListener('loadingdone', measure);
  return () => document.fonts.removeEventListener('loadingdone', measure);
}
