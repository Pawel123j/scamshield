import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeMessage } from "@/lib/scamAnalyzer";
import type { MessageType } from "@/lib/types";
import devCases from "./evaluation-cases.json";
import holdout from "./holdout/holdout-2026-12-07.json";

const MESSAGE_TYPES: MessageType[] = [
  "SMS", "Email", "Phone call", "Bank message", "Delivery message", "BLIK request", "Investment offer", "Other"
];

// Decision rule fixed in tests/holdout/README.md before the first run.
const results = holdout.map((item) => {
  const { level, score } = analyzeMessage(item.type as MessageType, item.text);
  return {
    ...item,
    actual: level,
    score,
    missedScam: item.label === "scam" && level === "low",
    falseAlarm: item.label === "legit" && level !== "low",
    strictMatch: level === (item.label === "scam" ? "high" : "low")
  };
});

const count = (predicate: (item: (typeof results)[number]) => boolean) => results.filter(predicate).length;

if (process.env.SCAM_HOLDOUT_OUTPUT) {
  const report = {
    source: "tests/holdout/holdout-2026-12-07.json — 100 new synthetic Polish messages, labels fixed before the run; not real-world accuracy",
    total: results.length,
    scams: count((item) => item.label === "scam"),
    legit: count((item) => item.label === "legit"),
    missedScams: count((item) => item.missedScam),
    falseAlarms: count((item) => item.falseAlarm),
    strictMatches: count((item) => item.strictMatch),
    bands: ["scam", "legit"].map((label) => ({
      label,
      ...Object.fromEntries(["low", "medium", "high"].map((actual) => [
        actual, count((item) => item.label === label && item.actual === actual)
      ]))
    })),
    errors: results.filter((item) => item.missedScam || item.falseAlarm),
    results
  };
  writeFileSync(process.env.SCAM_HOLDOUT_OUTPUT, `${JSON.stringify(report, null, 2)}\n`);
}

describe("held-out synthetic set integrity", () => {
  it("has 100 uniquely identified, labeled messages of known types", () => {
    expect(holdout).toHaveLength(100);
    expect(new Set(holdout.map((item) => item.id)).size).toBe(100);
    expect(count((item) => item.label === "scam")).toBe(50);
    expect(count((item) => item.label === "legit")).toBe(50);
    for (const item of holdout) {
      expect(MESSAGE_TYPES).toContain(item.type);
      expect(item.text.trim().length).toBeGreaterThan(10);
    }
  });

  it("shares no message with the 30 development cases", () => {
    const devTexts = new Set(devCases.map((item) => item.text.trim().toLowerCase()));
    expect(holdout.filter((item) => devTexts.has(item.text.trim().toLowerCase()))).toEqual([]);
  });

  it("scores every message into a known band", () => {
    for (const item of results) expect(["low", "medium", "high"]).toContain(item.actual);
  });
});
