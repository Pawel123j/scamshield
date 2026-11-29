/**
 * scripts/security-gate.mjs runs in CI on every push. Its braces exception has
 * a review deadline; these tests run the real gate with a frozen date and a
 * fake `npm audit` so that the deadline cannot turn every later CI run red
 * when the advisory is no longer reported.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function runGate(now: string, audit: "none" | "braces" | "other") {
  const result = spawnSync(process.execPath, ["--import", join(root, "tests/fixtures/fake-now.mjs"), join(root, "scripts/security-gate.mjs")], {
    cwd: root,
    encoding: "utf8",
    timeout: 60000,
    env: { ...process.env, FAKE_NOW: now, FAKE_AUDIT: audit, npm_execpath: join(root, "tests/fixtures/fake-npm-audit.mjs") }
  });
  return { status: result.status, output: `${result.stdout}\n${result.stderr}` };
}

describe("security gate and the braces review deadline", () => {
  it("passes after the deadline when the advisory is no longer reported", () => {
    // REGRESJA: data ważności była sprawdzana bezwarunkowo, więc od 2026-12-17
    // każdy przebieg CI kończyłby się błędem, choć audyt nic nie zgłasza
    // (GHSA-vfj7-8cjw-p6xm wycofano 2026-10-23).
    const { status, output } = runGate("2027-01-15T12:00:00Z", "none");
    expect(output).toContain("Security gate PASS");
    expect(status).toBe(0);
  });

  it("still verifies the installed patch when the advisory is not reported", () => {
    const { output } = runGate("2027-01-15T12:00:00Z", "none");
    expect(output).toContain("1 braces installation(s) verified");
  });

  it("fails after the deadline if the advisory is reported again", () => {
    const { status, output } = runGate("2027-01-15T12:00:00Z", "braces");
    expect(status).not.toBe(0);
    expect(output).toMatch(/review/);
  });

  it("accepts the reported advisory before the deadline only with the verified patch", () => {
    const { status, output } = runGate("2026-12-01T12:00:00Z", "braces");
    expect(output).toContain("Security gate PASS");
    expect(status).toBe(0);
  });

  it("fails on any other advisory at any date", () => {
    for (const now of ["2026-12-01T12:00:00Z", "2027-01-15T12:00:00Z"]) {
      const { status, output } = runGate(now, "other");
      expect(status).not.toBe(0);
      expect(output).toContain("Unmitigated audit findings");
    }
  });
});
