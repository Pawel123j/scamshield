# Local rule set

ScamShield scores a message with the rules below, entirely in the browser. Each matched rule
adds its points once; the result screen lists every matched rule with its explanation and the
words that matched („Dopasowanie”). Message type and a few rule combinations add context points
(see `typeRiskBoost` and `addSynergyBreakdown` in [lib/scamAnalyzer.ts](../lib/scamAnalyzer.ts)).
Bands: 0–30 low, 31–60 medium, 61–100 high.

**The rules do not guarantee detection.** They match known wording of common Polish scams. A new
scheme, unusual wording, typos or obfuscation can score low, and an ordinary message can score
medium. The score is not a probability. Verify any request for money, data or access through an
official channel you find yourself.

| Rule id | Label shown | Points | Severity | Explanation shown to the user |
| --- | --- | --- | --- | --- |
| `suspicious-link` | Wiadomość zawiera link | 18 | medium | Link może prowadzić do fałszywej strony banku, kuriera lub płatności. Sam link nie dowodzi oszustwa. |
| `shortened-link` | Skrócony link | 22 | high | Skrócony link ukrywa adres docelowy i utrudnia jego sprawdzenie. |
| `lookalike-domain` | Adres strony udaje usługę | 20 | high | Domena złożona z nazwy usługi i słów typu „weryfikacja”, „dopłata”, „odbiór” lub „login” to częsty wzorzec fałszywych stron. Prawdziwe firmy zwykle używają swojej głównej domeny. |
| `risky-file` | Plik do pobrania lub archiwum | 25 | high | Archiwa (.zip, .rar) i pliki instalacyjne (.apk, .exe) z nieoczekiwanej wiadomości mogą zawierać złośliwe oprogramowanie. |
| `fake-bank-wording` | Treść związana z bankiem | 18 | medium | Wiadomość dotyczy bankowości. Sprawdź ją przez oficjalną aplikację lub numer banku. |
| `delivery-mention` | Wzmianka o przesyłce | 6 | low | Wiadomość dotyczy paczki lub kuriera. Sama wzmianka jest zwykle niegroźna; uważaj, gdy pojawia się dopłata lub link. |
| `delivery-scam-wording` | Dopłata do przesyłki | 24 | high | Niewielkie dopłaty, cło lub „korekta adresu” przesyłki bywają pretekstem do przekierowania na fałszywą stronę płatności. |
| `blik-request` | Wzmianka o BLIK lub prośba o kod | 18 | high | Kod BLIK może umożliwić natychmiastową wypłatę pieniędzy. Nie podawaj go w wiadomości ani podczas rozmowy. |
| `blik-transfer-request` | Prośba o przekazanie kodu BLIK | 30 | high | Ktoś prosi o wygenerowanie, wysłanie lub „pożyczenie” kodu BLIK. Kod daje odbiorcy dostęp do Twoich pieniędzy. |
| `code-relay` | Prośba o przekazanie kodu z SMS | 65 | high | Kody z SMS służą do logowania, rejestracji lub potwierdzania płatności. Historia o kodzie „wysłanym przez pomyłkę” lub prośba o odesłanie kodu to typowy sposób przejęcia konta. |
| `card-data-request` | Prośba o dane karty | 25 | high | Nie przekazuj pełnych danych karty, CVV/CVC ani daty ważności przez link otrzymany w wiadomości. |
| `personal-data-request` | Wzmianka o poufnych danych | 26 | high | PESEL, numer dowodu, login, hasło i PIN to dane poufne. Nie przekazuj ich nadawcy. |
| `direct-credential-request` | Bezpośrednia prośba o poufne dane | 65 | high | Polecenie przesłania hasła, PIN-u, danych karty lub kodu autoryzacji to silny sygnał ostrzegawczy. Nie przekazuj tych danych nadawcy. |
| `safe-account-transfer` | Przelew na „bezpieczne” konto | 40 | high | Bank ani policja nigdy nie każą przelewać oszczędności na „konto techniczne” lub „bezpieczny rachunek”. To jeden z najczęstszych scenariuszy kradzieży. |
| `cash-handover` | Przekazanie gotówki obcej osobie | 35 | high | Prośba o wypłatę gotówki i przekazanie jej kurierowi, „adwokatowi” lub „policjantowi” to klasyczne oszustwo „na wnuczka” lub „na policjanta”. |
| `fraud-pretext` | Typowa historia oszustów | 20 | medium | Wypadek bliskiej osoby, kaucja, „kredyt na Twoje dane”, „tajna akcja policji” lub zawirusowany komputer to częste preteksty do wyłudzenia pieniędzy lub dostępu. |
| `impersonation-claim` | Ktoś podaje się za inną osobę lub instytucję | 15 | medium | Opis „przedstawia się jako” lub „podaje się za” oznacza, że tożsamości rozmówcy nie potwierdzono. Rozłącz się i oddzwoń na oficjalny numer. |
| `authority-name` | Powołanie się na urząd, policję lub firmę | 10 | medium | Oszuści często podszywają się pod policję, urząd skarbowy, ZUS, BIK, dostawców energii lub pomoc techniczną. Samo powołanie się na instytucję nie potwierdza nadawcy. |
| `money-request` | Prośba o przelew lub zapłatę | 20 | medium | Wiadomość każe przelać, wpłacić lub zapłacić pieniądze. Sprawdź zobowiązanie niezależnie, np. w oficjalnej aplikacji lub u znajomego przez telefon. |
| `advance-fee` | Opłata z góry za wypłatę, nagrodę lub pracę | 35 | high | Żądanie „opłaty administracyjnej”, „podatku”, „depozytu” lub kosztu wysyłki, zanim dostaniesz wygraną, zysk czy pracę, to typowe oszustwo zaliczkowe. |
| `receive-money-lure` | Obietnica wypłaty, zwrotu lub odbioru pieniędzy | 28 | high | „Aby otrzymać środki”, „odbierz zwrot” czy „potwierdź otrzymanie płatności” to częsty pretekst do wyłudzenia danych karty lub logowania do banku. |
| `login-lure` | Logowanie do banku lub konta przez wiadomość | 25 | high | Prośba o zalogowanie się przez link, formularz lub „wybór banku” z wiadomości to sposób na przechwycenie loginu i hasła. Wpisuj adres banku samodzielnie. |
| `invoice-account-change` | Zmiana numeru konta do płatności | 30 | high | Wiadomość o „nowym numerze rachunku” kontrahenta to typowe oszustwo na fakturę. Potwierdź zmianę telefonicznie pod numerem znanym z wcześniejszych kontaktów. |
| `callback-request` | Prośba o pilne oddzwonienie | 15 | medium | Prośba o telefon pod podany numer (zwłaszcza płatny 70x) lub naciśnięcie klawisza w nagraniu może prowadzić do oszusta lub drogiego połączenia. |
| `urgency-pressure` | Presja czasu | 15 | medium | Oszuści wywierają presję, aby skłonić do działania bez spokojnego sprawdzenia sytuacji. |
| `threats` | Groźby lub konsekwencje | 22 | high | Groźby blokady konta, odcięcia usług, kary, sądu lub policji mogą służyć manipulacji. |
| `investment-promise` | Obietnica zysku z inwestycji | 24 | high | Gwarantowany lub bardzo szybki zysk jest silnym sygnałem ostrzegawczym. |
| `easy-money` | Łatwy zarobek | 20 | medium | Wysoki zarobek za proste czynności (polubienia, oceny produktów) zwykle kończy się prośbą o wpłatę lub dane. |
| `crypto-scam` | Treść związana z kryptowalutami | 18 | high | Obietnice zysku i opłaty za wypłatę środków często występują na fałszywych platformach inwestycyjnych. |
| `too-good-to-be-true` | Nierealistyczna oferta | 16 | medium | Wysokie nagrody, pewny zysk i prezenty mogą mieć na celu uśpienie czujności. |
| `unknown-sender` | Nieznany nadawca lub nowy numer | 12 | medium | Historia o nowym numerze telefonu może być próbą podszycia się pod kogoś z rodziny. |
| `secrecy` | Prośba o zachowanie tajemnicy | 22 | high | Prośba o tajemnicę lub o niekontaktowanie się z nikim może odciąć od pomocy rodziny lub banku. |
| `remote-access` | Prośba o zdalny dostęp | 32 | high | AnyDesk, TeamViewer, QuickSupport i zdalny pulpit mogą dać przestępcy kontrolę nad urządzeniem. |
| `click-or-confirm` | Polecenie kliknięcia lub potwierdzenia | 15 | medium | Polecenie kliknięcia, potwierdzenia, logowania, weryfikacji lub aktualizacji danych wymaga sprawdzenia nadawcy. |
| `suspicious-formatting` | Nietypowy zapis wiadomości | 10 | medium | Wiele wykrzykników, długie ciągi znaków, wielkie litery lub numery mogą występować w masowych wiadomościach. |

## How warnings are handled

- **Credential rules** (`credentialContext`): signals are reduced only when the *whole* message
  is a recognised safety instruction such as „Bank nigdy nie poprosi o PIN ani kod BLIK.”
  (unchanged, see [RULE_EVALUATION.md](RULE_EVALUATION.md)).
- **Money and authority rules** (`warningAware`): a sentence that clearly is a warning („Uwaga na
  oszustów.”, „Nigdy nie prosimy o przelew na konto techniczne…”, „Policja ostrzega…”) is
  skipped. A sentence with an exception („ale”, „oprócz”, „chyba że”) is not skipped, and every
  other sentence is checked as usual, so a warning cannot hide a request elsewhere.
- A plain parcel mention (`delivery-mention`, 6 points) no longer triggers the delivery context;
  only a fee, a link or card data does.

## Known limits

- Quotes in lessons („oszust pisze: Prześlij mi kod…”) look like real requests and score high.
- Spaced-out or misspelt words (`W y ś l i j`) and new scam stories are not recognised.
- Genuine cash-on-delivery notices and genuine card-block notices score medium.
- Only Polish (and a little English) wording is covered.

Tests: `tests/rule-cases.json` (ordinary, suspicious and borderline examples with the signals each
must show) is checked by `tests/ruleCases.test.ts`; that test also fails if a rule is missing
from this page.
