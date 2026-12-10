import { useMemo } from "react";
import { useEditActionContext } from "../edit/provider";
import { useColumnsContext } from "../sheet/providers";
import { DataObject, DataRecord, TColumnType } from "../table/type";
import { useRangeActionContext } from "../range/provider";
import { useTableIdGenerator } from "../id";
import { isBlank, isStructured, valueText, warnStructuredValue } from "../lib/value";

export function useCell(id: string, row: DataObject<DataRecord>) {
  const IdGenerator = useTableIdGenerator();
  const { startSelectRange, moveSelectRange, endSelectRange } =
    useRangeActionContext();
  const { startEditing } = useEditActionContext();
  const [rowIndex, colIndex] = IdGenerator.extractCellIndexFromId(id);
  const col = useColumnsContext()[colIndex];
  const value = row[col.key as string];

  const label =
    col.type === "select"
      ? col.options?.find((op) => op.value === value)?.label ?? ""
      : col.type === "date" || col.type === "datetime"
      ? isBlank(value)
        ? "" // not render(new Date(null)), which is 1970-01-01
        : col.render(value instanceof Date ? value : new Date(value as string))
      : valueText(value);

  // An object needs render to be shown.
  if (isStructured(value) && !(!col.editable && "render" in col && col.render)) {
    warnStructuredValue(String(col.key));
  }

  const render = "render" in col ? col.render : undefined;
  const component = useMemo(() => {
    if (col.type === "date" || col.type === "datetime" || col.editable) {
      return label;
    } else {
      return col.render ? col.render(value as never, row) : label;
    }
    // A new render (e.g. reading names the app loaded later) is shown too.
  }, [col.editable, render, label, value, row]);

  const type: TColumnType | "component" =
    !col.editable && col.render ? "component" : col.type;

  const onDoubleClick: React.MouseEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    startEditing();
  };

  /**
   * onBlurよりも先に発火するため、onBlurでendEditingを呼ぶと
   * すぐにstartEditingが呼ばれてしまうため、setTimeoutで遅延させる
   * これにより、endEditingが先に呼ばれるようになる
   */
  const onMouseDown: React.MouseEventHandler<HTMLDivElement> = (e) => {
    const element = document.getElementById(IdGenerator.getEditorId());

    if (!!element) {
      return;
    }

    // Listen for the mouse up now: a quick click (e.g. a trackpad tap) can
    // release before the timer runs, and a missed release would leave the
    // selection following the mouse.
    let started = false;
    let released = false;
    const onMouseUp = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      document.removeEventListener("mouseup", onMouseUp);
      released = true;
      if (started) endSelectRange();
    };
    document.addEventListener("mouseup", onMouseUp);

    setTimeout(() => {
      startSelectRange({ rowIndex, colIndex });
      started = true;
      if (released) endSelectRange();
    }, 0);
  };

  const onMouseEnter: React.MouseEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    moveSelectRange({ rowIndex, colIndex });
  };

  return {
    type,
    component,
    onDoubleClick,
    onMouseDown,
    onMouseEnter,
  };
}
