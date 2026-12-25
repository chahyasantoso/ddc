/** The photos of each section by id, in the order in which they show. */
export const SECTIONS = {
  surabaya: [9, 10],
  nganjuk: [11, 12, 13],
  wonosobo: [16, 14, 15],
  purwokerto: [17, 18, 19, 20, 21, 22],
  gomblang: [24, 25, 31, 27, 32, 33, 26, 34, 35, 36, 37, 38],
  tasikmalaya: [40, 41, 42, 43, 39],
  bandung: [44, 45, 46, 47, 48, 49, 50, 53, 52, 54, 55, 56, 57],
} as const satisfies Record<string, readonly number[]>;
