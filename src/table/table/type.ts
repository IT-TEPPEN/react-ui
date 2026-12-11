import React from "react";
import { TPasteError } from "../paste/types";
import { TLocale } from "../locale/messages";
import { Options } from "../../select-box";
import {
  TErrorValidation,
  TNumberValidateOption,
  TStringValidateOption,
} from "../lib/generate-validate-function";

/**
 * A row's values. Besides text, numbers and dates, a value can be null
 * (blank: shown empty, matched by the "blank" conditions, sorted last), a
 * boolean (sorted false, true) or any other value such as an object; an
 * object is shown with the column's render and sorted / filtered with
 * sortValue / filterValue.
 */
export type DataRecord = Record<string, unknown>;

export type DataObject<T extends DataRecord> = T & {
  id: number | string;
};

export type TStringCellEditingCondition<T extends DataRecord> =
  | { type: "string" } & (
      | {
          editable?: false;
          render?: (value: string, row: DataObject<T>) => React.ReactNode;
        }
      | {
          editable: true;
          onCellBlur: (
            key: keyof T,
            value: string,
            current: DataObject<T>,
            completeEditing: () => void,
            /**
             * Ends editing without saving, e.g. when the user cancels a
             * confirm dialog; the cell shows its value in rows again.
             */
            cancelEditing: () => void
          ) => void;
          constraints?: TStringValidateOption;
        }
    );

export type TNumberCellEditingCondition<T extends DataRecord> =
  | {
      type: "number";
    } & (
      | {
          editable?: false;
          render?: (value: number, row: DataObject<T>) => React.ReactNode;
        }
      | {
          editable: true;
          onCellBlur: (
            key: keyof T,
            value: number,
            current: DataObject<T>,
            completeEditing: () => void,
            /**
             * Ends editing without saving, e.g. when the user cancels a
             * confirm dialog; the cell shows its value in rows again.
             */
            cancelEditing: () => void
          ) => void;
          constraints?: TNumberValidateOption;
        }
    );

export type TSelectCellEditingCondition<T extends DataRecord> =
  | {
      type: "select";
      options: Options[];
    } & (
      | {
          editable?: false;
          render?: (value: string, row: DataObject<T>) => React.ReactNode;
        }
      | {
          editable: true;
          allowEmpty?: boolean;
          onCellBlur: (
            key: keyof T,
            value: string,
            current: DataObject<T>,
            completeEditing: () => void,
            /**
             * Ends editing without saving, e.g. when the user cancels a
             * confirm dialog; the cell shows its value in rows again.
             */
            cancelEditing: () => void
          ) => void;
        }
    );

export type TDateCellEditingCondition<T extends DataRecord> =
  | {
      type: "date";
      render: (value: Date) => string | React.ReactNode;
    } & {
      editable?: false;
    };

export type TDatetimeCellEditingCondition<T extends DataRecord> =
  | {
      type: "datetime";
      render: (value: Date) => string | React.ReactNode;
    } & {
      editable?: false;
    };

export type TCellEditingCondition<T extends DataRecord> =
  | TStringCellEditingCondition<T>
  | TNumberCellEditingCondition<T>
  | TSelectCellEditingCondition<T>
  | TDateCellEditingCondition<T>
  | TDatetimeCellEditingCondition<T>;

/** A value that sortValue / filterValue can return. */
export type TCellSortValue = string | number | Date | null | undefined;

export type TColumnProperty<T extends DataRecord> = {
  key: keyof T;
  label?: string;
  /**
   * What the column's header shows, in place of `label`: for example the
   * label with an icon that explains the column. `label` is still used as
   * the column's name in the search bar, the column selector, messages and
   * for screen readers, so set it too.
   */
  renderHeader?: () => React.ReactNode;
  /**
   * The accessible name of the cell's input for a row, e.g.
   * `(row) => row.name + "さんの所属"`. Defaults to `label`.
   */
  cellAriaLabel?: (row: DataObject<T>) => string;
  /**
   * true turns sorting off for the column. A read-only column with render is
   * not sorted unless this is set to false (it is sorted by its value in
   * rows, which may differ from what render shows).
   */
  disableSort?: boolean;
  /**
   * true turns filtering (and the all-columns search) off for the column. A
   * read-only column with render is not filtered unless this is set to false.
   */
  disableFilter?: boolean;
  /**
   * The conditions the search bar offers for the column, e.g. `["eq",
   * "in"]` (all conditions of the column's type when omitted). An empty
   * list turns filtering off for the column, like disableFilter.
   */
  filterOperators?: TFilterOperator[];
  /**
   * Keeps the column at the left edge while scrolling sideways. Only columns
   * from the left edge can be pinned (e.g. the first two); a pinned column
   * after an unpinned one is ignored with a warning.
   */
  pinned?: boolean;
  /**
   * true keeps the column out of the column selector (see `columnSelector`),
   * so the user cannot hide it.
   */
  disableHide?: boolean;
  /**
   * The value to sort this column by, instead of its value in rows. For
   * example, the name shown for an id: `(row) => userNames[row.ownerId]`.
   * Setting it on a column with render also makes it sortable.
   */
  sortValue?: (row: DataObject<T>) => TCellSortValue;
  /**
   * The value to filter this column by (and to look in with the all-columns
   * search), instead of its value in rows. It is compared with the
   * operators of the column's type. Setting it on a column with render also
   * makes it filterable.
   */
  filterValue?: (row: DataObject<T>) => TCellSortValue;
  initialWidth?: number;
  minWidth?: number;
};

export type TTableColumn<T extends DataRecord> = TColumnProperty<T> &
  TCellEditingCondition<T>;

export type TColumnType = Exclude<TTableColumn<{}>["type"], undefined>;

export type TCheckboxProperty<T extends DataRecord> = {
  checkbox?: {
    checked: (row: DataObject<T>) => boolean;
    onChecked: (row: DataObject<T>) => void;
    onUnchecked: (row: DataObject<T>) => void;
    /**
     * Which rows the checkbox in the header checks and unchecks:
     * - "all" (default): every row, including rows hidden by filters
     * - "filtered": the rows that pass the filters, on every page
     * - "page": the rows on the current page
     */
    selectAll?: "all" | "filtered" | "page";
  };
};

export type TConditionalFormatting<T extends DataRecord> = {
  condition: (row: DataObject<T>) => boolean;
  key: keyof T;
  style: TailwindCssStyle;
};

type TailwindCssStyle = string;

/** Operators for filters given or reported through the Table props. */
export type TFilterOperator =
  | "eq"
  | "neq"
  | "like"
  | "not_like"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "is_null"
  | "is_not_null"
  | "in"
  | "not_in";

/**
 * A filter condition. `key` is a column key, or "*" to search every column
 * (like / not_like only). `value` is text, a number, a Date, an option value
 * or, for in / not_in, a list of option values; omitted for is_null /
 * is_not_null.
 */
export type TFilter = {
  key: string;
  operator: TFilterOperator;
  value?: string | number | Date | string[];
};

/**
 * What the table is showing (see onConditionChange). It has the shape of
 * initialCondition, so a saved one can be passed back to restore the view.
 */
export type TTableCondition = {
  filters: TFilter[];
  filterMode: "and" | "or";
  /** The first sort condition (id ascending when there is none). */
  sort: { key: string; asc: boolean };
  /** Every sort condition, in order of priority. */
  sorts: { key: string; asc: boolean }[];
  /** Rows per page and the page shown (1 when all rows are shown). */
  pagination: { rowCountPerPage: number | "all"; page: number };
  /** Widths the user set by dragging, by column key (px). */
  columnWidths: { [key: string]: number };
  /** Keys of the columns the user has hidden. */
  hiddenColumns: string[];
};

type TPaginationCondition = {
  /**
   * Rows per page (a positive whole number). Defaults to 50.
   * "all" renders every row at once and gets slow with many rows; use
   * pagination for more than about 1,000 rows.
   */
  rowCountPerPage?: number | "all";
  /**
   * The page to show first (from 1). Kept within the pages there are; when
   * the rows arrive later (e.g. loaded asynchronously), it waits for them.
   */
  page?: number;
};

/** The second argument of onClickRow: the clicked row's details. */
export type TRowDetailControl = {
  /** Whether the row's details are open. */
  isOpen: boolean;
  /** Opens or closes them (does nothing for a row without details). */
  toggle: () => void;
};

export type TPropsTable<T extends DataRecord> = {
  id?: string;
  cols: TTableColumn<T>[];
  rows: DataObject<T>[];
  maxHeight?: string;
  maxWidth?: string;
  /**
   * Called on a click on a row outside the cells' text (a click on the text
   * selects the cell). With renderRowDetail, the second argument opens and
   * closes the row's details: `(row, detail) => detail.toggle()`.
   */
  onClickRow?: (row: DataObject<T>, detail: TRowDetailControl) => void;
  onUpdateRow?: (newRow: DataObject<T>, oldRow: DataObject<T>) => void;
  initialCondition?: {
    sort?: { key: string; asc?: boolean };
    /**
     * Sort by several columns, in order of priority. Takes the place of
     * `sort` when both are given.
     */
    sorts?: { key: string; asc?: boolean }[];
    /** Filters applied when the table first renders. */
    filters?: TFilter[];
    /** How the filters are combined. Defaults to "and". */
    filterMode?: "and" | "or";
    pagination?: TPaginationCondition;
    /** @deprecated Use `pagination`. Kept for compatibility. */
    pagenation?: TPaginationCondition;
    /** Column widths to start with, by column key (px). */
    columnWidths?: { [key: string]: number };
    /**
     * Keys of the columns to hide at first. Hidden columns are still sorted,
     * filtered and searched by the conditions in place.
     */
    hiddenColumns?: string[];
  };
  applyRowFormatting?: (row: DataObject<T>) => TailwindCssStyle;
  conditionalFormattings?: TConditionalFormatting<T>[];
  errorHandler?: (errors: TErrorValidation[]) => void;
  /**
   * Called when pasted data cannot be applied, e.g. it does not fit in the
   * table or targets a read-only column. Defaults to window.alert.
   */
  onPasteError?: (error: TPasteError) => void;
  /**
   * Called with the filters and sort, and the rows that pass the filters in
   * the shown order (all pages), when the table first renders and whenever
   * they change. The condition has the same shape as initialCondition, so it
   * can be saved and passed back to restore the view.
   */
  onConditionChange?: (
    condition: TTableCondition,
    rows: DataObject<T>[]
  ) => void;
  /**
   * Class name and style for the table's outer element, for example to set
   * the --teppen-table-* CSS variables for this table only.
   */
  className?: string;
  style?: React.CSSProperties;
  /**
   * The rows-per-page choices the user can pick from, e.g. [10, 25, 50, "all"].
   * When given, a "rows per page" select is shown under the table; without
   * it, the count is fixed (initialCondition.pagination.rowCountPerPage).
   */
  rowCountPerPageOptions?: (number | "all")[];
  /**
   * Where the page navigation is shown. "both" (default): the full one under
   * the table and a short one (the rows shown and ‹ ›) above it, next to the
   * search bar. "bottom": only the one under the table.
   */
  paginationPosition?: "both" | "bottom";
  /**
   * Shown at the left / right end of the band with the search bar, e.g. tabs
   * that switch what is shown, or "add" and "export" buttons.
   */
  toolbarStart?: React.ReactNode;
  toolbarEnd?: React.ReactNode;
  /**
   * false hides the search bar, for a small table. Conditions given in
   * initialCondition still apply. The band stays when it has something else
   * to show (toolbarStart / toolbarEnd, the column selector, the page
   * navigation).
   */
  searchBar?: boolean;
  /**
   * false turns sorting off for every column (no sort buttons), e.g. for a
   * list kept in time order. A sort given in initialCondition still applies,
   * so the order can be fixed there.
   */
  sortable?: boolean;
  /**
   * How conditions in the search bar may be combined. With one mode, e.g.
   * ["and"] for an API that only does AND, the conditions are always
   * combined that way and the "match all ⇄ match any" switch is not shown.
   * By default both can be chosen.
   */
  filterModes?: ("and" | "or")[];
  /**
   * false shows every row and no page navigation (the rows shown, page
   * numbers, rows per page). "auto" hides the navigation while the rows fit
   * in one page, with the count in use and with every choice of
   * rowCountPerPageOptions. Defaults to true.
   */
  pagination?: boolean | "auto";
  /**
   * How editable columns are marked.
   * - header (default true): a pencil in the header of an editable column;
   *   pointing at it tells how to edit.
   * - cell (default false): when a cell of an editable column is selected,
   *   "ダブルクリック・F2・入力で編集" is shown under it for a moment.
   */
  editableHint?: { header?: boolean; cell?: boolean };
  /**
   * Content shown under a row when it is opened, e.g. the details of an
   * operation. With it, each row gets a button at its left edge that opens
   * and closes it. Several rows can be open at once; open rows are kept by
   * id (e.g. when more rows are loaded or the same rows are loaded again)
   * and closed when their row is no longer in rows.
   */
  renderRowDetail?: (row: DataObject<T>) => React.ReactNode;
  /** Which rows can be opened (default: every row). */
  hasRowDetail?: (row: DataObject<T>) => boolean;
  /**
   * The ids of the open rows, to control them from the app (e.g. to open
   * one from outside the table). Without it the table keeps them itself.
   */
  expandedRowIds?: (string | number)[];
  /** Called with the ids of the open rows when the user opens or closes one. */
  onExpandedChange?: (ids: (string | number)[]) => void;
  /**
   * Shows a button next to the search bar that lets the user choose which
   * columns are shown. Columns with `disableHide` are always shown.
   */
  columnSelector?: boolean;
  /**
   * Shows that rows are being loaded: "読み込み中…" / "Loading…" in place of
   * the empty message, or over the rows while they are reloaded.
   */
  loading?: boolean;
  /** Shown when the table has no rows. Defaults to the locale's message. */
  noDataMessage?: React.ReactNode;
  /**
   * Language of the messages the table shows by itself, such as the default
   * validation alert and the "copied" notice. Defaults to "ja".
   */
  locale?: TLocale;
  deprecatedOptions?: {
    enableDeprecatedCopy?: boolean;
  };
} & TCheckboxProperty<T>;
