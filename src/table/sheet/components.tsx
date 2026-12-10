import { memo } from "react";
import { DataObject, DataRecord, TTableColumn } from "../table/type";
import { Checkbox } from "../checkbox/components";
import { TableCell } from "../cell/ui/cell";
import { useRangeActionContext } from "../range/provider";
import { useTableIdGenerator } from "../id";
import { ExpanderCell } from "./row-detail";

interface TPropsRow<T extends DataRecord> {
  row: DataObject<DataRecord>;
  cols: TTableColumn<T>[];
  existCheckbox?: boolean;
  /**
   * The open / close button (renderRowDetail): its handler, or undefined
   * without one. Flat props, so the memo keeps rows that did not change.
   */
  onToggleDetail?: (id: string | number) => void;
  detailOpen?: boolean;
  /** false: the row has no details (hasRowDetail). */
  detailEnabled?: boolean;
  detailId?: string;
  rowIndex: number;
  conditionalFormattingString: string;
  onClickRow?: (row: DataObject<DataRecord>) => void;
  applyRowFormatting?: (row: DataObject<DataRecord>) => string;
}

export const Row = memo(function R<T extends DataRecord>(props: TPropsRow<T>) {
  const IdGenerator = useTableIdGenerator();
  const { reset } = useRangeActionContext();
  const row = props.row;
  const conditionalFormatting = props.conditionalFormattingString.split(",");

  return (
    <tr
      data-teppen-part="row"
      className={`relative border border-[color:var(--teppen-table-border,#e5e7eb)] after:absolute after:w-full after:h-full after:top-0 after:left-0 after:pointer-events-none after:z-[2] hover:after:bg-[color:var(--teppen-table-row-hover,rgb(107_114_128/0.1))] ${
        !!props.onClickRow ? "hover:cursor-pointer" : ""
      } ${
        props.detailOpen
          ? "bg-[color:var(--teppen-table-detail-bg,#f1f5f9)] border-b-[color:var(--teppen-table-detail-bg,#f1f5f9)]"
          : ""
      } ${props.applyRowFormatting ? props.applyRowFormatting(row) : ""}`}
      onClick={(e) => {
        e.preventDefault();

        if (!!props.onClickRow) {
          props.onClickRow(row);
          reset();
        }
      }}
      data-testid={row.id}
      data-expanded={props.detailOpen ? "" : undefined}
    >
      {props.onToggleDetail && (
        <ExpanderCell
          rowId={row.id}
          open={!!props.detailOpen}
          enabled={props.detailEnabled !== false}
          detailId={props.detailId ?? ""}
          onToggle={props.onToggleDetail}
        />
      )}
      {props.existCheckbox && (
        <td
          className="table-col-checkbox w-8 h-full p-px"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <Checkbox row={row} />
        </td>
      )}
      {props.cols.map((col, j) => {
        return (
          <TableCell
            key={col.key as string}
            id={IdGenerator.getTableCellId({
              rowIndex: props.rowIndex,
              columnIndex: j,
            })}
            row={row}
            isExistOnClickRow={!!props.onClickRow}
            cellFormatClassName={conditionalFormatting[j]}
            editable={col.editable ?? false}
          />
        );
      })}
    </tr>
  );
});
