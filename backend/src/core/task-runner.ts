import { PrismaClient } from "@prisma/client";
import { computeDiff } from "./diff-engine.js";
import type { RunStats, TaskConfig } from "./types.js";
import { normalizeShoplineApiConfig } from "./api-config.js";
import { getAdapter } from "../platforms/adapter.js";

const prisma = new PrismaClient();
const PLATFORM = "SHOPLINE";

export function toTaskConfig(task: {
  sourceCollection: string;
  targetCollection: string;
  topN: number;
  metafieldNamespace: string;
  metafieldKey: string;
  metafieldValue: string;
  apiConfig: string;
}): TaskConfig {
  return {
    sourceCollection: task.sourceCollection,
    targetCollection: task.targetCollection,
    topN: task.topN,
    metafield: {
      namespace: task.metafieldNamespace,
      key: task.metafieldKey,
      value: task.metafieldValue,
    },
    apiConfig: normalizeShoplineApiConfig(task.apiConfig),
  };
}

export async function runTask(taskId: string): Promise<RunStats> {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    throw new Error(`Task not found: ${taskId}`);
  }

  const log = await prisma.executionLog.create({
    data: {
      taskId,
      startTime: new Date(),
      status: "running",
    },
  });

  const stats: RunStats = { setCount: 0, clearCount: 0, errors: [] };

  try {
    const config = toTaskConfig(task);
    const adapter = getAdapter();

    const [sourceTopN, targetAll] = await Promise.all([
      adapter.fetchSourceTopN(config),
      adapter.fetchTargetAll(config),
    ]);

    const { toSet, toClear } = computeDiff(sourceTopN, targetAll);

    for (const product of toSet) {
      try {
        await adapter.setMetafield(config, product, config.metafield);
        stats.setCount++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        stats.errors.push(`SET ${product.id}: ${msg}`);
      }
    }

    for (const product of toClear) {
      try {
        await adapter.clearMetafield(
          config,
          product,
          config.metafield.namespace,
          config.metafield.key
        );
        stats.clearCount++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        stats.errors.push(`CLEAR ${product.id}: ${msg}`);
      }
    }

    const status =
      stats.errors.length === 0
        ? "success"
        : stats.setCount + stats.clearCount > 0
          ? "partial"
          : "failed";

    const message =
      stats.errors.length > 0
        ? stats.errors.slice(0, 20).join("\n")
        : `Set ${stats.setCount}, cleared ${stats.clearCount}`;

    await prisma.executionLog.update({
      where: { id: log.id },
      data: {
        endTime: new Date(),
        setCount: stats.setCount,
        clearCount: stats.clearCount,
        status,
        message,
      },
    });

    await prisma.task.update({
      where: { id: taskId },
      data: {
        lastRunAt: new Date(),
        lastRunStatus: status,
      },
    });

    return stats;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await prisma.executionLog.update({
      where: { id: log.id },
      data: {
        endTime: new Date(),
        status: "failed",
        message: msg,
      },
    });
    await prisma.task.update({
      where: { id: taskId },
      data: { lastRunAt: new Date(), lastRunStatus: "failed" },
    });
    throw err;
  }
}

export { PLATFORM };
