import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import Table from "./base";
import { DataObject, TPropsTable, TTableColumn } from "./type";

type Row = { name: string; dept: string; age: number };

const rows: DataObject<Row>[] = [
  { id: "1", name: "山田 太郎", dept: "s", age: 30 },
  { id: "2", name: "鈴木 花子", dept: "d", age: 40 },
];

beforeAll(() => {
  // jsdom does not implement scrollIntoView.
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function setup(
  props: Partial<TPropsTable<Row>> = {},
  onCellBlur: jest.Mock = jest.fn((_k, _v, _r, done: () => void) => done()),
  extra: Partial<TTableColumn<Row>> = {}
) {
  const cols = [
    { key: "name", type: "string", label: "氏名" },
    {
      key: "dept",
      type: "select",
      label: "所属",
      editable: true,
      onCellBlur,
      options: [
        { value: "s", label: "営業部" },
        { value: "d", label: "開発部" },
      ],
      ...extra,
    },
    { key: "age", type: "number", label: "年齢", editable: true, onCellBlur },
  ] as TTableColumn<Row>[];
  const utils = render(<Table id="H" cols={cols} rows={rows} {...props} />);
  return { ...utils, onCellBlur };
}

const part = (name: string) => document.querySelector(`[data-teppen-part="${name}"]`);
const parts = (name: string) => document.querySelectorAll(`[data-teppen-part="${name}"]`);
const editor = () => document.getElementById("ReactUI:Table:H:Editor") as HTMLInputElement;
const headerCell = (label: string) =>
  Array.from(parts("header-cell")).find((c) => c.textContent?.includes(label)) as HTMLElement;

function select(r: number, c: number) {
  act(() => {
    fireEvent.mouseDown(document.getElementById(`ReactUI:Table:H:Cell-${r}-${c}`)!);
    fireEvent.mouseUp(document);
    // The selection starts after a short delay (see cell/hooks.ts).
    jest.advanceTimersByTime(50);
  });
}

function key(k: string) {
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: k });
    jest.runAllTimers();
  });
}

describe("renderHeader", () => {
  test("is shown in place of the label; the label still names the column", () => {
    const cols: TTableColumn<Row>[] = [
      {
        key: "name",
        type: "string",
        label: "氏名",
        renderHeader: () => (
          <>
            氏名<span title="姓と名">ⓘ</span>
          </>
        ),
      },
    ];
    render(<Table id="H" cols={cols} rows={rows} columnSelector />);
    const cell = parts("header-cell")[0] as HTMLElement;
    expect(within(cell).getByTitle("姓と名")).toBeTruthy();
    // The column selector lists it by its label.
    fireEvent.click(document.querySelector('[data-teppen-part="column-selector"]')!);
    expect(document.body.textContent).toContain("氏名");
  });

  test("shows what the latest renderHeader returns", () => {
    const make = (text: string): TTableColumn<Row>[] => [
      { key: "name", type: "string", label: "氏名", renderHeader: () => <b>{text}</b> },
    ];
    const { rerender } = render(<Table id="H" cols={make("A")} rows={rows} />);
    expect(parts("header-cell")[0].textContent).toBe("A");
    rerender(<Table id="H" cols={make("B")} rows={rows} />);
    expect(parts("header-cell")[0].textContent).toBe("B");
  });
});

describe("the pencil in the header of an editable column", () => {
  test("is shown on editable columns only, and tells how to edit", () => {
    setup();
    expect(headerCell("氏名").querySelector('[data-teppen-part="editable-mark"]')).toBeNull();
    const mark = headerCell("所属").querySelector('[data-teppen-part="editable-mark"]')!;
    expect(mark).not.toBeNull();
    expect(mark.getAttribute("title")).toBe("この列は編集できます（ダブルクリック・F2・入力）");
    expect(mark.getAttribute("aria-label")).toBe(mark.getAttribute("title"));
    // Not a button: clicking it does nothing.
    expect(mark.tagName).not.toBe("BUTTON");
  });

  test("is in English with locale=\"en\"", () => {
    setup({ locale: "en" });
    expect(part("editable-mark")!.getAttribute("title")).toBe(
      "This column can be edited (double-click, F2 or type)"
    );
  });

  test("can be turned off with editableHint.header=false", () => {
    setup({ editableHint: { header: false } });
    expect(part("editable-mark")).toBeNull();
  });
});

describe("editableHint.cell", () => {
  test("is off by default", () => {
    setup();
    select(0, 1);
    expect(part("editable-note")).toBeNull();
  });

  test("tells how to edit a selected editable cell, for a moment", () => {
    setup({ editableHint: { cell: true } });
    select(0, 1);
    expect(part("editable-note")?.textContent).toBe("ダブルクリック・F2・入力で編集");
    // A click only selects: no editing starts.
    expect(part("editor")).toBeNull();

    act(() => {
      jest.advanceTimersByTime(2100);
    });
    expect(part("editable-note")).toBeNull();
  });

  test("is not shown on read-only cells or while editing", () => {
    setup({ editableHint: { cell: true } });
    select(0, 0);
    expect(part("editable-note")).toBeNull();

    select(0, 2);
    expect(part("editable-note")).not.toBeNull();
    key("F2");
    expect(part("editor")).not.toBeNull();
    expect(part("editable-note")).toBeNull();
  });
});

describe("cellAriaLabel", () => {
  test("names the input of each row", () => {
    setup({}, undefined, {
      cellAriaLabel: (row: DataObject<Row>) => `${row.name}さんの所属`,
    } as Partial<TTableColumn<Row>>);
    select(1, 1);
    // The selected cell (before editing) is named too.
    expect((document.activeElement as HTMLElement).getAttribute("aria-label")).toBe(
      "鈴木 花子さんの所属"
    );
    key("F2");
    expect(editor().getAttribute("aria-label")).toBe("鈴木 花子さんの所属");
  });

  test("defaults to the label", () => {
    setup();
    select(0, 2);
    key("F2");
    expect(editor().getAttribute("aria-label")).toBe("年齢");
  });
});

describe("a confirm dialog before saving", () => {
  const options = () =>
    Array.from(document.querySelectorAll('[data-teppen-part="editor-options"] [role="option"]'));

  test("cancelEditing ends editing without saving: the cell keeps its value", () => {
    const onCellBlur = jest.fn(
      (_k, _v, _r, _done: () => void, cancel: () => void) => cancel()
    );
    setup({}, onCellBlur);
    select(0, 1);
    key("F2");
    act(() => {
      fireEvent.mouseDown(options()[1]); // 開発部
    });

    expect(onCellBlur).toHaveBeenCalledTimes(1);
    expect(onCellBlur.mock.calls[0][1]).toBe("d");
    expect(part("editor")).toBeNull();
    // Not lit up as saved.
    expect(part("saved")).toBeNull();
    expect(document.getElementById("ReactUI:Table:H:Cell-0-1")!.textContent).toBe("営業部");
  });

  test("completeEditing after the dialog is accepted saves as before", () => {
    const onCellBlur = jest.fn((_k, _v, _r, done: () => void) => {
      // e.g. an async dialog that the user accepts later.
      setTimeout(done, 100);
    });
    setup({}, onCellBlur);
    select(0, 1);
    key("F2");
    act(() => {
      fireEvent.mouseDown(options()[1]);
    });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(part("editor")).toBeNull();
    expect(part("saved")).not.toBeNull();
  });
});
