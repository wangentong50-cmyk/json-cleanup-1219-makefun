// JSON Cleanup Sprint — one program, perfect output.
//
// Contract (Node 22, standard library only):
//   stdin : a JSON array of record objects. Every record has an `id`
//           that is a safe integer (negatives included). Inputs are
//           guaranteed valid, and the array may be empty.
//   stdout: the same records as a JSON array, with
//             1. duplicates removed — only the FIRST record for each
//                id survives, later ones are dropped whole;
//             2. survivors sorted by ascending numeric id;
//             3. every other field preserved exactly as given.
//
// Approach, in one pass plus one sort:
//   - A Map keyed by id remembers the first record seen for that id.
//     `has` before `set` is what makes "first wins" exact, and Map
//     lookup is O(1), so deduplication is O(n) overall.
//   - Sorting the survivors is O(m log m) for m unique ids. The
//     comparator compares ids with `<`/`>` rather than subtracting:
//     subtraction of opposite-extreme safe integers leaves the safe
//     range, while a direct comparison is exact for every pair —
//     and, unlike the default string sort, it orders negatives and
//     multi-digit ids numerically (-1 < 2 < 10, not "10" < "2").
//   - Records are passed through by reference, never rebuilt, so no
//     field can be dropped, renamed, or reordered inside a record.

import { readFileSync } from "node:fs";

/** A record: any JSON object carrying a safe-integer `id`. */
type RecordWithId = { id: number } & { [field: string]: unknown };

/**
 * Keep the first record per id, then sort by ascending numeric id.
 * Pure function of its input; the input array is not mutated.
 */
function cleanup(records: RecordWithId[]): RecordWithId[] {
  const firstById = new Map<number, RecordWithId>();
  for (const record of records) {
    if (!firstById.has(record.id)) {
      firstById.set(record.id, record);
    }
  }
  return [...firstById.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}

/**
 * Structural check at the boundary. The task guarantees valid input,
 * so this never fires on judged data — it exists so a malformed pipe
 * fails loudly with a clear message instead of emitting wrong JSON.
 */
function parseRecords(text: string): RecordWithId[] {
  const value: unknown = JSON.parse(text);
  if (!Array.isArray(value)) {
    throw new Error("input must be a JSON array of records");
  }
  for (const [index, record] of value.entries()) {
    if (typeof record !== "object" || record === null || Array.isArray(record)) {
      throw new Error(`record ${index} is not an object`);
    }
    if (!Number.isSafeInteger((record as { id?: unknown }).id)) {
      throw new Error(`record ${index} has no safe-integer id`);
    }
  }
  return value as RecordWithId[];
}

// Read stdin to EOF in one synchronous read (fd 0). For a batch
// filter like this, that beats chunk bookkeeping: no partial-line
// edge cases, and the whole input is parsed exactly once.
const input = readFileSync(0, "utf8");

// An empty pipe is treated as an empty array rather than a parse
// error, matching the "empty array allowed" spirit of the contract.
const records = input.trim() === "" ? [] : parseRecords(input);

process.stdout.write(JSON.stringify(cleanup(records)) + "\n");
