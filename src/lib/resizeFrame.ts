/**
 * Run a layout read or write on the next frame. A ResizeObserver callback
 * that mutates the box it just measured can trip the browser loop warning.
 */
export function afterResize(run: () => void): () => void {
  let frame = 0;
  return () => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      run();
    });
  };
}
