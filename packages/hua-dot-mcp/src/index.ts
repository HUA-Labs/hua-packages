#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createDotMcpServer } from "./server";

createDotMcpServer()
  .connect(new StdioServerTransport())
  .catch(() => {
    process.stderr.write("DOT_MCP_STARTUP_FAILED\n");
    process.exitCode = 1;
  });
