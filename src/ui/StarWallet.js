const fa = (n) => Number(n).toLocaleString('fa-IR');

export function starBar(state) {
  let bar = document.getElementById('elven-star-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'elven-star-bar';
    bar.className = 'elven-star-bar';
    document.body.append(bar);
  }
  let count = bar.querySelector('.elven-wallet-stars');
  if (!count) {
    count = document.createElement('span');
    count.className = 'elven-wallet-stars';
    count.style.whiteSpace = 'nowrap';
    bar.prepend(count);
  }
  count.textContent = `⭐ ${fa(balance(state))}`;
  count.setAttribute('aria-label', `${fa(balance(state))} ستاره`);
  return bar;
}

export function balance(state) {
  return Math.max(0, Number(state?.get?.('stars', 0)) || 0);
}

export function changeStars(state, delta) {
  state?.set?.('stars', Math.max(0, balance(state) + delta));
  starBar(state);
}
