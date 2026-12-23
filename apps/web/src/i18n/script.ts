/** Several lines of one speaker, or several lines to pick from; never none. */
export type Script = readonly [string, ...string[]];

export const script = (first: string, ...rest: string[]): Script => [first, ...rest];

/** The text for an id that the types do not know, such as the approach of a quest. */
export const textFor = (
  texts: Readonly<Record<string, string>>,
  id: string | null,
): string | undefined => (id === null ? undefined : texts[id]);
