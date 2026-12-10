import { formatDatetimeForCopy } from "../copy/format";

/**
 * A value the table cannot show, sort or search by itself: a plain object
 * or an array (a Date is not one). The column needs render to show it, and
 * sortValue / filterValue to be sorted / filtered by it.
 */
export function isStructured(value: unknown): value is object {
  return typeof value === "object" && value !== null && !(value instanceof Date);
}

/** No value: null, undefined or "" (what the "blank" conditions match). */
export function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

/**
 * The text of a value, as shown in a cell, copied or searched: null,
 * undefined, objects and arrays give "", booleans "true" / "false", dates
 * "YYYY-MM-DD HH:mm:ss".
 */
export function valueText(value: unknown): string {
  if (value === null || value === undefined || isStructured(value)) return "";
  if (value instanceof Date) return formatDatetimeForCopy(value);
  return String(value);
}

const warnedColumns = new Set<string>();

/**
 * Warns once per column that a cell holds an object or array and the
 * column has no render, so it is shown empty.
 */
export function warnStructuredValue(columnKey: string) {
  if (warnedColumns.has(columnKey)) return;
  warnedColumns.add(columnKey);
  console.warn(
    `Column "${columnKey}" has an object or array value; it is shown empty. ` +
      "Give the column render to show it (and sortValue / filterValue to sort / filter by it)."
  );
}
