from datetime import datetime
import sqlite3
from typing import Union
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

app = FastAPI(title="Astro Slalom API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

PLIK_BAZY = "ranking_gry.db"


def inicjalizuj_baze():
    with sqlite3.connect(PLIK_BAZY) as polaczenie:
        polaczenie.execute("""
            CREATE TABLE IF NOT EXISTS wyniki_graczy (
                id_wpisu INTEGER PRIMARY KEY AUTOINCREMENT,
                identyfikator TEXT NOT NULL,
                punkty INTEGER NOT NULL,
                czas_zapisu TEXT NOT NULL
            )
        """)


inicjalizuj_baze()


class NowyWynik(BaseModel):
    id: Union[str, int]
    wynik: Union[int, float, str]


@app.post("/wyniki")
@app.post("/results", include_in_schema=False)
def zapisz_wynik(dane: NowyWynik):
    gracz = str(dane.id).strip()
    pkt = int(float(dane.wynik))
    teraz = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    with sqlite3.connect(PLIK_BAZY) as polaczenie:
        polaczenie.execute(
            "INSERT INTO wyniki_graczy (identyfikator, punkty, czas_zapisu) VALUES (?, ?, ?)",
            (gracz, pkt, teraz),
        )
    return {"status": "zapisano", "id": gracz, "wynik": pkt, "czas": teraz}


@app.get("/tabela")
def pobierz_tabele():
    with sqlite3.connect(PLIK_BAZY) as polaczenie:
        polaczenie.row_factory = sqlite3.Row
        rekordy = polaczenie.execute(
            "SELECT identyfikator AS id, punkty AS wynik, czas_zapisu AS data "
            "FROM wyniki_graczy ORDER BY punkty DESC, id_wpisu ASC LIMIT 50"
        ).fetchall()
    return [dict(r) for r in rekordy]


@app.get("/", response_class=HTMLResponse)
def strona_rankingu():
    return """<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Astro Slalom – Tablica Wyników</title>
    <style>
        body { font-family: 'Segoe UI', system-ui, sans-serif; background: #090d16; color: #e2e8f0; max-width: 720px; margin: 45px auto; padding: 0 20px; }
        header { text-align: center; margin-bottom: 28px; }
        h1 { color: #10b981; margin-bottom: 6px; letter-spacing: 0.5px; }
        p.sub { color: #64748b; margin: 0; font-size: 0.9rem; }
        table { width: 100%; border-collapse: collapse; background: #111827; border: 1px solid #1e293b; border-radius: 10px; overflow: hidden; }
        th, td { padding: 13px 16px; text-align: left; border-bottom: 1px solid #1e293b; }
        th { background: #0f172a; color: #10b981; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; }
        tr:last-child td { border-bottom: none; }
        tr:hover { background: #1e293b; }
        .pkt { font-weight: 700; color: #34d399; }
        .brak { text-align: center; color: #64748b; padding: 28px; }
    </style>
</head>
<body>
    <header>
        <h1>Astro Slalom – Ranking Graczy</h1>
        <p class="sub">BBC micro:bit • Odświeżanie na żywo co 5 sekund</p>
    </header>
    <table>
        <thead>
            <tr><th>Miejsce</th><th>Gracz</th><th>Punkty</th><th>Zarejestrowano</th></tr>
        </thead>
        <tbody id="lista">
            <tr><td colspan="4" class="brak">Pobieranie danych...</td></tr>
        </tbody>
    </table>
    <script>
        async function odswiez() {
            try {
                const odp = await fetch('/tabela');
                const wiersze = await odp.json();
                const tbody = document.getElementById('lista');
                tbody.innerHTML = '';
                if (!wiersze.length) {
                    tbody.innerHTML = '<tr><td colspan="4" class="brak">Brak zapisanych rozgrywek</td></tr>';
                    return;
                }
                wiersze.forEach((w, i) => {
                    const tr = document.createElement('tr');
                    [i + 1, w.id, w.wynik, w.data].forEach((wartosc, idx) => {
                        const td = document.createElement('td');
                        if (idx === 2) td.className = 'pkt';
                        td.textContent = String(wartosc);
                        tr.appendChild(td);
                    });
                    tbody.appendChild(tr);
                });
            } catch (err) {
                console.error(err);
            }
        }
        odswiez();
        setInterval(odswiez, 5000);
    </script>
</body>
</html>"""
