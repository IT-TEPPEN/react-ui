import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import Table from "./base";
import { TPropsTable, TTableColumn, TTableCondition } from "./type";

type Row = { name: string };
const cols: TTableColumn<Row>[] = [{ key: "name", type: "string", label: "名前" }];
const makeRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `n${i + 1}` }));

afterEach(cleanup);

function renderTable(props: Partial<TPropsTable<Row>> = {}) {
  const reports: TTableCondition[] = [];
  const utils = render(
    <Table
      id="T"
      cols={cols}
      rows={makeRows(45)}
      initialCondition={{ pagination: { rowCountPerPage: 20 } }}
      onConditionChange={(c) => reports.push(c)}
      {...props}
    />
  );
  const part = (name: string) =>
    utils.container.querySelector(`[data-teppen-part="${name}"]`) as HTMLElement | null;
  const header = () => part("header")!;
  const rowCount = () => utils.container.querySelectorAll("tbody tr[data-testid]").length;
  return { ...utils, part, header, rowCount, last: () => reports[reports.length - 1] };
}

describe("toolbarStart / toolbarEnd", () => {
  test("are shown in the band with the search bar, on its left and right", () => {
    const { header, part } = renderTable({
      toolbarStart: <button type="button">有効</button>,
      toolbarEnd: <button type="button">ユーザーを追加</button>,
    });
    const start = part("toolbar-start")!;
    const end = part("toolbar-end")!;
    expect(within(start).getByRole("button", { name: "有効" })).toBeTruthy();
    expect(within(end).getByRole("button", { name: "ユーザーを追加" })).toBeTruthy();
    expect(header().contains(start)).toBe(true);

    // Order in the band: start, search bar, end, page navigation.
    const band = start.parentElement!;
    const children = Array.from(band.children);
    const search = part("search-bar")!;
    const searchIndex = children.findIndex((c) => c.contains(search));
    expect(children.indexOf(start)).toBeLessThan(searchIndex);
    expect(children.indexOf(end)).toBeGreaterThan(searchIndex);
    expect(children.indexOf(part("page-stepper")!)).toBeGreaterThan(children.indexOf(end));
  });

  test("are not drawn when not given", () => {
    const { part } = renderTable();
    expect(part("toolbar-start")).toBeNull();
    expect(part("toolbar-end")).toBeNull();
  });
});

describe("searchBar={false}", () => {
  test("hides the search bar but keeps the column headers", () => {
    const { part, header } = renderTable({ searchBar: false });
    expect(part("search-bar")).toBeNull();
    expect(within(header()).getByText("名前")).toBeTruthy();
  });

  test("keeps the band for the toolbar and the page navigation", () => {
    const { part } = renderTable({
      searchBar: false,
      toolbarEnd: <button type="button">追加</button>,
    });
    expect(part("search-bar")).toBeNull();
    expect(part("toolbar-end")).not.toBeNull();
    expect(part("page-stepper")).not.toBeNull();
  });

  test("leaves out the band when it has nothing to show", () => {
    const { part, header } = renderTable({ searchBar: false, rows: makeRows(3) });
    expect(part("page-stepper")).toBeNull();
    // Only the column headers are left in the header.
    expect(header().children).toHaveLength(2); // the scroll area and its <style>
    expect(header().querySelector(".py-2")).toBeNull();
  });

  test("still applies the filters of initialCondition", () => {
    const { rowCount } = renderTable({
      searchBar: false,
      initialCondition: {
        pagination: { rowCountPerPage: 20 },
        filters: [{ key: "name", operator: "eq", value: "n3" }],
      },
    });
    expect(rowCount()).toBe(1);
  });
});

describe("pagination={false}", () => {
  test("shows every row and no page navigation", () => {
    const { part, rowCount, last } = renderTable({
      pagination: false,
      rowCountPerPageOptions: [10, 20],
    });
    expect(rowCount()).toBe(45);
    expect(part("pagination")).toBeNull();
    expect(part("range")).toBeNull();
    expect(part("page-size")).toBeNull();
    expect(part("page-stepper")).toBeNull();
    expect(last().pagination).toEqual({ rowCountPerPage: "all", page: 1 });
  });

  test("given after the first render, shows every row", () => {
    const { rerender, rowCount, part } = renderTable();
    expect(rowCount()).toBe(20);
    rerender(
      <Table
        id="T"
        cols={cols}
        rows={makeRows(45)}
        initialCondition={{ pagination: { rowCountPerPage: 20 } }}
        pagination={false}
      />
    );
    expect(rowCount()).toBe(45);
    expect(part("pagination")).toBeNull();
  });
});

describe('pagination="auto"', () => {
  test("hides the navigation while the rows fit in one page", () => {
    const { part, rowCount } = renderTable({ pagination: "auto", rows: makeRows(5) });
    expect(rowCount()).toBe(5);
    expect(part("pagination")).toBeNull();
    expect(part("range")).toBeNull();
    expect(part("page-stepper")).toBeNull();
  });

  test("shows it with more than one page", () => {
    const { part } = renderTable({ pagination: "auto" });
    expect(part("pagination")).not.toBeNull();
    expect(part("range")).not.toBeNull();
    expect(part("page-stepper")).not.toBeNull();
  });

  test("shows it again when filtering or new rows make more pages", () => {
    const { part, rerender } = renderTable({ pagination: "auto", rows: makeRows(5) });
    expect(part("pagination")).toBeNull();
    rerender(
      <Table
        id="T"
        cols={cols}
        rows={makeRows(45)}
        initialCondition={{ pagination: { rowCountPerPage: 20 } }}
        pagination="auto"
      />
    );
    expect(part("pagination")).not.toBeNull();
  });

  test("keeps the rows-per-page select while a smaller count would make more pages", () => {
    // 15 rows fit in one page of 20, but not in one of 10: the user must be
    // able to go back to 10.
    const { part } = renderTable({
      pagination: "auto",
      rows: makeRows(15),
      rowCountPerPageOptions: [10, 20, "all"],
    });
    expect(part("page-size")).not.toBeNull();
    const select = within(part("page-size")!).getByRole("combobox") as HTMLSelectElement;

    act(() => {
      fireEvent.change(select, { target: { value: "all" } });
    });
    // Still there after choosing "all", so the count can be changed back.
    expect(part("page-size")).not.toBeNull();
  });

  test("hides it when every choice fits in one page", () => {
    const { part } = renderTable({
      pagination: "auto",
      rows: makeRows(8),
      rowCountPerPageOptions: [10, 20, "all"],
    });
    expect(part("page-size")).toBeNull();
    expect(part("pagination")).toBeNull();
  });
});
