import { cleanup, render } from "@testing-library/react";
import Table from "./base";
import { ServerSideTable } from "../server-side";
import { TTableColumn } from "./type";
import {
  addCondition,
  searchBox,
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
const twoFilters = [
  { key: "name", operator: "like", value: "a" } as const,
  { key: "age", operator: "gte", value: 30 } as const,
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

const modeSwitch = (container: HTMLElement) =>
  container.querySelector('[data-teppen-part="match-mode"]');
const shownIds = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('tbody tr[data-teppen-part="row"]')).map((tr) =>
    tr.getAttribute("data-testid")
  );

describe("filterModes", () => {
  test('["and"]: no switch, and conditions are combined with AND', () => {
    const { container } = render(
      <Table
        id="T"
        cols={cols}
        rows={rows}
        filterModes={["and"]}
        initialCondition={{ filters: [...twoFilters], filterMode: "or" }}
      />
    );
    expect(modeSwitch(container)).toBeNull();
    // name has "a" AND age >= 30: only Taro (OR would also show Hanako).
    expect(shownIds(container)).toEqual(["1"]);
  });

  test('["or"]: no switch, and conditions are combined with OR', () => {
    const { container } = render(
      <Table
        id="T"
        cols={cols}
        rows={rows}
        filterModes={["or"]}
        initialCondition={{ filters: [...twoFilters] }}
      />
    );
    expect(modeSwitch(container)).toBeNull();
    expect(shownIds(container)).toEqual(["1", "3"]);
  });

  test("without it, the switch is shown with two conditions, as before", () => {
    const { container } = render(
      <Table id="T" cols={cols} rows={rows} initialCondition={{ filters: [...twoFilters] }} />
    );
    expect(modeSwitch(container)).not.toBeNull();
  });

  test("ServerSideTable: no switch, and the query says and", () => {
    const onQueryChange = jest.fn();
    const { container } = render(
      <ServerSideTable
        id="S"
        rows={rows}
        onQueryChange={onQueryChange}
        filterModes={["and"]}
        cols={[
          { key: "name", type: "string", label: "名前", filterOperators: ["like"] },
          { key: "age", type: "number", label: "年齢", filterOperators: ["gte"] },
        ]}
      />
    );
    addCondition(container, "名前", { value: "a" });
    addCondition(container, "年齢", { value: "30" });
    expect(modeSwitch(container)).toBeNull();
    const last = onQueryChange.mock.calls[onQueryChange.mock.calls.length - 1][0];
    expect(last.filters).toHaveLength(2);
    expect(last.filterMode).toBe("and");
  });
});

describe("the search bar's hint", () => {
  test("Table (words can be searched for): as before", () => {
    const { container } = render(<Table id="T" cols={cols} rows={rows} />);
    expect(searchBox(container).placeholder).toBe("言葉で探す、または列を選ぶ");
  });

  test("ServerSideTable without keywordSearch: choose a column", () => {
    const { container } = render(
      <ServerSideTable
        id="S"
        rows={rows}
        onQueryChange={() => {}}
        cols={[{ key: "name", type: "string", label: "名前", filterOperators: ["eq"] }]}
      />
    );
    expect(searchBox(container).placeholder).toBe("列を選んで絞り込む");
  });

  test("ServerSideTable with keywordSearch: as Table", () => {
    const { container } = render(
      <ServerSideTable
        id="S"
        rows={rows}
        keywordSearch
        onQueryChange={() => {}}
        cols={[{ key: "name", type: "string", label: "名前" }]}
      />
    );
    expect(searchBox(container).placeholder).toBe("言葉で探す、または列を選ぶ");
  });

  test("English", () => {
    const { container } = render(
      <ServerSideTable
        id="S"
        rows={rows}
        locale="en"
        onQueryChange={() => {}}
        cols={[{ key: "name", type: "string", label: "Name", filterOperators: ["eq"] }]}
      />
    );
    expect(searchBox(container).placeholder).toBe("Choose a column to filter by");
  });
});
