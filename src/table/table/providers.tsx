"use client";

import { ReactNode, useMemo, useState } from "react";
import { DataRecord, TPropsTable, TTableColumn } from "./type";
import { PagenationProvider } from "../pagenation";
import { FilterProvider } from "../filter-v2";
import { SortProvider } from "../sort";
import { ColumnsProvider } from "../sheet/providers";
import { CheckboxProvider, CheckboxStatusProvider } from "../checkbox/provider";
import { EditProvider } from "../edit/provider";
import { TablePropertyProvider } from "../table-property/provider";
import { KeyboardSetting } from "../operation/components/keyboard-setting";
import { PasteProvider } from "../paste/provider";
import { EditFeedbackProvider } from "../edit/feedback";
import { RangeProvider } from "../range/provider";
import { CopyProvider } from "../copy/provider";
import { ShownRowsProvider } from "../shown-rows/provider";
import { CopiedMessage } from "../copy/components";
import { TableIdGeneratorProvider } from "../id";
import { ColumnsWidthProvider, ScrollXPositionProvider } from "../header";
import { ComponentProvider } from "./component-provider";
import { LocaleProvider } from "../locale/provider";
import { MESSAGES } from "../locale/messages";
import { toCondition } from "../filter-v2/public";
import { Condition } from "../../search-bar";
import { useStableCallback, useStableColumns } from "./stable-columns";
import {
  ColumnVisibilityProvider,
  useColumnVisibilityState,
  visibleColumns,
} from "../column-visibility";

/** What every table (Table, and tables built on the same view) passes in. */
export type TTableProvidersProps<T extends DataRecord> = Pick<
  TPropsTable<T>,
  | "id"
  | "cols"
  | "locale"
  | "initialCondition"
  | "checkbox"
  | "renderRowDetail"
  | "errorHandler"
  | "onUpdateRow"
  | "onPasteError"
  | "deprecatedOptions"
> & {
  /** For the pages: how many rows there are, per page and the first page. */
  paging: {
    rowCount: number;
    perPage?: number | "all";
    currentPage?: number;
  };
  /** The table, given the columns: every column, and the ones shown. */
  children: (cols: {
    all: TTableColumn<T>[];
    visible: TTableColumn<T>[];
  }) => ReactNode;
};

/**
 * The state every table shares: columns (widths, hidden ones), the
 * conditions of the search bar and the sort, pages, checkboxes, the cell
 * selection, editing, copy and paste, and the keys. The table itself is
 * given as children.
 */
export function TableProviders<T extends DataRecord>(
  props: TTableProvidersProps<T>
) {
  // Filters from initialCondition, converted once on the first render.
  const [initialFilters] = useState(() =>
    (props.initialCondition?.filters ?? [])
      .map((filter) =>
        toCondition(
          filter,
          props.cols,
          MESSAGES[props.locale ?? "ja"].allColumns
        )
      )
      .filter((condition): condition is Condition => condition !== null)
  );

  // Columns the user hid are left out of everything that is shown, copied
  // or pasted; sorting and filtering still use every column.
  const visibility = useColumnVisibilityState(
    props.initialCondition?.hiddenColumns
  );
  // The same columns while they look the same, so cols defined inline do
  // not redraw every cell on each render of the app.
  const stableCols = useStableColumns(props.cols);
  const cols = useMemo(
    () => visibleColumns(stableCols, visibility.hiddenKeys),
    [stableCols, visibility.hiddenKeys]
  );

  // Inside, the table handles rows without knowing their own type, so the
  // app's row callbacks are passed on as callbacks for any row.
  const untyped = props as unknown as TPropsTable<DataRecord>;

  // The checkboxes get a checkbox object that stays the same; whether a row
  // is checked is worked out from the latest one (see useTable).
  const onChecked = useStableCallback(untyped.checkbox?.onChecked);
  const onUnchecked = useStableCallback(untyped.checkbox?.onUnchecked);
  const isChecked = useStableCallback(untyped.checkbox?.checked);
  const selectAll = untyped.checkbox?.selectAll;
  const checkbox = useMemo(
    () =>
      onChecked && onUnchecked && isChecked
        ? { checked: isChecked, onChecked, onUnchecked, selectAll }
        : undefined,
    [onChecked, onUnchecked, isChecked, selectAll]
  );

  return (
    <LocaleProvider locale={props.locale}>
      <ColumnVisibilityProvider value={visibility}>
        <ComponentProvider>
          <TableIdGeneratorProvider id={props.id}>
            <ColumnsWidthProvider
              cols={cols as TTableColumn<DataRecord>[]}
              initialWidths={props.initialCondition?.columnWidths}
              checkbox={!!props.checkbox}
              expander={!!props.renderRowDetail}
            >
              <FilterProvider
                initialConditions={initialFilters}
                initialMode={props.initialCondition?.filterMode}
              >
                <SortProvider
                  initialSorts={
                    props.initialCondition?.sorts ??
                    (props.initialCondition?.sort
                      ? [props.initialCondition.sort]
                      : [])
                  }
                >
                  <PagenationProvider
                    rowCount={props.paging.rowCount}
                    perPage={props.paging.perPage}
                    currentPage={props.paging.currentPage}
                  >
                    <CheckboxProvider checkbox={checkbox}>
                      <CheckboxStatusProvider>
                        <ColumnsProvider
                          cols={cols}
                          errorHandler={props.errorHandler}
                        >
                          <EditFeedbackProvider>
                            <EditProvider>
                              <TablePropertyProvider>
                                <RangeProvider>
                                  <ShownRowsProvider>
                                    <CopyProvider>
                                      <CopiedMessage />
                                      <PasteProvider
                                        onUpdateRowFunction={
                                          untyped.onUpdateRow
                                        }
                                        onPasteError={props.onPasteError}
                                      >
                                        <KeyboardSetting
                                          enableDeprecatedCopy={
                                            props.deprecatedOptions
                                              ?.enableDeprecatedCopy
                                          }
                                        />
                                        <ScrollXPositionProvider>
                                          {props.children({
                                            all: stableCols,
                                            visible: cols,
                                          })}
                                        </ScrollXPositionProvider>
                                      </PasteProvider>
                                    </CopyProvider>
                                  </ShownRowsProvider>
                                </RangeProvider>
                              </TablePropertyProvider>
                            </EditProvider>
                          </EditFeedbackProvider>
                        </ColumnsProvider>
                      </CheckboxStatusProvider>
                    </CheckboxProvider>
                  </PagenationProvider>
                </SortProvider>
              </FilterProvider>
            </ColumnsWidthProvider>
          </TableIdGeneratorProvider>
        </ComponentProvider>
      </ColumnVisibilityProvider>
    </LocaleProvider>
  );
}
