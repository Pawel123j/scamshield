import { describe, expect, it } from "vitest";
import { exampleMessages } from "@/data/examples";
import { analyzeMessage } from "@/lib/scamAnalyzer";

describe("sample messages on /analyze", () => {
  it.each(exampleMessages)("$label → $expectedLevel", (example) => {
    const result = analyzeMessage(example.type, example.text);
    expect(result.level, `${example.text} → ${result.score}`).toBe(example.expectedLevel);
  });

  it("include both ordinary and suspicious samples", () => {
    expect(exampleMessages.some((example) => example.expectedLevel === "low")).toBe(true);
    expect(exampleMessages.filter((example) => example.expectedLevel === "high").length).toBeGreaterThanOrEqual(5);
  });
});
