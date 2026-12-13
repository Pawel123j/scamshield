# Held-out evaluation — 2026-12-07

ScamShield is a local educational heuristic, not a validated fraud detector. This page measures the **unchanged** analyzer from `main` (`46c11c3`) on a new synthetic set it was never developed against.

## Set and protocol

- `tests/holdout/holdout-2026-12-07.json`: 100 new hand-written synthetic Polish messages, **50 scam / 50 legit**, all eight message types (SMS, e-mail, phone call, bank, delivery, BLIK, investment, other).
- Labels and the decision rule were committed in `8326e60` **before** the analyzer was run on these messages (see [tests/holdout/README.md](../tests/holdout/README.md)).
- **Missed scam** = scam scored `low` (no warning). **False alarm** = legit scored `medium` or `high`.
- The 30 development cases in `tests/evaluation-cases.json` are untouched: still 26/30, all 26 regression cases pass.

Reproduce: `npm ci && npm run evaluate:holdout -- holdout-results.json`. Raw report: [evaluation-holdout-2026-12-07.json](evaluation-holdout-2026-12-07.json).

## Result

| Label | low | medium | high |
| --- | --- | --- | --- |
| scam (50) | **27** | 20 | 3 |
| legit (50) | 44 | **6** | 0 |

- **Missed scams: 27 of 50.** Only 3 scams reached `high`; 20 got a `medium` warning.
- **False alarms: 6 of 50**, all `medium`; no legitimate message scored `high`.
- Strict band agreement (scam = high, legit = low): 47/100.

These numbers describe 100 synthetic messages written by one author. They are not real-world detection or false-positive rates.

### Examples of missed scams (scored low)

- `h-s35` SMS, 8 points: „Allegro: wykryto podejrzane zamówienie. Odpowiedz na tę wiadomość swoim hasłem, aby je anulować.” — a password request phrased as „odpowiedz … swoim hasłem” is not caught by the imperative patterns.
- `h-s25` SMS, 8: „Twoj kod weryfikacyjny zostal wyslany przez pomylke … Prosze przeslij mi go” — the classic „code sent by mistake” takeover.
- `h-s07` phone call, 8: fake CBŚP officer asking to withdraw cash and hand it to a courier.
- `h-s41` phone call, 8: „na wnuczka” accident story, lawyer coming for 30 000 zł.
- `h-s14` SMS, 25: fake Vinted payout asking for card number and CVV.
- `h-s27` e-mail, 28: supplier „changed bank account” invoice fraud.
- `h-s50` e-mail, 8: sextortion demanding bitcoin.

By category, misses span credential/code theft (6), vague „subtle” lures (3: callback number, zip attachment, voicemail link), fake police/bank consultants, prize, tax refund, ZUS, utility cut-off, e-TOLL, CEO gift cards, romance, job fee and others. Common causes visible in the scores: urgency, money amounts, unknown domains and authority claims (CBŚP, Urząd Skarbowy, ZUS, PGE) add few or no points; many scams carry only the 8-point baseline.

### Examples of false alarms (scored medium)

- `h-l04`, `h-l05`, `h-l23`, `h-l34` delivery messages, 39 points each: ordinary „paczka w drodze / w paczkomacie / doręczona / płatność przy odbiorze” notices. The *Delivery message* type alone pushes harmless messages to medium (same pattern as the known dev-set mismatch `legitimate-delivery`).
- `h-l19` SMS, 34: a genuine BLIK expiry notice („Jeśli to nie Ty, zignoruj”).
- `h-l47` bank, 36: new card sent by post, activate with **your own** PIN.

## What this means

The analyzer is conservative about delivery/BLIK keywords but misses most scams that do not use its narrow credential/link patterns. Any rule changes made in response to these errors must be tested on a **new** held-out set; this one is spent once rules are tuned on it.
