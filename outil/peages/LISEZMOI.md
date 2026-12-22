# Refaire peages.json (une fois par an, après le 1er février)

Copier ces scripts dans un dossier de travail vide hors du dépôt, avec les fichiers suivants :

- `aprr.csv` et `area.csv` : https://www.data.gouv.fr/datasets/tarifs-autoroutes-aprr/
- `gares.csv` : gares de péage, ministère, https://www.data.gouv.fr/datasets/59a0416ec751df23aa4d2736
- `ff.csv` : portiques de péage en flux libre (data.gouv.fr)
- `C1-*.pdf` (ASF, classe 1), `Escota-*.pdf`, `Cofiroute-Guide-tarifaire-2026.pdf` et le même en `.txt` (`pdftotext -layout`) : https://www.vinci-autoroutes.com/fr/conseils/autoroute-mode-demploi/tarifs-peage-vinci-autoroutes/

Ordre : `lire.py` (grilles PDF), puis créer `cofi.json` à partir du texte Cofiroute (liste de [axe, n°, gare, axe, n°, gare, prix classe 1]), puis `bati.py` (compare avec les tarifs officiels des principales liaisons), puis `exp.py` (écrit `peages.json`).

À revoir à la main chaque année : les barrières à prix fixe (`S` dans `bati.py`), le viaduc de Millau dans `exp.py` (été et hors été), la mise en page des PDF.
