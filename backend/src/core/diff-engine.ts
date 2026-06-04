import type { DiffResult, ProductRef } from "./types.js";

function productKey(p: ProductRef): string {
  return p.id;
}

export function computeDiff(
  sourceTopN: ProductRef[],
  targetAll: ProductRef[]
): DiffResult {
  const sourceIds = new Set(sourceTopN.map(productKey));
  const targetIds = new Set(targetAll.map(productKey));

  const toSet = sourceTopN.filter((p) => !targetIds.has(productKey(p)));
  const toClear = targetAll.filter((p) => !sourceIds.has(productKey(p)));

  return { toSet, toClear };
}
