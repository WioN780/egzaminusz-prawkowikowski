# Egzaminusz Prawkowikowski

English: [README.md](README.md)

Narzędzie do nauki teorii na prawo jazdy kategorii B (egzamin w WORD-zie). Vibe-coded, żeby przećwiczyć prawdziwą bazę pytań Ministerstwa Infrastruktury przed podejściem do egzaminu, razem z oficjalnym uzasadnieniem każdej odpowiedzi.

![Panel Egzaminusz Prawkowikowski](public/dashboard-preview.png)

## Co robi

- Pełna symulacja egzaminu WORD: 32 pytania (20 podstawowych TAK/NIE, 12 specjalistycznych A/B/C), czasy jak na prawdziwym egzaminie (35 sekund na pytanie podstawowe, 50 na specjalistyczne, 25 minut łącznie), punktacja 1-3 pkt za pytanie, próg zaliczenia 68/74. Nagranie leci raz, do odpowiedzianego pytania nie ma powrotu, dokładnie jak na egzaminie.
- Tryb nauki, który stawia na pytania jeszcze nie widziane albo takie, w których ostatnio padła zła odpowiedź, z widokiem powtórki pokazującym pełną treść odpowiedzi.
- Kolejka błędów: pytania, w których się pomyliłeś, wracają, dopóki nie zaczniesz odpowiadać na nie poprawnie.
- Przeszukiwalna baza wszystkich 3525 oficjalnych pytań, razem z materiałami i kluczem odpowiedzi.
- Panel z wynikiem gotowości, zdawalnością w czasie i tematami, w których wypadasz słabiej.
- Korepetytor AI: można poprosić Claude o wyjaśnienie dowolnego pytania, a odpowiedź opiera się na oficjalnym wyjaśnieniu i podstawie prawnej z bazy danych, nie na ogólnej wiedzy modelu, i jest zapisywana w cache, więc powstaje tylko raz na pytanie.

## Jak to zrobione

Next.js 15 (App Router, TypeScript), Tailwind v4 plus trochę zwykłego CSS, SQLite przez Prismę. Korepetytor AI działa przez lokalne CLI (domyślnie `claude -p`, do zmiany przez zmienną `AI_CLI`) zamiast przez klucz API. Najbardziej pokręcony kawałek to obsługa multimediów: oficjalne filmy siedzą w kilkugigabajtowym zipie rządowym, więc zamiast ściągać cały plik, jest własnoręcznie napisany parser centralnego katalogu zipa, który przez HTTP dociąga tylko potrzebny plik (range request), konwertuje go z WMV na MP4 przez ffmpeg przy pierwszym użyciu i zapisuje wynik w cache.

## Instalacja

1. Sklonuj repo i zainstaluj zależności
   ```bash
   git clone https://github.com/wion780/egzaminusz-prawkowikowski.git
   cd egzaminusz-prawkowikowski
   npm install
   ```
2. Skopiuj plik środowiskowy
   ```bash
   cp .env.example .env
   ```
3. Ściągnij oficjalne pakiety pytań ze strony Ministerstwa Infrastruktury (gov.pl/web/infrastruktura/prawo-jazdy) i wrzuć je do `data/official/`.
4. Przygotuj bazę danych
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```
5. Wstępnie wypakuj i skonwertuj multimedia, jednorazowo, wymaga ffmpeg
   ```bash
   node scripts/preprepare_all_media.mjs
   ```
6. Odpal
   ```bash
   npm run dev
   ```
   Otwórz [http://localhost:3000](http://localhost:3000).

## Skrypty

- `npm run dev`: serwer deweloperski
- `npm run build`: build produkcyjny
- `npm start`: serwer produkcyjny
- `npx tsx prisma/seed.ts`: importuje oficjalne pytania do SQLite
- `node scripts/preprepare_all_media.mjs`: wypakowuje i konwertuje wszystkie 2653 pliki multimedialne do `public/media/`

## Licencja

MIT. Same pytania egzaminacyjne i multimedia należą do Ministerstwa Infrastruktury RP, nie do tego repozytorium.
