import { act, cleanup, fireEvent, render } from "@testing-library/react";
import Table from "./base";
import { DataObject, TFilter, TPropsTable, TTableColumn } from "./type";
import { isBlank, isStructured, valueText } from "../lib/value";

// Values straight from an API: null, booleans and an object.
type Row = {
  name: string;
  phs: string | null;
  age: number | null;
  dept: string | null;
  joined: Date | null;
  admin: boolean;
  details: { action: string; before?: string; after?: string } | null;
};

const rows: DataObject<Row>[] = [
  { id: "1", name: "山田", phs: "4100", age: 30, dept: "s", joined: new Date(2024, 3, 1), admin: true, details: { action: "update", before: "a", after: "b" } },
  { id: "2", name: "鈴木", phs: null, age: null, dept: null, joined: null, admin: false, details: null },
  { id: "3", name: "佐藤", phs: "4107", age: 25, dept: "d", joined: new Date(2023, 0, 10), admin: false, details: { action: "create" } },
];

const dateRender = jest.fn((d: Date) => `${d.getFullYear()}年`);

const cols: TTableColumn<Row>[] = [
  { key: "name", type: "string", label: "氏名" },
  { key: "phs", type: "string", label: "PHS" },
  { key: "age", type: "number", label: "年齢" },
  {
    key: "dept",
    type: "select",
    label: "所属",
    options: [
      { value: "s", label: "営業部" },
      { value: "d", label: "開発部" },
    ],
  },
  { key: "joined", type: "date", label: "入社日", render: dateRender },
  {
    key: "admin",
    type: "string",
    label: "管理者",
    render: (_, row) => (row.admin ? "はい" : ""),
    sortValue: (row) => (row.admin ? 1 : 0),
  },
  {
    key: "details",
    type: "string",
    label: "詳細",
    render: (_, row) => <code>{row.details ? JSON.stringify(row.details) : ""}</code>,
    filterValue: (row) => row.details?.action ?? null,
    sortValue: (row) => row.details?.action ?? null,
  },
];

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.useFakeTimers();
  dateRender.mockClear();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function renderTable(props: Partial<TPropsTable<Row>> = {}) {
  const utils = render(<Table id="V" cols={cols} rows={rows} {...props} />);
  const ids = () =>
    Array.from(utils.container.querySelectorAll("tbody tr[data-testid]")).map((tr) =>
      tr.getAttribute("data-testid")
    );
  const cell = (r: number, c: number) =>
    document.getElementById(`ReactUI:Table:V:Cell-${r}-${c}`)!.textContent;
  return { ...utils, ids, cell };
}

const filtered = (filters: TFilter[]) =>
  renderTable({ initialCondition: { filters } }).ids();

describe("null values", () => {
  test("are shown empty in every kind of column", () => {
    const { cell } = renderTable();
    // Row 2 (鈴木) is the second row.
    expect(cell(1, 1)).toBe(""); // string
    expect(cell(1, 2)).toBe(""); // number
    expect(cell(1, 3)).toBe(""); // select
    expect(cell(1, 4)).toBe(""); // date
  });

  test("a date column does not call render for null (it would show 1970-01-01)", () => {
    renderTable();
    for (const [date] of dateRender.mock.calls) {
      expect(date.getFullYear()).not.toBe(1970);
    }
  });

  test("are matched by the blank conditions, in every kind of column", () => {
    expect(filtered([{ key: "phs", operator: "is_null" }])).toEqual(["2"]);
    expect(filtered([{ key: "phs", operator: "is_not_null" }])).toEqual(["1", "3"]);
    expect(filtered([{ key: "dept", operator: "is_null" }])).toEqual(["2"]);
    cleanup();
    expect(filtered([{ key: "joined", operator: "is_null" }])).toEqual(["2"]);
  });

  test("do not match number comparisons (null <= 40 would be true in JavaScript)", () => {
    expect(filtered([{ key: "age", operator: "lte", value: 40 }])).toEqual(["1", "3"]);
    cleanup();
    expect(filtered([{ key: "age", operator: "gte", value: 0 }])).toEqual(["1", "3"]);
    cleanup();
    expect(filtered([{ key: "age", operator: "neq", value: 30 }])).toEqual(["2", "3"]);
  });

  test("stay last in both orders", () => {
    expect(renderTable({ initialCondition: { sort: { key: "age", asc: true } } }).ids()).toEqual(["3", "1", "2"]);
    cleanup();
    expect(renderTable({ initialCondition: { sort: { key: "age", asc: false } } }).ids()).toEqual(["1", "3", "2"]);
    cleanup();
    expect(renderTable({ initialCondition: { sort: { key: "phs", asc: false } } }).ids()).toEqual(["3", "1", "2"]);
  });
});

describe("booleans", () => {
  test("are sorted false before true", () => {
    const boolCols: TTableColumn<Row>[] = [{ key: "admin", type: "string", label: "管理者" }];
    const { ids } = renderTable({ cols: boolCols, initialCondition: { sort: { key: "admin", asc: true } } });
    expect(ids()).toEqual(["2", "3", "1"]);
  });

  test("are shown as true / false without render", () => {
    const boolCols: TTableColumn<Row>[] = [{ key: "admin", type: "string", label: "管理者" }];
    const { cell } = renderTable({ cols: boolCols });
    expect(cell(0, 0)).toBe("true");
    expect(cell(1, 0)).toBe("false");
  });
});

describe("objects", () => {
  test("are shown with render, and sorted / filtered by sortValue / filterValue", () => {
    const { cell } = renderTable();
    expect(cell(0, 6)).toBe('{"action":"update","before":"a","after":"b"}');
    cleanup();
    expect(filtered([{ key: "details", operator: "eq", value: "create" }])).toEqual(["3"]);
    cleanup();
    expect(
      renderTable({ initialCondition: { sort: { key: "details", asc: true } } }).ids()
    ).toEqual(["3", "1", "2"]);
  });

  test("without render, are shown empty with a warning, and not searched as [object Object]", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const plain: TTableColumn<Row>[] = [
      { key: "name", type: "string", label: "氏名" },
      { key: "details", type: "string", label: "詳細" },
    ];
    const { cell } = renderTable({
      cols: plain,
      initialCondition: { filters: [{ key: "*", operator: "like", value: "object" }] },
    });
    expect(document.querySelectorAll("tbody tr[data-testid]")).toHaveLength(0);
    cleanup();

    const shown = renderTable({ cols: plain });
    expect(shown.cell(0, 1)).toBe("");
    expect(warn.mock.calls.some(([m]) => String(m).includes('Column "details"'))).toBe(true);
  });

  test("without sortValue, stay last when sorted", () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const plain: TTableColumn<Row>[] = [{ key: "details", type: "string", label: "詳細" }];
    const { ids } = renderTable({ cols: plain, initialCondition: { sort: { key: "details", asc: true } } });
    // Objects and null are all "no value": the order stays as given.
    expect(ids()).toEqual(["1", "2", "3"]);
  });
});

describe("editing a null cell", () => {
  function edit(c: number, onCellBlur: jest.Mock) {
    const editable = cols.map((col, i) =>
      i === c ? ({ ...col, editable: true, onCellBlur } as TTableColumn<Row>) : col
    );
    render(<Table id="E" cols={editable} rows={rows} />);
    act(() => {
      fireEvent.mouseDown(document.getElementById(`ReactUI:Table:E:Cell-1-${c}`)!);
      fireEvent.mouseUp(document);
      jest.advanceTimersByTime(50);
    });
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "F2" });
      jest.runAllTimers();
    });
    return document.getElementById("ReactUI:Table:E:Editor") as HTMLInputElement;
  }

  test("text: starts empty; leaving it empty changes nothing", () => {
    const onCellBlur = jest.fn();
    const input = edit(1, onCellBlur);
    expect(input.value).toBe("");
    act(() => {
      fireEvent.blur(input);
    });
    expect(onCellBlur).not.toHaveBeenCalled();
  });

  test("number: starts empty (no crash); a typed number is saved", () => {
    const onCellBlur = jest.fn((_k, _v, _r, done: () => void) => done());
    const input = edit(2, onCellBlur);
    expect(input.value).toBe("");
    act(() => {
      fireEvent.blur(input);
    });
    expect(onCellBlur).not.toHaveBeenCalled();
    cleanup();

    const again = edit(2, onCellBlur);
    act(() => {
      fireEvent.change(again, { target: { value: "41" } });
    });
    act(() => {
      fireEvent.blur(again);
    });
    expect(onCellBlur.mock.calls[0][1]).toBe(41);
  });
});

describe("value helpers", () => {
  test("valueText", () => {
    expect(valueText(null)).toBe("");
    expect(valueText(undefined)).toBe("");
    expect(valueText(true)).toBe("true");
    expect(valueText({ a: 1 })).toBe("");
    expect(valueText([1, 2])).toBe("");
    expect(valueText(12)).toBe("12");
    expect(valueText(new Date(2024, 0, 2, 3, 4, 5))).toBe("2024-01-02 03:04:05");
  });

  test("isBlank / isStructured", () => {
    expect([null, undefined, ""].every(isBlank)).toBe(true);
    expect(isBlank(0)).toBe(false);
    expect(isStructured({})).toBe(true);
    expect(isStructured(new Date())).toBe(false);
    expect(isStructured(null)).toBe(false);
  });
});
