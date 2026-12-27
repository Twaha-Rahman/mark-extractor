import { Hono } from "hono";
import {
  download,
  getColumns,
  previewColumns,
  saveColumns,
} from "../controllers/columnController.js";
import type { AuthEnv } from "../types/userType.js";

// Spreadsheet columns and exports (Part 4).
// Mounted at /api/documents, behind documentsLimiter and authMiddleware.
const columnRoutes = new Hono<AuthEnv>();

columnRoutes.get("/:id/columns", getColumns);
columnRoutes.post("/:id/columns/preview", previewColumns);
columnRoutes.put("/:id/columns", saveColumns);
columnRoutes.get("/:id/export/:format", download);

export default columnRoutes;
