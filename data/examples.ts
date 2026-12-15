import type { MessageType, RiskLevel } from "@/lib/types";

export interface ExampleMessage {
  label: string;
  type: MessageType;
  text: string;
  /** Band the local rules give this synthetic sample; checked in tests/examples.test.ts. */
  expectedLevel: RiskLevel;
}

export const exampleMessages: ExampleMessage[] = [
  {
    label: "Fałszywy SMS z banku",
    type: "Bank message",
    text: "Twoje konto zostanie zablokowane. Potwierdź dane logowania: http://bank-security-check.example",
    expectedLevel: "high"
  },
  {
    label: "Dopłata do przesyłki",
    type: "Delivery message",
    text: "Twoja paczka została wstrzymana. Dopłać 2,99 zł, aby kontynuować dostawę: http://doplatapaczka.example",
    expectedLevel: "high"
  },
  {
    label: "Prośba o BLIK",
    type: "BLIK request",
    text: "Cześć, to ja. Wyślij mi szybko kod BLIK, oddam wieczorem. Nie dzwoń teraz.",
    expectedLevel: "high"
  },
  {
    label: "Oferta inwestycji",
    type: "Investment offer",
    text: "Gwarantowany zysk 300% bez ryzyka. Konsultant pomoże założyć konto i wypłacić crypto profit już dziś.",
    expectedLevel: "high"
  },
  {
    label: "Zdalny dostęp",
    type: "Phone call",
    text: "Zainstaluj AnyDesk, żeby konsultant banku mógł zabezpieczyć Twoje konto. Udostępnij ekran i zaloguj się do banku.",
    expectedLevel: "high"
  },
  {
    label: "Wiadomość od rodziny",
    type: "SMS",
    text: "Cześć babciu, będę dziś o 17:00. Kupić chleb?",
    expectedLevel: "low"
  },
  {
    label: "Kod „wysłany przez pomyłkę”",
    type: "SMS",
    text: "Przepraszam, przez pomyłkę podałem Twój numer i dostaniesz SMS z kodem. Prześlij mi go, proszę.",
    expectedLevel: "high"
  },
  {
    label: "Fałszywy policjant",
    type: "Phone call",
    text: "Rozmówca przedstawia się jako policjant. Prosi, by wypłacić oszczędności i przekazać gotówkę kurierowi w ramach tajnej akcji. Nikomu nie mów.",
    expectedLevel: "high"
  },
  {
    label: "Zmiana numeru konta",
    type: "Email",
    text: "Informujemy o zmianie numeru rachunku bankowego. Fakturę prosimy opłacić na nowe konto. Sprawa poufna, nie dzwoń do księgowości.",
    expectedLevel: "high"
  },
  {
    label: "Zwykłe awizo",
    type: "Delivery message",
    text: "Kurier dostarczy paczkę jutro między 10 a 14.",
    expectedLevel: "low"
  }
];
