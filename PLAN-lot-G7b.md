# Lot G7b : couche inferieure plus faible et semelle pres d'un talus (interface)

Noyau fait et teste, NE PAS le modifier :
- `src/bicouche.ts` : `CoucheInferieure { z, phi, c, cu, gamma, gammaSat, pente }`,
  `CasCoucheInferieure { combinaison, sens, analyse, B2, L2, N2, R_d, taux }`,
  `coucheInferieure1g(d, r, c, approche, profil)`, `coucheInferieure2g(d, r, c, options, profil2g())`.
- `src/talus.ts` : `TalusSemelle { h, beta, a }`, `ResultatTalusSemelle { nom, cercle, F, taux, conforme, qG, qQ }`,
  `verifierTalusSemelle(d, t, norme)`, `donneesBishopTalus(d, t, cb)` (profil : arete en x = 0, semelle sur
  [a ; a + B], talus descendant vers x < 0, pied a x = -h / tan(beta), y = -h).

NE PAS modifier `src/`, aucun fichier de `tests/`, ni `package.json`, ni la configuration de vitest ou de tsc.

## Tache unique T1
Test d'acceptation : `npx vitest run tests/app/g7b-interface.test.ts` (21 tests). Puis TOUTE la suite
`npx vitest run` (les saisies de `tests/app/_commun.ts` incluent deja des cas avec couche et talus) et
`npx tsc --noEmit -p .` (aucune erreur hors `src/formules.ts`).

### app/src/form.ts
- `Saisie` : `avecInferieure: boolean` (false), `infZ` ('1,5'), `infComportement: Comportement` ('non_draine'),
  `infPhi` ('25'), `infC` ('0'), `infCu` ('30'), `infGamma` ('18'), `infGammaSat` ('19'), `infPente` ('0,5') ;
  `avecTalus: boolean` (false), `talusH` ('3'), `talusBeta` ('20'), `talusA` ('1'). `relire` : valeur par defaut
  si absent ou invalide (`choixOu` pour `infComportement`).
- `lireSaisie` : `inferieure: CoucheInferieure | null` et `talus: TalusSemelle | null` dans les DEUX variantes de
  `Calcul`. Champs lus seulement si la case est cochee ; phi et c lus si draine ou les deux (phi dans ]0 ; 90[),
  cu si non draine ou les deux (cu > 0) ; z > 0 ; pente >= 0 ; talus : h > 0, beta dans ]0 ; 90[, a >= 0.
  Refus par `Refus` (message nommant le champ), jamais d'exception.
- `Resultat` : `inferieure: CasCoucheInferieure[] | null`, `talus: ResultatTalusSemelle[] | null`. Dans `verifier` :
  1re generation `coucheInferieure1g(donnees, r, inferieure, approche, p)` et
  `verifierTalusSemelle(donnees, talus, { generation: 1, approche, profil: p })` avec le meme `p` ;
  2e generation `coucheInferieure2g(donnees, r, inferieure, options, profil2g())` et
  `verifierTalusSemelle(donnees, talus, { generation: 2, cc: options.consequences })`. null si non saisi.

### app/src/vue.ts
- `verdictsHtml` : groupe `data-groupe="site"` (« Couche inférieure et talus » / « Lower layer and slope ») entre
  l'excentricite et le tassement, present si l'un des deux est saisi.
  - Carte `data-verification="coucheInferieure"` (ajouter les cles au type des cartes, `cle` n'est pas forcement
    une `ClefTaux`) : taux = pire taux de `r.inferieure` ; detail : combinaison et sens gouvernants, analyse,
    B2 (et L2), N2 et R_d en kN (kN/m si filante). Clause « semelle fictive, diffusion p = ... » /
    « equivalent footing, spread p = ... ». Liste vide : taux NaN (non calculable).
  - Carte `data-verification="talus"` : taux = pire `r.talus[i].taux` ; detail : F, combinaison, cercle (x_c, y_c,
    R). Clause « Bishop simplifié » / « simplified Bishop ».
- `blocEntrees` : lignes pour z, pente, phi/c/cu, gamma, gamma_sat de la couche inferieure (symboles distincts,
  ex. `z_inf`, `p_diff`, `φ′_inf`, `c′_inf`, `c_u,inf`, `γ_inf`, `γ_sat,inf`) et h, beta, a du talus (`h_t`, `β_t`,
  `a_t`). Les ranger dans `note.ts` : geometrie pour z, pente, h, beta, a ; materiaux pour le reste.

### app/src/note.ts
- `verificationsDe` : APRES les verifications existantes, une par combinaison pour la couche inferieure (taux =
  pire taux des cas de cette combinaison, nom « Couche inférieure · <combinaison> »), puis une par entree de
  `r.talus` (taux de l'entree, nom « Talus · <nom> »). Clauses non vides.
- `avertissements` : si la couche est saisie, une ligne « Couche inférieure : méthode de la semelle fictive,
  indicative ; l'EN 1997 demande seulement de tenir compte des couches. » (et l'anglais).
- `sections.geometrie` : 3e figure `talusSvg(calcul, r)` avec legende, seulement si le talus est saisi.

### app/src/dessin.ts
- `coupe` : si `calcul.inferieure`, le toit de la couche a la profondeur D + z sous la base
  (`class="couche-inferieure"`, trait tirete) et les deux lignes de diffusion depuis les bords de la base
  jusqu'au toit, pente `pente` (`class="diffusion"`), a la meme echelle que le reste.
- Exporter `talusSvg(calcul, r): string` : '' sans talus. Sinon un SVG a l'echelle dans le repere du noyau :
  le terrain (`class="talus-profil"`, polyligne pied -> arete -> au-dela de la semelle), la semelle
  (`class="talus-semelle"`, rectangle de a a a + B), et pour l'entree de plus fort taux l'arc du cercle
  (`class="cercle-critique"`, limite au terrain par clipPath) avec son centre et l'etiquette « F = ... (nom) ».
  Cadre : le cercle, le pied et la semelle avec une marge. Aucun NaN ni Infinity.

### app/index.html et app/en/index.html (memes attributs dans les deux)
- Dans le fieldset du sol, apres la nappe : sous-titre « Couche inférieure plus faible » / « Weaker lower layer »,
  case `data-champ="avecInferieure"`, puis dans un bloc `data-si-inferieure` (masque si decoche, comme
  `data-si-nappe`) : `infZ` (« Profondeur du toit sous la base z (m) »), select `infComportement` (draine /
  non_draine / les_deux), `infPhi`, `infC`, `infCu` (masques selon le comportement), `infGamma`, `infGammaSat`,
  `infPente` (« Pente de diffusion (h/v) »).
- Sous-titre « Talus » / « Slope », case `data-champ="avecTalus"`, bloc `data-si-talus` : `talusH`, `talusBeta`,
  `talusA` (« Distance de l'arête au bord de la semelle a (m) »).
- Zone `<div data-role="talus"></div>` sous la zone du plan ; `main.ts` y met `talusSvg` (vide sinon).
- `main.ts` : masquer et demasquer les nouveaux blocs comme `data-si-nappe`.
- `style.css` : `.couche-inferieure`, `.diffusion` (tirets fins), `.talus-profil`, `.talus-semelle`, `.cercle-critique`.

### app/src/textes.ts
Tous les nouveaux libelles en FR et EN (le test d'affichage refuse les restes de francais en anglais).

## Interdit
Modifier un test, `src/`, la configuration. Sortir du perimetre.

## HANDOFF.md
Section « Lot G7b » : fichiers modifies, decisions, points douteux, commandes et resultats.
