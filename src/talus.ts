/**
Semelle pres d'un talus (lot G7b) : stabilite generale par Bishop simplifie (sol-ec7), la charge
de la semelle appliquee en bande sur sa largeur. Noyau pur.

Modele plan (x horizontal, y altitude), sol homogene de la semelle :
  - terrain a y = 0 cote semelle ; arete du talus a x = 0 ; la semelle occupe [a ; a + B], a etant
    la distance de l'arete au bord de la semelle ; talus de hauteur h et d'angle beta, descendant
    vers x < 0, puis terrain horizontal au pied ;
  - charge : (V_G + poids propre) / (B L) en permanente et V_Q / (B L) en variable, en kPa, sur la
    largeur B a la surface. Semelle isolee traitee comme une bande infinie de meme pression : majorant ;
  - la semelle et le sol au-dessus de sa base (x dans [a ; a + B], y >= -D) forment une zone tres
    resistante : les cercles passent sous la base, comme la portance avec sa fiche. Le poids du sol
    remplace par la semelle reste compte (majorant faible) ;
  - nappe horizontale a la profondeur Dw, si saisie.
Combinaisons de stabilite generale de sol-ec7 pour la generation de la semelle.
*/
import {
  combinaisonsStabilite1g,
  combinaisonsStabilite2g,
  profil1g,
  profil2g,
  rechercherCercleCritique,
  type Approche,
  type Cercle,
  type ClasseConsequences,
  type CoucheTalus,
  type DonneesBishop,
  type Profil1g,
} from 'sol-ec7';
import type { DonneesSemelle } from './semelle';

const RAD = Math.PI / 180;

export interface TalusSemelle {
  /** Hauteur (m) et angle (degres) du talus. */
  h: number;
  beta: number;
  /** Distance de l'arete du talus au bord de la semelle (m). */
  a: number;
}

export interface ResultatTalusSemelle {
  nom: string;
  cercle: Cercle;
  F: number;
  taux: number;
  conforme: boolean;
  /** Pressions de la semelle (kPa). */
  qG: number;
  qQ: number;
}

export type NormeTalus =
  | { generation: 1; approche: Approche; profil?: Profil1g }
  | { generation: 2; cc: ClasseConsequences };

/** Donnees de Bishop du talus et de la semelle pour une combinaison. */
export function donneesBishopTalus(d: DonneesSemelle, t: TalusSemelle, cb: DonneesBishop['combinaison']): DonneesBishop {
  if (!(t.h > 0)) throw new Error('La hauteur du talus doit être strictement positive (m).');
  if (!(t.beta > 0 && t.beta < 90)) throw new Error("L'angle du talus doit être dans ]0 ; 90[ (degrés).");
  if (!(t.a >= 0)) throw new Error("La distance de l'arête du talus à la semelle doit être positive ou nulle (m).");
  const pied = -t.h / Math.tan(t.beta * RAD);
  const X = 4 * (t.h + d.B + t.a) + 10;
  const profil = [
    { x: pied - X, y: -t.h },
    { x: pied, y: -t.h },
    { x: 0, y: 0 },
    { x: t.a + d.B + X, y: 0 },
  ];
  const s = d.sol;
  const base = -(t.h + 3 * X);
  const couche: CoucheTalus =
    s.phi !== null
      ? { nom: 'sol', base, gamma: s.gamma, gammaSat: s.gammaSat, drainage: 'draine', phi: s.phi * RAD, c: s.c }
      : { nom: 'sol', base, gamma: s.gamma, gammaSat: s.gammaSat, drainage: 'non_draine', cu: s.cu ?? 0 };
  const A = d.B * (d.L ?? 1);
  const poidsPropre = d.ep > 0 ? d.gammaBeton * d.ep * A : 0;
  const qG = (d.actions.V_G + poidsPropre) / A;
  const qQ = d.actions.V_Q / A;
  const bandes = [
    { x0: t.a, x1: t.a + d.B, q: qG, nature: 'G' as const },
    ...(qQ > 0 ? [{ x0: t.a, x1: t.a + d.B, q: qQ, nature: 'Q' as const }] : []),
  ];
  // Nappe horizontale a -Dw ; la ou elle sortirait du terrain (talus, pied), elle suit la surface
  // (suintement sur le parement) : pas d'eau libre au-dessus du terrain.
  const piezo =
    s.Dw === null
      ? null
      : s.Dw >= t.h
        ? [{ x: profil[0].x, y: -s.Dw }, { x: profil[3].x, y: -s.Dw }]
        : [
            { x: profil[0].x, y: -t.h },
            { x: pied, y: -t.h },
            { x: -s.Dw / Math.tan(t.beta * RAD), y: -s.Dw },
            { x: profil[3].x, y: -s.Dw },
          ];
  const beton: CoucheTalus = { nom: 'semelle', base, gamma: s.gamma, gammaSat: s.gammaSat, drainage: 'draine', phi: 45 * RAD, c: 10000 };
  const zones = d.D > 0 ? [{ xMin: t.a, xMax: t.a + d.B, yMin: -d.D, couche: beton }] : [];
  return { profil, couches: [couche], zones, piezo, gammaW: s.gammaW, bandes, combinaison: cb, nbTranches: 80 };
}

/**
 * Stabilite generale du talus charge par la semelle : cercle critique par combinaison, parmi les
 * cercles qui sortent par le talus ou au pied.
 */
export function verifierTalusSemelle(d: DonneesSemelle, t: TalusSemelle, n: NormeTalus): ResultatTalusSemelle[] {
  const combis =
    n.generation === 2 ? combinaisonsStabilite2g(n.cc, profil2g()) : combinaisonsStabilite1g(n.approche, n.profil ?? profil1g());
  return combis.map((cb) => {
    const donnees = donneesBishopTalus(d, t, cb);
    // Cercles qui sortent par le talus ou au pied (extremite gauche a x <= 0) : un cercle qui reste
    // sous la semelle, a droite de l'arete, est une rupture de portance, verifiee a part (avec la fiche).
    const r = rechercherCercleCritique(donnees, { xGaucheMax: 0 });
    if (!r) throw new Error(`Talus : aucun cercle de glissement valide (${cb.nom}).`);
    const bande = donnees.bandes[0];
    return {
      nom: cb.nom,
      cercle: r.cercle,
      F: r.resultat.F,
      taux: r.resultat.taux,
      conforme: r.resultat.taux <= 1,
      qG: bande.q,
      qQ: donnees.bandes[1]?.q ?? 0,
    };
  });
}
