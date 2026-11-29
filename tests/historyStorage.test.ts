/**
 * Testy odczytu historii z localStorage.
 *
 * `readAnalysisHistory` czyta dane, których aplikacja nie kontroluje: zapisy
 * ze starszych wersji (inne nazwy pól) oraz dowolną treść, którą ktoś wpisze
 * ręcznie w narzędziach deweloperskich. To, co stamtąd wyjdzie, trafia wprost
 * do tabel na /history i /dashboard oraz do eksportu PDF.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { formatDateTime } from "@/lib/date";

import { readAnalysisHistory, saveAnalysisHistory, setLocalStorageItem, storageKeys } from "@/lib/localStorage";
import { analyzeMessage } from "@/lib/scamAnalyzer";

/** Minimalny localStorage — testy chodzą w środowisku node, bez przeglądarki. */
function installFakeStorage() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear()
  };

  (globalThis as unknown as { window: unknown }).window = { localStorage: storage };
  return data;
}

let store: Map<string, string>;

function seed(raw: unknown) {
  store.set(storageKeys.analysisHistory, JSON.stringify(raw));
}

beforeEach(() => {
  store = installFakeStorage();
});

describe("readAnalysisHistory — zapisy ze starszych wersji", () => {
  it("can display a saved analysis with a damaged date without discarding the record", () => {
    seed([{ id: "legacy-date", createdAt: "not-a-date", messageType: "SMS", score: 10 }]);
    const [item] = readAnalysisHistory();
    expect(item.id).toBe("legacy-date");
    expect(formatDateTime(item.createdAt)).toBe("Nieznana data");
    expect(JSON.parse(store.get(storageKeys.analysisHistory)!)[0].createdAt).toBe("not-a-date");
  });

  it("maskuje numer karty w podglądzie odtworzonym z originalText", () => {
    // REGRESJA: starsze zapisy miały tylko `originalText`. Fallback brał ten
    // tekst surowy i podawał go dalej jako `maskedPreview` — pole, którego
    // nazwa obiecuje coś przeciwnego. Numer karty lądował w tabeli na ekranie
    // i w wyeksportowanym PDF-ie.
    seed([
      {
        id: "legacy-1",
        createdAt: "2026-01-01T10:00:00.000Z",
        messageType: "SMS",
        score: 55,
        originalText: "Potwierdź kartę 4111 1111 1111 1234 pod adresem banku"
      }
    ]);

    const [item] = readAnalysisHistory();

    expect(item.maskedPreview).not.toContain("4111 1111 1111");
    expect(item.preview).not.toContain("4111 1111 1111");
    expect(item.maskedPreview).toContain("1234");
  });

  it("maskuje numer w zapisanym podglądzie i dopasowaniu przy ponownym odczycie", () => {
    // REGRESJA: wersja bcfe3c5 zapisywała `preview` bez maskowania i bez
    // `maskedPreview`; obecna wersja do tej poprawki zapisywała pełny numer
    // w matchedKeywords. Odczyt historii przekazywał oba pola dalej surowe,
    // więc numer był widoczny w tabeli /history, w szczegółach i w PDF-ie.
    seed([
      {
        id: "legacy-preview",
        createdAt: "2026-05-16T12:00:00.000Z",
        messageType: "SMS",
        score: 55,
        originalText: "Potwierdź kartę 4111 1111 1111 1234",
        preview: "Potwierdź kartę 4111 1111 1111 1234",
        indicators: [{ id: "suspicious-formatting", label: "Nietypowy zapis", points: 10, matchedKeywords: ["4111 1111 1111 1234"] }]
      }
    ]);

    const [item] = readAnalysisHistory();

    expect(item.preview).toBe("Potwierdź kartę **** **** **** 1234");
    expect(item.maskedPreview).toBe("Potwierdź kartę **** **** **** 1234");
    expect(item.indicators[0].matchedKeywords).toEqual(["**** **** **** 1234"]);
  });

  it("nie zmienia już zamaskowanego podglądu ani zwykłego tekstu", () => {
    seed([
      {
        id: "current",
        createdAt: "2026-11-28T10:00:00.000Z",
        messageType: "SMS",
        score: 8,
        preview: "Kod pocztowy 00-950, tel. 600 700 800, karta **** **** **** 1234",
        maskedPreview: "Kod pocztowy 00-950, tel. 600 700 800, karta **** **** **** 1234"
      }
    ]);

    const [item] = readAnalysisHistory();

    expect(item.preview).toBe("Kod pocztowy 00-950, tel. 600 700 800, karta **** **** **** 1234");
    expect(item.maskedPreview).toBe(item.preview);
  });

  it("przenosi stare nazwy pól na obecne", () => {
    seed([
      {
        id: "legacy-2",
        createdAt: "2026-01-01T10:00:00.000Z",
        messageType: "Email",
        score: 72,
        summary: "Zapisana analiza",
        detectedIndicators: [{ title: "Podejrzany link", weight: 18 }],
        recommendedActions: ["Nie klikaj w link"]
      }
    ]);

    const [item] = readAnalysisHistory();

    expect(item.indicators).toHaveLength(1);
    expect(item.indicators[0].label).toBe("Podejrzany link");
    expect(item.indicators[0].points).toBe(18);
    expect(item.recommendations).toEqual(["Nie klikaj w link"]);
    // Brak nextSteps w starym zapisie — spadają na rekomendacje, a nie na
    // pustą listę, bo widok zakłada, że coś tam jest.
    expect(item.nextSteps).toEqual(["Nie klikaj w link"]);
  });

  it("odrzuca zapisy bez identyfikatora, daty albo z wynikiem nie-liczbą", () => {
    seed([
      { createdAt: "2026-01-01T10:00:00.000Z", messageType: "SMS", score: 10 },
      { id: "a", messageType: "SMS", score: 10 },
      { id: "b", createdAt: "2026-01-01T10:00:00.000Z", messageType: "SMS", score: "bardzo dużo" },
      { id: "ok", createdAt: "2026-01-01T10:00:00.000Z", messageType: "SMS", score: 10 }
    ]);

    const history = readAnalysisHistory();

    expect(history).toHaveLength(1);
    expect(history[0].id).toBe("ok");
  });

  it("przeżywa dane, które w ogóle nie są listą", () => {
    seed({ nie: "lista" });
    expect(readAnalysisHistory()).toEqual([]);

    store.set(storageKeys.analysisHistory, "to nie jest JSON");
    expect(readAnalysisHistory()).toEqual([]);
  });
});

describe("readAnalysisHistory — scoringBreakdown z niezaufanego źródła", () => {
  const base = {
    id: "x",
    createdAt: "2026-01-01T10:00:00.000Z",
    messageType: "SMS",
    score: 42
  };

  it("odrzuca pozycje bez liczbowej wartości punktów", () => {
    seed([
      {
        ...base,
        scoringBreakdown: [
          { label: "Prawidłowa pozycja", points: 20 },
          { label: "Zepsuta pozycja", points: "dużo" },
          { label: "Też zepsuta", points: null },
          "nawet nie obiekt"
        ]
      }
    ]);

    const [item] = readAnalysisHistory();

    // Zostaje tylko pozycja, którą da się zsumować. Wcześniej całość
    // przechodziła przez rzutowanie typu i NaN trafiał do widoku.
    expect(item.scoringBreakdown).toEqual([{ label: "Prawidłowa pozycja", points: 20 }]);
    expect(item.scoringBreakdown.every((entry) => Number.isFinite(entry.points))).toBe(true);
  });

  it("podstawia pozycję zastępczą, gdy nie zostanie nic sensownego", () => {
    seed([{ ...base, scoringBreakdown: [{ label: "Zepsuta", points: "dużo" }] }]);

    const [item] = readAnalysisHistory();

    expect(item.scoringBreakdown).toEqual([{ label: "Legacy saved score", points: 42 }]);
  });

  it("podstawia pozycję zastępczą, gdy tabeli w ogóle nie było", () => {
    seed([base]);

    const [item] = readAnalysisHistory();

    expect(item.scoringBreakdown).toHaveLength(1);
    expect(item.scoringBreakdown[0].points).toBe(42);
  });
});

describe("saveAnalysisHistory", () => {
  it("does not write a full card number or PESEL to localStorage (originalText included)", () => {
    // REGRESJA: preview i matchedKeywords były maskowane, ale `originalText`
    // trafiał do localStorage w całości. Nigdzie nie jest wyświetlany, więc
    // maskowanie go niczego w widoku nie zmienia.
    const result = analyzeMessage("SMS", "Podaj kartę 4111 1111 1111 1234 i PESEL 00000000000, hasło Haslo-Demo-123");

    saveAnalysisHistory([result]);
    const raw = store.get(storageKeys.analysisHistory)!;

    expect(raw).not.toContain("4111 1111 1111");
    expect(raw).not.toContain("00000000000");
    const [saved] = JSON.parse(raw);
    expect(saved.originalText).toBe("Podaj kartę **** **** **** 1234 i PESEL **** **** 0000, hasło Haslo-Demo-123");
    // The analysis itself (score, signals) is not touched by masking.
    expect(saved.score).toBe(result.score);
    expect(saved.indicators.map((indicator: { id: string }) => indicator.id)).toEqual(result.indicators.map((indicator) => indicator.id));
  });

  it("masks originalText of records saved by older versions when they are read", () => {
    seed([{ id: "old", createdAt: "2026-05-16T12:00:00.000Z", messageType: "SMS", score: 55, originalText: "Karta 4111 1111 1111 1234" }]);
    expect(readAnalysisHistory()[0].originalText).toBe("Karta **** **** **** 1234");
  });

  it("keeps text without long numbers unchanged", () => {
    const result = analyzeMessage("SMS", "Spotkanie jutro w bibliotece, tel. 600 700 800.");
    saveAnalysisHistory([result]);
    expect(JSON.parse(store.get(storageKeys.analysisHistory)!)[0].originalText).toBe("Spotkanie jutro w bibliotece, tel. 600 700 800.");
  });

  it("przycina historię do 75 pozycji", () => {
    const entries = Array.from({ length: 120 }, (_, index) => ({
      id: `id-${index}`,
      createdAt: "2026-01-01T10:00:00.000Z",
      messageType: "SMS",
      score: 10
    }));

    saveAnalysisHistory(entries as never);

    expect(JSON.parse(store.get(storageKeys.analysisHistory)!)).toHaveLength(75);
  });

  it("handles a localStorage getter that throws in restricted browser modes", () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", { configurable: true, get: () => { throw new DOMException("Blocked", "SecurityError"); } });
    try {
      expect(setLocalStorageItem(storageKeys.analysisHistory, [])).toBe(false);
      expect(readAnalysisHistory()).toEqual([]);
    } finally {
      if (descriptor) Object.defineProperty(window, "localStorage", descriptor);
    }
  });
});
