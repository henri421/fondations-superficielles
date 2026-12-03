/**
 * Textes des infobulles d'aide des champs (aedificium-ui, `brancherAides`). PUR.
 *
 * Cle : le `data-champ` d'un champ de la page (sans le G ou Q final des lignes d'actions), ou
 * `tass/<colonne>` pour le tableau des couches compressibles. Texte [francais, anglais], lu au
 * rendu dans la langue courante. Une clause n'est citee que si elle est sure.
 */

import { langueCourante } from 'aedificium-ui';

const AIDES: Record<string, [string, string]> = {
  // --- Semelle ---
  B: ['Largeur de la semelle, son petit côté. En filante, tout se compte par mètre de longueur.', 'Width of the footing, its shorter side. For a strip footing, everything is per metre of length.'],
  L: ['Longueur de la semelle isolée, au moins égale à B.', 'Length of the pad footing, at least equal to B.'],
  D: ['Profondeur de la base sous le terrain fini, du côté le plus bas. Elle donne la surcharge des terres q autour de la semelle, qui augmente la portance.', 'Depth of the base below the finished ground, on the lower side. It gives the overburden q around the footing, which increases the bearing resistance.'],
  ep: ['Épaisseur de la semelle, pour son poids propre et celui des terres au-dessus. 0 : ces poids sont déjà compris dans V.', 'Footing thickness, for its self-weight and that of the soil above it. 0: these weights are already included in V.'],
  gammaBeton: ['Poids volumique du béton armé, couramment 25 kN/m³.', 'Unit weight of reinforced concrete, commonly 25 kN/m³.'],
  // --- Actions ---
  V: ['Effort vertical à la base, permanent (G) et variable (Q). Un variable favorable n’est pas compté.', 'Vertical force at the base, permanent (G) and variable (Q). A favourable variable action is not counted.'],
  HB: ['Effort horizontal dans le sens de B : il incline la charge et réduit la portance ; il est aussi vérifié au glissement.', 'Horizontal force in the B direction: it inclines the load and reduces the bearing resistance; it is also checked for sliding.'],
  MB: ['Moment qui décale la charge dans le sens de B : excentricité e = M/V, largeur effective B′ = B − 2e.', 'Moment shifting the load in the B direction: eccentricity e = M/V, effective width B′ = B − 2e.'],
  HL: ['Effort horizontal dans le sens de L (semelle isolée).', 'Horizontal force in the L direction (pad footing).'],
  ML: ['Moment qui décale la charge dans le sens de L : L′ = L − 2e.', 'Moment shifting the load in the L direction: L′ = L − 2e.'],
  // --- Sol ---
  phi: ['Angle de frottement effectif caractéristique du sol d’assise, pour la portance drainée et le glissement.', 'Characteristic effective friction angle of the bearing soil, for drained bearing and sliding.'],
  c: ['Cohésion effective caractéristique. Souvent prise nulle ou faible par prudence.', 'Characteristic effective cohesion. Often taken as zero or small for caution.'],
  cu: ['Résistance au cisaillement non drainée caractéristique, pour une argile chargée rapidement (court terme).', 'Characteristic undrained shear strength, for a clay loaded quickly (short term).'],
  eauInterface: ['En non drainé, si l’eau ou l’air peut atteindre l’interface entre la semelle et l’argile, la résistance au glissement est bornée à 0,4 V (EN 1997-1:2004, 6.5.3). Cochée par défaut, choix prudent.', 'Undrained, if water or air can reach the interface between the footing and the clay, the sliding resistance is limited to 0.4 V (EN 1997-1:2004, 6.5.3). Ticked by default, the cautious choice.'],
  gamma: ['Poids volumique du sol au-dessus de la nappe, couramment 17 à 21 kN/m³.', 'Unit weight of the soil above the water table, commonly 17 to 21 kN/m³.'],
  gammaSat: ['Poids volumique saturé, sous la nappe, couramment 19 à 22 kN/m³ ; le calcul en déduit le poids déjaugé.', 'Saturated unit weight, below the water table, commonly 19 to 22 kN/m³; the calculation derives the submerged weight from it.'],
  baseRugueuse: ['Béton coulé en place sur le sol : frottement à la base δ = φ′ pour le glissement. Décochée (béton préfabriqué lisse) : δ = 2/3 φ′ en 1<sup>re</sup> génération, tan δ = 2/3 tan φ′ en 2<sup>e</sup>.', 'Concrete cast in place on the soil: base friction δ = φ′ for sliding. Unticked (smooth precast concrete): δ = 2/3 φ′ in the 1st generation, tan δ = 2/3 tan φ′ in the 2nd.'],
  avecNappe: ['Nappe dans la zone d’influence de la semelle : poids déjaugé sous la nappe, ce qui réduit la portance.', 'Water table within the zone of influence of the footing: submerged weight below it, which reduces the bearing resistance.'],
  Dw: ['Profondeur de la nappe sous le terrain fini.', 'Depth of the water table below the finished ground.'],
  avecInferieure: ['Couche plus faible sous la base : sa portance est vérifiée sur une semelle fictive au toit de la couche, la charge étant diffusée à travers la couche supérieure.', 'Weaker layer below the base: its bearing resistance is checked on a fictitious footing at the top of that layer, the load being spread through the upper layer.'],
  infZ: ['Profondeur du toit de la couche faible, comptée sous la base de la semelle.', 'Depth of the top of the weak layer, measured below the footing base.'],
  infComportement: ['Comportement de la couche faible : drainé (φ′, c′), non drainé (c<sub>u</sub>), ou les deux, le plus défavorable gouvernant.', 'Behaviour of the weak layer: drained (φ′, c′), undrained (c<sub>u</sub>), or both, the least favourable governing.'],
  infPhi: ['Angle de frottement effectif caractéristique de la couche faible.', 'Characteristic effective friction angle of the weak layer.'],
  infC: ['Cohésion effective caractéristique de la couche faible.', 'Characteristic effective cohesion of the weak layer.'],
  infCu: ['Résistance non drainée caractéristique de la couche faible.', 'Characteristic undrained shear strength of the weak layer.'],
  infGamma: ['Poids volumique de la couche faible au-dessus de la nappe.', 'Unit weight of the weak layer above the water table.'],
  infGammaSat: ['Poids volumique saturé de la couche faible.', 'Saturated unit weight of the weak layer.'],
  infPente: ['Pente de diffusion de la charge à travers la couche supérieure, horizontal sur vertical : 0,5 pour la diffusion usuelle « 2 pour 1 ». Une pente plus forte suppose une couche supérieure raide.', 'Load spread slope through the upper layer, horizontal over vertical: 0.5 for the usual “2 to 1” spread. A steeper spread assumes a stiff upper layer.'],
  avecTalus: ['Semelle près de la crête d’un talus : la portance est vérifiée par des cercles de glissement qui sortent par le talus.', 'Footing near the crest of a slope: the bearing resistance is checked with slip circles exiting through the slope.'],
  talusH: ['Hauteur du talus, de son pied à sa crête.', 'Height of the slope, from toe to crest.'],
  talusBeta: ['Angle du talus sur l’horizontale.', 'Slope angle to the horizontal.'],
  talusA: ['Distance horizontale entre l’arête du talus et le bord de la semelle. Plus elle est grande, moins le talus pénalise.', 'Horizontal distance between the slope crest and the edge of the footing. The larger it is, the less the slope penalises.'],
  // --- Beton arme ---
  avecBA: ['Vérifie le béton armé de la semelle selon l’EN 1992-1-1:2004 : flexion (bielle et console), tranchant, poinçonnement, ancrages et attentes. La géométrie et les actions sont celles de la semelle.', 'Checks the reinforced concrete of the footing to EN 1992-1-1:2004: bending (strut and cantilever), shear, punching, anchorages and starter bars. Geometry and actions are those of the footing.'],
  baBx: ['Côté du poteau parallèle à B, ou épaisseur du voile pour une semelle filante. Le poteau est centré.', 'Column side parallel to B, or wall thickness for a strip footing. The column is centred.'],
  baBy: ['Côté du poteau parallèle à L.', 'Column side parallel to L.'],
  baFck: ['Résistance caractéristique du béton en compression.', 'Characteristic compressive strength of the concrete.'],
  baFyk: ['Limite d’élasticité caractéristique de l’acier.', 'Characteristic yield strength of the steel.'],
  baDg: ['Dimension du plus gros granulat : elle fixe l’espacement libre minimal (§8.2(2)).', 'Largest aggregate size: it sets the minimum clear spacing (§8.2(2)).'],
  baCnom: ['Enrobage nominal sous les barres inférieures et sur les côtés.', 'Nominal cover below the bottom bars and on the sides.'],
  baPhiB: ['Diamètre des barres parallèles à B, posées au lit inférieur.', 'Diameter of the bars parallel to B, in the bottom layer.'],
  baSB: ['Espacement entre axes des barres parallèles à B.', 'Centre-to-centre spacing of the bars parallel to B.'],
  baPhiL: ['Diamètre des barres parallèles à L, posées sur le lit inférieur.', 'Diameter of the bars parallel to L, laid on the bottom layer.'],
  baSL: ['Espacement entre axes des barres parallèles à L.', 'Centre-to-centre spacing of the bars parallel to L.'],
  avecAttentes: ['Vérifie l’ancrage comprimé des attentes du poteau dans la hauteur de la semelle (§8.4).', 'Checks the compression anchorage of the column starter bars within the footing depth (§8.4).'],
  baPhiA: ['Diamètre des attentes du poteau.', 'Diameter of the column starter bars.'],
  baSigmaA: ['Contrainte dans les attentes à l’ELU ; vide : f<sub>yd</sub>, du côté de la sécurité.', 'Stress in the starter bars at ULS; empty: f<sub>yd</sub>, on the safe side.'],
  // --- Norme ---
  profilNormatif: ['Jeu de coefficients de la 1<sup>re</sup> génération : valeurs recommandées de l’EN 1997-1:2004, annexe nationale belge ou luxembourgeoise.', 'Set of factors of the 1st generation: values recommended by EN 1997-1:2004, Belgian or Luxembourg National Annex.'],
  risque: ['Niveau de risque de l’annexe nationale belge : il fixe les coefficients partiels.', 'Risk level of the Belgian National Annex: it sets the partial factors.'],
  approche1: ['Approche de calcul de l’EN 1997-1:2004. DA1 : deux combinaisons ; DA2 : coefficients sur les actions et la résistance ; DA3 : sur les actions et les matériaux.', 'Design approach of EN 1997-1:2004. DA1: two combinations; DA2: factors on actions and resistance; DA3: on actions and materials.'],
  approche2: ['Combinaison de vérification de la 2<sup>e</sup> génération : (a) + (b) par les matériaux, (c) ou (d) par les résistances.', 'Verification combination of the 2nd generation: (a) + (b) through the materials, (c) or (d) through the resistances.'],
  consequences: ['Classe de conséquences de l’ouvrage : elle module les coefficients sur les actions par le facteur k<sub>F</sub>, plus faible en CC1 et plus fort en CC3.', 'Consequence class of the structure: it scales the factors on actions by k<sub>F</sub>, lower in CC1 and higher in CC3.'],
  dimensionsControlees: ['Dimensions de la semelle contrôlées à l’exécution. Décochée : la largeur de calcul est réduite de 0,1 m (2<sup>e</sup> génération).', 'Footing dimensions checked during construction. Unticked: the design width is reduced by 0.1 m (2nd generation).'],
  profondeurComptee: ['La profondeur d’encastrement entre dans la portance (facteurs de profondeur, 2<sup>e</sup> génération). À ne cocher que si le sol au-dessus de la base restera en place pendant la vie de l’ouvrage.', 'The embedment depth enters the bearing resistance (depth factors, 2nd generation). Tick only if the soil above the base will remain in place during the life of the structure.'],
  // --- Tassement ---
  avecTassement: ['Tassement de consolidation par couches compressibles (indices C<sub>c</sub> et C<sub>s</sub>), sous la combinaison caractéristique.', 'Consolidation settlement by compressible layers (indices C<sub>c</sub> and C<sub>s</sub>), under the characteristic combination.'],
  pNette: ['Charge le sol avec la pression nette, pression sous la semelle moins le poids des terres excavées : seul le supplément de contrainte tasse.', 'Loads the soil with the net pressure, pressure under the footing minus the weight of the excavated soil: only the stress increase causes settlement.'],
  avecElastique: ['Ajoute un tassement par la méthode élastique, avec un module équivalent du sol.', 'Adds a settlement by the elastic method, with an equivalent ground modulus.'],
  Em: ['Module équivalent du sol pour la méthode élastique, tiré d’essais (pressiomètre, essais de plaque, corrélations CPT).', 'Equivalent ground modulus for the elastic method, from tests (pressuremeter, plate tests, CPT correlations).'],
  nu: ['Coefficient de Poisson du sol, couramment 0,3 en drainé.', 'Poisson’s ratio of the ground, commonly 0.3 drained.'],
  raideur: ['Semelle rigide : tassement uniforme, plus faible qu’au centre d’une semelle souple. Souple : la pression suit la charge, tassement maximal au centre.', 'Rigid footing: uniform settlement, smaller than at the centre of a flexible one. Flexible: pressure follows the load, maximum settlement at the centre.'],
  'tass/h': ['Épaisseur de la couche compressible, de haut en bas sous la base.', 'Thickness of the compressible layer, from the top down below the base.'],
  'tass/gamma': ['Poids volumique effectif de la couche (déjaugé sous la nappe), pour la contrainte verticale initiale.', 'Effective unit weight of the layer (submerged below the water table), for the initial vertical stress.'],
  'tass/Cc': ['Indice de compression, pente de la courbe œdométrique au-delà de σ′<sub>p</sub> ; de 0,1 à 0,3 pour une argile courante, davantage pour une argile molle.', 'Compression index, slope of the oedometer curve beyond σ′<sub>p</sub>; 0.1 to 0.3 for a common clay, more for a soft clay.'],
  'tass/Cs': ['Indice de gonflement, pente de recompression sous σ′<sub>p</sub> ; souvent de l’ordre de C<sub>c</sub>/5 à C<sub>c</sub>/10.', 'Swelling index, recompression slope below σ′<sub>p</sub>; often about C<sub>c</sub>/5 to C<sub>c</sub>/10.'],
  'tass/e0': ['Indice des vides initial de la couche.', 'Initial void ratio of the layer.'],
  'tass/sigmaP': ['Contrainte de préconsolidation, tirée de l’essai œdométrique. Obligatoire : l’outil n’en invente pas.', 'Preconsolidation stress, from the oedometer test. Required: the tool does not invent one.'],
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  const a = AIDES[cle];
  return a ? a[langueCourante() === 'en' ? 1 : 0] : undefined;
}

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
