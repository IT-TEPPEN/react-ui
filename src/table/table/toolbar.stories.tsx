import type { Meta, StoryObj } from "@storybook/react-vite";
import Table from "./base";
import { TTableColumn } from "./type";

type Row = { name: string; dept: string; admin: string };

const cols: TTableColumn<Row>[] = [
  { key: "name", type: "string", label: "氏名" },
  {
    key: "dept",
    type: "select",
    label: "所属",
    editable: true,
    onCellBlur: (_key, _value, _row, completeEditing) => completeEditing(),
    options: [
      { value: "s", label: "営業部" },
      { value: "d", label: "開発部" },
    ],
    cellAriaLabel: (row) => `${row.name}さんの所属`,
  },
  {
    key: "admin",
    type: "string",
    label: "管理者",
    renderHeader: () => (
      <>
        管理者
        <span title="ユーザーとグループを管理できます" style={{ cursor: "help" }}>
          ⓘ
        </span>
      </>
    ),
  },
];
const rows = Array.from({ length: 60 }, (_, i) => ({
  id: String(i + 1),
  name: `社員 ${i + 1}`,
  dept: i % 2 ? "d" : "s",
  admin: i % 5 ? "" : "はい",
}));

const meta = {
  title: "Table/Toolbar",
  component: Table,
  parameters: { layout: "padded" },
  // onConditionChange is called while rendering, which Storybook's implicit
  // actions do not allow.
  args: { onConditionChange: () => {} },
} as Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

const tabs = (
  <div style={{ display: "flex", gap: 4 }}>
    <button type="button" style={{ fontWeight: "bold" }}>
      有効
    </button>
    <button type="button">停止中</button>
  </div>
);

// Tabs and an "add" button in the band with the search bar; a header with an
// icon; the pencil on the editable column.
export const Default: Story = {
  args: {
    cols: cols as never,
    rows: rows as never,
    initialCondition: { pagination: { rowCountPerPage: 10 } },
    toolbarStart: tabs,
    toolbarEnd: <button type="button">ユーザーを追加</button>,
    editableHint: { cell: true },
  },
};

// A small table: no search bar and no page navigation.
export const Small: Story = {
  args: {
    cols: cols as never,
    rows: rows.slice(0, 3) as never,
    searchBar: false,
    pagination: false,
  },
};
