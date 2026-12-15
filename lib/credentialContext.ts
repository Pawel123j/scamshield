// These deliberately narrow patterns recognize requests for secrets and common
// safety instructions. They do not parse arbitrary negation, quotation or intent.
const boundaryStart = String.raw`(?<![\p{L}\p{N}_])`;
const boundaryEnd = String.raw`(?![\p{L}\p{N}_])`;
const modifiers = String.raw`(?:(?:mi|nam|mnie|swój|swoj|swoje|twój|twoj|twoje|własny|wlasny|your|me|us|the)\s+){0,3}`;
const secret = String.raw`(?:hasł[oa]|hasl[oa]|password|PIN(?:-u|u)?|PESEL(?:-u|u)?|CVV|CVC|(?:numer|numeru|dane|danych)\s+karty|card\s+number|(?:kod|kodu)\s+(?:BLIK|SMS|autoryzacyjny|autoryzacyjnego|weryfikacyjny|weryfikacyjnego)|BLIK(?:\s+code)?|(?:verification|authentication|authorization|one-time)\s+code)${boundaryEnd}`;
const secretWithModifiers = `${modifiers}${secret}`;
const secretList = `${secretWithModifiers}(?:\\s*(?:,|ani|lub|i|or|and)\\s+${secretWithModifiers}){0,8}`;
const protectivePrefix = String.raw`(?:bank\s+nigdy\s+nie\s+(?:poprosi|prosi)\s+(?:(?:cię|cie)\s+)?o|(?:nigdy\s+)?nie\s+(?:podawaj|podaj|wysyłaj|wysylaj|wyślij|wyslij|przesyłaj|przesylaj|prześlij|przeslij|udostępniaj|udostepniaj)|(?:never|do\s+not|don't)\s+(?:share|send|give|provide))`;
const protectiveSpan = new RegExp(`${boundaryStart}${protectivePrefix}\\s+${secretList}`, "giu");

/** Reduce credential signals only for a message made entirely of recognized
 * protective instructions. Any other text keeps the original signals: it may
 * contain an exception or refer back to a secret ("send it to me"), even in a
 * later sentence. Other rule families always receive the original message. */
export function withoutProtectiveCredentialSpans(text: string): string {
  const masked = text.replace(protectiveSpan, (span) => " ".repeat(span.length));
  return /^[\s.,!?;:„”"'…-]*$/u.test(masked) ? masked : text;
}

export const directCredentialRequest = new RegExp(
  `${boundaryStart}(?:podaj|wyślij|wyslij|prześlij|przeslij|udostępnij|udostepnij|send|share|give|provide)\\s+${secretWithModifiers}`,
  "iu"
);

// Requests phrased without a plain imperative: "Potrzebuję twojego hasła", "Odpowiedz na tę
// wiadomość swoim hasłem", "prosimy o odesłanie loginu i hasła", "wpisując login i hasło".
const secretGenitive = String.raw`(?:hasła|hasla|loginu|PIN-u|PINu|PIN|kodu(?:\s+(?:BLIK|SMS|autoryzacyjnego|weryfikacyjnego))?|danych\s+karty|numeru\s+karty|PESEL-u|PESELu|PESEL)${boundaryEnd}`;
const secretInstrumental = String.raw`(?:hasłem|haslem|loginem|PIN-em|PINem|kodem(?:\s+(?:BLIK|SMS))?|PESEL-em|PESELem)${boundaryEnd}`;
export const credentialReplyRequest = new RegExp(
  [
    String.raw`${boundaryStart}(?:potrzebuję|potrzebuje|potrzebujemy|chcę|chce)\s+(?:(?:twojego|twojej|twoich|pana|pani|mi|od\s+ciebie)\s+){0,2}${secretGenitive}`,
    String.raw`${boundaryStart}odpowi\p{L}*(?:\s+\S+){0,6}?\s+(?:swoim\s+|twoim\s+)?${secretInstrumental}`,
    String.raw`${boundaryStart}(?:odesłani\p{L}*|odeslani\p{L}*|odeślij|odeslij|przesłani\p{L}*|przeslani\p{L}*)(?:\s+\S+){0,3}?\s+(?:(?:swojego|twojego|obecnego)\s+)?${secretGenitive}`,
    String.raw`${boundaryStart}(?:wpisując|wpisujac|wpisz|podając|podajac)\s+(?:swój\s+|swoj\s+)?(?:login|hasło|haslo|PIN|PESEL|numer\s+PESEL|numer\s+karty|dane\s+karty)${boundaryEnd}`,
    String.raw`${boundaryStart}podanie\s+(?:numeru\s+)?(?:PESEL|hasła|hasla|PIN-u|PINu|kodu|numeru\s+karty)${boundaryEnd}`
  ].join("|"),
  "iu"
);
