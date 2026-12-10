"use client";

import { useEffect, useRef } from "react";
import { useEditContext } from "../../edit/provider";
import { useColumnsContext } from "../../sheet/providers";
import { useRangeContext } from "../../range/provider";
import { useCopyActionContext } from "../../copy/provider";
import { usePasteActionContext } from "../../paste/provider";
import { useEditFeedback } from "../../edit/feedback";
import { useTableIdGenerator } from "../../id";
import { isComposingKey, isTextEntryTarget } from "../event-target";
import { setEditorInitialValue } from "../editor-input";

export function KeyboardSetting(options?: { enableDeprecatedCopy?: boolean }) {
  const IdGenerator = useTableIdGenerator();
  const edit = useEditContext();
  const range = useRangeContext();
  const { copy } = useCopyActionContext();
  const { emptySelection, fillDown } = usePasteActionContext();
  const cols = useColumnsContext();
  const col = cols[range.isSelecting ? range.start.colIndex : 0];
  const { showReadOnly } = useEditFeedback();

  useEffect(() => {
    // Whether the selected cell can be edited; if not, say so by the cell.
    const canEditSelected = () => {
      const selection = range.getSelection();
      if (!selection) return false;
      if (cols[selection.start.colIndex]?.editable) return true;
      showReadOnly(selection.start);
      return false;
    };

    const listener = (e: KeyboardEvent) => {
      if (isComposingKey(e)) {
        return;
      }

      // Keys in an open row's details (buttons, inputs the app put there)
      // are theirs, not the selected cells'.
      if (
        e.target instanceof Element &&
        e.target.closest('[data-teppen-part="row-detail"]')
      ) {
        return;
      }

      // The selection is read with getSelection, not range.isSelecting, so a
      // key pressed right after another (e.g. Delete after Shift+Arrow) sees
      // the selection that key made, before the table is drawn again.
      if (edit.isEditing) {
        if (e.key === "Escape") {
          e.preventDefault();
          edit.endEditing();
        }
      } else if (range.getSelection() && !isTextEntryTarget(e.target)) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (e.shiftKey) {
            range.moveUp();
          } else {
            range.moveDown();
          }
        } else if (e.key === "Tab") {
          e.preventDefault();
          if (e.shiftKey) {
            range.moveLeft();
          } else {
            range.moveRight();
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          range.reset();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();

          if (e.ctrlKey && e.shiftKey) {
            range.extendRightEnd();
          } else if (e.ctrlKey) {
            range.moveRightEnd();
          } else if (e.shiftKey) {
            range.extendRight();
          } else {
            range.moveRight();
          }
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();

          if (e.ctrlKey && e.shiftKey) {
            range.extendLeftEnd();
          } else if (e.ctrlKey) {
            range.moveLeftEnd();
          } else if (e.shiftKey) {
            range.extendLeft();
          } else {
            range.moveLeft();
          }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();

          if (e.ctrlKey && e.shiftKey) {
            range.extendTop();
          } else if (e.ctrlKey) {
            range.moveTop();
          } else if (e.shiftKey) {
            range.extendUp();
          } else {
            range.moveUp();
          }
        } else if (e.key === "ArrowDown") {
          e.preventDefault();

          if (e.ctrlKey && e.shiftKey) {
            range.extendBottom();
          } else if (e.ctrlKey) {
            range.moveBottom();
          } else if (e.shiftKey) {
            range.extendDown();
          } else {
            range.moveDown();
          }
        } else if (e.key === "F2") {
          e.preventDefault();
          if (canEditSelected()) edit.startEditing();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
          // Fill down, as in a spreadsheet (and not the browser's bookmark).
          if (fillDown()) e.preventDefault();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
          e.preventDefault();
          copy({ enableDeprecatedCopy: options?.enableDeprecatedCopy });
        } else if (
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          // Any key that types one character (letters, digits, symbols,
          // space). IME input is handled by KeyCatcher instead.
          Array.from(e.key).length === 1
        ) {
          e.preventDefault();
          e.stopPropagation();
          if (!canEditSelected()) return;
          edit.startEditing();

          setTimeout(() => {
            setEditorInitialValue(e.key, IdGenerator.getEditorId());
          }, 10);
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          e.stopPropagation();

          // Several cells: empty them all. One cell: edit it, starting empty.
          const selection = range.getSelection();
          const severalCells =
            !!selection &&
            (selection.start.rowIndex !== selection.end.rowIndex ||
              selection.start.colIndex !== selection.end.colIndex);
          if (severalCells && emptySelection()) return;

          if (!canEditSelected()) return;
          edit.startEditing();

          setTimeout(() => {
            setEditorInitialValue("", IdGenerator.getEditorId());
          }, 10);
        }
      }
    };

    document.addEventListener("keydown", listener);

    return () => {
      document.removeEventListener("keydown", listener);
    };
  }, [range, edit.isEditing, cols]);

  // After a cell is committed with Enter / Tab, move the selection once
  // editing has actually ended.
  const wasEditing = useRef(edit.isEditing);
  useEffect(() => {
    if (wasEditing.current && !edit.isEditing) {
      const move = edit.takeMoveAfterEditing();
      if (move === "up") range.moveUp();
      if (move === "down") range.moveDown();
      if (move === "left") range.moveLeft();
      if (move === "right") range.moveRight();
    }
    wasEditing.current = edit.isEditing;
  }, [edit.isEditing]);

  useEffect(() => {
    if (edit.isEditing && !col.editable) {
      edit.endEditing();
    }
  }, [edit, col]);

  return <></>;
}
