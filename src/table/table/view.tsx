"use client";

import { Fragment, ReactNode, useEffect, useMemo, useRef } from "react";
import { TableHeaderElement } from "../header/header";
import {
  DataObject,
  DataRecord,
  TConditionalFormatting,
  TPropsTable,
  TTableColumn,
} from "./type";
import { KeyCatcher } from "../operation/components/key-catcher";
import { Row } from "../sheet/components";
import { generateFormattingString } from "../libs/conditional-formatting";
import { Editor } from "../edit/ui/editor";
import { EditFeedback, EditableCellHint } from "../edit/feedback";
import { TestRange, useRangeActionContext } from "../range/provider";
import { useTableIdGenerator } from "../id";
import { TableHeader } from "../header/header-v2";
import { ColumnsWidthStyle } from "../header";
import { Frame } from "../frame";
import { useGenerateSortButton } from "./component-provider/provider";
import { SelectBoxProvider } from "../../select-box/provider";
import { useMessages } from "../locale/provider";
import { useStableCallback } from "./stable-columns";
import { ColumnSelector, useColumnVisibility } from "../column-visibility";
import { DetailRow, useExpandedRows } from "../sheet/row-detail";
import { useRowState } from "./row-state";

/** What the table view draws: the same for every table built on it. */
export type TTableViewProps<T extends DataRecord> = Pick<
  TPropsTable<T>,
  | "rows"
  | "cols"
  | "maxHeight"
  | "maxWidth"
  | "onClickRow"
  | "loading"
  | "noDataMessage"
  | "searchBar"
  | "toolbarStart"
  | "toolbarEnd"
  | "columnSelector"
  | "editableHint"
  | "renderRowDetail"
  | "hasRowDetail"
  | "expandedRowIds"
  | "onExpandedChange"
  | "className"
  | "style"
  | "applyRowFormatting"
  | "checkbox"
  | "conditionalFormattings"
> & {
  /** The columns shown (cols are every column, for the search bar). */
  visibleCols: TTableColumn<T>[];
  /** Ids of the rows to show, in the order to show them. */
  pageRowIds: (string | number)[];
  /** The rows the checkbox in the header checks. */
  selectAllRows: DataObject<T>[];
  /** No row is shown because none matches the conditions. */
  noMatch: boolean;
  /** Shown in the band of the search bar, at its right (e.g. ‹ ›). */
  pageStepper?: ReactNode;
  /** Shown under the rows (e.g. the pages). */
  footer?: ReactNode;
  /** Whether a word can be searched for in every column (TableHeader). */
  keywordSearch?: boolean;
};

/**
 * Draws a table: the search bar and the headers, the rows with their
 * details, the cell selection, editing and the messages. Which rows it
 * shows, in which order, is decided by the table that uses it.
 */
export function TableView<T extends DataRecord>(props: TTableViewProps<T>) {
  const cols = props.visibleCols;
  const { pageRowIds } = props;
  const { rowMaps } = useRowState<T>({
    rows: props.rows,
    pageRowIds,
    visibleColCount: cols.length,
    checkbox: props.checkbox,
  });
  const untyped = props as unknown as TTableViewProps<DataRecord>;
  // Only called on a click, so a new function need not redraw the rows.
  const onClickRowProp = useStableCallback(untyped.onClickRow);
  const { hiddenKeys } = useColumnVisibility();
  const { reset: resetRange } = useRangeActionContext();

  // The selected cells move to other columns when columns are shown or
  // hidden, so the selection is cleared.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    resetRange();
  }, [hiddenKeys]);
  const messages = useMessages();
  const emptyMessage = props.loading
    ? messages.loading
    : props.noMatch
      ? messages.noMatch
      : (props.noDataMessage ?? messages.noData);
  const IdGenerator = useTableIdGenerator();
  const generateSortButton = useGenerateSortButton();

  // Rows opened to show renderRowDetail, kept by id.
  const hasDetail = !!props.renderRowDetail;
  const hasRowDetail = untyped.hasRowDetail;
  const {
    openIds,
    toggle: toggleDetail,
    isOpen: isDetailOpen,
  } = useExpandedRows({
    rows: untyped.rows,
    controlled: props.expandedRowIds,
    onChange: props.onExpandedChange,
  });
  // onClickRow gets the row's details to open them on a click on the row.
  const latestDetail = useRef({ hasDetail, hasRowDetail });
  latestDetail.current = { hasDetail, hasRowDetail };
  const onClickRow = useMemo(
    () =>
      onClickRowProp &&
      ((row: DataObject<DataRecord>) => {
        const { hasDetail, hasRowDetail } = latestDetail.current;
        const canOpen = hasDetail && (!hasRowDetail || hasRowDetail(row));
        onClickRowProp(row, {
          isOpen: canOpen && isDetailOpen(row.id),
          toggle: () => {
            if (canOpen) toggleDetail(row.id);
          },
        });
      }),
    [onClickRowProp]
  );
  const detailId = (rowId: string | number) =>
    `${IdGenerator.getTableId()}:Detail-${rowId}`;
  const allColumnCount =
    cols.length + (props.checkbox ? 1 : 0) + (hasDetail ? 1 : 0);

  return (
    <div
      data-teppen-part="table"
      className={`w-full max-w-full max-h-full text-[color:var(--teppen-table-text,inherit)] ${
        props.className ?? ""
      }`}
      style={props.style}
    >
      <div>
        <TableHeader
          cols={cols}
          filterCols={props.cols}
          columnSelector={
            props.columnSelector ? (
              <ColumnSelector cols={props.cols} />
            ) : undefined
          }
          pageStepper={props.pageStepper}
          searchBar={props.searchBar}
          keywordSearch={props.keywordSearch}
          toolbarStart={props.toolbarStart}
          toolbarEnd={props.toolbarEnd}
          editableMark={props.editableHint?.header !== false}
          checkbox={!!props.checkbox}
          expander={hasDetail}
          rows={props.selectAllRows}
          maxWidth={props.maxWidth}
          generateSortButton={generateSortButton}
        />

        <ColumnsWidthStyle
          scopeId={IdGenerator.getTableId()}
          expander={hasDetail}
        />
        <SelectBoxProvider>
          <Frame
            overlay={
              props.loading && pageRowIds.length > 0 ? (
                // Rows stay visible (e.g. while reloading) under a light veil.
                <div
                  className="absolute inset-0 z-20 grid place-items-center bg-[color:var(--teppen-table-loading-veil,rgb(255_255_255/0.6))] rounded-b-[var(--teppen-table-radius,0.375rem)]"
                  role="status"
                >
                  <p className="px-3 py-1 rounded bg-[color:var(--teppen-table-bg,#ffffff)] font-bold shadow">
                    {messages.loading}
                  </p>
                </div>
              ) : undefined
            }
            id={IdGenerator.getTableId()}
            maxHeight={props.maxHeight}
            maxWidth={props.maxWidth}
            displayScroll={false}
          >
            <table className={`table`}>
              <thead>
                <tr>
                  {hasDetail && <th className="p-px"></th>}
                  {props.checkbox && <th className="p-px"></th>}
                  {cols.map((col) => (
                    <TableHeaderElement
                      key={col.key.toString()}
                      keyname={col.key.toString()}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRowIds.length === 0 && (
                  <tr>
                    <td colSpan={allColumnCount} className="px-px py-5">
                      <div
                        className="text-center font-bold text-lg"
                        role={props.loading ? "status" : undefined}
                      >
                        {emptyMessage}
                      </div>
                    </td>
                  </tr>
                )}
                {pageRowIds.map((rowId, i) => (
                  <Fragment key={rowId}>
                    <Row
                      existCheckbox={!!props.checkbox}
                      onToggleDetail={hasDetail ? toggleDetail : undefined}
                      detailOpen={openIds.has(rowId)}
                      detailEnabled={
                        hasRowDetail ? hasRowDetail(rowMaps[rowId].data) : true
                      }
                      detailId={detailId(rowId)}
                      rowIndex={i}
                      row={rowMaps[rowId].data}
                      cols={cols as TTableColumn<DataRecord>[]}
                      onClickRow={onClickRow}
                      applyRowFormatting={untyped.applyRowFormatting}
                      conditionalFormattingString={generateFormattingString(
                        rowMaps[rowId].data,
                        cols as TTableColumn<DataRecord>[],
                        props.conditionalFormattings as TConditionalFormatting<DataRecord>[]
                      )}
                    />
                    {hasDetail && openIds.has(rowId) && (
                      <DetailRow
                        id={detailId(rowId)}
                        scrollId={IdGenerator.getTableId()}
                        colSpan={allColumnCount}
                      >
                        {untyped.renderRowDetail!(rowMaps[rowId].data)}
                      </DetailRow>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            <TestRange />
            <KeyCatcher />
            <Editor rowMaps={rowMaps} pageRowIds={pageRowIds} />
            <EditFeedback />
            {props.editableHint?.cell && <EditableCellHint />}
          </Frame>
        </SelectBoxProvider>
      </div>
      {props.footer}
    </div>
  );
}
