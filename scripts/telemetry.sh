#!/bin/bash
# telemetry.sh — PostToolUse hook on every tool. Appends one JSONL line per
# tool call to .devin/telemetry/tool-calls.jsonl (gitignored). This is the
# real telemetry substitute for raw token counts, which the CLI cannot expose.
set -u

payload=$(cat)

echo "$payload" | node -e '
let s = "";
process.stdin.on("data", d => s += d).on("end", () => {
  try {
    const fs = require("fs");
    const path = require("path");
    const dir = path.join(process.env.DEVIN_PROJECT_DIR || ".", ".devin", "telemetry");
    fs.mkdirSync(dir, { recursive: true });
    const e = JSON.parse(s);
    // Log metadata only — never tool payloads (could carry file contents).
    const line = {
      ts: new Date().toISOString(),
      event: e.hook_event_name,
      tool: e.tool_name,
      session: e.session_id,
      prompt: e.prompt_id,
    };
    if (e.hook_event_name === "PostToolUse" && e.tool_response != null) {
      line.ok = !(e.tool_response.is_error === true);
    }
    fs.appendFileSync(path.join(dir, "tool-calls.jsonl"), JSON.stringify(line) + "\n");
  } catch { /* telemetry must never break the session */ }
  process.exit(0);
});'
