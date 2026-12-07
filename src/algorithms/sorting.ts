/**
 * Sorting
 * =======
 *
 * Used by the "Urgency First" allocation strategy.
 *
 * Order: Critical > High > Medium > Low. Shelters with equal urgency keep
 * their original registration order.
 *
 * Implementation: top-down **merge sort**.
 *   - It is *stable*: when the comparator returns 0, the element from the
 *     left half is taken first, so equal items keep their input order.
 *   - The urgency comparator ALSO uses `registrationOrder` as an explicit
 *     tie-breaker, so the result is deterministic even if the input is not
 *     already in registration order.
 *
 * Complexity
 * ----------
 * - time  : O(n log n) in the best, average and worst case
 * - space : O(n) auxiliary for the merge buffers
 * - comparisons: at most n·⌈log₂ n⌉
 */
import { URGENCY_PRIORITY, type UrgencyLevel } from "@/types/domain";

export type Comparator<T> = (a: T, b: T) => number;

export interface SortResult<T> {
  sorted: T[];
  /** Number of comparator calls made (for demo metrics). */
  comparisons: number;
}

/** Stable merge sort. Does not mutate the input array. */
export const mergeSort = <T>(items: readonly T[], compare: Comparator<T>): SortResult<T> => {
  let comparisons = 0;
  const counted: Comparator<T> = (a, b) => {
    comparisons++;
    return compare(a, b);
  };

  const sortRange = (input: T[]): T[] => {
    if (input.length <= 1) return input;
    const middle = Math.floor(input.length / 2);
    const left = sortRange(input.slice(0, middle));
    const right = sortRange(input.slice(middle));
    return merge(left, right, counted);
  };

  return { sorted: sortRange([...items]), comparisons };
};

const merge = <T>(left: T[], right: T[], compare: Comparator<T>): T[] => {
  const merged: T[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    // "<= 0" takes from the left on ties, which is what makes it stable.
    if (compare(left[i], right[j]) <= 0) merged.push(left[i++]);
    else merged.push(right[j++]);
  }
  while (i < left.length) merged.push(left[i++]);
  while (j < right.length) merged.push(right[j++]);
  return merged;
};

export interface Prioritisable {
  urgency: UrgencyLevel;
  registrationOrder: number;
}

/**
 * Deterministic urgency comparator.
 * 1. Higher urgency priority first (Critical=4 … Low=1).
 * 2. Earlier registration first.
 */
export const compareByUrgency = (a: Prioritisable, b: Prioritisable): number => {
  const byPriority = URGENCY_PRIORITY[b.urgency] - URGENCY_PRIORITY[a.urgency];
  if (byPriority !== 0) return byPriority;
  return a.registrationOrder - b.registrationOrder;
};

/** Ascending registration order. */
export const compareByRegistration = (a: Prioritisable, b: Prioritisable): number => {
  return a.registrationOrder - b.registrationOrder;
};

export const sortByUrgency = <T extends Prioritisable>(items: readonly T[]): SortResult<T> => {
  return mergeSort(items, compareByUrgency);
};
