import { useEffect, useState } from "react";
import { Link, useBlocker, useParams } from "react-router";
import { api, apiBlob } from "../api/client.js";
import ColumnPicker from "../components/export/ColumnPicker.jsx";
import { planFor, validation } from "../components/export/columns.js";
import PreviewTable from "../components/export/PreviewTable.jsx";
import RegionDrawer from "../components/export/RegionDrawer.jsx";
import Icon from "../components/Icon.jsx";
import PageHeading from "../components/PageHeading.jsx";
import { plural, useDocuments } from "../context/documents.js";
import { useConfirm, useToast } from "../context/feedback.js";

const conflict =
  "This document changed in another tab. Reload the latest layout before saving or exporting.";
const errorText = (error) =>
  error.status === 409 && error.errCode !== 301 ? conflict : error.message;

export default function ExportPage() {
  const { id } = useParams();
  const [attempt, setAttempt] = useState(0);
  return <LoadLayout key={id + attempt} id={id} reload={() => setAttempt(attempt + 1)} />;
}

function LoadLayout({ id, reload }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const path = `/api/documents/${id}`;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([api(path, { signal }), api(path + "/columns", { signal })])
      .then(([{ document }, layout]) => {
        if (signal.aborted) return;
        if (document.version !== layout.version) setError(conflict);
        else setData({ doc: document, layout });
      })
      .catch((err) => {
        if (!signal.aborted) setError(errorText(err));
      });
    return () => controller.abort();
  }, [path]);

  return (
    <>
      <PageHeading
        eyebrow="SELECT · ARRANGE · EXPORT"
        title="Build your spreadsheet"
        description={data?.doc.filename ?? (error ? "" : "Finding source columns…")}
      >
        <Link to={`/documents/${id}`} className="button secondary">
          <Icon name="chevron-left" /> Back to review
        </Link>
      </PageHeading>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className="button secondary" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {data && <Builder {...data} path={path} reload={reload} />}
    </>
  );
}

const discard = {
  title: "Discard preview changes?",
  message:
    "Your saved review stays intact. Unsaved headings, column order and cell edits will be discarded.",
  label: "Discard changes",
};

function useLeaveWarning(dirty) {
  const confirm = useConfirm();
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    confirm(discard).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

function Builder({ doc, layout, path, reload }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { update } = useDocuments();
  const [draft, setDraft] = useState({
    version: layout.version,
    columns: layout.preview.columns,
    overrides: layout.overrides,
  });
  const [catalog, setCatalog] = useState(
    () => new Map([...layout.candidates, ...layout.preview.columns].map((c) => [c.id, c])),
  );
  const [preview, setPreview] = useState({ draft, rows: layout.preview.rows });
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(Boolean(doc.export_columns));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { columns, overrides } = draft;
  const invalid = validation(columns);
  const pending = !invalid && preview.draft !== draft;
  useLeaveWarning(dirty);

  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const result = await api(path + "/columns/preview", {
          method: "POST",
          body: planFor(draft),
          signal,
        });
        if (!signal.aborted) setPreview({ draft, rows: result.rows });
      } catch (err) {
        if (!signal.aborted) setError(errorText(err));
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, pending, path]);

  const change = (patch) => {
    setError("");
    setDirty(true);
    setDraft({ ...draft, ...patch });
  };
  const select = (next) => {
    const updated = new Map(catalog);
    for (const column of next) updated.set(column.id, column);
    setCatalog(updated);
    change({ columns: next });
  };
  const edit = (row, id, value) => {
    change({ overrides: { ...overrides, [row]: { ...overrides[row], [id]: value } } });
  };

  const save = async (format) => {
    setSaving(true);
    setError("");
    let version = draft.version;
    try {
      if (dirty || !saved) {
        const plan = planFor(draft);
        const { document } = await api(path + "/columns", { method: "PUT", body: plan });
        update(document);
        if (document.version !== version + 1) {
          setError(conflict);
          return;
        }
        version = document.version;
        // The snapshot already contains normalised values. Built-in edits
        // now belong to the records and must not be re-sent on a later save.
        const regions = plan.columns.filter((c) => c.source === "region");
        const retained = planFor({ ...plan, columns: regions }).overrides;
        const next = { version, columns: document.export_columns, overrides: retained };
        setDraft(next);
        setCatalog(new Map([...catalog, ...next.columns.map((c) => [c.id, c])]));
        setPreview({ draft: next, rows: preview.rows });
        setSaved(true);
        setDirty(false);
        if (!format) toast("Column names, order, and preview edits saved.");
      }
      if (format) {
        const blob = await apiBlob(`${path}/export/${format}?version=${version}`);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = doc.filename.replace(/\.[^.]+$/, "") + ".results." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const disabled = Boolean(invalid || pending || saving || error === conflict);
  const status = saving
    ? "Saving your layout…"
    : pending && !error
      ? "Reading the selected source cells…"
      : dirty
        ? "Unsaved changes"
        : saved
          ? "Layout saved"
          : "Preview your changes before exporting";
  return (
    <div className="column-designer">
      <div className="designer-body" inert={saving}>
        <section className="designer-source">
          <RegionDrawer
            doc={doc}
            columns={columns}
            nextNumber={catalog.size + 1}
            onAdd={(column) => select([...columns, column])}
          />
          <ColumnPicker catalog={[...catalog.values()]} columns={columns} onChange={select} />
        </section>
        <section className="designer-preview">
          <div className="designer-section-heading">
            <div>
              <h3>2. Arrange your preview</h3>
              <p>Edit a heading or cell. Drag a handle, or use the arrows, to move columns.</p>
            </div>
            <span className="preview-count">
              {plural(columns.length, "column")} · {plural(preview.rows.length, "row")}
            </span>
          </div>
          <div className="designer-preview-scroll">
            <PreviewTable
              pending={pending || !!invalid}
              columns={columns}
              rows={preview.rows}
              overrides={overrides}
              onColumns={select}
              onEdit={edit}
            />
          </div>
          <p className="designer-export-note">
            <Icon name="check-circle" /> The Results sheet contains only the selected columns, in
            this order. Source and review notes stay on a separate sheet.
          </p>
          {error && (
            <div className="designer-error" role="alert">
              {error}{" "}
              {error === conflict ? (
                <button
                  className="text-button"
                  onClick={async () => {
                    if (!dirty || (await confirm(discard))) reload();
                  }}
                >
                  Reload layout
                </button>
              ) : (
                pending && (
                  <button className="text-button" onClick={() => change({})}>
                    Retry preview
                  </button>
                )
              )}
            </div>
          )}
        </section>
      </div>
      <footer className="designer-footer">
        <div aria-live="polite">
          <strong>{status}</strong>
          <span className={invalid ? "invalid" : ""}>
            {invalid || "Saving also updates edited rolls and marks in your review."}
          </span>
        </div>
        <div>
          <button
            className="button secondary"
            disabled={disabled || (saved && !dirty)}
            onClick={() => save()}
          >
            Save layout
          </button>
          <button className="button secondary" disabled={disabled} onClick={() => save("csv")}>
            Export CSV
          </button>
          <button className="button primary" disabled={disabled} onClick={() => save("xlsx")}>
            <Icon name="download" /> Export Excel
          </button>
        </div>
      </footer>
    </div>
  );
}
