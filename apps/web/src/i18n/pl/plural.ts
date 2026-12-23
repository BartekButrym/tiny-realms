/** The form a noun takes after a number: 1 moneta, 2 monety, 5 monet, 22 monety. */
export function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  const last = count % 10;
  const isTeen = count % 100 >= 12 && count % 100 <= 14;
  return last >= 2 && last <= 4 && !isTeen ? few : many;
}
