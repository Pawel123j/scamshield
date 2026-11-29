// Test-only stand-in for `npm audit --json`, selected by FAKE_AUDIT.
const braces = {
  name: "braces",
  severity: "high",
  nodes: ["node_modules/braces"],
  via: [{ name: "braces", severity: "high", url: "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm" }]
};
const other = {
  name: "left-pad",
  severity: "moderate",
  nodes: ["node_modules/left-pad"],
  via: [{ name: "left-pad", severity: "moderate", url: "https://github.com/advisories/GHSA-test-only" }]
};
const vulnerabilities = { none: {}, braces: { braces }, other: { "left-pad": other } }[process.env.FAKE_AUDIT];
process.stdout.write(JSON.stringify({ vulnerabilities, metadata: { vulnerabilities: {} } }));
process.exit(Object.keys(vulnerabilities).length ? 1 : 0);
