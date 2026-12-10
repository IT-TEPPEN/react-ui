import { cleanup, fireEvent, render } from "@testing-library/react";
import Table from "../../table/table/base";
import { TTableColumn } from "../../table/table/type";
import { optionsList, searchBox } from "./test-helpers";

type Row = { name: string };
const cols: TTableColumn<Row>[] = [{ key: "name", type: "string", label: "氏名" }];

beforeAll(() => {
  // jsdom does not implement scrollIntoView.
  Element.prototype.scrollIntoView = jest.fn();
});

afterEach(cleanup);

test("the column list has a background of its own, so the see-through tint of the chosen option does not show what lies under it", () => {
  const { container } = render(<Table cols={cols} rows={[{ id: "1", name: "a" }]} />);
  fireEvent.click(searchBox(container));

  const list = optionsList()!;
  expect(list).not.toBeNull();
  expect(list.className).toContain("bg-[color:var(--teppen-table-bg,#ffffff)]");
  // The first option is chosen and tinted with the see-through colour.
  expect((list.children[0] as HTMLElement).className).toContain("--teppen-table-active");
});
