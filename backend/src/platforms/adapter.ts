import type { PlatformAdapter } from "../core/types.js";
import { shoplineAdapter } from "./shopline.js";

export function getAdapter(): PlatformAdapter {
  return shoplineAdapter;
}
