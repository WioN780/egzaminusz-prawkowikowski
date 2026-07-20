export const TOPIC_LABELS: Record<string, string> = {
  "znaki-ostrzegawcze": "Znaki ostrzegawcze",
  "znaki-zakazu": "Znaki zakazu",
  "znaki-nakazu": "Znaki nakazu",
  "znaki-informacyjne": "Znaki informacyjne",
  "znaki-poziome": "Znaki poziome",
  "znaki-drogowe": "Znaki drogowe i tabliczki",
  skrzyzowania: "Skrzyżowania i ronda",
  pierwszenstwo: "Pierwszeństwo przejazdu",
  predkosc: "Dopuszczalna prędkość",
  wyprzedzanie: "Wyprzedzanie i manewry",
  "zatrzymanie-postoj": "Zatrzymanie i postój",
  sygnalizacja: "Sygnalizacja świetlna i sygnały",
  piesi: "Piesi i przejścia dla pieszych",
  "niechronieni-uczestnicy": "Rowerzyści i hulajnogi",
  "stan-kierujacego": "Stan kierującego i zdrowie",
  "technika-jazdy": "Technika jazdy i poślizg",
  "pierwsza-pomoc": "Pierwsza pomoc przedmedyczna",
  "autostrada-ekspresowka": "Autostrady i ekspresówki",
  "holowanie-przewoz": "Holowanie i ładunek",
  "oswietlenie-pojazdu": "Oświetlenie pojazdu",
  "przepisy-ogolne": "Zasady ogólne i przepisy",
};

export function topicLabel(slug: string) {
  return TOPIC_LABELS[slug] ?? slug;
}

export function answerLabel(v: string | null) {
  if (v === null) return "brak odpowiedzi";
  return v === "T" ? "TAK" : v === "N" ? "NIE" : v;
}
