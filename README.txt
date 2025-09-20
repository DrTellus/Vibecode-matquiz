
Diskret matematikk – Quiz (offline)
==================================

Åpne lokalt
-----------
Dobbeltklikk `index.html`. Alt kjører uten nett og uten build.

Spørsmålsbank
-------------
- Legg `dm_spm_bank.json` i samme mappe for automatisk innlasting ved oppstart.
- Eller bruk **Importer bank** for å laste en JSON-fil. Dette overskriver gjeldende bank (lagres i `localStorage`).
- **Eksporter bank** lagrer nåværende bank som JSON.

Quiz
----
- 10 spørsmål per runde. Unik trekking uten erstatning når tema har ≥10; ellers fylles opp uten umiddelbare duplikater.
- **Hopp over** registrerer blankt svar.
- Auto-advance etter svar med kort grønn/rød markering.
- Fasit-tabell etter runden viser: #, Spørsmål, Ditt svar, Riktig, Kilde (fil, side, sitat).

Resultater
----------
- Etter en runde, klikk **Lagre forsøk** for å lagre i nettleserens `localStorage`.
- **Eksporter resultater (CSV)** lager `dm_resultater.csv` med kolonnene: `timestamp,tema,poeng,total`.
- **Nullstill resultater** sletter alle lagrede forsøk.

Oversikt
--------
- **Oversikt**-siden viser søylediagram med gjennomsnitt per tema og linje for de siste 30 forsøkene, samt tabell over alle forsøk.

ZIP
---
- **Last ned ZIP** pakker `index.html`, `style.css`, `app.js`, `zipper.js`, `README.txt` og gjeldende `dm_spm_bank.json` i én ZIP, helt offline.

Tastatursnarveier og tilgjengelighet
-------------------------------------
- 1–4: velger alternativ A–D (håndterer færre alternativer).
- N: neste (der det gir mening).
- S: hopp over.
- Enter: bekreft når det gir mening.
- Kontraster tilfredsstiller WCAG AA. Fokus flyttes til første relevante kontroll ved sidebytte, og statusfelt bruker `aria-live`.

Self-test
---------
- Åpne `index.html#test` for en intern test som verifiserer kritiske elementer, trekker testrunder, og sjekker CSV-eksporten.
