const palette = ["#548763", "#c39a51", "#678fba", "#a584b9", "#4a9b96", "#bd7e70"];

export function color(id) {
  if (id === "roll") return palette[0];
  if (id === "marks") return palette[1];
  return palette[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % palette.length];
}

export function validation(columns) {
  if (!columns.length) return "Select at least one column to export.";
  const names = columns.map((column) => column.name.trim().toLowerCase());
  if (names.includes("")) return "Give every column a heading.";
  if (new Set(names).size !== names.length) return "Give each column a different heading.";
  return "";
}

// Keep temporarily deselected cells in the draft, but never send them.
export function planFor({ version, columns, overrides }) {
  const ids = new Set(columns.map((column) => column.id));
  const selected = {};
  for (const [row, cells] of Object.entries(overrides)) {
    const edits = Object.entries(cells).filter(([id]) => ids.has(id));
    if (edits.length) selected[row] = Object.fromEntries(edits);
  }
  return {
    version,
    columns: columns.map((column) => ({ ...column, name: column.name.trim() })),
    overrides: selected,
  };
}
