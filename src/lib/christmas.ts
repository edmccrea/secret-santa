/** Whole days until the next 25 December (0 on the day itself). */
export function daysToChristmas(now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let xmas = new Date(now.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
  return Math.round((xmas.getTime() - today.getTime()) / 86_400_000);
}
