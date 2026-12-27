import ExcelJS from "exceljs";
import type { DocumentRow } from "../types/documentType.js";
import type { TableResult } from "../types/extractorType.js";

const csvCell = (value: string): string => {
  const text = /^[=+@\t\r-]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
};

export function csv({ columns, rows }: TableResult): string {
  const lines = [columns.map(({ name }) => csvCell(name)).join(",")];
  for (const row of rows) {
    lines.push(columns.map(({ id }) => csvCell(row.values[id])).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

// ExcelJS treats plain strings as literals, including strings starting with '='.
// Only convert decimal numbers, keeping absent codes and fractions as entered.
function numericCell(value: string) {
  const text = value
    .trim()
    .replaceAll("−", "-")
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
  const number = Number(text);
  return /^-?\d+(\.\d+)?$/.test(text) && Number.isFinite(number) ? number : value;
}

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF225C4B" } };
}

export async function xlsx(
  { columns, rows }: TableResult,
  { filename, warnings }: Pick<DocumentRow, "filename" | "warnings">,
) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Results", { views: [{ state: "frozen", ySplit: 1 }] });
  const names = columns.map(({ name }) => name);
  styleHeader(sheet.addRow(names));
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: rows.length + 1, column: columns.length },
  };
  columns.forEach(({ name, id, kind }, index) => {
    const column = sheet.getColumn(index + 1);
    const width = rows.reduce((n, row) => Math.max(n, row.values[id].length), name.length);
    column.width = Math.min(50, Math.max(10, width)) + 3;
    if (kind === "text") column.numFmt = "@";
  });

  const audit = book.addWorksheet("Source and review");
  audit.addRow(["Source", filename]);
  audit.addRow(["Export columns", names.join(" | ")]);
  for (const warning of warnings) audit.addRow(["Extraction warning", warning]);
  styleHeader(
    audit.addRow([
      "Page",
      "Status",
      "Issues",
      "Method",
      ...names,
      ...names.map((name) => "Original: " + name),
    ]),
  );
  for (const column of audit.columns) column.width = 24;
  for (const row of rows) {
    const values = columns.map(({ id }) => row.values[id]);
    sheet.addRow(
      values.map((value, i) =>
        !value ? null : columns[i].kind === "number" ? numericCell(value) : value,
      ),
    );
    audit.addRow([
      row.page,
      row.status,
      row.issues.join("; "),
      row.method,
      ...values,
      ...columns.map(({ id }) => row.original[id]),
    ]);
  }
  return book.xlsx.writeBuffer();
}
