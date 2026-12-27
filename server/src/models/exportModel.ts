import type { PoolClient } from "pg";
import type { ExportColumn, ExportOverrides } from "../types/documentType.js";

export const ExportModel = {
  async saveLayout(
    client: PoolClient,
    id: string,
    columns: ExportColumn[],
    overrides: ExportOverrides,
  ): Promise<void> {
    await client.query(
      "UPDATE documents SET export_columns = $2, export_overrides = $3 WHERE id = $1",
      [id, JSON.stringify(columns), JSON.stringify(overrides)],
    );
  },
};
