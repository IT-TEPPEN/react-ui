import { useEffect, useMemo } from "react";
import { DataObject, DataRecord, TPropsTable } from "./type";
import { useCheckboxStatusContext } from "../checkbox/provider";
import { useTablePropertyActionContext } from "../table-property/provider";
import { useShownRows } from "../shown-rows/provider";

/**
 * What the table view keeps about the rows it shows, whichever table
 * decided them (Table filters, sorts and pages them in the browser; a
 * server-side table shows the rows it is given): the rows by id, the
 * checked rows, and the rows copy and paste work on.
 */
export function useRowState<T extends DataRecord>(props: {
  rows: DataObject<T>[];
  /** Ids of the rows shown, in the order shown. */
  pageRowIds: (string | number)[];
  visibleColCount: number;
  checkbox: TPropsTable<T>["checkbox"];
}) {
  const { rows, pageRowIds, checkbox } = props;
  const { dispatchCheckboxStatus } = useCheckboxStatusContext();
  const shownRows = useShownRows();
  const { setMaxDisplayColCount, setMaxDisplayRowCount } =
    useTablePropertyActionContext();

  const checkBoxes = useMemo(() => {
    if (!checkbox) {
      return [];
    }

    return rows.filter((row) => checkbox?.checked(row));
  }, [checkbox, rows]);

  // Checked again on every render (checked may read app state), but only
  // passed on when other rows are checked, so the checkboxes are not all
  // drawn again for nothing.
  const checkedIdsKey = JSON.stringify(checkBoxes.map((row) => row.id));
  useEffect(() => {
    dispatchCheckboxStatus({
      type: "SET",
      payload: { checkedRecords: checkBoxes },
    });
  }, [checkedIdsKey]);

  const pageRowIdSets = useMemo(() => new Set(pageRowIds), [pageRowIds]);

  // Rows on the current page by id. `data` is the row object passed in
  // through props, so callbacks receive it unchanged (Date values stay Date).
  const rowMaps = useMemo(
    () =>
      rows
        .filter((row) => pageRowIdSets.has(row.id))
        .reduce(
          (acc, row) => {
            acc[row.id] = { data: row };
            return acc;
          },
          {} as { [id: string | number]: { data: DataObject<T> } }
        ),
    [rows, pageRowIdSets]
  );

  useEffect(() => {
    setMaxDisplayColCount(props.visibleColCount);
  }, [props.visibleColCount]);

  useEffect(() => {
    setMaxDisplayRowCount(pageRowIds.length);
  }, [pageRowIds.length]);

  // The rows copy and paste work on, in the order shown.
  useEffect(() => {
    shownRows.current = pageRowIds.map((id) => rowMaps[id].data);
  }, [rowMaps]);

  return { rowMaps };
}
