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

- Scores a message with a transparent, local rule set and explains the matched indicators.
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

The Vitest suite covers analysis, saved history normalization, and storage failures. The [dated synthetic evaluation](docs/RULE_EVALUATION.md) includes a baseline, raw results and four remaining mismatches; its 26/30 expected bands are not a real-world accuracy claim. A separate [held-out set of 100 new synthetic messages](docs/HOLDOUT_EVALUATION.md) (labels fixed before the run) shows 27/50 scams missed and 6/50 ordinary messages flagged as medium (`npm run evaluate:holdout`). Playwright exercises the actual production build: quota-error retry, 75-result retention across navigation/reload, cache cleanup, current online HTML and the offline fallback. Chromium runs with its sandbox enabled.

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

The score is a heuristic aid, not a probability or a guarantee of safety. The rule set has not been measured against a representative labeled Polish and English corpus. Do not paste passwords, full card numbers, PESEL, or banking credentials. Browser history is local and unencrypted; clear it on shared devices.
