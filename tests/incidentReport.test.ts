import { describe, expect, it } from "vitest";

import { buildIncidentReport, GENERAL_NEXT_STEP, incidentGuidance, incidentTypes } from "@/lib/incidentReport";

const empty = { date: "2026-11-28", whatHappened: "", dataShared: "", contact: "", actionsTaken: "" };

describe("buildIncidentReport — recommendations follow the selected incident type", () => {
  it("card details: the report tells the user to contact the bank and block the card", () => {
    // REGRESJA: raport miał jedno zdanie dla każdego typu („contact the relevant
    // organization…”), choć ta sama strona dla kart każe natychmiast dzwonić do banku.
    const report = buildIncidentReport({ ...empty, incidentType: "Shared card details" });

    expect(report).toContain("Recommended steps for this incident type:\n- Contact the bank immediately.\n- Block the card.");
    expect(report).not.toContain("- Close the page.");
    expect(report.endsWith(GENERAL_NEXT_STEP)).toBe(true);
  });

  it("BLIK and card reports differ, and each matches its own guidance card", () => {
    const blik = buildIncidentReport({ ...empty, incidentType: "Shared BLIK code" });
    const card = buildIncidentReport({ ...empty, incidentType: "Shared card details" });

    expect(blik).not.toBe(card);
    expect(blik).toContain("- Check account history.");
    expect(blik).not.toContain("- Block the card.");
  });

  it.each(incidentGuidance.map((section) => [section.incidentType, section.items] as const))(
    "%s: every guidance item shown on the page is in the report",
    (incidentType, items) => {
      const report = buildIncidentReport({ ...empty, incidentType });
      items.forEach((item) => expect(report).toContain(`- ${item}`));
    }
  );

  it("investment scam has no guidance card, so only the general step is shown (as before)", () => {
    const report = buildIncidentReport({ ...empty, incidentType: "Investment scam" });

    expect(report).not.toContain("Recommended steps for this incident type:");
    expect(report.endsWith(`No actions listed yet.\n\n${GENERAL_NEXT_STEP}`)).toBe(true);
  });

  it("keeps the earlier fields, defaults and the general step for every type", () => {
    incidentTypes.forEach((incidentType) => {
      const report = buildIncidentReport({ ...empty, incidentType, whatHappened: "  SMS o dopłacie  " });
      expect(report).toContain(`Incident type: ${incidentType}\nDate: 2026-11-28`);
      expect(report).toContain("What happened:\nSMS o dopłacie\n");
      expect(report).toContain("Data shared:\nNo data shared or not sure.");
      expect(report).toContain(GENERAL_NEXT_STEP);
    });
  });
});
