import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isUnsupportedNodeVersion } from "../src/utils/nodeSupport.js";

describe("isUnsupportedNodeVersion", () => {
  it("flags Node.js versions below the minimum of 22.12", () => {
    expect(isUnsupportedNodeVersion("20.19.0")).toBe(true);
    expect(isUnsupportedNodeVersion("22.11.9")).toBe(true);
  });

  it("accepts Node.js 22.12 and newer", () => {
    expect(isUnsupportedNodeVersion("22.12.0")).toBe(false);
    expect(isUnsupportedNodeVersion("24.0.0")).toBe(false);
    expect(isUnsupportedNodeVersion("26.1.0")).toBe(false);
  });

  it("does not reject when the version cannot be parsed", () => {
    expect(isUnsupportedNodeVersion("")).toBe(false);
    expect(isUnsupportedNodeVersion("unknown")).toBe(false);
  });
});

it("rejects unsupported Node versions on a non-interactive pipe before loading the CLI", () => {
  const preload = "Object.defineProperty(process.versions, 'node', { value: '22.11.0' })";
  const result = spawnSync(process.execPath, [
    "--import", import.meta.resolve("tsx"),
    "--import", "data:text/javascript," + encodeURIComponent(preload),
    fileURLToPath(new URL("../src/index.ts", import.meta.url)), "--version"
  ], { encoding: "utf8", timeout: 5000 });
  expect(result.error).toBeUndefined();
  expect(result.stderr).toContain("22.12.0");
  expect(result.stderr).toContain("22.11.0");
  expect(result.status).toBe(1);
  expect(result.stdout).toBe("");
});
