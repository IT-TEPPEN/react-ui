"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DataObject, DataRecord } from "../table/type";
import { useMessages } from "../locale/provider";
import { useRangeActionContext } from "../range/provider";

type TId = string | number;

/**
 * Which rows are open (renderRowDetail). Kept by id, so rows stay open when
 * more rows are loaded or the same rows are loaded again; ids no longer in
 * rows are dropped. With `controlled`, the app holds them.
 */
export function useExpandedRows(props: {
  rows: DataObject<DataRecord>[];
  controlled?: TId[];
  onChange?: (ids: TId[]) => void;
}) {
  const [own, setOwn] = useState<TId[]>([]);
  const current = props.controlled ?? own;

  // Rows that are gone are closed (an id that comes back starts closed).
  const rowIds = useMemo(
    () => new Set(props.rows.map((row) => row.id)),
    [props.rows]
  );
  const shown = useMemo(
    () => current.filter((id) => rowIds.has(id)),
    [current, rowIds]
  );
  useEffect(() => {
    if (!props.controlled && shown.length !== own.length) setOwn(shown);
  }, [shown]);

  const latest = useRef({
    shown,
    onChange: props.onChange,
    controlled: props.controlled,
  });
  latest.current = {
    shown,
    onChange: props.onChange,
    controlled: props.controlled,
  };

  // Stays the same function, so the rows are not drawn again for it.
  const toggle = useMemo(
    () => (id: TId) => {
      const { shown, onChange, controlled } = latest.current;
      const next = shown.includes(id)
        ? shown.filter((open) => open !== id)
        : [...shown, id];
      if (!controlled) setOwn(next);
      onChange?.(next);
    },
    []
  );

  // Also stays the same function (for onClickRow).
  const isOpen = useMemo(
    () => (id: TId) => latest.current.shown.includes(id),
    []
  );

  const openIds = useMemo(() => new Set(shown), [shown]);
  return { openIds, toggle, isOpen };
}

const DETAIL_LINE = "inset 3px 0 0 var(--teppen-table-detail-line, #64748b)";

/** The open / close button at the left edge of a row. */
export function ExpanderCell(props: {
  rowId: TId;
  open: boolean;
  /** false: this row has no details (hasRowDetail). */
  enabled: boolean;
  detailId: string;
  onToggle: (id: TId) => void;
}) {
  const messages = useMessages();
  return (
    <td
      data-teppen-part="expander"
      data-open={props.open ? "" : undefined}
      className="table-col-expander p-px align-middle"
      // The line on the left joins the open row and its details.
      style={props.open ? { boxShadow: DETAIL_LINE } : undefined}
      // Not a cell: clicking it neither selects cells nor runs onClickRow.
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {props.enabled && (
        <button
          type="button"
          aria-expanded={props.open}
          aria-controls={props.open ? props.detailId : undefined}
          aria-label={props.open ? messages.collapseRow : messages.expandRow}
          title={props.open ? messages.collapseRow : messages.expandRow}
          className={`grid place-items-center w-7 h-7 mx-auto rounded cursor-pointer hover:bg-[color:var(--teppen-table-hover,#f3f4f6)] ${
            props.open
              ? "text-[color:var(--teppen-table-detail-line,#64748b)]"
              : "text-[color:var(--teppen-table-muted,#4b5563)]"
          }`}
          onClick={() => props.onToggle(props.rowId)}
        >
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            aria-hidden="true"
            style={{
              transform: props.open ? "rotate(90deg)" : undefined,
              transition: "transform 120ms",
            }}
          >
            <path
              d="M6 3.5L10.5 8 6 12.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </td>
  );
}

/**
 * The row under an open row, across every column. Its content stays in the
 * visible part of the table while the table scrolls sideways.
 */
export function DetailRow(props: {
  id: string;
  /** The table's scroll area (for the visible width). */
  scrollId: string;
  colSpan: number;
  children: React.ReactNode;
}) {
  const width = useVisibleWidth(props.scrollId);
  const { reset } = useRangeActionContext();
  return (
    <tr data-teppen-part="row-detail" id={props.id}>
      <td
        // Clicking into the details ends the cell selection, so keys such
        // as Ctrl+C work on the details (e.g. copy the text selected there)
        // and not on the cells selected before.
        onMouseDown={() => reset()}
        colSpan={props.colSpan}
        className="p-0 border-b border-[color:var(--teppen-table-border,#e5e7eb)] bg-[color:var(--teppen-table-detail-bg,#f1f5f9)]"
      >
        <div
          // Indented past the open / close buttons, so the details read as
          // part of the row above.
          className="sticky left-0 pt-1 pb-4 pr-4 pl-10 select-text cursor-auto outline-none"
          // Focusable, so Ctrl+A (⌘A) selects these details only, not the
          // whole page, and they can be copied in one go.
          tabIndex={-1}
          onKeyDown={(e) => {
            if (
              (e.ctrlKey || e.metaKey) &&
              e.key.toLowerCase() === "a" &&
              e.target === e.currentTarget
            ) {
              e.preventDefault();
              const selection = window.getSelection();
              const range = document.createRange();
              range.selectNodeContents(e.currentTarget);
              selection?.removeAllRanges();
              selection?.addRange(range);
            }
          }}
          style={{
            width: width ?? "100%",
            maxWidth: "100%",
            boxShadow: DETAIL_LINE,
          }}
        >
          {props.children}
        </div>
      </td>
    </tr>
  );
}

function useVisibleWidth(scrollId: string) {
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const element = document.getElementById(scrollId);
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || null);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollId]);
  return width;
}
