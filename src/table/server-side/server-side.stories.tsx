import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import ServerSideTable from "./table";
import type { TServerSideColumn, TServerSideQuery } from "./type";
import type { DataObject, TFilter } from "../table/type";

type Event = { at: Date; actor: string; action: string; ip: string };

const ACTORS = ["山田 太郎", "鈴木 花子", "佐藤 健"];
const ACTIONS = ["user.login", "user.update", "token.revoke"];
const ALL: DataObject<Event>[] = Array.from({ length: 200 }, (_, i) => ({
  id: `ev${i}`,
  at: new Date(2026, 11, 9, 18, 0 - i * 7),
  actor: ACTORS[i % ACTORS.length],
  action: ACTIONS[i % ACTIONS.length],
  ip: `10.0.${i % 4}.${20 + (i % 50)}`,
}));

const matches = (e: DataObject<Event>, f: TFilter) =>
  f.key === "*"
    ? [e.actor, e.action, e.ip].join(" ").includes(String(f.value))
    : f.key === "actor"
      ? e.actor === f.value
      : f.key === "action"
        ? (f.value as string[]).includes(e.action)
        : true;

/** A pretend API: filters, sorts by time and returns 20 rows after cursor. */
function fetchPage(q: TServerSideQuery, cursor: number) {
  const hit = ALL.filter((e) =>
    q.filterMode === "or" && q.filters.length > 0
      ? q.filters.some((f) => matches(e, f))
      : q.filters.every((f) => matches(e, f))
  );
  const sorted = q.sorts[0]?.asc ? [...hit].reverse() : hit;
  const items = sorted.slice(cursor, cursor + 20);
  const next = cursor + 20 < sorted.length ? cursor + 20 : null;
  return new Promise<{ items: DataObject<Event>[]; next: number | null }>(
    (resolve) => setTimeout(() => resolve({ items, next }), 400)
  );
}

const cols: TServerSideColumn<Event>[] = [
  {
    key: "at",
    type: "datetime",
    label: "日時",
    sortable: true,
    render: (d) => d.toLocaleString("ja-JP"),
  },
  { key: "actor", type: "string", label: "誰が", filterOperators: ["eq"] },
  {
    key: "action",
    type: "select",
    label: "操作",
    options: ACTIONS.map((a) => ({ value: a, label: a })),
    filterOperators: ["in"],
  },
  { key: "ip", type: "string", label: "IP アドレス" },
];

function AuditLog(props: { keywordSearch: boolean }) {
  const [rows, setRows] = useState<DataObject<Event>[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const query = useRef<TServerSideQuery | null>(null);

  return (
    <ServerSideTable<Event>
      rows={rows}
      cols={cols}
      maxHeight="480px"
      keywordSearch={props.keywordSearch}
      initialCondition={{ sorts: [{ key: "at", asc: false }] }}
      loading={loading}
      loadingMore={loadingMore}
      hasMore={cursor !== null}
      onQueryChange={async (q) => {
        query.current = q;
        setLoading(true);
        setLoadingMore(false);
        const page = await fetchPage(q, 0);
        if (query.current !== q) return; // an older query
        setRows(page.items);
        setCursor(page.next);
        setLoading(false);
      }}
      onLoadMore={async () => {
        const q = query.current!;
        setLoadingMore(true);
        const page = await fetchPage(q, cursor ?? 0);
        if (query.current !== q) return;
        setRows((loaded) => [...loaded, ...page.items]);
        setCursor(page.next);
        setLoadingMore(false);
      }}
    />
  );
}

const meta = {
  title: "Table/ServerSideTable",
  component: AuditLog,
  args: { keywordSearch: true },
} satisfies Meta<typeof AuditLog>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 200 events on a pretend server, 20 at a time, newest first. */
export const Default: Story = {};

/** Without the all-columns search: only 誰が and 操作 can be searched. */
export const WithoutKeywordSearch: Story = { args: { keywordSearch: false } };
