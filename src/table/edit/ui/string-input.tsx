"use client";

import { useState } from "react";
import { useEditActionContext } from "../provider";
import { useColumnValidateContext } from "../../sheet/providers";
import { CellInput } from "./base-input";
import { valueText } from "../../lib/value";
import { cellAriaLabelOf } from "../../table/column-options";
import {
  DataObject,
  DataRecord,
  TColumnProperty,
  TStringCellEditingCondition,
} from "../../table/type";
import { IIndex } from "../../range/type";
import { useEditFeedback } from "../feedback";

type TPropsCellInput = {
  col: TColumnProperty<DataRecord> & TStringCellEditingCondition<DataRecord>;
  row: DataObject<DataRecord>;
  /** The cell being edited (lit up once saved). */
  cell: IIndex;
  /** Called on every change (e.g. to clear an error). */
  onChangeValue?: () => void;
};

export function StringCellInput(props: TPropsCellInput) {
  const col = props.col;
  const validate = useColumnValidateContext(col.key);
  const { endEditing, setMoveAfterEditing } = useEditActionContext();
  const { markSaved } = useEditFeedback();
  // A blank cell (null) starts empty; leaving it empty changes nothing.
  const prevValue = valueText(props.row[col.key]);
  const [value, setValue] = useState(prevValue);

  const updateCellValue = (value: string) => {
    if (col.editable) {
      col.onCellBlur(
        col.key,
        value,
        props.row,
        () => {
          markSaved(props.cell);
          endEditing();
        },
        // cancelEditing: the app did not save it (e.g. cancelled in a
        // confirm dialog). The cell shows its value in rows again.
        () => {
          setMoveAfterEditing(null);
          endEditing();
        },
      );
    }
  };

  return (
    <CellInput
      ariaLabel={cellAriaLabelOf(col, props.row)}
      value={value}
      onChange={(e) => {
        e.preventDefault();
        setValue(e.target.value);
        props.onChangeValue?.();
      }}
      onBlur={(e) => {
        e.preventDefault();

        if (value === prevValue) {
          endEditing();
          return;
        }

        if (!validate(value)) {
          setTimeout(() => {
            e.target.focus();
          }, 100);
          return;
        }

        updateCellValue(value);
      }}
      reset={() => setValue(prevValue)}
      endEditing={endEditing}
    />
  );
}
