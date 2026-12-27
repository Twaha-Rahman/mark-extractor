import { parse } from "node:path";
import type { Context } from "hono";
import { assertEditable, DocumentModel } from "../models/documentModel.js";
import { ExportModel } from "../models/exportModel.js";
import { RecordModel } from "../models/recordModel.js";
import type { AuthEnv } from "../types/userType.js";
import { applyExportPlan, parsePlan, parseVersion } from "../utils/exportPlan.js";
import { extractorClient, ExtractorError } from "../utils/extractorClient.js";
import { HttpError } from "../utils/httpError.js";
import { csv, xlsx } from "../utils/spreadsheet.js";
import { storage } from "../utils/storage.js";

type ColumnContext = Context<AuthEnv>;

const extract = async <T>(request: Promise<T>): Promise<T> => {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ExtractorError && error.status < 500) {
      throw new HttpError(422, 459, error.message);
    }
    console.error("Spreadsheet extractor request failed:", error);
    throw new HttpError(503, 460, "The extraction service is unavailable. Try again shortly");
  }
};

async function owned(c: ColumnContext, version?: number) {
  const document = await DocumentModel.findOwned(c.req.param("id") ?? "", c.get("user").id);
  if (!document) throw new HttpError(404, 300, "Document not found");
  assertEditable(document, version ?? document.version);
  return document;
}

// A concurrent edit between reads must never mix one version's saved layout
// with another version's pages or rows.
async function snapshot(c: ColumnContext, version?: number) {
  const document = await owned(c, version);
  const [pages, records] = await Promise.all([
    DocumentModel.getPageData(document.id),
    DocumentModel.getRecords(document.id),
  ]);
  await owned(c, document.version);
  return {
    document,
    table: {
      pages,
      records,
      columns: document.export_columns,
      overrides: document.export_overrides,
    },
  };
}

export const getColumns = async (c: ColumnContext) => {
  const { document, table } = await snapshot(c);
  const { pages, records, overrides } = table;
  const images = await Promise.all(
    pages.map(async ({ number }) => {
      try {
        return { number, data: await storage.readPage(document.id, number) };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        throw new HttpError(404, 313, "The stored file is missing");
      }
    }),
  );
  const [candidates, preview] = await Promise.all([
    extract(
      extractorClient.discoverColumns({ pages, records, export_columns: table.columns }, images),
    ),
    extract(extractorClient.buildTable(table)),
  ]);
  return c.json({ version: document.version, candidates, overrides, preview });
};

async function readPlan(c: ColumnContext) {
  const body: unknown = await c.req.json().catch(() => null);
  const { document, table } = await snapshot(c);
  const plan = parsePlan(body, new Set(table.pages.map(({ number }) => String(number))));
  assertEditable(document, plan.version);
  const applied = applyExportPlan(table.records, plan);
  const { max_mark, absent_codes, allow_fractions } = document;
  const records = await extract(
    extractorClient.validate({
      records: applied.records,
      max_mark,
      absent_codes,
      allow_fractions,
    }),
  );
  return { document, table: { ...applied, pages: table.pages, records } };
}

export const previewColumns = async (c: ColumnContext) => {
  const { table } = await readPlan(c);
  return c.json(await extract(extractorClient.buildTable(table)));
};

export const saveColumns = async (c: ColumnContext) => {
  const { document, table } = await readPlan(c);
  // Direct PUT clients may skip preview. Reject any layout that the
  // extractor cannot render (including Unicode-equivalent headings).
  await extract(extractorClient.buildTable(table));
  const { id, user_id, version } = document;
  const saved = await DocumentModel.mutate(id, user_id, version, async (client) => {
    await ExportModel.saveLayout(client, id, table.columns, table.overrides);
    await RecordModel.replaceAll(client, id, table.records);
  });
  return c.json({ document: saved });
};

export const download = async (c: ColumnContext) => {
  const format = c.req.param("format");
  if (format !== "xlsx" && format !== "csv") {
    throw new HttpError(400, 461, "Choose xlsx or csv");
  }
  const version = parseVersion(Number(c.req.query("version")));
  const { document, table } = await snapshot(c, version);
  const result = await extract(extractorClient.buildTable(table));
  const filename = parse(document.filename).name + ".results." + format;
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (s) => "%" + s.charCodeAt(0).toString(16).toUpperCase(),
  );
  const excel = format === "xlsx";
  const body = excel ? new Uint8Array(await xlsx(result, document)) : csv(result);
  await owned(c, version);
  return c.body(body, 200, {
    "Cache-Control": "private, no-store",
    "Content-Type": excel
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename*=UTF-8''${encoded}`,
  });
};
