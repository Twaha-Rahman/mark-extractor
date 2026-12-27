import Icon from "../Icon.jsx";
import { color } from "./columns.js";

export default function ColumnPicker({ catalog, columns, onChange }) {
  const selected = new Set(columns.map((column) => column.id));
  const available = catalog.filter((column) => !selected.has(column.id));

  return (
    <>
      <div className="column-list-heading">
        <span>DETECTED & CUSTOM COLUMNS</span>
        <button
          className="text-button"
          disabled={!available.length || columns.length >= 32}
          onClick={() => onChange([...columns, ...available].slice(0, 32))}
        >
          Select all
        </button>
      </div>
      <div className="available-columns">
        {catalog.map((column) => {
          const checked = selected.has(column.id);
          return (
            <label className="column-option" key={column.id}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && columns.length >= 32}
                onChange={() =>
                  onChange(
                    checked ? columns.filter((c) => c.id !== column.id) : [...columns, column],
                  )
                }
              />
              <span className="column-color" style={{ background: color(column.id) }} />
              <span>
                <strong>{column.name}</strong>
                <small>
                  {column.kind === "number" ? "Number" : "Text / identifier"}
                  {column.id.startsWith("custom-") && " · Custom region"}
                </small>
              </span>
            </label>
          );
        })}
      </div>
      <button
        className="text-button"
        id="resetExportColumns"
        onClick={() => onChange(["roll", "marks"].map((id) => catalog.find((c) => c.id === id)))}
      >
        <Icon name="reset" /> Start with Roll + Marks
      </button>
    </>
  );
}
