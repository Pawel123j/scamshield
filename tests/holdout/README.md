# Held-out synthetic set — 2026-12-07

`holdout-2026-12-07.json` holds 100 **new, hand-written, synthetic** Polish messages
(50 `scam`, 50 `legit`) across all eight message types. None of them comes from the
30 development cases in `tests/evaluation-cases.json`, `data/*.ts` or the e2e tests
(checked with a 40-character overlap scan; the only shared fragment is the stock
phrase "…instalację aplikacji do zdalnego dostępu" in `h-l12`).

All names, numbers, links and domains are invented for the test. No real user
messages, logs or personal data are included.

## Protocol (fixed before the first run)

1. Labels (`scam` / `legit`) were written and committed **before** the analyzer was run
   on these messages and before the rule code was read for this task. The commit that
   adds this file contains no results.
2. The rules must not be tuned on this set. If they are changed later, this set is no
   longer held out; write a new one.
3. Decision rule, chosen in advance:
   - **missed scam** = a `scam` message scored `low` (the app gives no warning);
   - **false alarm** = a `legit` message scored `medium` or `high`;
   - strict band agreement (`scam` → `high`, `legit` → `low`) is reported separately,
     because `medium` on a scam is still a warning, but a weaker one.
4. Labels are the author's judgment, not independent annotation. The set is small and
   synthetic, so the numbers describe these 100 messages only, not real-world accuracy.

## Run

```bash
npm ci
npm run evaluate:holdout                # prints the summary
npm run evaluate:holdout -- out.json    # also writes the full per-message report
```
