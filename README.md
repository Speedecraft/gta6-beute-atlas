# GTA 6 Beute-Atlas

Inoffizielle iPhone-App (Web-App/PWA) für GTA 6: echte Leonida-Karte mit Unique-Waffen, Safes, Banken,
Juwelieren, Gang-Verstecken, Sammelkarten und Sammelobjekten – dazu Raubzüge als Karteikarten,
Safe- und Garagencodes und Kapitel-Checklisten. Funktioniert nach dem ersten Öffnen auch offline.

**App öffnen:** https://speedecraft.github.io/gta6-beute-atlas/

## Auf dem iPhone installieren

1. Den Link oben in **Safari** öffnen (nicht in Chrome oder der Claude-App).
2. Unten auf **Teilen** tippen (Quadrat mit Pfeil nach oben).
3. **Zum Home-Bildschirm** wählen → **Hinzufügen**.
4. Die App einmal mit Internet öffnen, damit Karte und Daten für offline gespeichert werden.

Fortschritt aufs andere iPhone mitnehmen: Tab **Fortschritt** → **Code kopieren**, Code aufs andere Gerät schicken,
dort einfügen → **Code übernehmen**.

## Was drin ist

| Tab | Inhalt |
|---|---|
| Karte | Rund 2.800 Orte auf der echten Karte, Filter nach Kategorie, Suche, „Gefunden“-Haken, „Nächster offener“ |
| Raubzüge | Karteikarten mit Beute, Wert, seltenen Objekten, Codes und „Auf Karte zeigen“ |
| Codes | Alle bekannten Safe-, Tür- und Garagencodes, antippen zum Kopieren |
| Kapitel | Checklisten vor jedem Point of No Return |
| Fortschritt | Statistik je Kategorie, Fortschritt übertragen, Kartenkacheln an/aus |

## Das Python-Programm `build.py`

Holt die aktuellen Daten der Open GTA 6 Map, filtert sie auf Beute & Sammelobjekte und baut `data/`.
Läuft nur mit der Python-Standardbibliothek.

```bash
python3 build.py            # Daten frisch von GitHub laden
python3 build.py --serve    # zusätzlich lokalen Server starten (Test im WLAN)
python3 build.py --icons    # App-Icons neu zeichnen (braucht Pillow)
```

Ein GitHub-Workflow (`.github/workflows/update-data.yml`) führt `build.py` jeden Montag aus und speichert neue Daten automatisch.

## Quellen und Lizenz

- **Karte, Kacheln, Orte, Küstenlinie:** [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) von fbritoferreira und Mitwirkenden,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Für diese App gefiltert (nur Beute und Sammelobjekte),
  Küstenlinie vereinfacht und im Vice-Neon-Design neu eingefärbt.
- **Raubzüge, Codes, Kapitel-Checklisten:** eigene Zusammenstellung nach Post-Launch-Guides (u. a. KeenGamer, PowerPyx,
  TheGameHaus, Beebom, MetaForge, Red Bull, GameRiv), Stand 7.12.2026. Werte sind Richtwerte.
- Fan-Projekt, nicht mit Rockstar Games oder Take-Two verbunden. GTA und Grand Theft Auto sind Marken von Take-Two Interactive.
