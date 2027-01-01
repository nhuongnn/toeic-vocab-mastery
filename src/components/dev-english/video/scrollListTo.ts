/**
 * Brings a row into view by scrolling its list only. scrollIntoView would move the page and push the video out of sight.
 * The list must be positioned, so that offsetTop is the distance from its own top.
 */
export function scrollListTo(list: HTMLElement, row: HTMLElement) {
  const top = row.offsetTop;
  const isVisible = top >= list.scrollTop && top + row.offsetHeight <= list.scrollTop + list.clientHeight;
  if (isVisible && top <= list.scrollTop + list.clientHeight * 0.7) return;
  // A tall row goes higher up, to show as much of it as fits.
  const above = Math.min(list.clientHeight * 0.3, Math.max(0, list.clientHeight - row.offsetHeight));
  list.scrollTop = top - above;
}
