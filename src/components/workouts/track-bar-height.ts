/**
 * Ref przyklejonego paska. Podaje jego wysokość w `--workout-bar`, bo pasek rośnie
 * (przerwa, niezapisane serie), a pola i komunikaty mają się spod niego wysuwać.
 */
export function trackBarHeight(element: HTMLElement | null) {
  if (!element) return;
  const root = document.documentElement;
  const observer = new ResizeObserver(() =>
    root.style.setProperty("--workout-bar", `${element.offsetHeight}px`),
  );
  observer.observe(element);
  return () => {
    observer.disconnect();
    root.style.removeProperty("--workout-bar");
  };
}
