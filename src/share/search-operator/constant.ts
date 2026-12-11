export const NONE = "none";
export const SINGLE_STRING = "single string";
export const SINGLE_NUMBER = "single number";
export const SINGLE_DATE = "single date";
export const SINGLE_DATETIME = "single datetime";
export const RANGE_STRING = "range string";
export const RANGE_NUMBER = "range number";
export const RANGE_DATE = "range date";
export const SELECT = "select";
export const MULTI_SELECT = "multi select";

export const DEFAULT_SEARCH_OPERATOR = [
  // Text columns start with "contains": what people expect when they type a
  // word (an exact match finds nothing for part of a word).
  {
    key: "string:like",
    label: "like",
    type: "string",
    inputType: SINGLE_STRING,
  },
  {
    key: "string:not_like",
    label: "not like",
    type: "string",
    inputType: SINGLE_STRING,
  },
  {
    key: "string:eq",
    label: "=",
    type: "string",
    inputType: SINGLE_STRING,
  },
  {
    key: "string:neq",
    label: "≠",
    type: "string",
    inputType: SINGLE_STRING,
  },
  // { key: "string:in", label: "in", type: "string" },
  // { key: "string:not_in", label: "not in", type: "string" },
  {
    key: "string:is_null",
    label: "is empty",
    type: "string",
    inputType: NONE,
  },
  {
    key: "string:is_not_null",
    label: "is not empty",
    type: "string",
    inputType: NONE,
  },
  {
    key: "number:eq",
    label: "=",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "number:neq",
    label: "≠",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "number:gt",
    label: ">",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "number:lt",
    label: "<",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "number:gte",
    label: "≧",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "number:lte",
    label: "≦",
    type: "number",
    inputType: SINGLE_NUMBER,
  },
  {
    key: "select:eq",
    label: "=",
    type: "select",
    inputType: SELECT,
  },
  {
    key: "select:neq",
    label: "≠",
    type: "select",
    inputType: SELECT,
  },
  {
    key: "select:in",
    label: "in",
    type: "select",
    inputType: MULTI_SELECT,
  },
  {
    key: "select:not_in",
    label: "not in",
    type: "select",
    inputType: MULTI_SELECT,
  },
  {
    key: "select:is_null",
    label: "is empty",
    type: "select",
    inputType: NONE,
  },
  {
    key: "select:is_not_null",
    label: "is not empty",
    type: "select",
    inputType: NONE,
  },
  { key: "date:eq", label: "=", type: "date", inputType: SINGLE_DATE },
  { key: "date:neq", label: "≠", type: "date", inputType: SINGLE_DATE },
  { key: "date:gt", label: ">", type: "date", inputType: SINGLE_DATE },
  { key: "date:lt", label: "<", type: "date", inputType: SINGLE_DATE },
  { key: "date:gte", label: "≧", type: "date", inputType: SINGLE_DATE },
  { key: "date:lte", label: "≦", type: "date", inputType: SINGLE_DATE },
  { key: "date:is_null", label: "is null", type: "date", inputType: NONE },
  {
    key: "date:is_not_null",
    label: "is not null",
    type: "date",
    inputType: NONE,
  },
  {
    key: "datetime:gt",
    label: ">",
    type: "datetime",
    inputType: SINGLE_DATETIME,
  },
  {
    key: "datetime:lt",
    label: "<",
    type: "datetime",
    inputType: SINGLE_DATETIME,
  },
  {
    key: "datetime:gte",
    label: "≧",
    type: "datetime",
    inputType: SINGLE_DATETIME,
  },
  {
    key: "datetime:lte",
    label: "≦",
    type: "datetime",
    inputType: SINGLE_DATETIME,
  },
  {
    key: "datetime:is_null",
    label: "is empty",
    type: "datetime",
    inputType: NONE,
  },
  {
    key: "datetime:is_not_null",
    label: "is not empty",
    type: "datetime",
    inputType: NONE,
  },
] as const;

/** Target key of the condition that searches every column. */
export const KEYWORD_TARGET_KEY = "*";

export type T_DEFAULT_SEARCH_OPERATOR =
  (typeof DEFAULT_SEARCH_OPERATOR)[number];

export type T_SEARCH_INPUT_TYPE = T_DEFAULT_SEARCH_OPERATOR["inputType"];

/**
 * Operators that can be used for a target: those of its type, limited to
 * target.operators when given. The all-columns keyword target only
 * supports like / not like.
 */
export function usableOperatorsFor(target: {
  key: string;
  type: T_DEFAULT_SEARCH_OPERATOR["type"];
  /** Only these operators (by name, e.g. "eq"), when given. */
  operators?: readonly string[];
}): T_DEFAULT_SEARCH_OPERATOR[] {
  return DEFAULT_SEARCH_OPERATOR.filter(
    (o) =>
      o.type === target.type &&
      (!target.operators || target.operators.includes(o.key.split(":")[1])) &&
      (target.key !== KEYWORD_TARGET_KEY ||
        o.key === "string:like" ||
        o.key === "string:not_like")
  );
}
