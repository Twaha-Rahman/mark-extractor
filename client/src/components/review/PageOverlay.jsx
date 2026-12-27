import { useState } from "react";

const COLORS = { roll: "#548763", mark: "#c39a51", row: "#6396bc", export: "#678fba" };

// `box` is [left, top, right, bottom] as fractions of the page.
export function Outline({ box: [left, top, right, bottom], color, fill = 0.02, dashed }) {
  return (
    <rect
      x={left * 1000}
      y={top * 1000}
      width={(right - left) * 1000}
      height={(bottom - top) * 1000}
      fill={color}
      fillOpacity={fill}
      stroke={color}
      strokeWidth="1.6"
      strokeDasharray={dashed ? "5 4" : undefined}
      vectorEffect="non-scaling-stroke"
    />
  );
}

const clamp = (value) => Math.max(0, Math.min(1, value));

const pointOf = (event) => {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: clamp((event.clientX - bounds.left) / bounds.width),
    y: clamp((event.clientY - bounds.top) / bounds.height),
  };
};

const regionOf = ({ start, end }) => ({
  left: Math.min(start.x, end.x),
  top: Math.min(start.y, end.y),
  right: Math.max(start.x, end.x),
  bottom: Math.max(start.y, end.y),
});

const svgProps = { viewBox: "0 0 1000 1000", preserveAspectRatio: "none" };

// The roll and marks columns and the selected row, on top of the page image.
export function PageOverlay({ layout, row, onPick }) {
  const { roll, mark, top, bottom } = layout ?? {};
  return (
    <svg
      {...svgProps}
      aria-label="Column selection and selected row"
      onClick={(event) => onPick(pointOf(event))}
    >
      {layout && (
        <>
          <Outline box={[roll[0], top, roll[1], bottom]} color={COLORS.roll} />
          <Outline box={[mark[0], top, mark[1], bottom]} color={COLORS.mark} />
        </>
      )}
      {row && <Outline box={row.box} color={COLORS.row} fill={0.06} />}
    </svg>
  );
}

// Mounted only while a column is being drawn, so cancelling drops the drag.
export function DrawingLayer({ field, onDraw }) {
  const [drag, setDrag] = useState(null);

  const finish = (event) => {
    if (!drag) return;
    const region = regionOf({ start: drag.start, end: pointOf(event) });
    setDrag(null);
    // A click or a tiny drag is not a column.
    if (region.right - region.left < 0.008 || region.bottom - region.top < 0.01) return;
    onDraw(region);
  };

  const region = drag && regionOf(drag);
  return (
    <svg
      {...svgProps}
      aria-label={field === "export" ? "Draw a source column" : `Draw the ${field === "roll" ? "roll" : "marks"} column`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const point = pointOf(event);
        setDrag({ start: point, end: point });
      }}
      onPointerMove={(event) => {
        if (drag) setDrag({ start: drag.start, end: pointOf(event) });
      }}
      onPointerUp={finish}
      onPointerCancel={() => setDrag(null)}
    >
      {region && (
        <Outline
          box={[region.left, region.top, region.right, region.bottom]}
          color={COLORS[field]}
          fill={0.12}
          dashed
        />
      )}
    </svg>
  );
}
