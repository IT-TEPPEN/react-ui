"use client";

import { useMemo } from "react";
import { DataRecord, TTableColumn } from "../../table/type";
import {
  ColumnsWidthActionContext,
  ColumnsWidthStateContext,
  useColumnsWidthState,
} from "./context";
import { useColumnsWidthReducer } from "./reducer";

export function ColumnsWidthProvider(props: {
  children: React.ReactNode;
  cols: TTableColumn<DataRecord>[];
  /** Widths to start with, e.g. restored from a saved condition. */
  initialWidths?: { [key: string]: number };
  /** Whether rows have a checkbox column (pinned with pinned columns). */
  checkbox?: boolean;
  /** Whether rows have an open / close column (renderRowDetail), at the left. */
  expander?: boolean;
}) {
  const cols = useMemo(
    () =>
      props.cols.map((col) => ({
        key: col.key.toString(),
        initialWidth: col.initialWidth,
        minWidth: col.minWidth,
        pinned: col.pinned,
      })),
    [props.cols],
  );
  const { state, action } = useColumnsWidthReducer(
    cols,
    props.initialWidths,
    // The columns before the app's columns: open / close, then checkbox.
    (props.expander ? EXPANDER_COLUMN_WIDTH : 0) +
      (props.checkbox ? CHECKBOX_COLUMN_WIDTH : 0),
  );

  return (
    <ColumnsWidthStateContext.Provider value={state}>
      <ColumnsWidthActionContext.Provider value={action}>
        {props.children}
      </ColumnsWidthActionContext.Provider>
    </ColumnsWidthStateContext.Provider>
  );
}

// Escapes a value for use inside a double-quoted CSS attribute selector.
function escapeCssString(value: string) {
  return value.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\a ");
}

/**
 * Applies the column widths to the body cells (`.table-col-N`) of one table.
 * The rules are scoped to the element with `scopeId`, so several tables on
 * the same page do not affect each other, and cells rendered later (e.g.
 * after changing pages) get their width automatically.
 */
export function ColumnsWidthStyle(props: {
  scopeId: string;
  /** Whether there is an open / close column (left of the checkbox column). */
  expander?: boolean;
}) {
  const { columns, checkboxPinned, pinnedWidth } = useColumnsWidthState();
  const scope = `[id="${escapeCssString(props.scopeId)}"]`;

  const rules = columns.map(({ index, colWidth, pinnedLeft, lastPinned }) => {
    const width = `width:${colWidth}px;min-width:${colWidth}px;max-width:${colWidth}px;`;
    const pinned =
      pinnedLeft === undefined
        ? ""
        : `position:sticky;left:${pinnedLeft}px;${PINNED_CELL}${
            lastPinned ? PINNED_EDGE : ""
          }`;
    return `${scope} .table-col-${index}{${width}${pinned}}`;
  });

  // The checkbox column keeps its width like the other columns (without
  // min/max-width a wide table squeezed it), and is pinned with them.
  const fixedWidth = (w: number) =>
    `width:${w}px;min-width:${w}px;max-width:${w}px;`;
  const expanderWidth = props.expander ? EXPANDER_COLUMN_WIDTH : 0;
  rules.push(
    `${scope} .table-col-expander{${fixedWidth(EXPANDER_COLUMN_WIDTH)}${
      checkboxPinned ? `position:sticky;left:0;${PINNED_CELL}` : ""
    }}`,
  );
  rules.push(
    `${scope} .table-col-checkbox{${fixedWidth(CHECKBOX_COLUMN_WIDTH)}${
      checkboxPinned
        ? `position:sticky;left:${expanderWidth}px;${PINNED_CELL}`
        : ""
    }}`,
  );
  if (props.expander) {
    // Pinned cells of an open row take the row's tint, not the plain
    // background they need to cover the cells scrolling under them.
    const pinnedCells = columns
      .filter(({ pinnedLeft }) => pinnedLeft !== undefined)
      .map(({ index }) => `.table-col-${index}`);
    if (checkboxPinned)
      pinnedCells.push(".table-col-expander", ".table-col-checkbox");
    if (pinnedCells.length > 0) {
      rules.push(
        `${pinnedCells
          .map((cell) => `${scope} tr[data-expanded] > ${cell}`)
          .join(",")}{background-color:${DETAIL_BG};}`,
      );
    }
  }
  if (pinnedWidth > 0) {
    // Keyboard moves scroll a cell into view clear of the pinned columns.
    rules.push(`${scope}{scroll-padding-left:${pinnedWidth}px;}`);
  }

  return <style>{rules.join("\n")}</style>;
}

/** Width of the checkbox column (w-8). */
export const CHECKBOX_COLUMN_WIDTH = 32;
/** Width of the open / close column (renderRowDetail). */
export const EXPANDER_COLUMN_WIDTH = 32;

/** Background of an open row and its details (renderRowDetail). */
export const DETAIL_BG = "var(--teppen-table-detail-bg,#f1f5f9)";

// Pinned cells cover the cells scrolling under them.
const PINNED_CELL =
  "z-index:1;background-color:var(--teppen-table-bg,#ffffff);";
// A line on the right edge of the last pinned column.
const PINNED_EDGE =
  "box-shadow:inset -1px 0 0 var(--teppen-table-pinned-border,#cbd5e1);";
