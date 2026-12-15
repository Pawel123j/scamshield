import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeMessage } from "@/lib/scamAnalyzer";
import type { MessageType } from "@/lib/types";
import devCases from "./evaluation-cases.json";
import ruleCases from "./rule-cases.json";
import firstHoldout from "./holdout/holdout-2026-12-07.json";
import secondHoldout from "./holdout/holdout-2026-12-14.json";

// 2026-12-07 was spent by the rule changes of finish/scamshield-rules; 2026-12-14 was
// frozen before them. SCAM_HOLDOUT_FILE picks the set for the written report.
const holdoutSets: Record<string, typeof firstHoldout> = {
  "holdout-2026-12-07.json": firstHoldout,
  "holdout-2026-12-14.json": secondHoldout
};
const holdoutFile = process.env.SCAM_HOLDOUT_FILE ?? "holdout-2026-12-07.json";
const holdout = holdoutSets[holdoutFile];
if (!holdout) throw new Error(`Unknown SCAM_HOLDOUT_FILE ${holdoutFile}; use one of ${Object.keys(holdoutSets).join(", ")}`);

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
    source: `tests/holdout/${holdoutFile} — ${holdout.length} synthetic Polish messages, labels fixed before the run; not real-world accuracy`,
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

const expectedSizes = { "holdout-2026-12-07.json": 100, "holdout-2026-12-14.json": 60 } as const;

describe.each(Object.entries(holdoutSets))("held-out synthetic set integrity: %s", (file, set) => {
  const size = expectedSizes[file as keyof typeof expectedSizes];

  it("has uniquely identified, balanced, labeled messages of known types", () => {
    expect(set).toHaveLength(size);
    expect(new Set(set.map((item) => item.id)).size).toBe(size);
    expect(set.filter((item) => item.label === "scam")).toHaveLength(size / 2);
    expect(set.filter((item) => item.label === "legit")).toHaveLength(size / 2);
    for (const item of set) {
      expect(MESSAGE_TYPES).toContain(item.type);
      expect(item.text.trim().length).toBeGreaterThan(10);
    }
  });

  it("shares no message with the development cases or the other held-out set", () => {
    const others = Object.entries(holdoutSets).filter(([name]) => name !== file).flatMap(([, other]) => other);
    const otherTexts = new Set([...devCases, ...ruleCases, ...others].map((item) => item.text.trim().toLowerCase()));
    expect(set.filter((item) => otherTexts.has(item.text.trim().toLowerCase()))).toEqual([]);
  });
});

describe("held-out report", () => {
  it("scores every message into a known band", () => {
    for (const item of results) expect(["low", "medium", "high"]).toContain(item.actual);
  });
});
