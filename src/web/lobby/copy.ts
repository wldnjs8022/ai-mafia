/** 글을 클립보드에 넣는다. 막혀 있으면 false. 그때는 부른 쪽이 글을 직접 골라 복사하게 보여 준다 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
