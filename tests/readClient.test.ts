import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSyncCommand } from "../src/commands/sync.js";
import { readNoteCache } from "../src/cache/noteCache.js";
import { describe, expect, it } from "vitest";
import { BearerFlomoReadClient, filterMemos } from "../src/core/clients/flomoReadClient.js";
import type { FlomoHttpClient } from "../src/core/clients/http.js";
import type { RuntimeConfig } from "../src/config/env.js";
import type { Memo } from "../src/core/models/memo.js";

const config: RuntimeConfig = {
  authorization: "Bearer test",
  userAgent: "TestAgent",
  baseUrl: "https://flomoapp.com",
  webBaseUrl: "https://v.flomoapp.com",
  timezone: "Asia/Shanghai",
  logLevel: "info",
  deviceId: "device-id",
  deviceModel: "Other",
  webPlatform: "Web",
  requestTimeoutMs: 30000
};

function memo(slug: string, content: string): Memo {
  return { slug, content, tags: [], url: `https://v.flomoapp.com/memo/${slug}`, createdAt: "", updatedAt: "" };
}

describe("filterMemos", () => {
  it("searches content and tags with limit", () => {
    const items = [
      { ...memo("1", "alpha"), tags: ["#work"] },
      memo("2", "beta alpha"),
      memo("3", "gamma")
    ];

    expect(filterMemos(items, "alpha", 1).map((item) => item.slug)).toEqual(["1"]);
    expect(filterMemos(items, "work", 10).map((item) => item.slug)).toEqual(["1"]);
  });
});

describe("BearerFlomoReadClient", () => {
  it("signs the default flomo Web read endpoint", async () => {
    let capturedEndpoint = "";
    const httpClient = {
      requestJson: async (endpoint: string) => {
        capturedEndpoint = endpoint;
        return { data: [] };
      }
    } as Pick<FlomoHttpClient, "requestJson"> as FlomoHttpClient;
    const client = new BearerFlomoReadClient(config, httpClient);

    await client.list();

    const url = new URL(capturedEndpoint, config.baseUrl);
    expect(url.pathname).toBe("/api/v1/memo/latest_updated_desc");
    expect(url.searchParams.get("tz")).toBe("8:0");
    expect(url.searchParams.get("api_key")).toBe("flomo_web");
    expect(url.searchParams.get("app_version")).toBe("4.0");
    expect(url.searchParams.get("platform")).toBe("web");
    expect(url.searchParams.get("webp")).toBe("1");
    expect(url.searchParams.get("timestamp")).toMatch(/^\d+$/);
    expect(url.searchParams.get("sign")).toMatch(/^[a-f0-9]{32}$/);
  });

  it("signs sync pagination parameters", async () => {
    let capturedEndpoint = "";
    const httpClient = {
      requestJson: async (endpoint: string) => {
        capturedEndpoint = endpoint;
        return { data: [] };
      }
    } as Pick<FlomoHttpClient, "requestJson"> as FlomoHttpClient;
    const client = new BearerFlomoReadClient(config, httpClient);

    await client.syncAll({ pageSize: 50, maxPages: 1 });

    const url = new URL(capturedEndpoint, config.baseUrl);
    expect(url.pathname).toBe("/api/v1/memo/updated/");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("latest_updated_at")).toBe("0");
    expect(url.searchParams.get("latest_slug")).toBe("");
    expect(url.searchParams.get("tz")).toBe("8:0");
    expect(url.searchParams.get("sign")).toMatch(/^[a-f0-9]{32}$/);
  });

  it("builds sync cursors from zoneless updated_at strings in the configured timezone", async () => {
    const endpoints: string[] = [];
    const httpClient = {
      async requestJson(endpoint: string): Promise<unknown> {
        endpoints.push(endpoint);
        if (endpoints.length === 1) {
          return { code: 0, data: [{ slug: "cursor-note", content: "Cursor", updated_at: "2026-05-03 12:00:00" }] };
        }
        return { code: 0, data: [] };
      }
    } as unknown as FlomoHttpClient;

    const client = new BearerFlomoReadClient({ ...config, timezone: "America/New_York" }, httpClient);
    await client.syncAll({ pageSize: 1, maxPages: 2 });

    const query = new URL(`https://example.test${endpoints[1]}`).searchParams;
    expect(query.get("latest_updated_at")).toBe(String(Date.UTC(2026, 4, 3, 16) / 1000));
    expect(query.get("latest_slug")).toBe("cursor-note");
  });

  it("lists recent memos from common response shape", async () => {
    const httpClient = {
      requestJson: async () => ({
        data: [
          { slug: "abc", content: "<p>Hello</p>", created_at: 1710000000, updated_at: 1710000000 }
        ]
      })
    } as Pick<FlomoHttpClient, "requestJson"> as FlomoHttpClient;
    const client = new BearerFlomoReadClient(config, httpClient);

    await expect(client.list()).resolves.toMatchObject([{ slug: "abc", content: "Hello" }]);
  });

  it("lists memos by created time descending before applying limit", async () => {
    const httpClient = {
      requestJson: async () => ({
        data: [
          { slug: "updated-first", content: "Updated first", created_at: "2026-01-26T03:06:08.000Z", updated_at: "2026-05-15T03:28:26.000Z" },
          { slug: "newest-created", content: "Newest created", created_at: "2026-05-15T03:28:26.000Z", updated_at: "2026-05-15T03:28:26.000Z" },
          { slug: "middle-created", content: "Middle created", created_at: "2026-05-14T07:37:21.000Z", updated_at: "2026-05-14T07:37:21.000Z" }
        ]
      })
    } as Pick<FlomoHttpClient, "requestJson"> as FlomoHttpClient;
    const client = new BearerFlomoReadClient(config, httpClient);

    await expect(client.list(2)).resolves.toMatchObject([{ slug: "newest-created" }, { slug: "middle-created" }]);
  });

  it("syncs image-only memos without failing the whole page", async () => {
    const httpClient = {
      requestJson: async () => ({
        data: [
          { slug: "text", content: "<p>Hello</p>", updated_at: 1710000100 },
          {
            slug: "image-only",
            content: "",
            files: [
              {
                type: "image",
                name: "1780979216007_7GohGHyY.jpg",
                size: 129187,
                url: "https://cdn.example.com/image.jpg",
                thumbnail_url: "https://cdn.example.com/image-thumb.jpg",
                path: "memo/images/1780979216007_7GohGHyY.jpg"
              }
            ],
            updated_at: 1710000000
          }
        ]
      })
    } as Pick<FlomoHttpClient, "requestJson"> as FlomoHttpClient;
    const client = new BearerFlomoReadClient(config, httpClient);

    await expect(client.syncAll({ pageSize: 10, maxPages: 1 })).resolves.toMatchObject({
      synced: 2,
      complete: true,
      items: [
        { slug: "text", content: "Hello" },
        {
          slug: "image-only",
          content: "",
          files: [
            {
              type: "image",
              name: "1780979216007_7GohGHyY.jpg",
              size: 129187,
              url: "https://cdn.example.com/image.jpg",
              thumbnailUrl: "https://cdn.example.com/image-thumb.jpg",
              path: "memo/images/1780979216007_7GohGHyY.jpg"
            }
          ]
        }
      ]
    });
  });
});

it("requires progress on full pages and distinguishes the page budget from the end", async () => {
  const row = { slug: "note", content: "sample", updated_at: 1710000100 };
  const read = new BearerFlomoReadClient(config, {
    requestJson: async () => ({ data: [row] })
  } as unknown as FlomoHttpClient);
  await expect(read.syncAll({ pageSize: 1, maxPages: 2 })).rejects.toMatchObject({ code: "PARSER_FAILED" });
  await expect(read.syncAll({ pageSize: 1, maxPages: 1 })).resolves.toMatchObject({ stopReason: "max_pages", complete: false });
  await expect(read.syncAll({ pageSize: 2 })).resolves.toMatchObject({ stopReason: "end", complete: true });
  Reflect.deleteProperty(row, "updated_at");
  await expect(read.syncAll({ pageSize: 1 })).rejects.toMatchObject({ code: "PARSER_FAILED" });
});

it("resumes a bounded sync at its last raw row and retains the first page", async () => {
  const client = new BearerFlomoReadClient(config, {
    requestJson: async (endpoint: string) => {
      const cursor = new URL(endpoint,config.baseUrl).searchParams.get("latest_slug");
      return { data: cursor === "first"
        ? [{slug:"second",content:"two",updated_at:1710000200}]
        : [{slug:"first",content:"one",updated_at:1710000100}] };
    }
  } as unknown as FlomoHttpClient);
  const first = await client.syncAll({pageSize:1,maxPages:1});
  expect(first.stopReason).toBe("max_pages");
  const second = await client.syncAll({pageSize:2,resume:{cursor:first.nextCursor!,items:first.items}});
  expect(second.stopReason).toBe("end");
  expect(second.items.map(m=>m.slug)).toEqual(["first","second"]);
});

it("normalizes epoch strings and leaves missing or out-of-range dates unknown", async () => {
  const client = new BearerFlomoReadClient(config, {
    requestJson: async () => ({ data: [
      { slug: "epoch", content: "fixture", created_at: "1710000000", updated_at: "1710000100123" },
      { slug: "missing", content: "fixture", created_at: 1710000000 },
      { slug: "invalid", content: "fixture", created_at: "invalid", updated_at: "9999999999999999" }
    ] })
  } as unknown as FlomoHttpClient);
  const { items } = await client.syncAll();
  expect(items).toMatchObject([
    { createdAt: "2024-03-09T16:00:00.000Z", updatedAt: "2024-03-09T16:01:40.123Z" },
    { createdAt: "2024-03-09T16:00:00.000Z", updatedAt: "" },
    { createdAt: "", updatedAt: "" }
  ]);
});

it("rejects an out-of-range timestamp on a full page before issuing another request", async () => {
  let requests = 0;
  const client = new BearerFlomoReadClient(config, {
    requestJson: async () => {
      requests++;
      return { data: [{ slug: "invalid", content: "fixture", updated_at: "9999999999999999" }] };
    }
  } as unknown as FlomoHttpClient);
  await expect(client.syncAll({ pageSize: 1, maxPages: 1 })).rejects.toMatchObject({ code: "PARSER_FAILED" });
  expect(requests).toBe(1);
});

it("preserves a partial disk cache on a cursor cycle across separate sync invocations", async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), "flomo-cycle-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  const cachePath = join(dir, "notes.json");
  const sync = (slug: string, updated_at?: number, resume = true, pageSize = 1) => {
    const readClient = new BearerFlomoReadClient(config, {
      requestJson: async () => ({ data: [{ slug, updated_at, content: "fixture" }] })
    } as unknown as FlomoHttpClient);
    return runSyncCommand({
      cachePath, configPath: join(dir, "config.json"), timezone: config.timezone, readClient,
      writeClient: { create: async () => { throw new Error("Unexpected write"); } }
    }, { resume, pageSize, maxPages: 1, json: true });
  };
  await sync("a", 300, false);
  await sync("b", 300);
  const partial = await sync("c", 100);
  expect(JSON.parse(partial.stdout).stats).toMatchObject({ stopReason: "max_pages", totalCached: 3 });
  const original = await readFile(cachePath, "utf8");
  for (const [slug, time] of [["missing", undefined], ["c", 100], ["a", 300]] as const) {
    await expect(sync(slug, time)).rejects.toMatchObject({ code: "PARSER_FAILED" });
    expect(await readFile(cachePath, "utf8") === original).toBe(true);
  }
  const end = await sync("last", undefined, true, 2);
  expect(JSON.parse(end.stdout).stats).toMatchObject({ complete: true, stopReason: "end", totalCached: 4 });
  expect((await readNoteCache(cachePath)).nextCursor).toBeUndefined();
});
