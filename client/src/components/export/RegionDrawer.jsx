import { useEffect, useRef, useState } from "react";
import Icon from "../Icon.jsx";
import { DrawingLayer, Outline } from "../review/PageOverlay.jsx";
import { usePageImage } from "../review/usePageImage.js";
import { color } from "./columns.js";

function NameColumn({ defaultName, onCancel, onAdd }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("input").select();
    return () => dialog.close();
  }, []);
  const submit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get("name").trim();
    if (name) onAdd(name, data.get("kind"), data.has("all"));
  };
  return (
    <dialog ref={ref} aria-labelledby="new-column-title" onCancel={onCancel}>
      <form onSubmit={submit}>
        <button
          type="button"
          className="icon-button dialog-close"
          aria-label="Cancel new column"
          onClick={onCancel}
        >
          <Icon name="close" />
        </button>
        <div className="eyebrow">SOURCE REGION SELECTED</div>
        <h2 id="new-column-title">Name this column</h2>
        <div className="form-fields">
          <label>
            Column heading
            <input
              name="name"
              maxLength={80}
              required
              pattern=".*\S.*"
              defaultValue={defaultName}
            />
          </label>
          <label>
            Cell format
            <select name="kind">
              <option value="number">Number</option>
              <option value="text">Text / identifier</option>
            </select>
          </label>
        </div>
        <label className="checkbox-option">
          <input type="checkbox" name="all" defaultChecked />
          <span>
            Use this column on all pages<small>Each page keeps its own student-row area.</small>
          </span>
        </label>
        <p className="dialog-note">
          Choose Text / identifier for names or IDs with leading zeros.
        </p>
        <div className="dialog-actions end">
          <button className="button primary" type="submit">
            Add to preview
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function RegionDrawer({ doc, columns, nextNumber, onAdd }) {
  const [number, setNumber] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [box, setBox] = useState(null);
  const page = doc.pages.find((p) => p.number === number);
  const image = usePageImage(doc.id, number);
  const active = drawing && columns.length < 32;

  const add = (name, kind, all) => {
    const regions = { [number]: box };
    if (all) {
      for (const other of doc.pages) {
        if (other.number === number) continue;
        regions[other.number] = [
          box[0],
          other.layout?.top ?? box[1],
          box[2],
          other.layout?.bottom ?? box[3],
        ];
      }
    }
    onAdd({ id: "custom-" + crypto.randomUUID(), name, kind, source: "region", regions });
    setBox(null);
  };

  return (
    <>
      <div className="designer-section-heading">
        <h3>1. Select source columns</h3>
        <select
          aria-label="Preview source page"
          value={number}
          onChange={(e) => setNumber(Number(e.target.value))}
        >
          {doc.pages.map((p) => (
            <option key={p.number} value={p.number}>
              Page {p.number} of {doc.pages.length}
            </option>
          ))}
        </select>
      </div>
      <div className="designer-source-tools">
        <button
          className={`button small secondary${active ? " drawing" : ""}`}
          aria-pressed={active}
          disabled={!image.url || columns.length >= 32}
          onClick={() => setDrawing(!drawing)}
        >
          <Icon name="plus" /> {active ? "Cancel drawing" : "Draw a column"}
        </button>
        <button
          className="icon-button"
          aria-label="Fit or zoom source page"
          aria-pressed={zoom}
          onClick={() => setZoom(!zoom)}
        >
          <Icon name="expand" />
        </button>
      </div>
      <p className="designer-hint">
        {active
          ? "Drag around one source column’s student cells. Exclude the header."
          : "Select detected columns below, or draw a new region on the page."}
      </p>
      <div className="designer-viewport">
        {image.url ? (
          <div
            className={`designer-sheet${active ? " drawing" : ""}`}
            style={{ width: zoom ? "100%" : `min(100%, ${(246 * page.width) / page.height}px)` }}
          >
            <img
              src={image.url}
              draggable={false}
              alt={`Source page ${number} for selecting export columns`}
            />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
              {columns.map(
                ({ id, regions }) =>
                  regions[number] && (
                    <Outline key={id} box={regions[number]} color={color(id)} fill={0.06} />
                  ),
              )}
              {box && <Outline box={box} color="#678fba" dashed />}
            </svg>
            {active && (
              <DrawingLayer
                field="export"
                onDraw={({ left, top, right, bottom }) => {
                  setDrawing(false);
                  setBox([left, top, right, bottom]);
                }}
              />
            )}
          </div>
        ) : (
          <p className="designer-loading">{image.error || "Loading page…"}</p>
        )}
      </div>
      {box && (
        <NameColumn
          defaultName={`Column ${nextNumber}`}
          onCancel={() => setBox(null)}
          onAdd={add}
        />
      )}
    </>
  );
}
