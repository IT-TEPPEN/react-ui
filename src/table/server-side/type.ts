import type {
  DataObject,
  DataRecord,
  TFilter,
  TFilterOperator,
  TPropsTable,
  TTableColumn,
} from "../table/type";

/** Omit over each member of a union (TTableColumn is one, by type). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/**
 * A column of ServerSideTable. As in Table, without what the table would
 * compute itself (sortValue, filterValue): the server sorts and filters.
 * Nothing can be sorted or filtered unless the column says so, since only
 * the server knows what it can do.
 */
export type TServerSideColumn<T extends DataRecord> = DistributiveOmit<
  TTableColumn<T>,
  "sortValue" | "filterValue" | "disableSort" | "disableFilter" | "filterOperators"
> & {
  /** true: the column can be sorted (the server sorts by it). */
  sortable?: boolean;
  /**
   * The conditions the server can filter the column by, e.g. `["eq"]` or,
   * for a select column, `["in"]`. The column is in the search bar only
   * when this is given.
   */
  filterOperators?: TFilterOperator[];
};

/** What the server is asked for: the rows that match, in this order. */
export type TServerSideQuery = {
  /**
   * The conditions, as in Table (`key` is a column key, or "*" for a word
   * searched for in every column with keywordSearch).
   */
  filters: TFilter[];
  /** How the filters are combined. */
  filterMode: "and" | "or";
  /** The order, by priority (empty: the server's own order). */
  sorts: { key: string; asc: boolean }[];
};

/** What the table shows, to save it and pass it back (initialCondition). */
export type TServerSideCondition = TServerSideQuery & {
  /** Widths the user set by dragging, by column key (px). */
  columnWidths: { [key: string]: number };
  /** Keys of the columns the user has hidden. */
  hiddenColumns: string[];
};

export type TPropsServerSideTable<T extends DataRecord> = Omit<
  TPropsTable<T>,
  | "cols"
  | "initialCondition"
  | "onConditionChange"
  | "pagination"
  | "paginationPosition"
  | "rowCountPerPageOptions"
  | "searchBar"
  | "sortable"
  | "checkbox"
> & {
  cols: TServerSideColumn<T>[];
  /**
   * The rows loaded so far, in the order the server returned them. The
   * table neither filters nor sorts them. Load more by adding rows after
   * them (onLoadMore); for a new query, start again from the first ones.
   */
  rows: DataObject<T>[];
  /**
   * Called with the query when the table first renders, and whenever the
   * user changes the filters or the sort. Fetch the first rows for it.
   * Responses can arrive out of order: keep only the one for the latest
   * query (see the README).
   */
  onQueryChange: (query: TServerSideQuery) => void;
  /** Whether there are more rows after the ones loaded ("load more"). */
  hasMore?: boolean;
  /** Called when the user asks for more rows. Add them after `rows`. */
  onLoadMore?: () => void;
  /** Set while more rows are loaded: the button waits, the rows stay. */
  loadingMore?: boolean;
  /**
   * true lets the user search every column for a word (typed, then Enter):
   * a filter with key "*" and operator "like".
   */
  keywordSearch?: boolean;
  /** The view to start with, e.g. one saved from onConditionChange. */
  initialCondition?: {
    filters?: TFilter[];
    filterMode?: "and" | "or";
    sorts?: { key: string; asc?: boolean }[];
    columnWidths?: { [key: string]: number };
    hiddenColumns?: string[];
  };
  /**
   * Called with the query and the columns' widths and hidden columns
   * whenever one changes, e.g. to save the view. Use onQueryChange to fetch.
   */
  onConditionChange?: (condition: TServerSideCondition) => void;
  /** Checkboxes at the left edge. The header's checks the loaded rows. */
  checkbox?: {
    checked: (row: DataObject<T>) => boolean;
    onChecked: (row: DataObject<T>) => void;
    onUnchecked: (row: DataObject<T>) => void;
  };
};
