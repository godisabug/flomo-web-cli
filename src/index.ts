#!/usr/bin/env node

import { isUnsupportedNodeVersion, MINIMUM_NODE_VERSION } from "./utils/nodeSupport.js";

if (isUnsupportedNodeVersion()) {
  process.stderr.write(
    `flomo-web-cli 需要 Node.js ${MINIMUM_NODE_VERSION} 或更高版本，当前为 ${process.versions.node}。请升级 Node.js，或安装 flomo-web-cli@0.2。\n`
  );
  process.exitCode = 1;
} else {
  const { runCli } = await import("./cli/run.js");
  process.exitCode = await runCli(process.argv);
}
