import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import Table from "./base";
import { DataObject, TPropsTable, TTableColumn } from "./type";

type Row = { action: string; details: { before?: string; after?: string } | null };

const makeRows = (n: number): DataObject<Row>[] =>
  Array.from({ length: n }, (_, i) => ({
    id: String(i + 1),
    action: `action-${i + 1}`,
    details: i % 3 === 2 ? null : { before: `b${i + 1}`, after: `a${i + 1}` },
  }));

const cols: TTableColumn<Row>[] = [
  { key: "action", type: "string", label: "操作", editable: true, onCellBlur: (_k, _v, _r, done) => done() },
];

const renderDetail = (row: DataObject<Row>) => (
  <pre data-testid={`detail-${row.id}`}>{JSON.stringify(row.details)}</pre>
);

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
});

function renderTable(props: Partial<TPropsTable<Row>> = {}, rows = makeRows(5)) {
  const utils = render(
    <Table id="R" cols={cols} rows={rows} renderRowDetail={renderDetail} {...props} />
  );
  const toggle = (id: string) =>
    within(utils.container.querySelector(`tr[data-testid="${id}"]`) as HTMLElement).getByRole(
      "button"
    ) as HTMLButtonElement;
  const details = () =>
    Array.from(utils.container.querySelectorAll('[data-teppen-part="row-detail"]')).map(
      (tr) => tr.id.split("Detail-")[1]
    );
  // Ids of the rows and detail rows in the order they appear.
  const order = () =>
    Array.from(utils.container.querySelectorAll("tbody tr")).map((tr) =>
      tr.getAttribute("data-testid") ?? `detail:${tr.id.split("Detail-")[1]}`
    );
  return { ...utils, toggle, details, order };
}

test("each row gets a button that opens its details right under it", () => {
  const { toggle, details, order } = renderTable();
  const button = toggle("2");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(button.getAttribute("aria-label")).toBe("詳細を開く");

  fireEvent.click(button);
  expect(details()).toEqual(["2"]);
  expect(order()).toEqual(["1", "2", "detail:2", "3", "4", "5"]);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(button.getAttribute("aria-label")).toBe("詳細を閉じる");
  expect(button.getAttribute("aria-controls")).toBe(
    document.querySelector('[data-teppen-part="row-detail"]')!.id
  );
  expect(document.querySelector('[data-testid="detail-2"]')!.textContent).toBe(
    '{"before":"b2","after":"a2"}'
  );

  fireEvent.click(button);
  expect(details()).toEqual([]);
});

test("several rows can be open at once", () => {
  const { toggle, details } = renderTable();
  fireEvent.click(toggle("1"));
  fireEvent.click(toggle("4"));
  expect(details()).toEqual(["1", "4"]);
});

test("the detail spans every column, the open / close and checkbox columns included", () => {
  const { toggle, container } = renderTable({
    checkbox: { checked: () => false, onChecked: () => {}, onUnchecked: () => {} },
  });
  fireEvent.click(toggle("1"));
  const td = container.querySelector('[data-teppen-part="row-detail"] td') as HTMLTableCellElement;
  expect(td.colSpan).toBe(3);
  // Open / close first, then the checkbox, then the columns.
  const first = container.querySelector('tr[data-testid="1"]')!.children;
  expect(first[0].getAttribute("data-teppen-part")).toBe("expander");
  expect(first[1].className).toContain("table-col-checkbox");
});

test("clicking the button does not run onClickRow", () => {
  const onClickRow = jest.fn();
  const { toggle } = renderTable({ onClickRow });
  fireEvent.click(toggle("1"));
  expect(onClickRow).not.toHaveBeenCalled();
});

test("open rows are kept by id when more rows are loaded or the rows are loaded again", () => {
  const { toggle, details, rerender } = renderTable();
  fireEvent.click(toggle("2"));

  // "さらに読み込む": more rows after the ones shown.
  rerender(<Table id="R" cols={cols} rows={makeRows(8)} renderRowDetail={renderDetail} />);
  expect(details()).toEqual(["2"]);

  // The same rows loaded again (new objects, same ids).
  rerender(<Table id="R" cols={cols} rows={makeRows(8).map((r) => ({ ...r }))} renderRowDetail={renderDetail} />);
  expect(details()).toEqual(["2"]);
});

test("a row that is no longer in rows is closed, and starts closed if it comes back", () => {
  const onExpandedChange = jest.fn();
  const { toggle, details, rerender } = renderTable({ onExpandedChange });
  fireEvent.click(toggle("2"));
  fireEvent.click(toggle("4"));
  expect(onExpandedChange).toHaveBeenLastCalledWith(["2", "4"]);

  rerender(
    <Table id="R" cols={cols} rows={makeRows(5).filter((r) => r.id !== "2")} renderRowDetail={renderDetail} onExpandedChange={onExpandedChange} />
  );
  expect(details()).toEqual(["4"]);

  rerender(<Table id="R" cols={cols} rows={makeRows(5)} renderRowDetail={renderDetail} onExpandedChange={onExpandedChange} />);
  expect(details()).toEqual(["4"]);
});

test("hasRowDetail leaves out the button of rows without details", () => {
  const { container } = renderTable({ hasRowDetail: (row) => row.details !== null });
  const buttonOf = (id: string) =>
    container.querySelector(`tr[data-testid="${id}"] [data-teppen-part="expander"] button`);
  expect(buttonOf("1")).not.toBeNull();
  expect(buttonOf("3")).toBeNull(); // details: null
});

test("expandedRowIds lets the app decide which rows are open", () => {
  const onExpandedChange = jest.fn();
  const { details, toggle, rerender } = renderTable({ expandedRowIds: ["3"], onExpandedChange });
  expect(details()).toEqual(["3"]);

  // A click asks the app; nothing changes until it passes new ids.
  fireEvent.click(toggle("1"));
  expect(onExpandedChange).toHaveBeenLastCalledWith(["3", "1"]);
  expect(details()).toEqual(["3"]);

  rerender(
    <Table id="R" cols={cols} rows={makeRows(5)} renderRowDetail={renderDetail} expandedRowIds={["3", "1"]} onExpandedChange={onExpandedChange} />
  );
  expect(details()).toEqual(["1", "3"]);
});

test("moving between cells and editing skip over an open detail", () => {
  const { toggle } = renderTable();
  fireEvent.click(toggle("1"));

  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:R:Cell-0-0")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  });
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key: "F2" });
    jest.runAllTimers();
  });
  // The editor opens on the second row, not on the detail.
  const editor = document.getElementById("ReactUI:Table:R:Editor") as HTMLInputElement;
  expect(editor.value).toBe("action-2");
});

test("the open / close column is pinned with pinned columns, left of the checkbox", () => {
  const pinnedCols: TTableColumn<Row>[] = [{ ...cols[0], pinned: true } as TTableColumn<Row>];
  const { container } = renderTable({
    cols: pinnedCols,
    checkbox: { checked: () => false, onChecked: () => {}, onUnchecked: () => {} },
  });
  const css = Array.from(container.querySelectorAll("style"))
    .map((s) => s.textContent)
    .join("\n");
  expect(css).toMatch(/\.table-col-expander\{[^}]*position:sticky;left:0;/);
  expect(css).toMatch(/\.table-col-checkbox\{[^}]*position:sticky;left:32px;/);
  expect(css).toMatch(/\.table-col-0\{[^}]*left:64px;/);
});

test("labels are in English with locale=\"en\"", () => {
  const { toggle } = renderTable({ locale: "en" });
  expect(toggle("1").getAttribute("aria-label")).toBe("Show details");
});

test("without renderRowDetail there is no open / close column", () => {
  const { container } = render(<Table id="N" cols={cols} rows={makeRows(2)} />);
  expect(container.querySelector('[data-teppen-part="expander"]')).toBeNull();
  expect(container.querySelector('[data-teppen-part="expander-header"]')).toBeNull();
});

test("clicking into the details ends the cell selection, so Ctrl+C copies what is selected there", () => {
  const { toggle } = renderTable();
  fireEvent.click(toggle("1"));
  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:R:Cell-1-0")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  expect(document.querySelector('[data-teppen-part="selection"]')).not.toBeNull();

  act(() => {
    fireEvent.mouseDown(document.querySelector('[data-testid="detail-1"]')!);
  });
  expect(document.querySelector('[data-teppen-part="selection"]')).toBeNull();
});

test("a range over an open row copies the cells only, and its frame leaves out the details", () => {
  const writeText = jest.fn();
  Object.assign(navigator, { clipboard: { writeText } });
  // Layout: rows are 40px high; the details of row 1 take 100px after it.
  const rect = jest
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: Element) {
      const cell = /Cell-(\d+)-(\d+)$/.exec(this.id);
      if (!cell) return { top: 0, left: 0, width: 0, height: 0 } as DOMRect;
      const row = Number(cell[1]);
      const top = row * 40 + (row >= 1 ? 100 : 0);
      return { top, left: 0, width: 100, height: 40 } as DOMRect;
    });

  const { toggle } = renderTable();
  fireEvent.click(toggle("1"));
  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:R:Cell-0-0")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  act(() => {
    fireEvent.keyDown(document, { key: "ArrowDown", shiftKey: true });
    fireEvent.keyDown(document, { key: "ArrowDown", shiftKey: true });
  });

  const frames = Array.from(
    document.querySelectorAll<HTMLElement>('[data-teppen-part="selection"]')
  ).map((f) => [f.style.top, f.style.height]);
  expect(frames).toEqual([
    ["0px", "40px"],
    ["140px", "80px"],
  ]);

  act(() => {
    fireEvent.keyDown(document, { key: "c", ctrlKey: true });
  });
  expect(writeText).toHaveBeenCalledWith("action-1\naction-2\naction-3");
  rect.mockRestore();
});

test("Ctrl+A in the details selects those details only", () => {
  const { toggle } = renderTable();
  fireEvent.click(toggle("1"));
  const detail = document.querySelector('[data-testid="detail-1"]')!.parentElement!;
  fireEvent.keyDown(detail, { key: "a", ctrlKey: true });
  expect(String(window.getSelection())).toBe(JSON.stringify({ before: "b1", after: "a1" }));
});

test("buttons and inputs in the details work, and keys there are not taken by the selected cells", () => {
  const onCopy = jest.fn();
  const { toggle } = renderTable({
    renderRowDetail: (row) => (
      <div>
        <button type="button" onClick={() => onCopy(row.id)}>
          コピー
        </button>
        <input aria-label="メモ" defaultValue="" />
      </div>
    ),
  });
  fireEvent.click(toggle("1"));
  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:R:Cell-0-0")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  const selected = () =>
    document.querySelector<HTMLElement>('[data-teppen-part="selection"]')?.style.top;
  const before = selected();

  // Focus reaches the button without a click (e.g. by script or keyboard).
  const button = document.querySelector<HTMLButtonElement>(
    '[data-teppen-part="row-detail"] button'
  )!;
  button.focus();
  const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  act(() => {
    button.dispatchEvent(enter);
  });
  expect(enter.defaultPrevented).toBe(false);
  const copyKey = new KeyboardEvent("keydown", { key: "c", ctrlKey: true, bubbles: true, cancelable: true });
  act(() => {
    button.dispatchEvent(copyKey);
  });
  expect(copyKey.defaultPrevented).toBe(false);
  expect(selected()).toBe(before);

  fireEvent.click(button);
  expect(onCopy).toHaveBeenCalledWith("1");
});

describe("onClickRow can open the row's details", () => {
  // The space of a cell outside its text: a click there reaches the row.
  const rowSpace = (rowIndex: number) =>
    document.getElementById(`ReactUI:Table:R:Cell-${rowIndex}-0`)!;
  // The text of a cell: a click there only selects the cell.
  const cellText = (rowIndex: number) =>
    document.getElementById(`ReactUI:Table:R:Cell-${rowIndex}-0`)!.firstElementChild!;

  test("a click on the row toggles its details; a click on the text selects the cell", () => {
    const seen: boolean[] = [];
    const { details } = renderTable({
      onClickRow: (_row, detail) => {
        seen.push(detail.isOpen);
        detail.toggle();
      },
    });
    fireEvent.click(rowSpace(1));
    expect(details()).toEqual(["2"]);
    fireEvent.click(rowSpace(1));
    expect(details()).toEqual([]);
    expect(seen).toEqual([false, true]);

    act(() => {
      fireEvent.mouseDown(cellText(0));
      fireEvent.mouseUp(document);
      fireEvent.click(cellText(0));
      jest.advanceTimersByTime(50);
    });
    expect(details()).toEqual([]);
    expect(document.querySelector('[data-teppen-part="selection"]')).not.toBeNull();
  });

  test("toggle does nothing for a row without details, or without renderRowDetail", () => {
    const { details } = renderTable({
      hasRowDetail: (row) => row.details !== null,
      onClickRow: (_row, detail) => detail.toggle(),
    });
    fireEvent.click(rowSpace(2)); // row 3 has no details
    expect(details()).toEqual([]);
    cleanup();

    const onClickRow = jest.fn((_row, detail) => detail.toggle());
    render(<Table id="R" cols={cols} rows={makeRows(2)} onClickRow={onClickRow} />);
    fireEvent.click(rowSpace(0));
    expect(onClickRow.mock.calls[0][1].isOpen).toBe(false);
    expect(document.querySelector('[data-teppen-part="row-detail"]')).toBeNull();
  });

  test("with expandedRowIds, toggle asks the app through onExpandedChange", () => {
    const onExpandedChange = jest.fn();
    renderTable({
      expandedRowIds: ["1"],
      onExpandedChange,
      onClickRow: (_row, detail) => detail.toggle(),
    });
    fireEvent.click(rowSpace(1));
    expect(onExpandedChange).toHaveBeenCalledWith(["1", "2"]);
  });
});
