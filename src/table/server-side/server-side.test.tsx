import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { ServerSideTable } from ".";
import type { TPropsServerSideTable, TServerSideColumn } from ".";
import type { DataObject } from "../table/type";
import {
  addCondition,
  chooseColumn,
  panel,
  searchBox,
  shownOptions,
} from "../../search-bar/condition-search-bar/test-helpers";

type Row = { at: Date; actor: string | null; action: string; ip: string | null };

const cols: TServerSideColumn<Row>[] = [
  { key: "at", type: "datetime", label: "日時", sortable: true, render: (v) => v.toISOString() },
  { key: "actor", type: "string", label: "誰が", filterOperators: ["eq"] },
  {
    key: "action",
    type: "select",
    label: "操作",
    options: [
      { value: "login", label: "ログイン" },
      { value: "update", label: "更新" },
    ],
    filterOperators: ["in"],
  },
  { key: "ip", type: "string", label: "IP" },
];

const makeRows = (from: number, count: number): DataObject<Row>[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `e${from + i}`,
    at: new Date(2026, 11, 9, 12, 0 - (from + i)),
    actor: (from + i) % 2 ? "山田" : null,
    action: (from + i) % 3 ? "login" : "update",
    ip: null,
  }));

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

function renderTable(props: Partial<TPropsServerSideTable<Row>> = {}) {
  const onQueryChange = jest.fn();
  const all = { id: "S", cols, rows: makeRows(0, 5), onQueryChange, ...props };
  const utils = render(<ServerSideTable<Row> {...all} />);
  const shownIds = () =>
    Array.from(utils.container.querySelectorAll('tbody tr[data-teppen-part="row"]')).map((tr) =>
      tr.getAttribute("data-testid")
    );
  const rerender = (next: Partial<TPropsServerSideTable<Row>>) =>
    utils.rerender(<ServerSideTable<Row> {...all} {...next} />);
  return { ...utils, onQueryChange: all.onQueryChange as jest.Mock, shownIds, rerender };
}

const headerOf = (container: HTMLElement, label: string) =>
  Array.from(container.querySelectorAll('[data-teppen-part="header-cell"]')).find((cell) =>
    cell.textContent?.includes(label)
  ) as HTMLElement;
const sortButtonOf = (container: HTMLElement, label: string) =>
  headerOf(container, label).querySelector("div.cursor-pointer") as HTMLElement | null;

test("asks for the first rows once, with the initial query", () => {
  const { onQueryChange, rerender } = renderTable({
    initialCondition: { sorts: [{ key: "at", asc: false }] },
  });
  expect(onQueryChange).toHaveBeenCalledTimes(1);
  expect(onQueryChange).toHaveBeenCalledWith({
    filters: [],
    filterMode: "and",
    sorts: [{ key: "at", asc: false }],
  });

  // More rows, new callbacks: not a new query.
  rerender({ rows: makeRows(0, 10), onQueryChange: jest.fn(), onLoadMore: () => {} });
  expect(onQueryChange).toHaveBeenCalledTimes(1);
});

test("shows the rows as given: not filtered or sorted by the table", () => {
  const rows = [...makeRows(0, 3)].reverse();
  const { shownIds } = renderTable({
    rows,
    initialCondition: {
      sorts: [{ key: "at", asc: true }],
      filters: [{ key: "actor", operator: "eq", value: "誰もいない" }],
    },
  });
  expect(shownIds()).toEqual(["e2", "e1", "e0"]);
});

test("only sortable columns can be sorted; a new sort is a new query", () => {
  const { container, onQueryChange } = renderTable();
  expect(sortButtonOf(container, "誰が")).toBeNull();
  expect(sortButtonOf(container, "IP")).toBeNull();

  fireEvent.click(sortButtonOf(container, "日時")!);
  expect(onQueryChange).toHaveBeenCalledTimes(2);
  expect(onQueryChange.mock.calls[1][0].sorts).toEqual([{ key: "at", asc: true }]);
});

test("the search bar offers only the columns and conditions the server can filter by", () => {
  const { container, onQueryChange } = renderTable();
  fireEvent.click(searchBox(container));
  act(() => {
    jest.runAllTimers();
  });
  // No "すべての列" without keywordSearch; no 日時 or IP (no filterOperators).
  expect(shownOptions()).toEqual(["誰が", "操作"]);
  fireEvent.keyDown(searchBox(container), { key: "Escape" });

  chooseColumn(container, "誰が");
  // One condition only ("eq"): no buttons to choose another.
  expect(within(panel()!).queryByRole("button", { name: "を含む" })).toBeNull();
  fireEvent.change(panel()!.querySelector("[data-panel-value]")!, { target: { value: "山田" } });
  const buttons = panel()!.querySelectorAll("button");
  fireEvent.click(buttons[buttons.length - 1]);
  act(() => {
    jest.runAllTimers();
  });

  expect(onQueryChange).toHaveBeenLastCalledWith({
    filters: [{ key: "actor", operator: "eq", value: "山田" }],
    filterMode: "and",
    sorts: [],
  });

  addCondition(container, "操作", { checks: ["更新"] });
  expect(onQueryChange.mock.lastCall[0].filters[1]).toEqual({
    key: "action",
    operator: "in",
    value: ["update"],
  });
});

test("keywordSearch lets a word be searched for in every column (key *)", () => {
  const { container, onQueryChange } = renderTable({ keywordSearch: true });
  const box = searchBox(container);
  fireEvent.click(box);
  fireEvent.change(box, { target: { value: "token" } });
  act(() => {
    jest.runAllTimers();
  });
  fireEvent.keyDown(box, { key: "Enter" });
  act(() => {
    jest.runAllTimers();
  });
  expect(onQueryChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ filters: [{ key: "*", operator: "like", value: "token" }] })
  );
});

test("no search bar when nothing can be searched", () => {
  const { container } = renderTable({
    cols: cols.map(({ filterOperators: _f, ...col }) => col) as TServerSideColumn<Row>[],
  });
  expect(container.querySelector('[data-teppen-part="search-bar"]')).toBeNull();
});

test("load more: the button, the count, and waiting while loading", () => {
  const onLoadMore = jest.fn();
  const { container, rerender, shownIds } = renderTable({ hasMore: true, onLoadMore });
  const bar = () => container.querySelector('[data-teppen-part="load-more"]') as HTMLElement;
  expect(bar().textContent).toContain("5 件");

  fireEvent.click(within(bar()).getByRole("button", { name: "さらに読み込む" }));
  expect(onLoadMore).toHaveBeenCalledTimes(1);

  rerender({ hasMore: true, onLoadMore, loadingMore: true });
  const waiting = within(bar()).getByRole("button");
  expect(waiting.textContent).toBe("読み込み中…");
  expect((waiting as HTMLButtonElement).disabled).toBe(true);
  // The rows stay while more are loaded.
  expect(shownIds()).toHaveLength(5);

  rerender({ rows: makeRows(0, 8), hasMore: false, onLoadMore });
  expect(shownIds()).toHaveLength(8);
  expect(bar().textContent).toBe("8 件");
  expect(within(bar()).queryByRole("button")).toBeNull();
});

test("no page navigation", () => {
  const { container } = renderTable({ rows: makeRows(0, 120), hasMore: true });
  expect(container.querySelectorAll('tbody tr[data-teppen-part="row"]')).toHaveLength(120);
  expect(container.querySelector('[data-teppen-part="pagination"]')).toBeNull();
});

test("no rows: the no-data message, or the no-match one when there are conditions", () => {
  const { container } = renderTable({ rows: [] });
  expect(container.textContent).toContain("データがありません");
  expect(container.querySelector('[data-teppen-part="load-more"]')).toBeNull();
  cleanup();

  const filtered = renderTable({
    rows: [],
    initialCondition: { filters: [{ key: "actor", operator: "eq", value: "x" }] },
  });
  expect(filtered.container.textContent).toContain("条件に一致するデータがありません");
});

test("the header's checkbox checks the loaded rows", () => {
  const checked = new Set<string | number>();
  const onChecked = jest.fn((row: DataObject<Row>) => checked.add(row.id));
  const { container } = renderTable({
    checkbox: { checked: (row) => checked.has(row.id), onChecked, onUnchecked: () => {} },
  });
  const all = container.querySelector('thead input[type="checkbox"], [data-teppen-part="header"] input[type="checkbox"]') as HTMLInputElement;
  fireEvent.click(all);
  expect(onChecked.mock.calls.map(([row]) => row.id)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
});

test("onConditionChange reports the query with the columns, to save the view", () => {
  const onConditionChange = jest.fn();
  renderTable({
    onConditionChange,
    initialCondition: { hiddenColumns: ["ip"], sorts: [{ key: "at", asc: false }] },
  });
  expect(onConditionChange).toHaveBeenLastCalledWith({
    filters: [],
    filterMode: "and",
    sorts: [{ key: "at", asc: false }],
    columnWidths: {},
    hiddenColumns: ["ip"],
  });
});

test("cells can still be selected and copied", () => {
  const writeText = jest.fn();
  Object.assign(navigator, { clipboard: { writeText } });
  renderTable();
  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:S:Cell-1-2")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  act(() => {
    fireEvent.keyDown(document, { key: "c", ctrlKey: true });
  });
  expect(writeText).toHaveBeenCalledWith("ログイン");
});

test("loaded rows added after the shown ones keep the selected cell", () => {
  const { rerender } = renderTable({ hasMore: true });
  act(() => {
    fireEvent.mouseDown(document.getElementById("ReactUI:Table:S:Cell-1-2")!);
    fireEvent.mouseUp(document);
    jest.advanceTimersByTime(50);
  });
  const frame = () => document.querySelector('[data-teppen-part="selection"]');
  expect(frame()).not.toBeNull();
  rerender({ rows: makeRows(0, 10), hasMore: true });
  expect(frame()).not.toBeNull();
});
