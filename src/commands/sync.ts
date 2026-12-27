import { FlomoRequestError } from "../core/errors.js";
import { readNoteCache, writeNoteCache } from "../cache/noteCache.js";
import { formatSyncResult } from "../formatters/human.js";
import { formatJson } from "../formatters/json.js";
import type { CommandContext, CommandResult } from "./types.js";
import { ok } from "./types.js";

export interface SyncCommandOptions {
  resume?: boolean;
  json?: boolean;
  pageSize?: number;
  maxPages?: number;
}

export async function runSyncCommand(context: CommandContext, options: SyncCommandOptions): Promise<CommandResult> {
  const previous = options.resume ? await readNoteCache(context.cachePath) : undefined;
  if (previous && (previous.complete || !previous.nextCursor)) {
    throw new FlomoRequestError("BAD_REQUEST", "当前缓存没有待续读的分页。");
  }
  if (previous && !previous.visitedCursors?.length) {
    throw new FlomoRequestError("BAD_REQUEST", "旧缓存缺少分页历史，请先运行 flomo-web sync 重新同步。");
  }
  const result = await context.readClient.syncAll({
    ...(previous?.nextCursor ? {
      resume: { cursor: previous.nextCursor, visitedCursors: previous.visitedCursors, items: previous.items }
    } : {}),
    pageSize: options.pageSize,
    maxPages: options.maxPages
  });

  await writeNoteCache(context.cachePath, {
    syncedAt: result.syncedAt,
    complete: result.complete,
    ...(result.nextCursor ? { nextCursor: result.nextCursor } : {}),
    visitedCursors: result.visitedCursors,
    items: result.items
  });

  if (options.json) {
    return ok(
      formatJson({
        ok: true,
        stats: {
          synced: result.synced,
          totalCached: result.totalCached,
          pages: result.pages,
          stopReason: result.stopReason,
          complete: result.complete,
          syncedAt: result.syncedAt,
          nextCursor: result.nextCursor
        },
        scope: {
          source: "all_synced_notes",
          complete: result.complete,
          syncedAt: result.syncedAt,
          description: "Synced memos are available from the local cache."
        }
      })
    );
  }

  return ok(formatSyncResult(result));
}
