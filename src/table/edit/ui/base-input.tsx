"use client";

import { useEffect, useRef } from "react";
import { useTableIdGenerator } from "../../id";
import { isComposingKey } from "../../operation/event-target";
import { useEditActionContext } from "../provider";

export function CellInput(props: {
  type?: "text";
  inputMode?: "text" | "decimal";
  value: string | number;
  /** The input's accessible name (see cellAriaLabel). */
  ariaLabel?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
  reset: () => void;
  endEditing: () => void;
}) {
  const IdGenerator = useTableIdGenerator();
  const { setMoveAfterEditing } = useEditActionContext();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.focus();
    }
  }, [ref]);

  // The input fills the cell, with the text where the cell shows it.
  return (
    <input
      id={IdGenerator.getEditorId()}
      ref={ref}
      className="block w-full h-full px-[9px] border-0 outline-none bg-transparent [font:inherit] text-[color:var(--teppen-table-text,#111827)]"
      type={props.type ?? "text"}
      inputMode={props.inputMode}
      autoComplete="off"
      aria-label={props.ariaLabel}
      value={props.value}
      onChange={props.onChange}
      onBlur={props.onBlur}
      // Back in the editor (e.g. after a validation error): forget the
      // move, so committing later by other means does not move.
      onFocus={() => setMoveAfterEditing(null)}
      // Handled on keydown so that keys used by an IME (e.g. Enter to
      // confirm or Escape to cancel Japanese conversion) can be told apart
      // and ignored; on keyup they look like plain Enter / Escape.
      onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
        if (isComposingKey(e.nativeEvent)) {
          return;
        }

        // Enter / Tab commit the value and then move, as in a spreadsheet:
        // Enter down (Shift: up), Tab right (Shift: left).
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          setMoveAfterEditing(
            e.key === "Enter"
              ? e.shiftKey
                ? "up"
                : "down"
              : e.shiftKey
                ? "left"
                : "right"
          );
          (e.target as HTMLInputElement).blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          props.reset();
          props.endEditing();
        }
      }}
    />
  );
}
