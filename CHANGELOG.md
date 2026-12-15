# Changelog

## 1.3.0

- Extended the local rule set to 34 rules (SMS-code relay, „safe account” transfers, cash handover, fake authorities, advance fees, payout lures, invoice account changes, look-alike domains, risky files, callback numbers and more); see docs/RULES.md
- Plain parcel notices no longer trigger the delivery context; warning sentences no longer trigger money/authority rules
- Every flagged result states that the rules do not guarantee detection
- Added synthetic ordinary, suspicious and borderline rule cases with signal checks, four new sample messages and a second held-out set (60 messages)

## 1.2.0

- Added PWA manifest, icons and service worker registration
- Added Dockerfile, Docker Compose and Docker ignore file
- Added interactive demo route
- Added scenario simulator learning game
- Added trusted contacts stored locally
- Added Dark Mode
- Added richer analyzer categories, dominant category, confidence and next steps
- Added input length limits and sensitive-number masking
- Improved scam database filters and copy/analyze actions
- Added architecture, security, smoke test and screenshot docs

## 1.1.0

- Added modernized UI
- Added report scam page
- Added privacy and security page
- Added PDF export
- Added scoring breakdown
- Added Docker support
- Added CI

## 1.0.0

- Initial ScamShield Senior app
