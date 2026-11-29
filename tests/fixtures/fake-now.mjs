// Test-only preload: freezes "now" to FAKE_NOW so the security gate can be
// checked against dates before and after its review deadline.
const fixed = new Date(process.env.FAKE_NOW).getTime();
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length ? args : [fixed]));
  }
  static now() {
    return fixed;
  }
};
