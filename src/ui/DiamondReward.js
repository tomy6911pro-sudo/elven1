const KEY_ART = `<svg viewBox="0 0 160 130" aria-hidden="true">
  <defs><linearGradient id="elven-reward-gold" x2=".8" y2="1"><stop stop-color="#fff8bf"/><stop offset=".5" stop-color="#ffdc62"/><stop offset="1" stop-color="#e89314"/></linearGradient></defs>
  <path d="M107 9a31 31 0 0 0-29 42L19 96l-4 23 24-1 5-14 15-1 5-13 14-2 24-19a31 31 0 1 0 5-60Zm6 13a11 11 0 1 1 0 22 11 11 0 0 1 0-22Z" fill="url(#elven-reward-gold)" fill-rule="evenodd" stroke="#fff4ab" stroke-width="2"/>
  <path d="m26 104 61-47" stroke="#fff9cd" stroke-width="3" stroke-linecap="round"/>
  <path d="M48 29q2 11 13 13-11 2-13 13-2-11-13-13 11-2 13-13Z" fill="#fff"/>
</svg>`;

export function showReward(kind) {
  const scene = document.createElement('div');
  const isKey = kind === 'key';
  scene.className = `elven-diamond-reward${isKey ? ' elven-key-reward' : ''}`;
  scene.setAttribute('role', 'status');
  scene.innerHTML = (isKey ? KEY_ART : `<svg viewBox="0 0 160 130" aria-hidden="true">
    <path d="M9 43 36 10h88l27 33-71 78Z" fill="#67e8f9" stroke="#dcfeff" stroke-width="2"/>
    <path d="M9 43h142L80 121Z" fill="#22b6e8"/>
    <path d="m36 10 17 33 27-33 27 33 17-33Z" fill="#d8fdff"/>
    <path d="M53 43h54l-27 78Z" fill="#a5f3fc"/>
    <path d="m9 43 44 0 27 78Z" fill="#209bd9"/>
    <path d="m80 121 27-78h44Z" fill="#3cd5f6"/>
    <path d="M9 43h142M36 10l17 33 27 78 27-78 17-33" fill="none" stroke="#e0fcff" stroke-opacity=".7"/>
    <path d="M45 19q2 13 15 15-13 2-15 15-2-13-15-15 13-2 15-15Z" fill="#fff"/>
  </svg>`) + `<div dir="rtl">${isKey ? 'یک کلید به دست آوردی!' : 'یک الماس به دست آوردی!'}</div>`;
  document.body.append(scene);
  return () => scene.remove();
}
