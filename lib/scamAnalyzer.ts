import { categoryLabels } from "@/lib/labels";
import { getRiskLevel } from "@/lib/risk";
import { credentialReplyRequest, directCredentialRequest, withoutProtectiveCredentialSpans } from "@/lib/credentialContext";
import type {
  AnalysisResult,
  ConfidenceLevel,
  MessageType,
  RiskIndicator,
  RiskLevel,
  ScamCategory,
  ScoringBreakdownItem
} from "@/lib/types";

export const MAX_ANALYSIS_INPUT_LENGTH = 5000;

/** Shown with every flagged result: the rule set is local and incomplete. */
export const RULES_DISCLAIMER = "Lokalne reguły nie gwarantują wykrycia oszustwa: mogą przeoczyć nowy schemat lub ostrzec przed zwykłą wiadomością.";

type RuleDefinition = {
  id: string;
  label: string;
  description: string;
  points: number;
  severity: RiskLevel;
  category: ScamCategory;
  patterns: RegExp[];
  /** Every one of these must also match, e.g. a delivery word for a delivery fee. */
  requires?: RegExp[];
  /** Match against the message with credential safety instructions removed. */
  credentialContext?: boolean;
  /** Ignore sentences that are clearly warnings ("Nigdy nie prosimy o…"). */
  warningAware?: boolean;
};

// Unicode-aware word boundaries: JavaScript's \b treats Polish letters (ą, ę, ś, ż…) as
// non-word characters, so `\bprzekaż\b` would never match. New rules use these instead.
const B = String.raw`(?<![\p{L}\p{N}_])`;
const E = String.raw`(?![\p{L}\p{N}_])`;

/** Case-insensitive, Unicode-aware alternation of whole words or phrases. */
function words(...alternatives: string[]) {
  return new RegExp(`${B}(?:${alternatives.join("|")})${E}`, "iu");
}

const linkTlds = "pl|com|net|org|eu|info|top|xyz|ru|ua|by|cn|click|quest|zip|live|site|online|shop|store|app|io|link|biz|cc|example|support|help|vip|icu|cfd|sbs|lat";

const rules: RuleDefinition[] = [
  {
    id: "suspicious-link",
    label: "Wiadomość zawiera link",
    description: "Link może prowadzić do fałszywej strony banku, kuriera lub płatności. Sam link nie dowodzi oszustwa.",
    points: 18,
    severity: "medium",
    category: "phishing",
    patterns: [
      /\bhttps?:\/\/[^\s]+/i,
      /\bwww\.[^\s]+/i,
      new RegExp(String.raw`(?<![@\p{L}\p{N}_.\/-])[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9-]+)*\.(?:${linkTlds})(?![\p{L}\p{N}_-])(?:\/[^\s]*)?`, "iu")
    ]
  },
  {
    id: "shortened-link",
    label: "Skrócony link",
    description: "Skrócony link ukrywa adres docelowy i utrudnia jego sprawdzenie.",
    points: 22,
    severity: "high",
    category: "phishing",
    patterns: [/\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|shorturl\.at|rebrand\.ly|is\.gd|ow\.ly)\/[^\s]*/i]
  },
  {
    id: "lookalike-domain",
    label: "Adres strony udaje usługę",
    description: "Domena złożona z nazwy usługi i słów typu „weryfikacja”, „dopłata”, „odbiór” lub „login” to częsty wzorzec fałszywych stron. Prawdziwe firmy zwykle używają swojej głównej domeny.",
    points: 20,
    severity: "high",
    category: "phishing",
    patterns: [
      new RegExp(String.raw`(?<![\p{L}\p{N}_.\/-])(?=[a-z0-9-]*-)(?=[a-z0-9-]*(?:login|logowan|weryfik|verif|secur|bezpiecz|check|konto|account|pomoc|support|doplat|oplat|platnos|wyplat|odbior|odbierz|zwrot|nagrod|prezent|bon|blokad|odblokuj|aktywac|aktualiz|update|zaleglos|naleznos|mandat|termin|korekt|adres|paczk|przesylk|celn|odprawa|haslo|wygas))[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,10}(?![\p{L}\p{N}_-])`, "iu")
    ]
  },
  {
    id: "risky-file",
    label: "Plik do pobrania lub archiwum",
    description: "Archiwa (.zip, .rar) i pliki instalacyjne (.apk, .exe) z nieoczekiwanej wiadomości mogą zawierać złośliwe oprogramowanie.",
    points: 25,
    severity: "high",
    category: "phishing",
    patterns: [/[\p{L}\p{N}_-]+\.(?:apk|zip|rar|7z|exe|scr|js|iso|bat)(?![\p{L}\p{N}_])/iu]
  },
  {
    id: "fake-bank-wording",
    label: "Treść związana z bankiem",
    description: "Wiadomość dotyczy bankowości. Sprawdź ją przez oficjalną aplikację lub numer banku.",
    points: 18,
    severity: "medium",
    category: "banking_fraud",
    patterns: [
      /\b(?:bank|konto|rachunek|przelew|autoryzacja|transakcja|konsultant banku|banking|transaction|verify account)\b/i,
      /\b(?:sesja wygasła|sesja wygasla|dział bezpieczeństwa banku|dzial bezpieczenstwa banku)\b/i
    ]
  },
  {
    id: "delivery-mention",
    label: "Wzmianka o przesyłce",
    description: "Wiadomość dotyczy paczki lub kuriera. Sama wzmianka jest zwykle niegroźna; uważaj, gdy pojawia się dopłata lub link.",
    points: 6,
    severity: "low",
    category: "delivery_scam",
    patterns: [/\b(?:paczka|paczkę|paczki|przesyłka|przesyłkę|przesylka|kurier|inpost|dpd|dhl|gls|fedex|delivery|doręczenie|doreczenie)\b/i]
  },
  {
    id: "delivery-scam-wording",
    label: "Dopłata do przesyłki",
    description: "Niewielkie dopłaty, cło lub „korekta adresu” przesyłki bywają pretekstem do przekierowania na fałszywą stronę płatności.",
    points: 24,
    severity: "high",
    category: "delivery_scam",
    requires: [words("paczk\\p{L}*", "przesyłk\\p{L}*", "przesylk\\p{L}*", "kurier\\p{L}*", "inpost", "dpd", "dhl", "gls", "fedex", "poczta polska", "delivery", "doręcz\\p{L}*", "dostaw\\p{L}*")],
    patterns: [
      words("dopłat\\p{L}*", "doplat\\p{L}*", "opłat\\p{L}*", "oplat\\p{L}*", "opłać", "oplac", "cło", "cła", "clo", "cla", "odpraw\\p{L}* celn\\p{L}*", "należnoś\\p{L}* celn\\p{L}*", "naleznos\\p{L}* celn\\p{L}*", "uiść", "uisc", "zapłać", "zaplac", "brakuje\\s+\\d+[,.]?\\d*\\s*z[łl]")
    ]
  },
  {
    id: "blik-request",
    credentialContext: true,
    label: "Wzmianka o BLIK lub prośba o kod",
    description: "Kod BLIK może umożliwić natychmiastową wypłatę pieniędzy. Nie podawaj go w wiadomości ani podczas rozmowy.",
    points: 18,
    severity: "high",
    category: "blik_fraud",
    patterns: [words("blik(?:a|iem|u)?"), /\b(?:podaj|wyślij|wyslij|wygeneruj|prześlij|przeslij) kod(?:\s+(?:SMS|autoryzacyjny|weryfikacyjny))?(?![\p{L}\p{N}_]|\s+(?:pocztowy|rabatowy))\b/iu]
  },
  {
    id: "blik-transfer-request",
    credentialContext: true,
    label: "Prośba o przekazanie kodu BLIK",
    description: "Ktoś prosi o wygenerowanie, wysłanie lub „pożyczenie” kodu BLIK. Kod daje odbiorcy dostęp do Twoich pieniędzy.",
    points: 30,
    severity: "high",
    category: "blik_fraud",
    patterns: [
      new RegExp(String.raw`${B}(?:podaj|wyślij|wyslij|wygeneruj|wygenerować|wygenerowac|prześlij|przeslij|podeślij|podeslij|przekaż|przekaz|potrzebuję|potrzebuje|pożycz\p{L}*|pozycz\p{L}*)(?:\s+\S+){0,3}?\s+(?:kod\p{L}*\s+)?blik\p{L}*${E}`, "iu"),
      words("przez\\s+(?:kod\\s+)?blik\\p{L}*", "blik\\p{L}*\\s+na\\s+\\d+")
    ]
  },
  {
    id: "code-relay",
    credentialContext: true,
    label: "Prośba o przekazanie kodu z SMS",
    description: "Kody z SMS służą do logowania, rejestracji lub potwierdzania płatności. Historia o kodzie „wysłanym przez pomyłkę” lub prośba o odesłanie kodu to typowy sposób przejęcia konta.",
    points: 65,
    severity: "high",
    category: "identity_theft",
    patterns: [
      new RegExp(String.raw`${B}kod\p{L}*[\s\S]{0,140}?${B}(?:prześlij|przeslij|przekaż|przekaz|wyślij|wyslij|podeślij|podeslij|odeślij|odeslij|podaj|podyktuj|odczytaj)\s+(?:mi\s+|nam\s+)?(?:go|ten\s+kod|kod)${E}`, "iu"),
      new RegExp(String.raw`${B}(?:prześlij|przeslij|przekaż|przekaz|wyślij|wyslij|podeślij|podeslij|odeślij|odeslij|podyktuj)\s+(?:mi\s+|nam\s+)?(?:ten\s+)?kod${E}(?!\s+(?:pocztowy|rabatowy|promocyjny|odbioru))`, "iu"),
      new RegExp(String.raw`${B}(?:mi|nam)\s+go\s+(?:przekazać|przekazac|przesłać|przeslac|wysłać|wyslac|podać|podac|podyktować|podyktowac)${E}`, "iu"),
      new RegExp(String.raw`${B}przez\s+(?:pomyłkę|pomylke|przypadek)${E}[^.]{0,80}${B}kod|${B}kod\p{L}*[^.]{0,80}${B}przez\s+(?:pomyłkę|pomylke|przypadek)${E}`, "iu")
    ]
  },
  {
    id: "card-data-request",
    credentialContext: true,
    label: "Prośba o dane karty",
    description: "Nie przekazuj pełnych danych karty, CVV/CVC ani daty ważności przez link otrzymany w wiadomości.",
    points: 25,
    severity: "high",
    category: "identity_theft",
    patterns: [
      /\b(?:cvv|cvc|numer karty|dane karty|podaj dane karty|card number|expiry|data ważności|data waznosci)\b/i,
      words("potwierdź\\s+kartę", "potwierdz\\s+karte", "zaktualizuj\\s+dane\\s+karty", "wpisz\\s+dane\\s+karty", "zapłać\\s+kartą", "zaplac\\s+karta")
    ]
  },
  {
    id: "personal-data-request",
    credentialContext: true,
    label: "Wzmianka o poufnych danych",
    description: "PESEL, numer dowodu, login, hasło i PIN to dane poufne. Nie przekazuj ich nadawcy.",
    points: 26,
    severity: "high",
    category: "identity_theft",
    patterns: [
      // „własny PIN” w instrukcji aktywacji karty to nie prośba o PIN.
      /\b(?:pesel|podaj pesel|numer dowodu|dowód osobisty|dowod osobisty|login|hasło|haslo|password|(?<!własny\s|wlasny\s)pin)\b/i,
      /\b(?:potwierdź dane|potwierdz dane|confirm your details|verify your identity|verify your account|dane logowania)\b/i,
      words("danymi\\s+logowania", "nazwisko\\s+panieńskie", "nazwisko\\s+panienskie", "dane\\s+osobowe", "swoje\\s+dane\\s+osobowe", "loginu", "hasła", "hasla")
    ]
  },
  {
    id: "direct-credential-request",
    credentialContext: true,
    label: "Bezpośrednia prośba o poufne dane",
    description: "Polecenie przesłania hasła, PIN-u, danych karty lub kodu autoryzacji to silny sygnał ostrzegawczy. Nie przekazuj tych danych nadawcy.",
    points: 65,
    severity: "high",
    category: "identity_theft",
    patterns: [directCredentialRequest, credentialReplyRequest]
  },
  {
    id: "safe-account-transfer",
    warningAware: true,
    label: "Przelew na „bezpieczne” konto",
    description: "Bank ani policja nigdy nie każą przelewać oszczędności na „konto techniczne” lub „bezpieczny rachunek”. To jeden z najczęstszych scenariuszy kradzieży.",
    points: 40,
    severity: "high",
    category: "banking_fraud",
    patterns: [
      words("kont\\p{L}*\\s+techniczn\\p{L}*", "bezpieczn\\p{L}*\\s+(?:rachun\\p{L}*|kont\\p{L}*)", "rachun\\p{L}*\\s+(?:pomocnicz\\p{L}*|techniczn\\p{L}*|zastępcz\\p{L}*|zastepcz\\p{L}*)", "nowy,?\\s+bezpieczny\\s+rachunek"),
      new RegExp(String.raw`${B}(?:przelej|przelać|przelac|przenieś|przenies|przenieść|przeniesc|przelewać|przelewac)(?:\s+\S+){0,2}?\s+(?:wszystkie\s+|swoje\s+)?(?:środki|srodki|oszczędności|oszczednosci)${E}`, "iu")
    ]
  },
  {
    id: "cash-handover",
    warningAware: true,
    label: "Przekazanie gotówki obcej osobie",
    description: "Prośba o wypłatę gotówki i przekazanie jej kurierowi, „adwokatowi” lub „policjantowi” to klasyczne oszustwo „na wnuczka” lub „na policjanta”.",
    points: 35,
    severity: "high",
    category: "social_engineering",
    patterns: [
      new RegExp(String.raw`${B}(?:przekaz\p{L}*|przekaż|oddaj\p{L}*|wręcz\p{L}*|wrecz\p{L}*|wypłac\p{L}*|wyplac\p{L}*)(?:\s+\S+){0,2}?\s+(?:gotówk\p{L}*|gotowk\p{L}*)${E}`, "iu"),
      new RegExp(String.raw`${B}(?:gotówk\p{L}*|gotowk\p{L}*|pieniądz\p{L}*|pieniadz\p{L}*)\s+(?:\S+\s+){0,2}?(?:odbierze|przekaż\p{L}*|przekaz\p{L}*)\s+(?:\S+\s+){0,1}?(?:kurier\p{L}*|kierowc\p{L}*|adwokat\p{L}*|posłaniec|poslaniec|policjant\p{L}*|osob\p{L}*)${E}`, "iu"),
      new RegExp(String.raw`${B}(?:kurier\p{L}*|kierowca|adwokat|mecenas|posłaniec|poslaniec|policjant|znajomy)(?:\s+\S+){0,2}?\s+(?:przyjdzie|przyjedzie|odbierze)\s+po\s+(?:pieniądze|pieniadze|gotówkę|gotowke)${E}`, "iu"),
      words("przyjdzie\\s+(?:adwokat|kurier|mecenas|policjant)\\s+po\\s+(?:pieniądze|pieniadze|gotówkę|gotowke)", "przekazanie\\s+gotówki", "przekazanie\\s+gotowki")
    ]
  },
  {
    id: "fraud-pretext",
    warningAware: true,
    label: "Typowa historia oszustów",
    description: "Wypadek bliskiej osoby, kaucja, „kredyt na Twoje dane”, „tajna akcja policji” lub zawirusowany komputer to częste preteksty do wyłudzenia pieniędzy lub dostępu.",
    points: 20,
    severity: "medium",
    category: "social_engineering",
    patterns: [
      words("(?:po\\s+)?wypad(?:ek|ku)", "miał(?:em|am|a)?\\s+wypadek", "kaucj\\p{L}*", "aresztowan\\p{L}*", "zatrzyman\\p{L}*\\s+przez\\s+policj\\p{L}*", "pilną\\s+operacj\\p{L}*", "pilna\\s+operacj\\p{L}*", "na\\s+operacj\\p{L}*"),
      words("kredyt\\p{L}*\\s+na\\s+(?:pana|pani|twoje|moje|pańskie|panskie)\\s+dane", "wniosek\\s+kredytow\\p{L}*", "tajn\\p{L}*\\s+akcj\\p{L}*", "w\\s+ramach\\s+(?:tajnej\\s+)?akcji", "współpracuje\\s+z\\s+przestępcami", "wspolpracuje\\s+z\\s+przestepcami", "ktoś\\s+(?:właśnie\\s+|wlasnie\\s+)?(?:wypłaca|wyplaca|próbuje|probuje)", "ktos\\s+(?:wlasnie\\s+)?(?:wyplaca|probuje)"),
      words("(?:komputer|telefon)\\s+jest\\s+zawirusowany", "utknął(?:em)?", "utknęłam", "utknelam", "utknalem", "zatrzymali\\s+(?:mój|moj|mi)?\\s*bagaż", "na\\s+misji", "przesłać\\s+ci\\s+paczkę")
    ]
  },
  {
    id: "impersonation-claim",
    warningAware: true,
    label: "Ktoś podaje się za inną osobę lub instytucję",
    description: "Opis „przedstawia się jako” lub „podaje się za” oznacza, że tożsamości rozmówcy nie potwierdzono. Rozłącz się i oddzwoń na oficjalny numer.",
    points: 15,
    severity: "medium",
    category: "social_engineering",
    patterns: [words("podaje\\s+się\\s+za", "podający\\s+się\\s+za", "podająca\\s+się\\s+za", "podając\\p{L}*\\s+się\\s+za", "przedstawia\\s+się\\s+jako", "rzekom\\p{L}*", "udaje\\s+(?:pracownika|policjanta|konsultanta)", "twierdzi,?\\s+że\\s+jest")]
  },
  {
    id: "authority-name",
    warningAware: true,
    label: "Powołanie się na urząd, policję lub firmę",
    description: "Oszuści często podszywają się pod policję, urząd skarbowy, ZUS, BIK, dostawców energii lub pomoc techniczną. Samo powołanie się na instytucję nie potwierdza nadawcy.",
    points: 10,
    severity: "medium",
    category: "social_engineering",
    patterns: [words("cbśp", "cbsp", "policjant\\p{L}*", "oficer\\p{L}*\\s+policji", "funkcjonariusz\\p{L}*", "prokurator\\p{L}*", "urząd\\s+skarbowy", "urzad\\s+skarbowy", "e-urząd\\p{L}*", "e-urzad\\p{L}*", "zus", "bik", "pomoc\\p{L}*\\s+technicz\\p{L}*", "dział\\s+it", "dzial\\s+it", "z\\s+zarządu", "z\\s+zarzadu", "prezes", "ze\\s+szpitala", "pge", "tauron", "enea", "energa", "e-toll", "profil\\s+zaufany", "fotoradar\\p{L}*")]
  },
  {
    id: "money-request",
    warningAware: true,
    label: "Prośba o przelew lub zapłatę",
    description: "Wiadomość każe przelać, wpłacić lub zapłacić pieniądze. Sprawdź zobowiązanie niezależnie, np. w oficjalnej aplikacji lub u znajomego przez telefon.",
    points: 20,
    severity: "medium",
    category: "social_engineering",
    patterns: [
      words("przelej", "przelać", "przelac", "wpłać", "wplac", "wpłacić", "wplacic", "wpłacisz", "wplacisz", "zapłać", "zaplac", "zapłacić", "zaplacic", "opłać", "oplac", "ureguluj", "uiść", "uisc", "dopłać", "doplac", "opłacenie", "oplacenie", "płacąc", "placac", "zrealizować\\s+płatność", "zrealizowac\\s+platnosc"),
      new RegExp(String.raw`${B}(?:potrzebuję|potrzebuje|pożyczysz|pozyczysz|pożycz|pozycz)(?:\s+\S+){0,3}?\s+\d[\d\s]*(?:zł|zl|euro|dolar\p{L}*|usd|eur)${E}`, "iu"),
      words("karty?\\s+podarunkow\\p{L}*", "kart\\p{L}*\\s+podarunkow\\p{L}*", "western\\s+union", "moneygram")
    ]
  },
  {
    id: "advance-fee",
    label: "Opłata z góry za wypłatę, nagrodę lub pracę",
    description: "Żądanie „opłaty administracyjnej”, „podatku”, „depozytu” lub kosztu wysyłki, zanim dostaniesz wygraną, zysk czy pracę, to typowe oszustwo zaliczkowe.",
    points: 35,
    severity: "high",
    category: "investment_scam",
    patterns: [
      words("opłat\\p{L}*\\s+(?:administracyjn|rejestracyjn|aktywacyjn|manipulacyjn|weryfikacyjn)\\p{L}*", "oplat\\p{L}*\\s+(?:administracyjn|rejestracyjn|aktywacyjn|manipulacyjn|weryfikacyjn)\\p{L}*", "wpłat\\p{L}*\\s+(?:aktywacyjn|rejestracyjn|weryfikacyjn)\\p{L}*", "wplat\\p{L}*\\s+(?:aktywacyjn|rejestracyjn|weryfikacyjn)\\p{L}*", "depozyt\\p{L}*", "przelew\\s+weryfikacyjny"),
      new RegExp(String.raw`${B}(?:aby|żeby|zeby|by)\s+(?:odblokować|odblokowac|wypłacić|wyplacic)\s+(?:wypłatę|wyplate|środki|srodki|zysk|pieniądze|pieniadze)${E}|${B}(?:odblokować|odblokowac)\s+wypłat\p{L}*`, "iu"),
      new RegExp(String.raw`${B}(?:podat\p{L}*|opłat\p{L}*|oplat\p{L}*)[^.]{0,40}${B}(?:odblok\p{L}*|wypłat\p{L}*|wyplat\p{L}*)${E}|${B}(?:zapłać|zaplac|płacąc|placac|zapłacisz)\s+(?:tylko\s+)?\d+[,.]?\d*\s*z[łl]\s+za\s+(?:wysyłkę|wysylke|dostawę|dostawe)${E}`, "iu")
    ]
  },
  {
    id: "receive-money-lure",
    label: "Obietnica wypłaty, zwrotu lub odbioru pieniędzy",
    description: "„Aby otrzymać środki”, „odbierz zwrot” czy „potwierdź otrzymanie płatności” to częsty pretekst do wyłudzenia danych karty lub logowania do banku.",
    points: 28,
    severity: "high",
    category: "phishing",
    patterns: [
      new RegExp(String.raw`${B}(?:aby|żeby|zeby|by)\s+(?:go\s+otrzymać|go\s+otrzymac|(?:otrzymać|otrzymac|odebrać|odebrac)\s+(?:środki|srodki|płatność|platnosc|pieniądze|pieniadze|zwrot|wypłatę|wyplate))${E}`, "iu"),
      words("odbierz\\s+(?:zwrot|płatność|platnosc|środki|srodki|pieniądze|pieniadze)", "czekają\\s+na\\s+wypłatę", "czekaja\\s+na\\s+wyplate", "zwrot\\p{L}*\\s+podatku", "nadpłat\\p{L}*\\s+podatku", "nadplat\\p{L}*\\s+podatku", "niewypłacon\\p{L}*", "niewyplacon\\p{L}*", "potwierdź\\s+otrzymanie", "potwierdz\\s+otrzymanie", "odbierz\\s+zwrot")
    ]
  },
  {
    id: "login-lure",
    label: "Logowanie do banku lub konta przez wiadomość",
    description: "Prośba o zalogowanie się przez link, formularz lub „wybór banku” z wiadomości to sposób na przechwycenie loginu i hasła. Wpisuj adres banku samodzielnie.",
    points: 25,
    severity: "high",
    category: "phishing",
    patterns: [
      new RegExp(String.raw`${B}(?:zaloguj|zalogować|zalogowac|logując|logujac)\s+(?:się\s+|sie\s+)?(?:do\s+\S+\s+)?(?:przez|pod|na\s+stronie|w\s+formularzu|tutaj|tu)${E}`, "iu"),
      words("danymi\\s+logowania\\s+do\\s+bank\\p{L}*", "wybierz\\s+swój\\s+bank", "wybierz\\s+swoj\\s+bank", "zachowaj\\s+(?:obecne\\s+)?hasło", "zachowaj\\s+(?:obecne\\s+)?haslo", "logując\\s+się\\s+przez\\s+bank", "logujac\\s+sie\\s+przez\\s+bank")
    ]
  },
  {
    id: "invoice-account-change",
    warningAware: true,
    label: "Zmiana numeru konta do płatności",
    description: "Wiadomość o „nowym numerze rachunku” kontrahenta to typowe oszustwo na fakturę. Potwierdź zmianę telefonicznie pod numerem znanym z wcześniejszych kontaktów.",
    points: 30,
    severity: "high",
    category: "banking_fraud",
    patterns: [
      words("zmian\\p{L}*\\s+(?:numeru\\s+)?(?:rachunku|konta)(?:\\s+bankowego)?", "nowy\\s+numer\\s+(?:rachunku|konta)", "nowe\\s+konto", "nowy\\s+numer\\s+konto", "rachun\\p{L}*\\s+bankow\\p{L}*\\s+uległ\\s+zmianie", "rachun\\p{L}*\\s+bankow\\p{L}*\\s+ulegl\\s+zmianie")
    ]
  },
  {
    id: "callback-request",
    label: "Prośba o pilne oddzwonienie",
    description: "Prośba o telefon pod podany numer (zwłaszcza płatny 70x) lub naciśnięcie klawisza w nagraniu może prowadzić do oszusta lub drogiego połączenia.",
    points: 15,
    severity: "medium",
    category: "phishing",
    patterns: [
      words("oddzwoń", "oddzwon", "numer\\s+zwrotny", "pilny\\s+kontakt", "zadzwoń\\s+pod\\s+numer", "zadzwon\\s+pod\\s+numer", "nacisnąć\\s+1", "nacisnac\\s+1", "naciśnij\\s+1", "nacisnij\\s+1", "połączyć\\s+się\\s+z\\s+konsultantem", "polaczyc\\s+sie\\s+z\\s+konsultantem"),
      /(?<!\d)(?:0\s?)?70[0-9][\s-]?\d{3}[\s-]?\d{3}(?!\d)/
    ]
  },
  {
    id: "urgency-pressure",
    label: "Presja czasu",
    description: "Oszuści wywierają presję, aby skłonić do działania bez spokojnego sprawdzenia sytuacji.",
    points: 15,
    severity: "medium",
    category: "social_engineering",
    patterns: [
      /\b(?:pilnie|natychmiast|teraz|w ciągu 24h|w ciagu 24h|ostatnia szansa|urgent|immediately|act now|today only|nie zwlekaj)\b/i,
      words("piln\\p{L}*", "w\\s+ciągu\\s+\\d+\\s*(?:h|godz\\p{L}*)", "w\\s+ciagu\\s+\\d+\\s*(?:h|godz\\p{L}*)", "jeszcze\\s+dziś", "jeszcze\\s+dzis", "do\\s+jutra", "za\\s+\\d+\\s+godzin\\p{L}*", "zanim\\s+wygaśnie", "zanim\\s+wygasnie", "liczba\\s+miejsc\\s+ograniczona", "wygasa\\s+(?:dziś|dzis|dzisiaj)", "dziś\\s+o\\s+\\d", "dzis\\s+o\\s+\\d")
    ]
  },
  {
    id: "threats",
    warningAware: true,
    label: "Groźby lub konsekwencje",
    description: "Groźby blokady konta, odcięcia usług, kary, sądu lub policji mogą służyć manipulacji.",
    points: 22,
    severity: "high",
    category: "social_engineering",
    patterns: [
      /\b(?:konto zostanie zablokowane|your account will be blocked|blocked account|blokada konta|zablokujemy konto)\b/i,
      /\b(?:policja|prokuratura|sąd|sad|wezwanie do zapłaty|wezwanie do zaplaty|komornik|dług|dlug|debt|court|police)\b/i,
      words("zostanie\\s+(?:dziś\\s+|dzis\\s+)?(?:wyłączon|wylaczon|odłączon|odlaczon|wstrzyman|zamknięt|zamkniet|zawieszon|usunięt|usuniet|zutylizowan|zablokowan)\\p{L}*", "zostaną\\s+usunięte", "zostana\\s+usuniete", "został[oa]?\\s+(?:czasowo\\s+)?zablokowan\\p{L}*", "zostal[oa]?\\s+(?:czasowo\\s+)?zablokowan\\p{L}*", "uniknąć\\s+(?:kary|zawieszenia|postępowania|blokady|odłączenia)", "uniknac\\s+(?:kary|zawieszenia|postepowania|blokady|odlaczenia)", "postępowani\\p{L}*\\s+sądow\\p{L}*", "wyślę\\s+je", "wysle\\s+je", "nagrania\\s+z\\s+twojej\\s+kamery", "zawieszenia\\s+konta", "inaczej\\s+(?:konto|paczka|wiadomości|wiadomosci)")
    ]
  },
  {
    id: "investment-promise",
    label: "Obietnica zysku z inwestycji",
    description: "Gwarantowany lub bardzo szybki zysk jest silnym sygnałem ostrzegawczym.",
    points: 24,
    severity: "high",
    category: "investment_scam",
    patterns: [
      /\b(?:inwestycja|platforma inwestycyjna|szybki zysk|gwarantowany zysk|zarób|zarob|pasywny dochód|pasywny dochod)\b/i,
      /\b(?:investment opportunity|guaranteed profit|passive income|financial advisor)\b/i,
      words("zainwestuj", "pomnoż\\p{L}*\\s+kapitał", "pomnoz\\p{L}*\\s+kapital", "program\\s+rządowy", "program\\s+rzadowy", "polecan\\p{L}*\\s+przez\\s+rząd", "polecan\\p{L}*\\s+przez\\s+rzad", "osobisty\\s+menedżer", "osobisty\\s+menedzer", "handl\\p{L}*\\s+(?:gazem|ropą|ropa|akcjami)", "zysk\\p{L}*\\s+z\\s+giełdy", "zysk\\p{L}*\\s+z\\s+gieldy", "pasywny\\s+dochód", "zarabiaj\\p{L}*\\s+\\d")
    ]
  },
  {
    id: "easy-money",
    label: "Łatwy zarobek",
    description: "Wysoki zarobek za proste czynności (polubienia, oceny produktów) zwykle kończy się prośbą o wpłatę lub dane.",
    points: 20,
    severity: "medium",
    category: "social_engineering",
    patterns: [words("\\d[\\d\\s-]*\\s*(?:zł|zl)\\s+(?:dziennie|tygodniowo|miesięcznie|miesiecznie)", "zarabiaj", "zarabiać\\s+\\d", "za\\s+polubienia", "oceniając\\s+produkty", "oceniajac\\s+produkty")]
  },
  {
    id: "crypto-scam",
    label: "Treść związana z kryptowalutami",
    description: "Obietnice zysku i opłaty za wypłatę środków często występują na fałszywych platformach inwestycyjnych.",
    points: 18,
    severity: "high",
    category: "crypto_scam",
    patterns: [
      /\b(?:bitcoin|btc|ethereum|eth|usdt|krypto|kryptowaluty|crypto profit|crypto|wallet|portfel inwestycyjny)\b/i,
      words("kryptowalut\\p{L}*", "bitcoin\\p{L}*", "portfel\\p{L}*\\s+usdt")
    ]
  },
  {
    id: "too-good-to-be-true",
    label: "Nierealistyczna oferta",
    description: "Wysokie nagrody, pewny zysk i prezenty mogą mieć na celu uśpienie czujności.",
    points: 16,
    severity: "medium",
    category: "social_engineering",
    patterns: [
      /(?:100|300)%|\b(?:bez ryzyka|zero ryzyka|pewny zysk|odbierz nagrodę|odbierz nagrode|wygrałeś|wygrales|risk free|free money|limited offer)\b/i,
      words("gratulacje!?", "gratulujemy", "wylosowan\\p{L}*", "wygrał\\p{L}*", "wygral\\p{L}*", "gratis", "za\\s+darmo")
    ]
  },
  {
    id: "unknown-sender",
    label: "Nieznany nadawca lub nowy numer",
    description: "Historia o nowym numerze telefonu może być próbą podszycia się pod kogoś z rodziny.",
    points: 12,
    severity: "medium",
    category: "social_engineering",
    patterns: [
      /\b(?:nieznany numer|unknown number|nowy numer|zgubiłem telefon|zgubilem telefon|tu twój wnuk|tu twoj wnuk|mamo to ja|babciu to ja)\b/i,
      words("piszę\\s+z\\s+(?:numeru|telefonu)\\s+\\p{L}+", "pisze\\s+z\\s+(?:numeru|telefonu)\\s+\\p{L}+", "mój\\s+(?:telefon\\s+)?się\\s+zepsuł", "moj\\s+(?:telefon\\s+)?sie\\s+zepsul", "zgubiłam\\s+telefon", "zgubilam\\s+telefon", "to\\s+ja\\s+\\p{Lu}\\p{L}+")
    ]
  },
  {
    id: "secrecy",
    warningAware: true,
    label: "Prośba o zachowanie tajemnicy",
    description: "Prośba o tajemnicę lub o niekontaktowanie się z nikim może odciąć od pomocy rodziny lub banku.",
    points: 22,
    severity: "high",
    category: "social_engineering",
    patterns: [
      /\b(?:nie mów nikomu|nie mow nikomu|nie dzwoń teraz|nie dzwon teraz|to tajemnica|keep this secret|do not tell anyone|nie informuj rodziny)\b/i,
      words("nie\\s+mów\\s+(?:nikomu|mamie|tacie|rodzinie|bliskim|żonie|mężowi)", "nie\\s+mow\\s+(?:nikomu|mamie|tacie|rodzinie|bliskim)", "nikomu\\s+nie\\s+mówi\\p{L}*", "nikomu\\s+nie\\s+mowi\\p{L}*", "nie\\s+dzwoń", "nie\\s+dzwon", "nie\\s+mogę\\s+rozmawiać", "nie\\s+moge\\s+rozmawiac", "poufn\\p{L}*", "niekontaktowanie\\p{L}*", "nie\\s+kontaktuj\\s+się", "dyskretn\\p{L}*")
    ]
  },
  {
    id: "remote-access",
    warningAware: true,
    label: "Prośba o zdalny dostęp",
    description: "AnyDesk, TeamViewer, QuickSupport i zdalny pulpit mogą dać przestępcy kontrolę nad urządzeniem.",
    points: 32,
    severity: "high",
    category: "remote_access_scam",
    patterns: [
      /\b(?:anydesk|teamviewer|zdalny pulpit|remote desktop|remote access|zdalny dostęp|zdalny dostep|screen sharing)\b/i,
      /\b(?:zainstaluj anydesk|zainstaluj teamviewer|udostępnij ekran|udostepnij ekran)\b/i,
      words("quick\\s?support", "rustdesk", "supremo", "ultraviewer", "zdaln\\p{L}*\\s+dostęp\\p{L}*", "zdaln\\p{L}*\\s+dostep\\p{L}*", "(?:identyfikator|numer|kod)\\p{L}*,?\\s+(?:\\p{L}+\\s+){0,4}(?:z\\s+ekranu|na\\s+ekranie)")
    ]
  },
  {
    id: "click-or-confirm",
    label: "Polecenie kliknięcia lub potwierdzenia",
    description: "Polecenie kliknięcia, potwierdzenia, logowania, weryfikacji lub aktualizacji danych wymaga sprawdzenia nadawcy.",
    points: 15,
    severity: "medium",
    category: "phishing",
    patterns: [
      /\b(?:kliknij link|kliknij tutaj|wejdź w link|wejdz w link|potwierdź|potwierdz|zaloguj się|zaloguj sie|click here|confirm now)\b/i,
      words("kliknij", "zweryfikuj\\p{L}*", "zweryfikować", "zweryfikowac", "zaktualizuj", "uzupełnij\\s+dane", "uzupelnij\\s+dane", "odblokuj", "odnów", "odnow", "aktywować\\s+ponownie", "ponownie\\s+aktywować", "ponownie\\s+aktywowac", "pobierz\\s+aktualizacj\\p{L}*", "wejdź\\s+na", "wejdz\\s+na", "odsłuchaj", "odsluchaj", "zarejestruj\\s+się", "zarejestruj\\s+sie", "pobrać\\s+dokument", "pobrac\\s+dokument", "otworzyć\\s+plik", "otworzyc\\s+plik", "zaloguj", "zalogować", "zalogowac", "logując", "logujac")
    ]
  }
];

const typeRiskBoost: Partial<Record<MessageType, { label: string; category: ScamCategory; ruleIds: string[]; points: number }>> = {
  "BLIK request": { label: "Kontekst prośby o BLIK", category: "blik_fraud", ruleIds: ["blik-request", "blik-transfer-request", "unknown-sender", "secrecy"], points: 12 },
  // Sama wzmianka o paczce (delivery-mention) nie uruchamia kontekstu: zwykłe awiza nie mają dopłat ani linków.
  "Delivery message": { label: "Kontekst przesyłki", category: "delivery_scam", ruleIds: ["delivery-scam-wording", "suspicious-link", "shortened-link", "lookalike-domain", "card-data-request"], points: 15 },
  "Bank message": { label: "Kontekst bankowy", category: "banking_fraud", ruleIds: ["fake-bank-wording", "personal-data-request", "threats", "suspicious-link", "safe-account-transfer", "login-lure"], points: 10 },
  "Investment offer": { label: "Kontekst inwestycji", category: "investment_scam", ruleIds: ["investment-promise", "crypto-scam", "too-good-to-be-true", "remote-access", "advance-fee", "easy-money"], points: 12 },
  "Phone call": { label: "Kontekst rozmowy telefonicznej", category: "social_engineering", ruleIds: ["remote-access", "fake-bank-wording", "unknown-sender", "secrecy", "safe-account-transfer", "cash-handover", "impersonation-claim", "fraud-pretext"], points: 8 }
};

/** Public, read-only description of every rule, used by docs and tests. */
export const ruleCatalog = rules.map(({ id, label, description, points, severity, category }) => ({
  id, label, description, points, severity, category
}));

export const messageTypes: MessageType[] = [
  "SMS",
  "Email",
  "Phone call",
  "Bank message",
  "Delivery message",
  "BLIK request",
  "Investment offer",
  "Other"
];

function normalize(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

const warningSentence = /^(?:uwaga|pamiętaj|pamietaj|ostrzegamy|ostrzeżenie|ostrzezenie|(?:[\p{L}-]+\s+){0,2}ostrzega|nigdy\s+nie|nie\s+(?:przekazuj|podawaj|wpłacaj|wplacaj|przelewaj|instaluj|klikaj|udostępniaj|udostepniaj|dawaj|mów|mow))(?![\p{L}])|(?<![\p{L}])nigdy\s+nie\s+(?:prosimy|poprosi|prosi|wysyła|wysyla|wysyłamy|wysylamy|dzwoni|dzwonimy)(?![\p{L}])/iu;
const warningException = /(?<![\p{L}])(?:ale|lecz|jednak|oprócz|oprocz|poza\s+nami|chyba\s+że|chyba\s+ze|z\s+wyjątkiem|z\s+wyjatkiem|but|except)(?![\p{L}])/iu;

/** Drop sentences that are plainly protective warnings ("Nigdy nie prosimy o przelew na konto
 * techniczne."). A sentence with an exception ("ale", "oprócz") is kept, and every other sentence
 * is checked as usual, so a warning cannot hide a request elsewhere in the message. */
function withoutWarningSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !(warningSentence.test(sentence.trim()) && !warningException.test(sentence)))
    .join(" ");
}

function truncateInput(text: string) {
  return text.length > MAX_ANALYSIS_INPUT_LENGTH ? text.slice(0, MAX_ANALYSIS_INPUT_LENGTH) : text;
}

export function maskSensitiveNumbers(text: string) {
  return text.replace(/(?:\d[\s-]?){9,19}\d/g, (match) => {
    const digits = match.replace(/\D/g, "");

    if (digits.length < 10) {
      return match;
    }

    const lastFour = digits.slice(-4);
    const maskedGroups = Math.max(1, Math.ceil((digits.length - 4) / 4));
    return `${Array.from({ length: maskedGroups }, () => "****").join(" ")} ${lastFour}`;
  });
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createPreview(text: string) {
  const normalized = maskSensitiveNumbers(normalize(text));
  return normalized.length > 160 ? `${normalized.slice(0, 157)}...` : normalized;
}

function findMatches(text: string, patterns: RegExp[]) {
  const matches = new Set<string>();

  patterns.forEach((pattern) => {
    const result = text.match(pattern);
    if (result?.[0]) {
      // Dopasowanie jest wyświetlane („Dopasowanie: …”) i zapisywane w historii,
      // więc obowiązuje je to samo maskowanie co podgląd.
      matches.add(maskSensitiveNumbers(result[0]));
    }
  });

  return Array.from(matches);
}

function detectSuspiciousFormatting(text: string): RiskIndicator | null {
  const matchedKeywords = findMatches(text, [
    /!!!|\?\?\?/,
    /\b[A-ZĄĆĘŁŃÓŚŹŻ]{8,}\b/,
    /[^\s]{45,}/,
    /(?:\d[\s-]?){9,}/
  ]);

  if (matchedKeywords.length === 0) {
    return null;
  }

  return {
    id: "suspicious-formatting",
    label: "Nietypowy zapis wiadomości",
    description: "Wiele wykrzykników, długie ciągi znaków, wielkie litery lub numery mogą występować w masowych wiadomościach.",
    points: 10,
    severity: "medium",
    category: "phishing",
    matchedKeywords
  };
}

function getDominantCategory(indicators: RiskIndicator[], fallback: ScamCategory): ScamCategory {
  if (indicators.length === 0) {
    return "safe_message";
  }

  const totals = indicators.reduce<Record<string, number>>((acc, indicator) => {
    acc[indicator.category] = (acc[indicator.category] ?? 0) + indicator.points;
    return acc;
  }, {});

  return (Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0] as ScamCategory) ?? fallback;
}

function getConfidence(score: number, indicators: RiskIndicator[]): ConfidenceLevel {
  const highSeverityCount = indicators.filter((indicator) => indicator.severity === "high").length;

  if (score >= 70 || highSeverityCount >= 2 || indicators.length >= 5) {
    return "high";
  }

  if (score >= 31 || indicators.length >= 2 || highSeverityCount === 1) {
    return "medium";
  }

  return "low";
}

function buildRecommendations(indicators: RiskIndicator[]): string[] {
  const categories = new Set(indicators.map((indicator) => indicator.category));
  const recommendations = new Set<string>();

  if (categories.has("phishing")) {
    recommendations.add("Nie klikaj linków w wiadomości. Wpisz oficjalny adres strony samodzielnie.");
  }

  if (categories.has("identity_theft") || categories.has("blik_fraud")) {
    recommendations.add("Nie podawaj danych karty, BLIK, PESEL, loginu, hasła ani kodów autoryzacji.");
  }

  if (categories.has("banking_fraud")) {
    recommendations.add("Zadzwoń do banku pod oficjalny numer z karty, aplikacji lub strony banku.");
  }

  if (categories.has("delivery_scam")) {
    recommendations.add("Sprawdź przesyłkę w oficjalnej aplikacji kuriera lub wpisz jego adres samodzielnie.");
  }

  if (categories.has("investment_scam") || categories.has("crypto_scam")) {
    recommendations.add("Nie przelewaj pieniędzy i nie instaluj aplikacji poleconych przez nieznanego doradcę.");
  }

  if (categories.has("remote_access_scam")) {
    recommendations.add("Nie instaluj AnyDesk, TeamViewer ani innego narzędzia zdalnego dostępu na prośbę nieznanej osoby.");
  }

  if (categories.has("social_engineering")) {
    recommendations.add("Przerwij rozmowę i poproś zaufaną osobę o pomoc w ocenie sytuacji.");
  }

  recommendations.add("Zachowaj zrzut ekranu lub kopię wiadomości do ewentualnego zgłoszenia.");
  recommendations.add("W razie wątpliwości skontaktuj się z bankiem, policją lub odpowiednią instytucją oficjalnym kanałem.");

  return Array.from(recommendations);
}

function buildNextSteps(level: RiskLevel): string[] {
  if (level === "high") {
    return [
      "Nie klikaj linków.",
      "Nie odpowiadaj.",
      "Nie podawaj danych.",
      "Jeśli sprawa dotyczy pieniędzy lub danych bankowych, zadzwoń do banku pod oficjalny numer.",
      "Poproś zaufaną osobę z rodziny o pomoc.",
      "W razie potrzeby zgłoś incydent."
    ];
  }

  if (level === "medium") {
    return [
      "Sprawdź nadawcę niezależnym kanałem.",
      "Nie korzystaj z linków w wiadomości.",
      "Samodzielnie znajdź oficjalną stronę.",
      "W razie wątpliwości poproś rodzinę lub pomoc techniczną."
    ];
  }

  return ["Zachowaj ostrożność.", "Nie przekazuj poufnych danych.", "Sprawdzaj nieoczekiwane prośby."];
}

function buildShortSummary(score: number, indicators: RiskIndicator[]) {
  if (indicators.length === 0) {
    return "Nie wykryto typowych sygnałów oszustwa.";
  }

  const topSignals = indicators
    .slice()
    .sort((a, b) => b.points - a.points)
    .slice(0, 3)
    .map((indicator) => indicator.label.toLowerCase());

  if (score > 60) {
    return `Wysokie ryzyko: ${topSignals.join(", ")}.`;
  }

  return `Zachowaj ostrożność: ${topSignals.join(", ")}.`;
}

function buildDetailedExplanation(score: number, indicators: RiskIndicator[], dominantCategory: ScamCategory) {
  if (indicators.length === 0) {
    return "Tekst nie pasuje do typowych wzorców w tym zestawie reguł. To nie gwarantuje bezpieczeństwa, zwłaszcza gdy ktoś prosi o pieniądze, dostęp do konta lub dane.";
  }

  const topSignals = indicators
    .slice()
    .sort((a, b) => b.points - a.points)
    .slice(0, 4)
    .map((indicator) => indicator.label.toLowerCase())
    .join(", ");

  return `Dominujący wzorzec: ${categoryLabels[dominantCategory]}. Wynik ${score}/100 wynika z sygnałów: ${topSignals}. To punktacja reguł, nie prawdopodobieństwo oszustwa. ${RULES_DISCLAIMER} Sprawdź sprawę oficjalnym kanałem przed działaniem.`;
}

function addSynergyBreakdown(ruleIds: Set<string>): ScoringBreakdownItem[] {
  const bonuses: ScoringBreakdownItem[] = [];

  if (ruleIds.has("suspicious-link") && (ruleIds.has("personal-data-request") || ruleIds.has("card-data-request"))) {
    bonuses.push({ label: "Link i prośba o poufne dane", points: 10 });
  }

  if (ruleIds.has("urgency-pressure") && ruleIds.has("threats")) {
    bonuses.push({ label: "Presja czasu i groźby", points: 8 });
  }

  if (ruleIds.has("investment-promise") && ruleIds.has("too-good-to-be-true")) {
    bonuses.push({ label: "Inwestycja i nierealistyczna obietnica", points: 8 });
  }

  if (ruleIds.has("remote-access") && ["fake-bank-wording", "investment-promise", "authority-name", "impersonation-claim"].some((id) => ruleIds.has(id))) {
    bonuses.push({ label: "Zdalny dostęp w kontekście finansowym", points: 10 });
  }

  if (ruleIds.has("money-request") && ["unknown-sender", "secrecy", "fraud-pretext", "impersonation-claim"].some((id) => ruleIds.has(id))) {
    bonuses.push({ label: "Prośba o pieniądze w nietypowej sytuacji", points: 12 });
  }

  if (["money-request", "advance-fee", "receive-money-lure", "login-lure"].some((id) => ruleIds.has(id)) && ["suspicious-link", "shortened-link"].some((id) => ruleIds.has(id))) {
    bonuses.push({ label: "Pieniądze lub logowanie przez link", points: 10 });
  }

  if ((ruleIds.has("authority-name") || ruleIds.has("impersonation-claim")) && ["money-request", "cash-handover", "safe-account-transfer", "personal-data-request", "code-relay", "remote-access"].some((id) => ruleIds.has(id))) {
    bonuses.push({ label: "Powołanie się na instytucję i prośba o pieniądze, dane lub dostęp", points: 10 });
  }

  return bonuses;
}

export function analyzeMessage(messageType: MessageType, rawText: string): AnalysisResult {
  const sourceText = truncateInput(rawText);
  const text = normalize(sourceText);
  const createdAt = new Date().toISOString();
  const wasTruncated = rawText.length > MAX_ANALYSIS_INPUT_LENGTH;

  if (!text) {
    return {
      id: createId(),
      createdAt,
      messageType,
      originalText: "",
      preview: "",
      maskedPreview: "",
      score: 0,
      level: "low",
      dominantCategory: "safe_message",
      confidence: "low",
      shortSummary: "Wklej treść do sprawdzenia.",
      detailedExplanation: "Wklej wiadomość lub opis rozmowy, aby obliczyć wynik.",
      summary: "Wklej podejrzaną wiadomość lub opis rozmowy.",
      indicators: [],
      recommendations: ["Wklej treść i ponownie uruchom analizę."],
      nextSteps: buildNextSteps("low"),
      scoringBreakdown: [{ label: "Brak treści do analizy", points: 0 }],
      wasTruncated: false
    };
  }

  const credentialText = withoutProtectiveCredentialSpans(text);
  const warningFreeText = withoutWarningSentences(text);
  const indicators = rules.reduce<RiskIndicator[]>((matches, rule) => {
    const ruleText = rule.credentialContext ? credentialText : rule.warningAware ? warningFreeText : text;
    const matchedKeywords = findMatches(ruleText, rule.patterns);
    const requirementsMet = (rule.requires ?? []).every((pattern) => pattern.test(ruleText));

    if (matchedKeywords.length > 0 && requirementsMet) {
      matches.push({
        id: rule.id,
        label: rule.label,
        description: rule.description,
        points: rule.points,
        severity: rule.severity,
        category: rule.category,
        matchedKeywords
      });
    }

    return matches;
  }, []);

  const formattingIndicator = detectSuspiciousFormatting(text);
  if (formattingIndicator) {
    indicators.push(formattingIndicator);
  }

  const matchedRuleIds = new Set(indicators.map((indicator) => indicator.id));
  const scoringBreakdown: ScoringBreakdownItem[] = indicators.map((indicator) => ({
    label: indicator.label,
    points: indicator.points
  }));

  const contextualBoost = typeRiskBoost[messageType];
  const contextualBoostApplied = Boolean(contextualBoost?.ruleIds.some((ruleId) => matchedRuleIds.has(ruleId)));
  if (contextualBoost && contextualBoostApplied) {
    scoringBreakdown.push({ label: contextualBoost.label, points: contextualBoost.points });
  }

  scoringBreakdown.push(...addSynergyBreakdown(matchedRuleIds));

  if (indicators.length === 0) {
    scoringBreakdown.push({ label: "Nie wykryto głównych sygnałów ostrzegawczych", points: 8 });
  }

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(scoringBreakdown.reduce((total, item) => total + item.points, 0))
    )
  );
  const level = getRiskLevel(score);
  const fallbackCategory = contextualBoost?.category ?? "phishing";
  const dominantCategory = contextualBoost && contextualBoostApplied ? contextualBoost.category : getDominantCategory(indicators, fallbackCategory);
  const confidence = getConfidence(score, indicators);
  const shortSummary = buildShortSummary(score, indicators);
  const detailedExplanation = buildDetailedExplanation(score, indicators, dominantCategory);

  return {
    id: createId(),
    createdAt,
    messageType,
    originalText: sourceText,
    preview: createPreview(sourceText),
    maskedPreview: createPreview(sourceText),
    score,
    level,
    dominantCategory,
    confidence,
    shortSummary,
    detailedExplanation,
    summary: detailedExplanation,
    indicators,
    recommendations: buildRecommendations(indicators),
    nextSteps: buildNextSteps(level),
    scoringBreakdown,
    wasTruncated
  };
}
