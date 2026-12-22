# Routeur toutes bornes

Planificateur de trajets en France pour Tesla Model Y Standard, avec toutes les stations de recharge rapide (50 kW et plus), tous réseaux. Trois options par trajet : plus rapide, moins cher, optimisé. Chaque arrêt a une borne de secours à portée.

- `index.html`, `page.js` : la page. `moteur.js` : le calcul (énergie, relief, choix des arrêts).
- `bornes.json` : les stations. `prix.json` : les prix estimés, avec source et date.
- `outil/verifier_prix.py` : contrôle de `prix.json` avant toute modification.
- `carte/` : bibliothèque Leaflet 1.9.4 (licence BSD-2).
- `outil/collecte.py` : relevé quotidien, lancé par `.github/workflows/maj.yml`.

Sources : base nationale IRVE (transport.data.gouv.fr), OpenStreetMap et OSRM, IGN, Open-Meteo. Les résultats sont des estimations : la voiture fait foi.
