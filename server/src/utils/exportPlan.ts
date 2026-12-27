import type { Box, ExportColumn, ExportOverrides, MarkRecord } from "../types/documentType.js";
import type { ExportPlan } from "../types/exportType.js";
import { HttpError } from "./httpError.js";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validText = (value: unknown, limit: number): value is string =>
  typeof value === "string" &&
  value.isWellFormed() &&
  !value.includes("\0") &&
  [...value].length <= limit;

export const parseVersion = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new HttpError(400, 450, "Send the current document version");
  }
  return value;
};

const validBox = (box: unknown): box is Box =>
  Array.isArray(box) &&
  box.length === 4 &&
  box.every((n) => typeof n === "number" && n >= 0 && n <= 1) &&
  box[0] < box[2] &&
  box[1] < box[3];

const parseColumn = (input: unknown, pages: Set<string>): ExportColumn => {
  if (
    !isObject(input) ||
    Object.keys(input).some((key) => !["id", "name", "kind", "source", "regions"].includes(key))
  )
    throw new HttpError(400, 452, "Invalid column fields");

  const { id, name, kind = "text", source = "region", regions = {} } = input;
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
    throw new HttpError(400, 452, "Invalid column ID");
  }
  if (!validText(name, 80) || !name.trim()) {
    throw new HttpError(400, 453, "Give every column a heading of up to 80 characters");
  }
  if (
    (kind !== "text" && kind !== "number") ||
    (source !== "roll" && source !== "mark" && source !== "region")
  ) {
    throw new HttpError(400, 454, "Invalid column type or source");
  }
  if (
    !isObject(regions) ||
    Object.keys(regions).length > 50 ||
    (source === "region" && !Object.keys(regions).length)
  ) {
    throw new HttpError(400, 455, "Select source regions on up to 50 pages");
  }
  const boxes: Record<string, Box> = {};
  for (const [page, box] of Object.entries(regions)) {
    if (!pages.has(page) || !validBox(box)) {
      throw new HttpError(400, 455, "Column regions must be inside an existing page");
    }
    boxes[page] = box;
  }
  return { id, name: name.trim(), kind, source, regions: boxes };
};

export function parsePlan(body: unknown, pages: Set<string>): ExportPlan {
  if (
    !isObject(body) ||
    Object.keys(body).some((key) => !["version", "columns", "overrides"].includes(key))
  )
    throw new HttpError(400, 451, "Send a JSON export plan");

  const version = parseVersion(body.version);
  const { columns: choices, overrides = {} } = body;
  if (!Array.isArray(choices) || choices.length < 1 || choices.length > 32) {
    throw new HttpError(400, 451, "Select between 1 and 32 columns");
  }
  const columns = choices.map((choice) => parseColumn(choice, pages));
  const ids = new Set(columns.map((column) => column.id));
  const names = new Set(columns.map((column) => column.name.toLowerCase()));
  const builtins = columns.filter((c) => c.source !== "region").map((c) => c.source);
  if (
    ids.size !== columns.length ||
    names.size !== columns.length ||
    new Set(builtins).size !== builtins.length
  ) {
    throw new HttpError(
      400,
      456,
      "Use unique IDs and headings and select each built-in column once",
    );
  }
  if (!isObject(overrides)) throw new HttpError(400, 457, "Invalid cell edits");
  const edits: ExportOverrides = Object.create(null);
  for (const [row, cells] of Object.entries(overrides)) {
    if (!isObject(cells)) throw new HttpError(400, 457, "Invalid row edits");
    edits[row] = Object.create(null);
    for (const [id, value] of Object.entries(cells)) {
      if (!ids.has(id) || !validText(value, 4096)) {
        throw new HttpError(
          400,
          457,
          "Edits must be text of up to 4096 characters for a selected column",
        );
      }
      edits[row][id] = value;
    }
  }
  return { version, columns, overrides: edits };
}

// Keep region edits separate. The extractor normalises and validates the new
// readings together, since changing a roll can affect more than one row.
export function applyExportPlan(records: MarkRecord[], plan: ExportPlan) {
  const rows = records.map((row) => ({ ...row }));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const overrides: ExportOverrides = Object.create(null);
  for (const [rowId, edits] of Object.entries(plan.overrides)) {
    const row = byId.get(rowId);
    if (!row) throw new HttpError(400, 458, "This row no longer exists. Reload the preview");
    for (const { id, source } of plan.columns) {
      if (!Object.hasOwn(edits, id)) continue;
      const value = edits[id].trim();
      if (source === "region") {
        (overrides[rowId] ??= Object.create(null))[id] = value;
      } else if (row[source] !== value) {
        row[source] = value;
        row.reviewed = true;
      }
    }
  }
  return { records: rows, columns: plan.columns, overrides };
}
