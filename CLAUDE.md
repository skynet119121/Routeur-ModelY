# Routeur toutes bornes

Site web qui planifie les trajets en France d'une Tesla (Model Y ou Model 3, au choix) avec toutes les bornes rapides, pas seulement celles de Tesla. En ligne : https://skynet119121.github.io/Routeur-ModelY/

## Comment travailler avec l'utilisateur

- Débutant complet, sur iPad et iPhone. Répondre en français, sans jargon. Ne jamais lui demander de taper une commande ; pour un réglage, donner le lien direct et les boutons à toucher.
- Être un contradicteur rigoureux : risques et hypothèses fragiles d'abord, puis ce qui tient. Trancher, sans flatterie.
- Toute affirmation factuelle a une source avec lien. Sinon, dire « je ne sais pas ».
- Dire ce qui a été testé, ce qui ne l'a pas été, et corriger ses erreurs ouvertement.

## Ce que l'outil doit respecter

- Trois options par trajet : plus rapide, moins cher, optimisé (prix, temps et fiabilité).
- Bornes compatibles avec Tesla MultiPass. Une compatibilité non prouvée est signalée, jamais présentée comme sûre.
- Chaque arrêt garde assez de batterie pour rejoindre un secours **sûr** et y arriver avec 8 %, même en consommant 25 % de plus que prévu, à moins de 30 km si possible : critères dans `doutes` (page.js), choix dans `choixSecours` (moteur.js). Ne pas assouplir ces critères sans l'accord de l'utilisateur. Sinon, afficher « non garanti » et pourquoi.
- Ne jamais inventer un prix, un état ou une fiabilité : afficher la source, ou « supposé », « non déclaré », « non mesurable ».
- Contrôles de vitesse : afficher seulement des « zones de danger » (4 km voie rapide, 2 km route, 300 m ville, décalées au hasard), jamais la position d'un radar. Prudence liée à l'article R413-15 du Code de la route.
- Doit rester lisible sur iPhone (390 px) et fonctionner dans Safari.

## Fichiers

- `index.html`, `page.js` : la page et la carte. `moteur.js` : énergie et choix des arrêts, sans accès réseau.
- `bornes.json`, `historique.json` : produits par `outil/collecte.py`. Ne pas les modifier à la main.
- `zones.json` : produit par `outil/zones.py` (radars fixes de vitesse, ministère de l'Intérieur).
- `peages.json` : gares de péage et prix voiture 2026 (Vinci, APRR, AREA), à refaire chaque année après le 1er février avec `outil/peages/` (mode d'emploi dans `LISEZMOI.md`). Sanef et petites sociétés : prix inconnus, ne jamais les deviner.
- `prix.json` : prix trouvés sur le web, avec source et date. `carte/` : Leaflet 1.9.4, ne pas modifier.
- Pas d'étape de construction ni de dépendance à installer.

## Automatismes

- Un envoi sur `main` remet le site en ligne (`.github/workflows/maj.yml`). Ce même fichier relève les bornes chaque jour et enregistre le résultat sur `main` : toujours récupérer `main` avant d'envoyer.
- Une session Claude séparée met à jour `prix.json` chaque lundi.

## Vérifier une modification

- `moteur.js` : `node outil/test_moteur.js` doit afficher « ecarts 0 ».
- `prix.json` : `python3 -I outil/verifier_prix.py ANCIEN prix.json` doit afficher « OK ».
- La page : servir le dossier en local, puis calculer dans un navigateur à 390 px un trajet de montagne (Toulouse → Le Puy-en-Velay) et un long trajet (Lille → Nice).
- Après l'envoi : vérifier que la mise en ligne a réussi, puis essayer le vrai site.

## Pièges déjà rencontrés

- Base nationale : Electra et Ionity s'y déclarent « accès réservé » et Engie Vianeo « deux-roues », à tort. Ne pas filtrer là-dessus.
- Tarifs « par défaut : 0.4667€ » ou « 0.4916 » : hors taxes, ajouter 20 %.
- Tesla, Izivia et d'autres ne déclarent aucune panne : leur 100 % ne prouve rien.
- Les durées d'OSRM sont trop longues sur autoroute et trop courtes en montagne : `facteur` les corrige (IGN pour les petites routes, vitesse réglée par la personne sur autoroute, 130 au plus). `facteurV` fait de même pour Valhalla. Appeler `M.vitesse(P.vmax)` avant tout calcul.
- La consommation est volontairement un peu prudente à 130 km/h : la personne a choisi de ne pas la baisser.
- Safari lit mal les dates avec un espace : remplacer l'espace par « T ».
- Adresses IGN : « Saint-Flour » renvoie d'abord un lieu-dit d'Ardèche. `cherche` fait passer les communes devant.
- Base nationale : de vieilles fiches (Ionity 2023) portent les coordonnées d'une autre station, et Tesla déclare un code commune bidon (01234). `lieu` dans `collecte.py` écarte les positions contredites.
- Péages : `peages` dans `moteur.js` ne compte une gare que si le tracé passe dessus (et ralentit, pour une sortie). Contrôle : Bordeaux → Marseille 63,50 €, Paris → Bordeaux 60,90 €, Lyon → Marseille 28,10 € (tarifs 2026). Le site de Sanef bloque les visites automatiques : ne pas contourner.
- Péages dans le choix : `calcule` compare la route normale (OSRM), « Sans péage » et « Moins de péages » (Valhalla, serveur FOSSGIS), puis classe tous les essais avec `note` (recharge + péage + temps + fiabilité). Une route déviée n'est gardée que si ses secours sont au moins au même niveau que ceux de la route normale.
- Valeur du temps : automatique si le réglage est vide (`valeur` dans `page.js`, 30 €/h jusqu'à 2 h de route, 60 €/h à partir de 6 h). Une seule valeur par calcul, tirée de la route normale : sinon les options ne seraient plus comparables.
- `repas.json` : restaurants, restauration rapide et boulangeries à moins de 400 m des bornes (OpenStreetMap), refait chaque semaine par `outil/repas.py` dans la tâche quotidienne. Overpass est inaccessible depuis les sessions Claude : lancer la tâche sur GitHub pour le tester.
- Pauses repas : propositions en plus des trois options, jamais imposées (`pauses` dans `page.js`). Le moteur accepte `P.repas` (une pause par période de repas). La marche est vérifiée avec Valhalla à pied, car un restaurant peut être de l'autre côté de l'autoroute. Ne jamais prétendre connaître la qualité d'un restaurant.
- Véhicules : table `VEH` et `vehicule(id)` dans `moteur.js`. `y-std` est la voiture de l'utilisateur, calée sur ABRP : ne pas changer ses valeurs sans mesure réelle. Un nouveau visiteur doit choisir sa voiture avant le premier calcul.
- Batterie froide : `froid(t)` dans `moteur.js`, un tiers de temps de charge en plus si l'arrêt est à moins de 30 min du départ. Calé sur une seule mesure, à revoir avec d'autres. Ne pas toucher aux courbes `VEH` pour ça.
- Valhalla : appel GET avec `?json=` compact, environ une demande par seconde, 10 points par route, 10 × 10 par matrice et 150 km au plus. Accès aux bornes mesurés par `acces` (« vide » = borne sur une aire payante) ; `ajuste` complète la charge si le trajet réel est plus long. Durées environ 5 % plus courtes que celles de l'IGN sur route.
- OSRM : 100 points au plus par matrice, environ une requête par seconde.
- Trafic : TomTom Routing v1, clé personnelle saisie dans la page et gardée dans le navigateur (jamais dans le dépôt). Bison Futé écarté : sans les autoroutes à péage, et illisible depuis une page web.
- Open-Meteo refuse souvent les serveurs de Claude (erreur 429) : la météo réelle n'a pas été testée depuis ici.

## Vie privée

Ce dépôt est public. Ne jamais y écrire de nom, d'adresse, d'e-mail, de trajet personnel ni de clé d'accès.
