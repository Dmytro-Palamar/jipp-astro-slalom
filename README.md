# Astro Slalom – Gra zręcznościowa BBC micro:bit

## 1. Opis projektu i zasady gry
Projekt realizuje grę zręcznościową **Astro Slalom** na platformie **BBC micro:bit** z centralnym systemem rankingowym online.

Gracz steruje statkiem kosmicznym umieszczonym w dolnym rzędzie matrycy LED (`5x5`), poruszając się w lewo (**przycisk A**) oraz w prawo (**przycisk B**). Z górnej krawędzi ekranu spadają meteoryty — za każdy ominięty obiekt gracz otrzymuje **10 punktów**, a tempo gry stopniowo wzrasta. Przed rozpoczęciem partii przycisk **B** pozwala wybrać identyfikator gracza (`G1`–`G9`), a przycisk **A** uruchamia rozgrywkę.

W momencie kolizji gra kończy się, wyświetla zdobyte punkty i wysyła wynik drogą radiową (kanał `67`) do bramy, skąd trafia on przez internet (HTTPS POST) do serwera aplikacji uruchomionego na własnym środowisku **Proxmox VE** (wystawionego przez **Cloudflare Zero Trust Tunnel**).

## 2. Adresy usługi
* **Tablica wyników na żywo (WWW):** https://gra.dpalamar.pl
* **Endpoint zapisu wyniku (POST):** `https://gra.dpalamar.pl/wyniki`
* **Endpoint danych rankingu (GET):** `https://gra.dpalamar.pl/tabela`
* **Dokumentacja API (Swagger UI):** https://gra.dpalamar.pl/docs

## 3. Standard komunikacji

### Komunikat radiowy z płytki micro:bit (grupa 67)
Po zakończeniu rozgrywki urządzenie wysyła pojedynczy pakiet tekstowy o maksymalnej długości **19 znaków** (zgodnie z limitem `radio.sendString()` w MakeCode), zawierający identyfikator ASCII oraz całkowity wynik oddzielone znakiem `|`:
```text
<id>|<wynik>
```
Przykład wysyłanej ramki:
```text
22|120
```
Przed nadaniem pakietu kod weryfikuje poprawność znaków ASCII identyfikatora (brak separatora `|` oraz znaków końca linii) oraz długość całej wiadomości (`<= 19` znaków).

### Żądanie HTTP POST z bramy wykładowcy do API (JSON)
Brama wykładowcy na podstawie identyfikatora dopasowuje w arkuszu adres endpointu (`https://gra.dpalamar.pl/wyniki`) i przesyła wynik metodą `POST`:
```json
{
  "id": "22",
  "wynik": 120
}
```

## 4. Struktura bazy danych
Dane zapisywane są w bazie **SQLite** (`ranking_gry.db`) w tabeli `wyniki_graczy`:

| Kolumna | Typ | Opis |
| :--- | :--- | :--- |
| `id_wpisu` | `INTEGER PRIMARY KEY` | Klucz główny rekordu (autoincrement) |
| `identyfikator` | `TEXT` | Identyfikator gracza przesłany z urządzenia |
| `punkty` | `INTEGER` | Liczba punktów zdobytych w grze |
| `czas_zapisu` | `TEXT` | Data i godzina rejestracji wyniku po stronie API |

## 5. Architektura systemu (Model C4)
Grafika poglądowa diagramu: [`diagram_slalom.jpg`](./diagram_slalom.jpg)

### C1 – Kontekst systemu
```mermaid
flowchart LR
    Gracz["<b>Gracz</b><br/>[Osoba]<br/>Steruje statkiem na micro:bit i sprawdza ranking"]
    System["<b>System Astro Slalom</b><br/>[Software System]<br/>Gra zręcznościowa, API oraz tablica wyników WWW"]
    Brama["<b>Brama</b><br/>[External System]<br/>Odbiera radio (grupa 67) i wysyła HTTPS POST"]

    Gracz -->|Gra i przegląda wyniki| System
    System -->|Radio kanał 67| Brama
    Brama -->|HTTPS POST /wyniki JSON| System
```

### C2 – Kontenery
```mermaid
flowchart TB
    Gracz["<b>Gracz</b><br/>[Osoba]"]
    MB["<b>Gra Astro Slalom</b><br/>[BBC micro:bit / MakeCode]"]
    GW["<b>Brama komunikacyjna</b><br/>[External: micro:bit + PC]"]

    subgraph Homelab["Infrastruktura Własna (Proxmox + Cloudflare)"]
        CF["<b>Cloudflare Tunnel</b><br/>[HTTPS: gra.dpalamar.pl]"]
        API["<b>Serwer FastAPI</b><br/>[Python / Uvicorn]"]
        DB[("<b>SQLite</b><br/>[ranking_gry.db]")]
        WEB["<b>Strona Rankingu</b><br/>[HTML / CSS / JS]"]
    end

    Gracz -->|Przyciski A/B| MB
    Gracz -->|Przeglądarka HTTPS| WEB
    MB -->|Radio grupa 67| GW
    GW -->|HTTPS POST /wyniki| CF
    WEB -->|HTTPS GET /tabela| CF
    CF -->|HTTP :8000| API
    API -->|INSERT / SELECT| DB
```

### C3 – Komponenty (Backend FastAPI)
```mermaid
flowchart LR
    POST["<b>POST /wyniki</b><br/>[Kontroler zapisu]"]
    VAL["<b>NowyWynik</b><br/>[Walidator Pydantic]"]
    GET["<b>GET /tabela</b><br/>[Kontroler odczytu TOP 50]"]
    UI["<b>GET /</b><br/>[Widok HTML/JS]"]
    SQL["<b>Adapter SQLite3</b><br/>[Tabela wyniki_graczy]"]

    POST --> VAL
    POST --> SQL
    UI -->|fetch co 5 s| GET
    GET --> SQL
```

### C4 – Kod
```mermaid
classDiagram
    class NowyWynik {
        +Union~str, int~ id
        +Union~int, float, str~ wynik
    }
    class AstroSlalomAPI {
        +inicjalizuj_baze() None
        +zapisz_wynik(dane: NowyWynik) dict
        +pobierz_tabele() list~dict~
        +strona_rankingu() HTMLResponse
    }
    class TabelaWynikiGraczy {
        +INTEGER id_wpisu PK
        +TEXT identyfikator
        +INTEGER punkty
        +TEXT czas_zapisu
    }
    class AstroSlalomMicrobit {
        +number graczX
        +number meteorX
        +number meteorY
        +number punkty
        +losujMeteor()
        +rysujPlansze()
    }
    AstroSlalomAPI ..> NowyWynik : waliduje
    AstroSlalomAPI --> TabelaWynikiGraczy : sqlite3
    AstroSlalomMicrobit ..> AstroSlalomAPI : radio grupa 67
```

## 6. Wykorzystane technologie
* **Urządzenie i gra:** BBC micro:bit, Microsoft MakeCode (TypeScript)
* **Backend:** Python 3, FastAPI, Uvicorn, Pydantic
* **Baza danych:** SQLite (`ranking_gry.db`)
* **Frontend:** HTML5, CSS3, JavaScript (auto-odświeżanie co 5 s)
* **Hosting i sieć:** Proxmox VE (kontener LXC), systemd, Cloudflare Zero Trust Tunnel
* **Dokumentacja:** Model C4 (`diagrams.net` oraz Mermaid), GitHub
