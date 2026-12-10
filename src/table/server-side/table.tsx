"use client";

import { useEffect, useMemo, useRef } from "react";
import type { DataRecord, TTableColumn } from "../table/type";
import type {
  TPropsServerSideTable,
  TServerSideColumn,
  TServerSideQuery,
} from "./type";
import { TableProviders } from "../table/providers";
import { TableView } from "../table/view";
import { useFilterState } from "../filter-v2/context";
import { fromCondition } from "../filter-v2/public";
import { useSortStateContext } from "../sort/provider";
import { useColumnsWidthState } from "../header";
import { useColumnVisibility } from "../column-visibility";
import { useTableIdGenerator } from "../id";
import { isFilterable } from "../table/column-options";
import { useMessages } from "../locale/provider";

/**
 * A table whose rows are filtered, sorted and loaded by the server. It
 * shows the rows it is given as they are, and tells the app what to load
 * (onQueryChange, onLoadMore). It draws the same table as Table.
 */
export default function ServerSideTable<T extends DataRecord>(
  props: TPropsServerSideTable<T>
) {
  // As Table's columns: sorted / filtered only where the column says so.
  const cols = useMemo(() => props.cols.map(toTableColumn), [props.cols]);

  return (
    <TableProviders<T>
      {...props}
      cols={cols}
      paging={{ rowCount: props.rows.length, perPage: "all" }}
    >
      {(c) => (
        <ServerSideRows<T> {...props} cols={c.all} visibleCols={c.visible} />
      )}
    </TableProviders>
  );
}

function toTableColumn<T extends DataRecord>(
  col: TServerSideColumn<T>
): TTableColumn<T> {
  const { sortable, filterOperators, ...rest } = col;
  return {
    ...rest,
    disableSort: !sortable,
    disableFilter: !filterOperators || filterOperators.length === 0,
    filterOperators,
  } as TTableColumn<T>;
}

function ServerSideRows<T extends DataRecord>(
  props: Omit<TPropsServerSideTable<T>, "cols"> & {
    cols: TTableColumn<T>[];
    visibleCols: TTableColumn<T>[];
  }
) {
  const { conditions, mode } = useFilterState();
  const { sorts } = useSortStateContext();
  const { committedWidths } = useColumnsWidthState();
  const { hiddenKeys } = useColumnVisibility();
  const IdGenerator = useTableIdGenerator();

  const query: TServerSideQuery = {
    filters: conditions.map(fromCondition),
    filterMode: mode,
    sorts: sorts.map(({ key, asc }) => ({ key, asc })),
  };
  const queryKey = JSON.stringify(query);

  // The callbacks are read when called, so new functions on each render
  // of the app do not ask for the rows again.
  const latest = useRef(props);
  latest.current = props;

  // Ask for the first rows: on the first render, and for each new query,
  // after going back to the top (the rows will be new ones).
  const firstQuery = useRef(true);
  useEffect(() => {
    if (!firstQuery.current) scrollToTop(IdGenerator.getTableId());
    firstQuery.current = false;
    latest.current.onQueryChange(query);
  }, [queryKey]);

  useEffect(() => {
    latest.current.onConditionChange?.({
      ...query,
      columnWidths: { ...committedWidths },
      hiddenColumns: [...hiddenKeys],
    });
  }, [queryKey, committedWidths, hiddenKeys]);

  const pageRowIds = useMemo(
    () => props.rows.map((row) => row.id),
    [props.rows]
  );

  // The search bar shows only what the server can do; without anything to
  // search by, there is none.
  const canSearch =
    !!props.keywordSearch ||
    props.cols.some((col) => isFilterable(col) && !!col.label);

  return (
    <TableView<T>
      {...props}
      searchBar={canSearch}
      keywordSearch={!!props.keywordSearch}
      pageRowIds={pageRowIds}
      selectAllRows={props.rows}
      noMatch={conditions.length > 0}
      footer={
        <LoadMore
          count={props.rows.length}
          hasMore={!!props.hasMore}
          loadingMore={!!props.loadingMore}
          onLoadMore={() => latest.current.onLoadMore?.()}
        />
      }
    />
  );
}

/** Under the rows: how many are loaded, and "load more" while there are. */
function LoadMore(props: {
  count: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const messages = useMessages();
  if (props.count === 0 && !props.hasMore) return null;

  return (
    <div
      data-teppen-part="load-more"
      className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1"
    >
      <p
        data-teppen-part="range"
        className="text-sm text-[color:var(--teppen-table-muted,#4b5563)]"
      >
        {messages.loadedRows(props.count)}
      </p>
      {props.hasMore && (
        <button
          type="button"
          className="px-4 h-9 rounded border border-[color:var(--teppen-table-control-border,#d1d5db)] bg-[color:var(--teppen-table-bg,#ffffff)] text-sm font-bold cursor-pointer hover:bg-[color:var(--teppen-table-hover,#f3f4f6)] disabled:cursor-default disabled:opacity-60"
          disabled={props.loadingMore}
          aria-busy={props.loadingMore || undefined}
          onClick={props.onLoadMore}
        >
          {props.loadingMore ? messages.loading : messages.loadMore}
        </button>
      )}
    </div>
  );
}

/** Back to the first row, and to the table's top when it is above the screen. */
function scrollToTop(bodyId: string) {
  const body = document.getElementById(bodyId);
  if (!body) return;
  body.scrollTop = 0;
  const table = body.closest('[data-teppen-part="table"]');
  if (
    table &&
    table.getBoundingClientRect().top < 0 &&
    typeof table.scrollIntoView === "function"
  ) {
    table.scrollIntoView({ block: "start" });
  }
}
