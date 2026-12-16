export function showDiamondReward() {
  const scene = document.createElement('div');
  scene.className = 'elven-diamond-reward';
  scene.setAttribute('role', 'status');
  scene.innerHTML = `<svg viewBox="0 0 160 130" aria-hidden="true">
    <path d="M9 43 36 10h88l27 33-71 78Z" fill="#67e8f9" stroke="#dcfeff" stroke-width="2"/>
    <path d="M9 43h142L80 121Z" fill="#22b6e8"/>
    <path d="m36 10 17 33 27-33 27 33 17-33Z" fill="#d8fdff"/>
    <path d="M53 43h54l-27 78Z" fill="#a5f3fc"/>
    <path d="m9 43 44 0 27 78Z" fill="#209bd9"/>
    <path d="m80 121 27-78h44Z" fill="#3cd5f6"/>
    <path d="M9 43h142M36 10l17 33 27 78 27-78 17-33" fill="none" stroke="#e0fcff" stroke-opacity=".7"/>
    <path d="M45 19q2 13 15 15-13 2-15 15-2-13-15-15 13-2 15-15Z" fill="#fff"/>
  </svg><div dir="rtl">یک الماس به دست آوردی!</div>`;
  document.body.append(scene);
  return () => scene.remove();
}
