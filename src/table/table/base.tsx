"use client";

import { useEffect, useMemo, useRef } from "react";
import { useClientRows } from "./hook";
import { DataRecord, TPropsTable, TTableColumn } from "./type";
import {
  DisplayRange,
  Pagenation,
  PageStepper,
  RowsPerPageSelect,
} from "../pagenation";
import { useTableIdGenerator } from "../id";
import { useFilterState } from "../filter-v2/context";
import { useShowFirstRow } from "../pagenation/use-show-first-row";
import { usePageContext } from "../pagenation/providers";
import { TableProviders } from "./providers";
import { TableView } from "./view";

/**
 * A table of every row: it filters, sorts and pages them in the browser.
 * The rows it shows are decided here; drawing them is shared with other
 * tables (TableView), as is their state (TableProviders).
 */
export default function Table<T extends DataRecord>(props: TPropsTable<T>) {
  const pagination =
    props.initialCondition?.pagination ?? props.initialCondition?.pagenation;
  // sortable={false}: no column can be sorted.
  const cols = useMemo(
    () =>
      props.sortable === false
        ? props.cols.map(
            (col) => ({ ...col, disableSort: true }) as TTableColumn<T>
          )
        : props.cols,
    [props.cols, props.sortable]
  );

  return (
    <TableProviders<T>
      {...props}
      cols={cols}
      paging={{
        rowCount: props.rows.length,
        perPage:
          props.pagination === false ? "all" : pagination?.rowCountPerPage,
        currentPage: pagination?.page,
      }}
    >
      {(cols) => (
        <ClientTable<T> {...props} cols={cols.all} visibleCols={cols.visible} />
      )}
    </TableProviders>
  );
}

function ClientTable<T extends DataRecord>(
  props: TPropsTable<T> & { visibleCols: TTableColumn<T>[] }
) {
  const { pageRowIds, selectAllRows } = useClientRows<T>(props);
  const { conditions } = useFilterState();
  const IdGenerator = useTableIdGenerator();
  useShowFirstRow(IdGenerator.getTableId());

  const page = usePageContext();
  const { setPerPage } = page;
  // pagination={false} given after the first render: show every row.
  const firstPaginationProp = useRef(true);
  useEffect(() => {
    if (firstPaginationProp.current) {
      firstPaginationProp.current = false;
      return;
    }
    if (props.pagination === false) setPerPage("all");
  }, [props.pagination]);
  const rowCountPerPageOptions =
    props.pagination === false ? undefined : props.rowCountPerPageOptions;
  const showNavigation =
    props.pagination === false
      ? false
      : props.pagination === "auto"
        ? !fitsOnOnePage(page, rowCountPerPageOptions)
        : true;
  const showStepper =
    showNavigation &&
    props.paginationPosition !== "bottom" &&
    page.enable &&
    page.pageCount > 1;

  return (
    <TableView<T>
      {...props}
      pageRowIds={pageRowIds}
      selectAllRows={selectAllRows}
      noMatch={props.rows.length > 0 && conditions.length > 0}
      pageStepper={showStepper ? <PageStepper /> : undefined}
      footer={
        showNavigation && (
          <div className="mt-1">
            {rowCountPerPageOptions && rowCountPerPageOptions.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                <DisplayRange />
                <RowsPerPageSelect options={rowCountPerPageOptions} />
              </div>
            ) : (
              <DisplayRange />
            )}
            <div className="mt-2">
              <Pagenation />
            </div>
          </div>
        )
      }
    />
  );
}

/**
 * Whether the rows fit in one page with the count in use and with every
 * count the user can choose, so pagination="auto" can hide the navigation
 * without taking away a way back (e.g. after choosing "all").
 */
function fitsOnOnePage(
  page: ReturnType<typeof usePageContext>,
  options: (number | "all")[] | undefined
) {
  const counts = (options ?? []).filter(
    (option): option is number => typeof option === "number" && option > 0
  );
  if (page.enable) counts.push(page.perPage);
  return counts.every((count) => page.rowCount <= count);
}
