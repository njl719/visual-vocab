/**
 * Return the next QA cursor after recording a verdict.
 *
 * The "todo" filter removes the judged card from the visible list, so its
 * successor slides into the same index. Other filters keep the card visible
 * and must advance by one.
 */
export function nextQaCursor(
  cursor: number,
  visibleLength: number,
  currentRemoved: boolean,
): number {
  const nextLength = Math.max(0, visibleLength - (currentRemoved ? 1 : 0));
  const candidate = cursor + (currentRemoved ? 0 : 1);
  return Math.min(candidate, Math.max(0, nextLength - 1));
}
