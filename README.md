# ScamShield Senior

ScamShield Senior is an educational assistant for checking suspicious SMS messages, emails, and call descriptions. The analysis uses local rules in the browser; submitted text is not sent to an AI service or remote API.

## Run it locally

Use Node.js 24 (`engines: >=24 <25`), matching CI and Docker. On another major version `npm ci` prints an `EBADENGINE` warning and continues; treat results from such a run as unverified. Install the locked dependencies:

```bash
npm ci
npm run dev
```

Open the local address printed by Next.js and choose **Analizuj** or open `/analyze`. Paste a message, select its type, and run the check. The result explains matched signals and suggested next steps. You can also try a sample message and review saved results at `/history`.

First check that the setup works, with synthetic input on `/analyze`:

| Input in „Treść wiadomości” | Expected result |
|---|---|
| only spaces | the error „Wklej wiadomość lub wybierz przykład poniżej.”, no result, nothing saved to history |
| `Cześć, będę na obiedzie o 18. Kupię chleb.` | `8/100`, low risk, „Nie wykryto typowych sygnałów oszustwa.”, one history entry |

`npm run dev` rewrites `next-env.d.ts` and creates an untracked `AGENTS.md`; `npm run build` regenerates `public/sw.js` with a new cache hash. These local changes are expected; do not commit them unless you mean to.

![ScamShield mobile analyzer with a Polish analysis result](public/screenshots/mobile-analyzer.png)

This screenshot is captured from the production build in Chromium at 390 × 844.

## What the demo does

- Scores a message with a transparent, local rule set of 34 rules plus a formatting check ([list and explanations](docs/RULES.md)): links and look-alike domains, delivery fees, BLIK and SMS-code requests, credential requests, „safe account” transfers, cash handover, fake police/bank/office callers, advance fees, payout lures, invoice account changes, remote access, secrecy, urgency and threats.
- Explains every result: each matched rule is shown with its explanation, the words that matched and its points, plus the context and combination points that make up the score. Every flagged result also says that the rules do not guarantee detection.
- Ships 10 synthetic sample messages on `/analyze` (ordinary and suspicious).
- Stores up to 75 analysis results in browser `localStorage`. When storage is blocked or full, the result stays usable in the current tab and the page offers a retry.
- Registers a service worker in production. Navigation uses the network and falls back to a Polish offline page; the cache contains that fallback plus bounded Next.js static assets, never application HTML. Cache names follow the current app source, old versions are removed during activation, and the user sees a refresh prompt when an update takes control.
- Keeps the analyzer, result, sample messages, and history in Polish. Some secondary educational pages in the wider demo still contain English copy.

## Checks

```bash
npm run lint
npm run typecheck
npm run test:run
npm run evaluate:rules
npm run security:check
npm run build
```

The Vitest suite covers analysis, saved history normalization, and storage failures. `tests/rule-cases.json` holds synthetic ordinary, suspicious and borderline messages; `tests/ruleCases.test.ts` checks each one's risk band, the signals it must (or must not) show, and that the explanation lists matched words, points and the disclaimer. The [dated synthetic evaluation](docs/RULE_EVALUATION.md) gives 28/30 expected bands on the development set; that is not a real-world accuracy claim.

Held-out checks ([details](docs/HOLDOUT_EVALUATION.md)), labels fixed before each run:

| Set | Rules | Missed scams | False alarms |
| --- | --- | --- | --- |
| 100 messages, 2026-12-07 | before the 2026-12-14 rule update | 27/50 | 6/50 |
| 60 new messages, 2026-12-14 | after the update, run once | 0/30 | 1/30 |

The 2026-12-07 set was used to develop the update, so it no longer counts as held out. The 2026-12-14 set was written by the same author as the rules: treat it as a smoke check, not a detection rate. Reproduce with `SCAM_HOLDOUT_FILE=holdout-2026-12-14.json npm run evaluate:holdout`. Playwright exercises the actual production build: quota-error retry, 75-result retention across navigation/reload, cache cleanup, current online HTML and the offline fallback. Chromium runs with its sandbox enabled.

```bash
python -m venv .venv-e2e
. .venv-e2e/bin/activate
python -m pip install -r e2e/requirements.txt
python -m playwright install chromium
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium python -m pytest -q e2e
```

The tests start `next start` from the existing `.next` folder, so run `npm run build` first. CI uses Python 3.12. Chromium's sandbox must start: run as a non-root user, and on Ubuntu 24.04 allow unprivileged user namespaces (`sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, as CI does). Otherwise every test fails at browser launch with "Chromium sandboxing failed".

## Docker demo

```bash
docker build -t scamshield:local .
docker run --rm -p 127.0.0.1:3000:3000 scamshield:local
```

The default target (`runner`) is a multi-stage production image: it runs `npm run build` and serves the standalone output with `node server.js` as the unprivileged `node` user. CI builds the same target with the committed dependency patch and checks the real `/analyze` response. For the development server instead, build with `--target dev`. Production-build browser tests run separately with `next start`. Docker needs a running daemon; it is not required for the steps above.

The braces parser patch stays installed and is verified on every `npm run security:check`. Its audit exception has a review deadline of **2026-12-16** that applies only while `npm audit` reports GHSA-vfj7-8cjw-p6xm; the advisory was withdrawn on 2026-10-23, so the date alone no longer fails the gate. See [the security record](SECURITY_PATCH.md).

## Limits

**The rules do not guarantee that a scam will be detected.** They match the wording of known Polish scam patterns: a new scheme, unusual wording, typos or spaced-out letters can score low, and an ordinary message (for example a real cash-on-delivery notice or card-block notice) can score medium. Quoted scam examples in lessons score as real requests. The score is a heuristic aid, not a probability or a guarantee of safety. The rule set has not been measured against a representative labeled Polish and English corpus. Do not paste passwords, full card numbers, PESEL, or banking credentials. Browser history is local and unencrypted; clear it on shared devices.
