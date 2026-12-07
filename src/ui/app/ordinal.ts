/** "1st", "2nd", "3rd", "4th", "11th", "21st". */
export function nth(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const end = teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${end}`;
}

/** "first", "second", "third", "fourth", then "5th" and on. */
export const ordinalWord = (n: number): string =>
  ['first', 'second', 'third', 'fourth'][n - 1] ?? nth(n);
