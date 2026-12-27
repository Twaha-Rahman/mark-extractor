import { useState } from "react";
import Icon from "../Icon.jsx";
import { color } from "./columns.js";

export default function PreviewTable({ columns, rows, overrides, pending, onColumns, onEdit }) {
  const [focus, setFocus] = useState(null);
  const [drag, setDrag] = useState(null);
  const [target, setTarget] = useState(null);
  const move = (from, to) => {
    if (from === null || from === to) return;
    const next = [...columns];
    next.splice(to, 0, ...next.splice(from, 1));
    onColumns(next);
  };
  const change = (index, patch) =>
    onColumns(columns.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const endDrag = () => {
    setDrag(null);
    setTarget(null);
  };

  if (!columns.length)
    return (
      <div className="designer-empty">
        <span>
          <Icon name="columns" />
        </span>
        <h3>Select a column to begin</h3>
        <p>You can export a single column or combine as many as you need.</p>
      </div>
    );

  return (
    <table id="designerTable" style={{ minWidth: 46 + columns.length * 185 }}>
      <thead>
        <tr>
          <th className="preview-row-number" scope="col">
            #
          </th>
          {columns.map(({ id, name, kind }, i) => (
            <th
              key={id}
              scope="col"
              style={{ "--column-color": color(id) }}
              className={target === i ? "column-drop-target" : ""}
              onDragOver={(event) => {
                if (drag === null) return;
                event.preventDefault();
                setTarget(i);
              }}
              onDrop={(event) => {
                event.preventDefault();
                move(drag, i);
                endDrag();
              }}
            >
              <div className="preview-heading-tools">
                <button
                  className="column-grip"
                  draggable
                  aria-label={`Drag ${name} to reorder`}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", id);
                    event.dataTransfer.effectAllowed = "move";
                    setDrag(i);
                  }}
                  onDragEnd={endDrag}
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    {[5, 10, 15].map((y) => (
                      <g key={y}>
                        <circle cx="7" cy={y} r="1.4" />
                        <circle cx="13" cy={y} r="1.4" />
                      </g>
                    ))}
                  </svg>
                </button>
                <span className="column-position">{i + 1}</span>
                <div>
                  <button
                    className="column-arrow"
                    disabled={!i}
                    aria-label={`Move ${name} left`}
                    onClick={() => move(i, i - 1)}
                  >
                    <Icon name="chevron-left" />
                  </button>
                  <button
                    className="column-arrow"
                    disabled={i === columns.length - 1}
                    aria-label={`Move ${name} right`}
                    onClick={() => move(i, i + 1)}
                  >
                    <Icon name="chevron-right" />
                  </button>
                  <button
                    className="column-arrow"
                    aria-label={`Remove ${name} from export`}
                    onClick={() => onColumns(columns.filter((c) => c.id !== id))}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              </div>
              <input
                className="preview-heading-input"
                value={name}
                maxLength={80}
                aria-label={`Heading for column ${i + 1}`}
                onChange={(e) => change(i, { name: e.target.value })}
              />
              <select
                value={kind}
                aria-label={`Cell format for column ${i + 1}`}
                onChange={(e) => change(i, { kind: e.target.value })}
              >
                <option value="text">Text / identifier</option>
                <option value="number">Number</option>
              </select>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.id}>
            <th className="preview-row-number" scope="row">
              {i + 1}
              <small>p{row.page}</small>
            </th>
            {columns.map(({ id, name }) => {
              const loaded = Object.hasOwn(row.values, id);
              const original = loaded ? row.original[id] : "";
              const editing = focus?.row === row.id && focus?.column === id;
              const edits = overrides[row.id];
              const value =
                (pending || editing) && edits && Object.hasOwn(edits, id)
                  ? edits[id]
                  : loaded
                    ? row.values[id]
                    : "";
              const edited = value !== original;
              const note = `Original: ${original || "(blank)"}`;
              return (
                <td key={id}>
                  <input
                    className={`preview-cell${edited ? " edited" : ""}`}
                    value={value}
                    maxLength={4096}
                    disabled={!loaded}
                    onFocus={() => setFocus({ row: row.id, column: id })}
                    onBlur={() => setFocus(null)}
                    placeholder="—"
                    aria-label={`Row ${i + 1}, ${name}`}
                    title={`Page ${row.page} · ${note}`}
                    onChange={(e) => onEdit(row.id, id, e.target.value)}
                  />
                  {edited && (
                    <small className="preview-original" title={note}>
                      {note}
                    </small>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
