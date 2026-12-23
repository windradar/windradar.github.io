/**
 * setInterval that only runs while the page is visible. Coming back to it runs
 * the task at once if a turn was missed. Returns the function that stops it.
 */
export function visibleInterval(task: () => void, ms: number): () => void {
  let last = Date.now();
  const run = () => {
    if (document.hidden) return;
    last = Date.now();
    task();
  };
  const onVisible = () => { if (Date.now() - last >= ms) run(); };
  const id = setInterval(run, ms);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
