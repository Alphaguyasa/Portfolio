import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./helpers";

const read = (file: string) => readFileSync(path.join(root, ".github/workflows", file), "utf8");
const ci = read("ci.yml");
const audit = read("audit.yml");

const AUDIT = "npm audit --omit=dev --audit-level=high";

// The weekly job is only useful if it checks exactly what CI's gate checks, on a
// schedule, without write access or the cost of a full CI run.
describe("weekly production audit", () => {
  it("runs on a weekly schedule and by hand", () => {
    expect(audit).toMatch(/schedule:\s*\n\s*- cron: "\d+ \d+ \* \* [0-6]"/);
    expect(audit).toContain("workflow_dispatch:");
    expect(audit).not.toMatch(/^\s*(pull_request|push):/m);
  });

  it("runs the same audit command as CI", () => {
    expect(ci).toContain(AUDIT);
    expect(audit).toContain(AUDIT);
  });

  it("is read-only and skips install scripts", () => {
    expect(audit).toMatch(/permissions:\s*\n\s*contents: read\s*\n/);
    expect(audit).not.toMatch(/: write/);
    expect(audit).toContain("npm ci --ignore-scripts");
    expect(audit).not.toMatch(/npm run (build|check)/);
  });
});

// Signatures are checked on what `npm ci` actually installed, before any of it runs
// in a later step (lint, tests, build).
describe("registry signatures", () => {
  it("are verified right after install in CI", () => {
    const steps = [...ci.matchAll(/^\s*run: (.+)$/gm)].map((m) => m[1].trim());
    expect(steps.indexOf("npm audit signatures")).toBe(steps.indexOf("npm ci") + 1);
  });

  it("are verified right after install in the weekly audit too", () => {
    const steps = [...audit.matchAll(/^\s*run: (.+)$/gm)].map((m) => m[1].trim());
    expect(steps.indexOf("npm audit signatures")).toBe(steps.indexOf("npm ci --ignore-scripts") + 1);
  });
});

// The nightly commit deploys without starting CI, so its own run has to hold it back.
describe("nightly data sync", () => {
  it("runs the tests after the sync and before the commit", () => {
    const sync = read("sync.yml");
    const at = (text: string) => sync.indexOf(text);
    expect(at("run: npm run sync")).toBeGreaterThan(0);
    expect(at("run: npm test")).toBeGreaterThan(at("run: npm run sync"));
    expect(at("git commit")).toBeGreaterThan(at("run: npm test"));
  });
});

// A tag like `@v4` can be re-pointed to new code that then runs with the repo's
// token; a full commit SHA cannot. The comment keeps the version readable.
describe("third-party actions", () => {
  const files = readdirSync(path.join(root, ".github/workflows")).filter((f) => /\.ya?ml$/.test(f));
  const uses = files.flatMap((f) =>
    [...read(f).matchAll(/^\s*(?:-\s*)?uses:\s*(.+)$/gm)].map((m) => ({ file: f, line: m[1].trim() })),
  );

  it("are found in the workflows", () => {
    expect(files).toEqual(expect.arrayContaining(["ci.yml", "audit.yml"]));
    expect(uses.length).toBeGreaterThan(0);
  });

  it("are pinned to a full commit SHA with the version in a comment", () => {
    for (const u of uses) {
      expect(u.line, `${u.file}: ${u.line}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+(\.\d+)*$/);
    }
  });
});
