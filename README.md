# Pulse

Osobista aplikacja: dieta, plany treningowe i nawyki z heatmapą. Jeden użytkownik, dane tylko w lokalnym PostgreSQL. Działa na komputerze i na telefonie.

## Pierwsze uruchomienie

Wymagane: Node.js 20.9+ i Docker.

```sh
npm install
docker compose up -d --wait   # PostgreSQL w kontenerze pulse_postgres, tylko na 127.0.0.1:5432
npm run db:migrate            # tabele
npm run db:seed:start         # produkty, ćwiczenia, plany i nawyki, bez historii
npm run build
npm start                     # http://localhost:3000
```

Zamiast `db:seed:start` możesz użyć `npm run db:seed`: dokłada 90 dni przykładowej historii. Usuniesz ją w Ustawieniach („Usuń historię”).

Jeśli nie masz pliku `.env`, skopiuj `.env.example`. Adres bazy musi wskazywać `localhost`.

## Aktualizacja

```sh
npm install
npm run db:migrate
npm run build
```

Przed aktualizacją pobierz kopię danych w Ustawieniach.

## Kopia zapasowa

- **Ustawienia → Pobierz kopię** zapisuje wszystkie dane do jednego pliku JSON.
- **Ustawienia → Odtwórz z pliku** zastępuje nim obecne dane. Uszkodzony plik jest odrzucany w całości, a dane zostają bez zmian.
- `docker compose down` nie kasuje danych. Kasuje je dopiero usunięcie wolumenu `pulse_pgdata`.

## Telefon

Bez hasła Pulse odpowiada tylko na komputerze, na którym działa. Żeby wejść z telefonu:

1. W `.env` ustaw `PULSE_PASSWORD` (minimum 12 znaków).
2. Uruchom `npm run start:lan` i otwórz `http://<adres komputera>:3000`. Nazwa użytkownika może być dowolna.

Po zwykłym `http` hasło idzie siecią otwartym tekstem, więc rób to tylko w zaufanej sieci domowej. Instalacja na ekranie głównym, ekran „brak połączenia” i blokada wygaszania ekranu wymagają HTTPS, czyli własnego serwera pośredniczącego z certyfikatem. Nie wystawiaj aplikacji bezpośrednio do internetu.

## Polecenia

| Polecenie | Działanie |
| --- | --- |
| `npm run dev` | tryb deweloperski |
| `npm run build`, `npm start` | wersja produkcyjna, tylko ten komputer |
| `npm run start:lan` | wersja produkcyjna dla sieci lokalnej, wymaga `PULSE_PASSWORD` |
| `npm run db:migrate` | tworzy tabele lub aktualizuje schemat |
| `npm run db:generate` | nowa migracja w `drizzle/` po zmianie `src/db/schema.ts` |
| `npm run db:push` | wgrywa schemat bez migracji, tylko do eksperymentów |
| `npm run typecheck`, `npm run lint` | kontrola typów i lint |

`GET /api/health` zwraca 200, gdy aplikacja i baza działają, a 503, gdy baza nie odpowiada.

## Zasady działania

- Dni są zapisywane jako lokalne `YYYY-MM-DD`, według strefy czasowej komputera z aplikacją.
- Seria liczy dni z co najmniej 67% ukończonych nawyków. Trwający dzień jej nie przerywa, a nawyk pominięty nie liczy się wcale.
- Nowe cele obowiązują od dnia zmiany. Wcześniejsze dni zachowują stare.
- Jedyne zapytanie na zewnątrz to wyszukiwanie w Open Food Facts, wysyłane po kliknięciu lub wciśnięciu Enter.
- Tożsamość użytkownika ustala tylko `src/lib/auth.ts`.

Badania, na których oparto interfejs, są w `docs/research/`.
