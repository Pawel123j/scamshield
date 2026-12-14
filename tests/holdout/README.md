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

---

# Second held-out set — 2026-12-14

The 2026-12-07 set above was **spent** by the rule changes in `finish/scamshield-rules`
(its errors were used as a development signal). `holdout-2026-12-14.json` replaces it as the
held-out check for those changes.

- 60 **new, hand-written, synthetic** Polish messages: 30 `scam`, 30 `legit`, all eight
  message types. No 40-character fragment is shared with the 2026-12-07 set, the 30
  development cases, `data/examples.ts`, `data/scams.ts` or `data/scenarios.ts`.
- All names, numbers, links and domains are invented. No real messages or personal data.
- Written and committed **before** any rule change on this branch and before running the
  analyzer on them. The commit that adds this file contains no results.
- Same decision rule as above (missed scam = `scam` scored `low`; false alarm = `legit`
  scored `medium`/`high`; strict agreement reported separately).
- Caveat: the same author wrote this set and the new rules, so the author knew which scam
  families exist. That is weaker than an independently written set; treat the result as a
  smoke check of generalisation, not a detection rate.

```bash
npm run evaluate:holdout -- out.json                                   # 2026-12-07 set
SCAM_HOLDOUT_FILE=holdout-2026-12-14.json npm run evaluate:holdout -- out.json
```
