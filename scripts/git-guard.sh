#!/bin/bash
# git-guard.sh — PreToolUse hook on exec. Blocks commands that would use the
# wrong GitHub identity, rewrite history, or destroy data.
set -u

payload=$(cat)

echo "$payload" | node -e '
let s = "";
process.stdin.on("data", d => s += d).on("end", () => {
  const fail = (reason) => {
    console.log(JSON.stringify({ decision: "block", reason }));
    process.exit(0);
  };
  try {
    const cmd = (JSON.parse(s).tool_input || {}).command || "";

    // gh is authenticated as the WORK account (Jofre-Manchola_WPIS).
    // This repo must only ever use the personal SSH remote.
    if (/\bgh\b/.test(cmd)) {
      fail("gh CLI is authenticated as Jofre-Manchola_WPIS — forbidden here. Use plain git over the personal-github SSH remote.");
    }
    if (/Jofre-Manchola_WPIS/.test(cmd)) {
      fail("Command references the WPIS account. Personal identity only.");
    }
    if (/\bgit\s+config\b/.test(cmd)) {
      fail("git config changes are off-limits (identity is already correct).");
    }
    if (/\bgit\s+push\b/.test(cmd) && /--force\b|-f\b|--delete\b/.test(cmd)) {
      fail("Force-push / remote delete is destructive. Ask the user first.");
    }
    if (/\bgit\s+push\b/.test(cmd) && /https:\/\/|WPIS|github\.com[:\/]/i.test(cmd) && !/origin/.test(cmd)) {
      fail("Push only via the configured `origin` (personal-github SSH alias).");
    }
    if (/\brm\s+-rf?\s+(\/|~|\$HOME|\.)/.test(cmd)) {
      fail("Refusing rm -rf on root/home/project. Delete specific paths only.");
    }
    if (/\bgit\s+(reset\s+--hard|checkout\s+\.|clean\s+-f)/.test(cmd)) {
      fail("History/worktree-wiping git command. Confirm with the user first.");
    }
  } catch { /* let it through */ }
  process.exit(0);
});'
