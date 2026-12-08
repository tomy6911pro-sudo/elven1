// Lets the browser paint between heavy synchronous build steps (keeps the loading bar alive).
export function paint() {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    requestAnimationFrame(finish);
    setTimeout(finish, 60); // rAF is paused in background tabs; never stall boot on it.
  });
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
