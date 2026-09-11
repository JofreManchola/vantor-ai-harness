#!/bin/bash
# secret-guard.sh — PreToolUse hook on file-writing tools.
# Blocks (a) writes to .env-style files by the agent and (b) any file content
# that embeds a real secret value found in .env, or common API-key patterns.
# Exit 2 + JSON {decision:"block"} denies the write. Anything else passes.
set -u

payload=$(cat)

echo "$payload" | node -e '
let s = "";
process.stdin.on("data", d => s += d).on("end", () => {
  const fail = (reason) => {
    console.log(JSON.stringify({ decision: "block", reason }));
    process.exit(0); // decision:block is the protocol; exit 0 keeps it clean
  };
  try {
    const { tool_input = {} } = JSON.parse(s);
    const target = tool_input.file_path || tool_input.notebook_path || "";
    const content = tool_input.content || tool_input.new_source || tool_input.new_string || "";

    // (a) agent must never create or edit env files itself — .env.example is
    // the only writable template.
    const base = target.split("/").pop();
    if (/^\.env(\.|$)/.test(base) && base !== ".env.example") {
      fail("Writing " + base + " is reserved for the human owner. Put variable NAMES in .env.example only.");
    }

    // (b) content must not contain a real secret value from .env, nor
    // common key shapes (Groq gsk_, OpenAI sk-, OpenRouter sk-or-).
    try {
      const env = require("fs").readFileSync(process.env.DEVIN_PROJECT_DIR + "/.env", "utf8");
      for (const line of env.split("\n")) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(\S+)/);
        if (m && m[2].length >= 8 && content.includes(m[2])) {
          fail("Content contains the value of " + m[1] + " from .env. Never write secrets to files.");
        }
      }
    } catch { /* no .env — fine */ }
    if (/\b(gsk_[A-Za-z0-9]{20,}|sk-or-[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/.test(content)) {
      fail("Content looks like a hard-coded API key. Use env vars read server-side.");
    }
  } catch { /* unparseable payload — let it through rather than break the session */ }
  process.exit(0);
});'
