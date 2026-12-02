import packageManifest from "../package.json";
import semanticManifest from "../public-subpaths.json";

import { buildUiAxCatalog, type UiAxCatalog } from "./ax-contract";

const uiAxCatalog = buildUiAxCatalog(packageManifest, semanticManifest);

export function getUiAxCatalog(): UiAxCatalog {
  return uiAxCatalog;
}

export type {
  UiAxCatalog,
  UiAxCatalogEntry,
  UiPublicSubpathCategory,
  UiPublicSubpathRouting,
} from "./ax-contract";
