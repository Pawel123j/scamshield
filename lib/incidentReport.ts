/**
 * Incident report generator for /report.
 *
 * The report's recommendations must agree with the guidance the same page shows
 * for the selected incident type. Both come from `incidentGuidance`, so the two
 * cannot drift apart.
 */

export const incidentTypes = [
  "Suspicious message",
  "Clicked suspicious link",
  "Shared card details",
  "Shared BLIK code",
  "Remote access request",
  "Investment scam"
] as const;

export type IncidentType = (typeof incidentTypes)[number];

export type IncidentGuidance = {
  incidentType: IncidentType;
  title: string;
  items: string[];
};

export const incidentGuidance: IncidentGuidance[] = [
  {
    incidentType: "Suspicious message",
    title: "If you only received a suspicious message",
    items: [
      "Do not click links.",
      "Do not reply.",
      "Do not provide data.",
      "Ask a trusted person for help.",
      "Contact the organization using official contact details."
    ]
  },
  {
    incidentType: "Clicked suspicious link",
    title: "If you clicked a suspicious link",
    items: [
      "Close the page.",
      "Do not enter data.",
      "Change passwords if needed.",
      "Enable 2FA.",
      "Scan the device if anything was downloaded.",
      "Contact the bank if banking data may be at risk."
    ]
  },
  {
    incidentType: "Shared card details",
    title: "If you shared card details",
    items: [
      "Contact the bank immediately.",
      "Block the card.",
      "Check transactions.",
      "Change online banking password.",
      "Report the incident."
    ]
  },
  {
    incidentType: "Shared BLIK code",
    title: "If you shared a BLIK code",
    items: ["Contact the bank immediately.", "Check account history.", "Report the fraud attempt."]
  },
  {
    incidentType: "Remote access request",
    title: "If someone asked to install AnyDesk or TeamViewer",
    items: [
      "Disconnect the internet if needed.",
      "Uninstall the remote access tool.",
      "Contact the bank.",
      "Change passwords from another safe device."
    ]
  }
];

export const GENERAL_NEXT_STEP =
  "Recommended next step: contact the relevant organization through official details and ask a trusted person for help.";

export type IncidentReportFields = {
  incidentType: string;
  date: string;
  whatHappened: string;
  dataShared: string;
  contact: string;
  actionsTaken: string;
};

export function buildIncidentReport(fields: IncidentReportFields) {
  const guidance = incidentGuidance.find((section) => section.incidentType === fields.incidentType);
  const typeSteps = guidance
    ? ["Recommended steps for this incident type:", ...guidance.items.map((item) => `- ${item}`), ""]
    : [];

  return [
    "ScamShield Senior - incident summary",
    "",
    `Incident type: ${fields.incidentType}`,
    `Date: ${fields.date}`,
    "",
    "What happened:",
    fields.whatHappened.trim() || "Not described yet.",
    "",
    "Data shared:",
    fields.dataShared.trim() || "No data shared or not sure.",
    "",
    "Suspicious phone, email or link:",
    fields.contact.trim() || "Not provided.",
    "",
    "Actions already taken:",
    fields.actionsTaken.trim() || "No actions listed yet.",
    "",
    ...typeSteps,
    GENERAL_NEXT_STEP
  ].join("\n");
}
