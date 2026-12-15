import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeMessage, ruleCatalog, RULES_DISCLAIMER } from "@/lib/scamAnalyzer";
import type { MessageType } from "@/lib/types";
import cases from "./rule-cases.json";

// Hand-written synthetic development cases for the local rule set: ordinary messages,
// suspicious ones and borderline ones. They document intended behaviour; they are not
// a measure of real-world accuracy (see docs/RULE_EVALUATION.md and docs/HOLDOUT_EVALUATION.md).
type RuleCase = {
  id: string;
  kind: "legit" | "suspicious" | "borderline";
  type: string;
  text: string;
  expected: "low" | "medium" | "high";
  signals: string[];
  absent?: string[];
  note?: string;
};

const ruleCases = cases as RuleCase[];
const knownRuleIds = new Set([...ruleCatalog.map((rule) => rule.id), "suspicious-formatting"]);

function check(item: RuleCase) {
  const result = analyzeMessage(item.type as MessageType, item.text);
  const ids = result.indicators.map((indicator) => indicator.id);
  const context = `${item.text} → ${result.score} (${ids.join(", ") || "brak sygnałów"})`;

  expect(result.level, context).toBe(item.expected);
  for (const signal of item.signals) expect(ids, context).toContain(signal);
  for (const signal of item.absent ?? []) expect(ids, context).not.toContain(signal);
  return result;
}

describe("rule case corpus", () => {
  it("covers all three kinds with unique ids and known signal names", () => {
    expect(new Set(ruleCases.map((item) => item.id)).size).toBe(ruleCases.length);
    for (const kind of ["legit", "suspicious", "borderline"]) {
      expect(ruleCases.filter((item) => item.kind === kind).length).toBeGreaterThanOrEqual(8);
    }
    for (const item of ruleCases) {
      for (const signal of [...item.signals, ...(item.absent ?? [])]) expect(knownRuleIds, item.id).toContain(signal);
    }
  });
});

describe("ordinary messages stay low", () => {
  it.each(ruleCases.filter((item) => item.kind === "legit"))("$id", (item) => {
    const result = check(item);
    expect(result.score).toBeLessThanOrEqual(30);
  });
});

describe("suspicious messages are flagged high", () => {
  it.each(ruleCases.filter((item) => item.kind === "suspicious"))("$id", (item) => {
    const result = check(item);
    expect(result.score).toBeGreaterThan(60);
  });
});

describe("borderline messages keep their documented band", () => {
  it.each(ruleCases.filter((item) => item.kind === "borderline"))("$id → $expected", (item) => {
    expect(item.note, "every borderline case explains its trade-off").toBeTruthy();
    check(item);
  });
});

describe("results explain the detected signals", () => {
  it.each(ruleCases.filter((item) => item.signals.length > 0))("$id", (item) => {
    const result = analyzeMessage(item.type as MessageType, item.text);

    for (const indicator of result.indicators) {
      expect(indicator.label.length).toBeGreaterThan(0);
      expect(indicator.description.length).toBeGreaterThan(20);
      expect(indicator.matchedKeywords?.length, `${indicator.id} shows which words matched`).toBeGreaterThan(0);
      expect(result.scoringBreakdown).toContainEqual({ label: indicator.label, points: indicator.points });
    }

    const breakdownTotal = result.scoringBreakdown.reduce((total, entry) => total + entry.points, 0);
    expect(result.score).toBe(Math.min(100, breakdownTotal));

    const strongest = result.indicators.slice().sort((a, b) => b.points - a.points)[0];
    expect(result.shortSummary).toContain(strongest.label.toLowerCase());
    expect(result.detailedExplanation).toContain(`${result.score}/100`);
    expect(result.detailedExplanation).toContain(RULES_DISCLAIMER);
  });

  it("says that a low result without signals is not a guarantee", () => {
    const result = analyzeMessage("SMS", "Cześć mamo, wpadnę w sobotę na obiad.");
    expect(result.indicators).toHaveLength(0);
    expect(result.detailedExplanation).toMatch(/nie gwarantuje/);
  });

  it("states the limits of the rules in the disclaimer", () => {
    expect(RULES_DISCLAIMER).toMatch(/nie gwarantują wykrycia oszustwa/);
  });
});

describe("rule catalog", () => {
  it("has unique ids and a description for every rule", () => {
    expect(new Set(ruleCatalog.map((rule) => rule.id)).size).toBe(ruleCatalog.length);
    for (const rule of ruleCatalog) {
      expect(rule.description.length, rule.id).toBeGreaterThan(20);
      expect(rule.points, rule.id).toBeGreaterThan(0);
    }
  });

  it("is documented in docs/RULES.md", () => {
    const doc = readFileSync("docs/RULES.md", "utf8");
    for (const rule of ruleCatalog) expect(doc, rule.id).toContain(`\`${rule.id}\``);
  });
});
