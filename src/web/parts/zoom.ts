/**
 * 사파리는 zoom으로 키운 화면 안에서 그릇의 크기로 재는 길이(cqw, cqh)를 키운 만큼 한 번 더 키운다.
 * 어느 브라우저인지 묻는 대신 두 배로 키운 상자를 하나 재 보고, 그렇게 재는 곳이면 base.css의 --cq가 도로 나누게 한다.
 */
export function measureZoom(): void {
  const box = document.createElement('div');
  const line = document.createElement('i');
  box.style.cssText = 'position: absolute; visibility: hidden; zoom: 2; width: 10px; container-type: inline-size';
  line.style.cssText = 'display: block; width: 100cqw';
  box.append(line);
  document.body.append(box);
  const twice = line.getBoundingClientRect().width > box.getBoundingClientRect().width * 1.5;
  document.documentElement.classList.toggle('cq-twice', twice);
  box.remove();
}
