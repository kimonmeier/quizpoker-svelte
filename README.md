# MindPoker

MindPoker ist eine Quiz-Gameshow mit Poker-Regeln. Die Spieler schätzen die Antwort auf eine
Frage, deren Antwort eine Zahl ist, und setzen dabei Chips wie beim Texas Hold'em. Nach jeder
Setzrunde gibt es einen Hinweis, am Ende gewinnt die Schätzung, die am nächsten an der Antwort
liegt, den Pot.

## Ablauf einer Frage

1. Der Gamemaster spielt eine Frage. Small und Big Blind werden automatisch gesetzt.
2. **Frage**: Jeder Spieler gibt seine Schätzung ab.
3. **Runde 1**: Die Schätzungen werden den Zuschauern gezeigt, der erste Hinweis erscheint,
   und die Spieler setzen (Check, Call, Raise oder Fold).
4. **Runde 2**: Der zweite Hinweis erscheint, es folgt die zweite Setzrunde.
5. **Antwort**: Die Antwort wird aufgedeckt, der Gamemaster zieht den Gewinner.

Mit jeder Frage steigt der Big Blind um 100, ein Raise muss mindestens um den Big Blind
erhöhen. Die Werte stehen in [`src/lib/GameConstants.ts`](src/lib/GameConstants.ts).

Der Gamemaster sieht immer den nächsten Schritt als grossen Knopf. Auf Wunsch gibt es ein
Zeitlimit pro Zug: Danach checkt der Spieler automatisch, oder er foldet, wenn ein Einsatz offen
ist. Die Fragen bleiben im Browser des Gamemasters gespeichert.

Spieler steuern mit der Leiste am unteren Rand oder mit der Tastatur:

| Taste       | Aktion                                   |
| ----------- | ---------------------------------------- |
| `C`         | Check oder Call                          |
| `R`         | Raise-Betrag eingeben, `Enter` bestätigt |
| `F` zweimal | Fold                                     |

## Rollen

| Rolle      | Adresse                    | Beschreibung                                         |
| ---------- | -------------------------- | ---------------------------------------------------- |
| Gamemaster | `/?gamemaster`             | Eröffnet den Raum und steuert Fragen, Phasen, Blinds |
| Spieler    | `/?roomCode=<Code>`        | Tritt mit Name und Room Code bei                     |
| Zuschauer  | `/?public&roomCode=<Code>` | Ansicht für den Stream, z.B. als OBS-Browserquelle   |

Wer die Seite neu lädt oder kurz die Verbindung verliert, kommt innerhalb von 60 Sekunden mit
seinen Chips in das Spiel zurück.

## Aufbau

| Ordner       | Inhalt                                                 |
| ------------ | ------------------------------------------------------ |
| `src/client` | SvelteKit-Frontend                                     |
| `src/server` | Spielserver für Deno mit socket.io                     |
| `src/lib`    | Gemeinsamer Code: Nachrichten-Typen, Enums, Konstanten |

Auf dem Server baut `GameServer` alle Manager zusammen und leitet jedes Event der Clients an sie
weiter. Der `PermissionGuard` prüft vorher, ob die Verbindung das Event schicken darf, z.B. ob
ein Spieler am Zug ist oder ob nur der Gamemaster die Aktion ausführen darf.

Die Kameras laufen über [VDO.Ninja](https://vdo.ninja). Der Server vergibt für jeden Spieler
eine zufällige Stream-ID. Die Kamera wählt man vor dem Login, spiegeln lässt sie sich in den
Einstellungen.

## Entwicklung

Voraussetzungen: Node.js 22 und [Deno](https://deno.com).

```bash
npm install

# Spielserver auf Port 3000
npm run server::dev

# Frontend, leitet /socket.io an den Spielserver weiter
npm run client::dev
```

Der Spielserver liest den Port aus der Umgebungsvariable `PORT`, ohne Angabe 3000.

## Prüfen

```bash
npm run client::check   # Typen (svelte-check)
npm run lint            # Prettier und ESLint
npm test                # Tests (Vitest)
npm run client::build   # Build des Frontends
```

Die Tests in `src/server/tests` spielen ganze Runden an einem Tisch im Speicher durch, ohne
Netzwerk und Browser, die in `src/client` prüfen Ablauf und Sitzordnung. Dieselben Prüfungen laufen in der CI, bevor die Docker-Images gebaut werden.

## Deployment

Bei jedem Push auf `main` baut die CI zwei Images und veröffentlicht sie in der GitHub Container
Registry:

- `Dockerfile.Frontend`: das Frontend mit Node auf Port 3000
- `Dockerfile.Server`: der Spielserver mit Deno auf Port 3000 (`PORT`)

Ein Reverse Proxy muss `/socket.io` an den Spielserver und alles andere an das Frontend leiten.
Der Client verbindet sich nur über WebSocket, der Proxy muss WebSockets also durchlassen.
