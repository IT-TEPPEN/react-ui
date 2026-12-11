import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import Table from "./base";
import { TTableColumn } from "./type";
import {
  chooseColumn,
  panel,
  searchBox,
  shownOptions,
} from "../../search-bar/condition-search-bar/test-helpers";

type Row = { name: string; age: number };
const cols: TTableColumn<Row>[] = [
  { key: "name", type: "string", label: "名前" },
  { key: "age", type: "number", label: "年齢" },
];
const rows = [
  { id: "1", name: "Taro", age: 30 },
  { id: "2", name: "Jiro", age: 20 },
  { id: "3", name: "Hanako", age: 25 },
];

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

const shownIds = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('tbody tr[data-teppen-part="row"]')).map((tr) =>
    tr.getAttribute("data-testid")
  );
const sortButtons = (container: HTMLElement) =>
  container.querySelectorAll('[data-teppen-part="header-cell"] div.cursor-pointer');

describe("sortable={false}", () => {
  test("no column can be sorted, and the initial sort still applies", () => {
    const { container } = render(
      <Table
        id="T"
        cols={cols}
        rows={rows}
        sortable={false}
        initialCondition={{ sort: { key: "age", asc: false } }}
      />
    );
    expect(sortButtons(container)).toHaveLength(0);
    expect(shownIds(container)).toEqual(["1", "3", "2"]);
  });

  test("without it, columns are sorted as before", () => {
    const { container } = render(<Table id="T" cols={cols} rows={rows} />);
    expect(sortButtons(container)).toHaveLength(2);
  });
});

describe("filterOperators", () => {
  test("the search bar offers only the conditions given", () => {
    const { container } = render(
      <Table
        id="T"
        rows={rows}
        cols={[
          { key: "name", type: "string", label: "名前", filterOperators: ["eq", "neq"] },
          { key: "age", type: "number", label: "年齢" },
        ]}
      />
    );
    chooseColumn(container, "名前");
    const names = within(panel()!)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(names).not.toContain("を含む");
    expect(names.length).toBeGreaterThanOrEqual(2);
  });

  test("an empty list keeps the column out of the search bar", () => {
    const { container } = render(
      <Table
        id="T"
        rows={rows}
        cols={[
          { key: "name", type: "string", label: "名前", filterOperators: [] },
          { key: "age", type: "number", label: "年齢" },
        ]}
      />
    );
    fireEvent.click(searchBox(container));
    act(() => {
      jest.runAllTimers();
    });
    expect(shownOptions()).toEqual(["すべての列", "年齢"]);
  });
});
