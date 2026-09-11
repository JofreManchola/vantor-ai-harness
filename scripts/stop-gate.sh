#!/bin/bash
# stop-gate.sh — Stop hook. If the session changed tracked files but never
# ran a verify pass, block the stop ONCE per session and tell the agent to
# run /verify. A marker file prevents blocking loops.
set -u

payload=$(cat)

echo "$payload" | node -e '
let s = "";
process.stdin.on("data", d => s += d).on("end", () => {
  try {
    const { execSync } = require("child_process");
    const fs = require("fs");
    const path = require("path");
    const dir = process.env.DEVIN_PROJECT_DIR || ".";
    const session = JSON.parse(s).session_id || "unknown";
    const marker = path.join(dir, ".devin", "telemetry", `stop-warned-${session}`);

    const dirty = execSync("git status --porcelain", { cwd: dir, encoding: "utf8" })
      .split("\n").some(l => l && !l.includes(".devin/telemetry/"));

    const specsDir = path.join(dir, "specs");
    const verified = fs.existsSync(marker)
      || (fs.existsSync(specsDir) && fs.readdirSync(specsDir, { withFileTypes: true })
          .some(d => d.isDirectory()
                  && fs.existsSync(path.join(specsDir, d.name, "verification.md"))
                  && fs.statSync(path.join(specsDir, d.name, "verification.md")).mtimeMs
                     > Date.now() - 6 * 3600e3));

    if (dirty && !verified) {
      fs.mkdirSync(path.dirname(marker), { recursive: true });
      fs.writeFileSync(marker, new Date().toISOString());
      console.log(JSON.stringify({
        decision: "block",
        reason: "Working tree has uncommitted changes and no fresh verification.md. Run /verify (or explicitly justify skipping it), then stop again."
      }));
    }
  } catch { /* fail open */ }
  process.exit(0);
});'
