import { cleanup, fireEvent, render, within } from "@testing-library/react";
import Table from "./base";
import { ServerSideTable } from "../server-side";
import { TTableColumn } from "./type";
import {
  addCondition,
  applyPanel,
  chooseColumn,
  conditionTexts,
  panel,
} from "../../search-bar/condition-search-bar/test-helpers";

type Row = { name: string; result: string };
const options = [
  { value: "success", label: "成功" },
  { value: "failure", label: "失敗" },
];
const rows = [
  { id: "1", name: "a", result: "success" },
  { id: "2", name: "b", result: "failure" },
  { id: "3", name: "c", result: "success" },
];
const colsWith = (filterOperators?: ("eq" | "neq" | "in" | "not_in")[]) =>
  [
    { key: "name", type: "string", label: "名前" },
    { key: "result", type: "select", label: "結果", options, filterOperators },
  ] as TTableColumn<Row>[];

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
  Array.from(
    container.querySelectorAll('tbody tr[data-teppen-part="row"]')
  ).map((tr) => tr.getAttribute("data-testid"));

describe('select column with filterOperators: ["eq"]', () => {
  test("the panel opens with one choice (radio buttons)", () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["eq"])} rows={rows} />
    );
    chooseColumn(container, "結果");
    expect(panel()).not.toBeNull();
    expect(within(panel()!).getAllByRole("radio")).toHaveLength(2);
    expect(within(panel()!).queryAllByRole("checkbox")).toHaveLength(0);
  });

  test("choosing one value filters the rows", () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["eq"])} rows={rows} />
    );
    addCondition(container, "結果", { checks: ["失敗"] });
    expect(conditionTexts(container)).toEqual(["結果 が 失敗"]);
    expect(shownIds(container)).toEqual(["2"]);
  });

  test("a second choice replaces the first", () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["eq"])} rows={rows} />
    );
    addCondition(container, "結果", { checks: ["失敗", "成功"] });
    expect(conditionTexts(container)).toEqual(["結果 が 成功"]);
  });

  test("applying without a choice asks for one", () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["eq"])} rows={rows} />
    );
    chooseColumn(container, "結果");
    applyPanel();
    expect(within(panel()!).getByRole("alert").textContent).toBe(
      "1つ選んでください"
    );
  });

  test("ServerSideTable gets select:eq with the one value", () => {
    const onQueryChange = jest.fn();
    const { container } = render(
      <ServerSideTable
        id="S"
        rows={rows}
        onQueryChange={onQueryChange}
        cols={[
          { key: "name", type: "string", label: "名前" },
          {
            key: "result",
            type: "select",
            label: "結果",
            options,
            filterOperators: ["eq"],
          },
        ]}
      />
    );
    addCondition(container, "結果", { checks: ["失敗"] });
    const last =
      onQueryChange.mock.calls[onQueryChange.mock.calls.length - 1][0];
    expect(last.filters).toEqual([
      { key: "result", operator: "eq", value: "failure" },
    ]);
  });
});

describe("select columns otherwise are as before", () => {
  test("without filterOperators: checkboxes (in)", () => {
    const { container } = render(
      <Table id="T" cols={colsWith()} rows={rows} />
    );
    chooseColumn(container, "結果");
    expect(within(panel()!).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(panel()!).queryAllByRole("radio")).toHaveLength(0);
  });

  test('["eq", "in"]: in is used, eq is not offered', () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["eq", "in"])} rows={rows} />
    );
    chooseColumn(container, "結果");
    expect(within(panel()!).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(panel()!).queryAllByRole("radio")).toHaveLength(0);
  });

  test('["neq"]: one choice, rows other than it', () => {
    const { container } = render(
      <Table id="T" cols={colsWith(["neq"])} rows={rows} />
    );
    addCondition(container, "結果", { checks: ["成功"] });
    expect(conditionTexts(container)).toEqual(["結果 が 成功 以外"]);
    expect(shownIds(container)).toEqual(["2"]);
  });
});

test("a condition with one choice opens again with it chosen", () => {
  const { container } = render(
    <Table id="T" cols={colsWith(["eq"])} rows={rows} />
  );
  addCondition(container, "結果", { checks: ["失敗"] });
  fireEvent.click(
    container.querySelector('[data-teppen-part="condition"] > span')!
  );
  jest.runAllTimers();
  const radios = within(panel()!).getAllByRole("radio") as HTMLInputElement[];
  expect(radios.map((r) => r.checked)).toEqual([false, true]);
});
