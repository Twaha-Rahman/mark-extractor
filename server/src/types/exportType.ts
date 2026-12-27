import type { ExportColumn, ExportOverrides } from "./documentType.js";

export type ExportPlan = {
  version: number;
  columns: ExportColumn[];
  overrides: ExportOverrides;
};
