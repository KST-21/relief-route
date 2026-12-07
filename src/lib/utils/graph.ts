/**
 * Roads are two-way, so (A, B) and (B, A) are the same road. Storing each
 * pair in a canonical order lets a single unique index stop duplicates.
 */
export const orderedNodePair = (a: string, b: string): [string, string] => {
  return a < b ? [a, b] : [b, a];
};
