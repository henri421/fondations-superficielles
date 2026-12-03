/**
 * La saisie, en chaines, et sa conversion en donnees du noyau. PUR.
 *
 * Une seule saisie pour les deux generations : basculer de l'une a l'autre ne
 * change aucune valeur saisie. Les champs propres a une generation sont
 * conserves quand l'autre est active, simplement ignores.
 */

import { lireNombre } from 'aedificium-ui';
import { combinaisons1g, combinaisons2g, profil1g, profil2g, profilAnb2022, type Approche, type Combinaison, type ClasseConsequences, type Profil1g, type Risque } from 'sol-ec7';
import { profilLu1g } from './annexe';

/** Profil de coefficients de la 1re generation (lot E) : recommande, ANB 2022 (DA1 imposee) ou Luxembourg. */
export type ProfilNormatif = 'recommande' | 'anb2022' | 'lu';

export function profil1gDe(profil: ProfilNormatif, risque: Risque): Profil1g {
  if (profil === 'anb2022') return profilAnb2022(risque);
  if (profil === 'lu') return profilLu1g();
  return profil1g();
}
import {
  verifierSemelle1g,
  verifierSemelle2g,
  type DonneesSemelle,
  type Options2g,
  type ResultatSemelle,
} from '../../src/index';
import { coucheInferieure1g, coucheInferieure2g, type CasCoucheInferieure, type CoucheInferieure } from '../../src/bicouche';
import { verifierTalusSemelle, type ResultatTalusSemelle, type TalusSemelle } from '../../src/talus';
import { textes } from './textes';
import { ec2Recommended } from 'beton-ec2';
import { combinaisonsSTR, semelleBANonApplicable, verifierSemelleBA, type DonneesSemelleBA, type ResultatSemelleBA } from '../../src/beton-arme';
import { langueCourante } from 'aedificium-ui';

export type Generation = '1re' | '2e';
export type Forme = 'isolee' | 'filante';
export type Comportement = 'draine' | 'non_draine' | 'les_deux';

export interface CoucheSaisie {
  h: string;
  gammaEff: string;
  Cc: string;
  Cs: string;
  e0: string;
  sigmaP: string;
}

/** Une seule saisie pour les deux generations : tout est du texte, sauf les choix. */
export interface Saisie {
  generation: Generation;
  approche1: Approche;
  profilNormatif: ProfilNormatif;
  risque: Risque;
  approche2: Options2g['approche'];
  consequences: ClasseConsequences;
  dimensionsControlees: boolean;
  profondeurComptee: boolean;
  forme: Forme;
  B: string;
  L: string;
  D: string;
  ep: string;
  gammaBeton: string;
  VG: string;
  VQ: string;
  HBG: string;
  HBQ: string;
  MBG: string;
  MBQ: string;
  HLG: string;
  HLQ: string;
  MLG: string;
  MLQ: string;
  comportement: Comportement;
  phi: string;
  c: string;
  cu: string;
  gamma: string;
  gammaSat: string;
  baseRugueuse: boolean;
  eauInterface: boolean;
  avecNappe: boolean;
  Dw: string;
  avecTassement: boolean;
  pNette: boolean;
  avecElastique: boolean;
  Em: string;
  nu: string;
  raideur: 'rigide' | 'souple';
  couches: CoucheSaisie[];
  /** Couche inferieure plus faible (lot G7b). */
  avecInferieure: boolean;
  infZ: string;
  infComportement: Comportement;
  infPhi: string;
  infC: string;
  infCu: string;
  infGamma: string;
  infGammaSat: string;
  infPente: string;
  /** Talus pres de la semelle (lot G7b). */
  avecTalus: boolean;
  talusH: string;
  talusBeta: string;
  talusA: string;
  /** Beton arme de la semelle (etape 18, G1). */
  avecBA: boolean;
  /** Poteau (m) ; voile pour une semelle filante. */
  baBx: string;
  baBy: string;
  baFck: string;
  baFyk: string;
  baDg: string;
  /** Enrobage nominal (mm). */
  baCnom: string;
  /** Barres (mm) : diametre et espacement, selon B (lit inferieur) et selon L. */
  baPhiB: string;
  baSB: string;
  baPhiL: string;
  baSL: string;
  avecAttentes: boolean;
  baPhiA: string;
  /** Vide : f_yd. */
  baSigmaA: string;
}

/** Donnees BA hors combinaisons : celles-ci viennent des actions et du profil au moment du calcul. */
export type SaisieBA = Omit<DonneesSemelleBA, 'combinaisons'>;

export type Calcul =
  | { generation: '1re'; donnees: DonneesSemelle; approche: Approche; profilNormatif: ProfilNormatif; risque: Risque; inferieure: CoucheInferieure | null; talus: TalusSemelle | null; ba: SaisieBA | null }
  | { generation: '2e'; donnees: DonneesSemelle; options: Options2g; inferieure: CoucheInferieure | null; talus: TalusSemelle | null; ba: SaisieBA | null };

export type Lecture = { ok: true; calcul: Calcul } | { ok: false; message: string };

/**
 * Le resultat du noyau, avec la generation, les coefficients de chaque combinaison
 * et la largeur nominale B saisie (le noyau rend B' <= L', donc B ne se deduit pas de B').
 */
export type Resultat = ResultatSemelle & {
  generation: Generation;
  coefficients: Combinaison[];
  B: number;
  pNette: boolean | null;
  /** Couche inferieure (semelle fictive) et talus (Bishop), null si non saisis. */
  inferieure: CasCoucheInferieure[] | null;
  talus: ResultatTalusSemelle[] | null;
  /** Beton arme, null s'il n'est pas demande. */
  ba: ResultatSemelleBA | null;
};

export function saisieParDefaut(): Saisie {
  return {
    generation: '1re',
    approche1: 'DA1',
    profilNormatif: 'recommande',
    risque: 'normal',
    approche2: 'a+b',
    consequences: 'CC2',
    dimensionsControlees: false,
    profondeurComptee: false,
    forme: 'isolee',
    B: '2,00',
    L: '3,00',
    D: '1,00',
    ep: '0,40',
    gammaBeton: '25',
    VG: '800',
    VQ: '300',
    HBG: '50',
    HBQ: '30',
    MBG: '100',
    MBQ: '40',
    HLG: '0',
    HLQ: '0',
    MLG: '0',
    MLQ: '0',
    comportement: 'draine',
    phi: '30',
    c: '0',
    cu: '60',
    gamma: '18',
    gammaSat: '20',
    baseRugueuse: true,
    eauInterface: true,
    avecNappe: true,
    Dw: '1,50',
    avecTassement: false,
    pNette: true,
    avecElastique: true,
    Em: '20',
    nu: '0,30',
    raideur: 'rigide',
    couches: [],
    avecInferieure: false,
    infZ: '1,5',
    infComportement: 'non_draine',
    infPhi: '25',
    infC: '0',
    infCu: '30',
    infGamma: '18',
    infGammaSat: '19',
    infPente: '0,5',
    avecTalus: false,
    talusH: '3',
    talusBeta: '20',
    talusA: '1',
    avecBA: false,
    baBx: '0,40',
    baBy: '0,40',
    baFck: '25',
    baFyk: '500',
    baDg: '20',
    baCnom: '50',
    baPhiB: '12',
    baSB: '150',
    baPhiL: '12',
    baSL: '150',
    avecAttentes: true,
    baPhiA: '16',
    baSigmaA: '',
  };
}

class Refus extends Error {}

/** Lit un nombre, ou refuse en nommant le champ. */
function nb(brut: string, libelle: string): number {
  const v = lireNombre(brut);
  if (v === null) throw new Refus(textes().messages.nombreAttendu(libelle, brut));
  return v;
}

function inferieureDe(s: Saisie): CoucheInferieure | null {
  if (!s.avecInferieure) return null;
  const l = textes().site.libelles;
  const m = textes().messages;
  const z = nb(s.infZ, l.z);
  if (!(z > 0)) throw new Refus(m.strictementPositif(l.z));
  let phi: number | null = null;
  let c = 0;
  let cu: number | null = null;
  if (s.infComportement !== 'non_draine') {
    phi = nb(s.infPhi, l.phi);
    if (!(phi > 0 && phi < 90)) throw new Refus(m.entreBornes(l.phi, '0', '90°'));
    c = nb(s.infC, l.c);
    if (c < 0) throw new Refus(m.positif(l.c));
  }
  if (s.infComportement !== 'draine') {
    cu = nb(s.infCu, l.cu);
    if (!(cu > 0)) throw new Refus(m.strictementPositif(l.cu));
  }
  const gamma = nb(s.infGamma, l.gamma);
  const gammaSat = nb(s.infGammaSat, l.gammaSat);
  if (!(gamma > 0)) throw new Refus(m.strictementPositif(l.gamma));
  if (!(gammaSat > 0)) throw new Refus(m.strictementPositif(l.gammaSat));
  const pente = nb(s.infPente, l.pente);
  if (!(pente >= 0)) throw new Refus(m.positif(l.pente));
  return { z, phi, c, cu, gamma, gammaSat, pente };
}

function talusDe(s: Saisie): TalusSemelle | null {
  if (!s.avecTalus) return null;
  const l = textes().site.libelles;
  const m = textes().messages;
  const h = nb(s.talusH, l.h);
  if (!(h > 0)) throw new Refus(m.strictementPositif(l.h));
  const beta = nb(s.talusBeta, l.beta);
  if (!(beta > 0 && beta < 90)) throw new Refus(m.entreBornes(l.beta, '0', '90°'));
  const a = nb(s.talusA, l.a);
  if (!(a >= 0)) throw new Refus(m.positif(l.a));
  return { h, beta, a };
}

const M_EN_MM = 1000;

/** Saisie BA en donnees du noyau (mm, MPa) ; refuse en nommant le champ. */
function baDe(s: Saisie, B: number, L: number | null, ep: number): SaisieBA | null {
  if (!s.avecBA) return null;
  const m = textes().messages;
  const en = langueCourante() === 'en';
  const pos = (brut: string, nom: string): number => {
    const v = nb(brut, nom);
    if (!(v > 0)) throw new Refus(m.strictementPositif(nom));
    return v;
  };
  const h = ep * M_EN_MM;
  if (!(h > 0)) throw new Refus(m.strictementPositif(textes().libelles.epaisseur));
  const filante = L === null;
  const bx = pos(s.baBx, filante ? (en ? 'wall thickness' : 'épaisseur du voile') : 'b_x');
  const barresB = { phi: pos(s.baPhiB, 'φ_B'), s: pos(s.baSB, 's_B') };
  return {
    B: B * M_EN_MM,
    L: filante ? null : L * M_EN_MM,
    h,
    poteau: filante ? { voile: bx * M_EN_MM } : { bx: bx * M_EN_MM, by: pos(s.baBy, 'b_y') * M_EN_MM },
    f_ck: pos(s.baFck, 'f_ck'),
    f_yk: pos(s.baFyk, 'f_yk'),
    d_g: pos(s.baDg, 'd_g'),
    c_nom: pos(s.baCnom, 'c_nom'),
    barresB,
    barresL: filante ? null : { phi: pos(s.baPhiL, 'φ_L'), s: pos(s.baSL, 's_L') },
    attentes: s.avecAttentes
      ? { phi: pos(s.baPhiA, 'φ_a'), sigma_sd: s.baSigmaA.trim() === '' ? null : pos(s.baSigmaA, 'σ_sd') }
      : null,
    norme: ec2Recommended(),
  };
}

function tassementDe(s: Saisie): DonneesSemelle['tassement'] {
  if (!s.avecTassement) return null;

  const elastique = s.avecElastique
    ? {
        Em: nb(s.Em, 'E_m'),
        nu: nb(s.nu, 'ν'),
        raideur: s.raideur,
      }
    : null;

  const couches =
    s.couches.length === 0
      ? null
      : s.couches.map((couche, i) => {
          const nom = textes().vue.entrees.symboleCouche(i + 1);
          const sigmaP = nb(couche.sigmaP, `${nom}, σ'p`);
          if (sigmaP <= 0) throw new Refus(textes().messages.sigmaPPositif(nom));
          return {
            h: nb(couche.h, `${nom}, h`),
            gammaEff: nb(couche.gammaEff, `${nom}, γ'`),
            Cc: nb(couche.Cc, `${nom}, Cc`),
            Cs: nb(couche.Cs, `${nom}, Cs`),
            e0: nb(couche.e0, `${nom}, e0`),
            sigmaP,
          };
        });

  if (elastique === null && couches === null) return null;
  return { pNette: s.pNette, elastique, couches };
}

/** Convertit la saisie ; refuse en nommant le premier champ illisible. */
export function lireSaisie(s: Saisie): Lecture {
  try {
    const generation: Generation = s.generation === '2e' ? '2e' : '1re';
    const filante = s.forme === 'filante';

    const B = nb(s.B, 'B');
    const L = filante ? null : nb(s.L, 'L');
    const D = nb(s.D, 'D');
    const ep = nb(s.ep, textes().libelles.epaisseur);
    const gammaBeton = nb(s.gammaBeton, textes().libelles.gammaBeton);

    const actions = {
      V_G: nb(s.VG, 'V_G'),
      V_Q: nb(s.VQ, 'V_Q'),
      H_BG: nb(s.HBG, 'H_BG'),
      H_BQ: nb(s.HBQ, 'H_BQ'),
      M_BG: nb(s.MBG, 'M_BG'),
      M_BQ: nb(s.MBQ, 'M_BQ'),
      H_LG: filante ? 0 : nb(s.HLG, 'H_LG'),
      H_LQ: filante ? 0 : nb(s.HLQ, 'H_LQ'),
      M_LG: filante ? 0 : nb(s.MLG, 'M_LG'),
      M_LQ: filante ? 0 : nb(s.MLQ, 'M_LQ'),
    };

    let phi: number | null = null;
    let c = 0;
    let cu: number | null = null;
    if (s.comportement === 'draine' || s.comportement === 'les_deux') {
      phi = nb(s.phi, "φ'k");
      if (!(phi > 0 && phi < 90)) throw new Refus(textes().messages.phiBornes);
      c = nb(s.c, "c'k");
    }
    if (s.comportement === 'non_draine' || s.comportement === 'les_deux') {
      cu = nb(s.cu, 'c_u,k');
      if (cu <= 0) throw new Refus(textes().messages.cuPositif);
    }

    const sol = {
      phi,
      c,
      cu,
      gamma: nb(s.gamma, 'γ'),
      gammaSat: nb(s.gammaSat, 'γsat'),
      Dw: s.avecNappe ? nb(s.Dw, 'Dw') : null,
      gammaW: 10,
      baseRugueuse: s.baseRugueuse,
      eauInterface: s.eauInterface,
    };

    const donnees: DonneesSemelle = { B, L, D, ep, gammaBeton, actions, sol, tassement: tassementDe(s) };
    const inferieure = inferieureDe(s);
    const talus = talusDe(s);
    const ba = baDe(s, B, L, ep);

    if (generation === '1re') {
      // ANB 2022 : l'approche est DA1, quelle que soit la liste.
      const approche: Approche = s.profilNormatif === 'anb2022' ? 'DA1' : s.approche1;
      return { ok: true, calcul: { generation: '1re', donnees, approche, profilNormatif: s.profilNormatif, risque: s.risque, inferieure, talus, ba } };
    }

    return {
      ok: true,
      calcul: {
        generation: '2e',
        donnees,
        options: {
          approche: s.approche2,
          consequences: s.consequences,
          dimensionsControlees: s.dimensionsControlees,
          profondeurComptee: s.profondeurComptee,
        },
        inferieure,
        talus,
        ba,
      },
    };
  } catch (e) {
    if (e instanceof Refus) return { ok: false, message: e.message };
    throw e;
  }
}

export function verifier(calcul: Calcul): Resultat {
  if (calcul.generation === '1re') {
    const p = profil1gDe(calcul.profilNormatif, calcul.risque);
    const r = verifierSemelle1g(calcul.donnees, calcul.approche, p);
    return {
      ...r,
      generation: '1re',
      coefficients: combinaisons1g(calcul.approche, p),
      B: calcul.donnees.B,
      pNette: calcul.donnees.tassement?.pNette ?? null,
      inferieure: calcul.inferieure ? coucheInferieure1g(calcul.donnees, r, calcul.inferieure, calcul.approche, p) : null,
      talus: calcul.talus ? verifierTalusSemelle(calcul.donnees, calcul.talus, { generation: 1, approche: calcul.approche, profil: p }) : null,
      ba: calcul.ba ? verifierSemelleBA({ ...calcul.ba, combinaisons: combinaisonsSTR(calcul.donnees.actions, calcul.donnees.ep, p) }) : null,
    };
  }
  const p = profil2g();
  const r = verifierSemelle2g(calcul.donnees, calcul.options, p);
  return {
    ...r,
    generation: '2e',
    coefficients: combinaisons2g(calcul.options.approche, calcul.options.consequences, p),
    B: calcul.donnees.B,
    pNette: calcul.donnees.tassement?.pNette ?? null,
    inferieure: calcul.inferieure ? coucheInferieure2g(calcul.donnees, r, calcul.inferieure, calcul.options, p) : null,
    talus: calcul.talus ? verifierTalusSemelle(calcul.donnees, calcul.talus, { generation: 2, cc: calcul.options.consequences }) : null,
    ba: calcul.ba ? semelleBANonApplicable(langueCourante() === 'en' ? 'Reinforced concrete: EN 1992-1-1:2023 (punching, anchorage) is not yet in the engines; switch to the 1st generation.' : 'Béton armé : l’EN 1992-1-1:2023 (poinçonnement, ancrage) n’est pas encore dans les moteurs ; passer en 1re génération.') : null,
  };
}

const FORMAT = 'fondations-superficielles/1';

export function serialiser(s: Saisie): string {
  return JSON.stringify({ format: FORMAT, ...s }, null, 2);
}

function texteOu(valeur: unknown, defaut: string): string {
  return typeof valeur === 'string' ? valeur : defaut;
}

function boolOu(valeur: unknown, defaut: boolean): boolean {
  return typeof valeur === 'boolean' ? valeur : defaut;
}

function choixOu<T extends string>(valeur: unknown, autorisees: readonly T[], defaut: T): T {
  return typeof valeur === 'string' && (autorisees as readonly string[]).includes(valeur)
    ? (valeur as T)
    : defaut;
}

function coucheOu(valeur: unknown): CoucheSaisie | null {
  if (typeof valeur !== 'object' || valeur === null) return null;
  const o = valeur as Record<string, unknown>;
  for (const cle of ['h', 'gammaEff', 'Cc', 'Cs', 'e0', 'sigmaP'] as const) {
    if (typeof o[cle] !== 'string') return null;
  }
  return {
    h: o.h as string,
    gammaEff: o.gammaEff as string,
    Cc: o.Cc as string,
    Cs: o.Cs as string,
    e0: o.e0 as string,
    sigmaP: o.sigmaP as string,
  };
}

/** Relit un document enregistre ; les champs absents prennent leur valeur par defaut. */
export function relire(contenu: string): Saisie {
  const brut = JSON.parse(contenu) as Record<string, unknown>;
  if (brut.format !== FORMAT) throw new Error(`Format inconnu : « ${String(brut.format)} » ; attendu ${FORMAT}`);

  const d = saisieParDefaut();
  const couches = Array.isArray(brut.couches)
    ? brut.couches.flatMap((valeur) => {
        const couche = coucheOu(valeur);
        return couche === null ? [] : [couche];
      })
    : d.couches;

  return {
    generation: choixOu(brut.generation, ['1re', '2e'] as const, d.generation),
    approche1: choixOu(brut.approche1, ['DA1', 'DA2', 'DA3'] as const, d.approche1),
    profilNormatif: choixOu(brut.profilNormatif, ['recommande', 'anb2022', 'lu'] as const, d.profilNormatif),
    risque: choixOu(brut.risque, ['faible', 'normal', 'eleve'] as const, d.risque),
    approche2: choixOu(brut.approche2, ['a+b', 'c', 'd'] as const, d.approche2),
    consequences: choixOu(brut.consequences, ['CC1', 'CC2', 'CC3'] as const, d.consequences),
    dimensionsControlees: boolOu(brut.dimensionsControlees, d.dimensionsControlees),
    profondeurComptee: boolOu(brut.profondeurComptee, d.profondeurComptee),
    forme: choixOu(brut.forme, ['isolee', 'filante'] as const, d.forme),
    B: texteOu(brut.B, d.B),
    L: texteOu(brut.L, d.L),
    D: texteOu(brut.D, d.D),
    ep: texteOu(brut.ep, d.ep),
    gammaBeton: texteOu(brut.gammaBeton, d.gammaBeton),
    VG: texteOu(brut.VG, d.VG),
    VQ: texteOu(brut.VQ, d.VQ),
    HBG: texteOu(brut.HBG, d.HBG),
    HBQ: texteOu(brut.HBQ, d.HBQ),
    MBG: texteOu(brut.MBG, d.MBG),
    MBQ: texteOu(brut.MBQ, d.MBQ),
    HLG: texteOu(brut.HLG, d.HLG),
    HLQ: texteOu(brut.HLQ, d.HLQ),
    MLG: texteOu(brut.MLG, d.MLG),
    MLQ: texteOu(brut.MLQ, d.MLQ),
    comportement: choixOu(brut.comportement, ['draine', 'non_draine', 'les_deux'] as const, d.comportement),
    phi: texteOu(brut.phi, d.phi),
    c: texteOu(brut.c, d.c),
    cu: texteOu(brut.cu, d.cu),
    gamma: texteOu(brut.gamma, d.gamma),
    gammaSat: texteOu(brut.gammaSat, d.gammaSat),
    baseRugueuse: boolOu(brut.baseRugueuse, d.baseRugueuse),
    eauInterface: boolOu(brut.eauInterface, d.eauInterface),
    avecNappe: boolOu(brut.avecNappe, d.avecNappe),
    Dw: texteOu(brut.Dw, d.Dw),
    avecTassement: boolOu(brut.avecTassement, d.avecTassement),
    pNette: boolOu(brut.pNette, d.pNette),
    avecElastique: boolOu(brut.avecElastique, d.avecElastique),
    Em: texteOu(brut.Em, d.Em),
    nu: texteOu(brut.nu, d.nu),
    raideur: choixOu(brut.raideur, ['rigide', 'souple'] as const, d.raideur),
    couches,
    avecInferieure: boolOu(brut.avecInferieure, d.avecInferieure),
    infZ: texteOu(brut.infZ, d.infZ),
    infComportement: choixOu(brut.infComportement, ['draine', 'non_draine', 'les_deux'] as const, d.infComportement),
    infPhi: texteOu(brut.infPhi, d.infPhi),
    infC: texteOu(brut.infC, d.infC),
    infCu: texteOu(brut.infCu, d.infCu),
    infGamma: texteOu(brut.infGamma, d.infGamma),
    infGammaSat: texteOu(brut.infGammaSat, d.infGammaSat),
    infPente: texteOu(brut.infPente, d.infPente),
    avecTalus: boolOu(brut.avecTalus, d.avecTalus),
    talusH: texteOu(brut.talusH, d.talusH),
    talusBeta: texteOu(brut.talusBeta, d.talusBeta),
    talusA: texteOu(brut.talusA, d.talusA),
    avecBA: boolOu(brut.avecBA, d.avecBA),
    baBx: texteOu(brut.baBx, d.baBx),
    baBy: texteOu(brut.baBy, d.baBy),
    baFck: texteOu(brut.baFck, d.baFck),
    baFyk: texteOu(brut.baFyk, d.baFyk),
    baDg: texteOu(brut.baDg, d.baDg),
    baCnom: texteOu(brut.baCnom, d.baCnom),
    baPhiB: texteOu(brut.baPhiB, d.baPhiB),
    baSB: texteOu(brut.baSB, d.baSB),
    baPhiL: texteOu(brut.baPhiL, d.baPhiL),
    baSL: texteOu(brut.baSL, d.baSL),
    avecAttentes: boolOu(brut.avecAttentes, d.avecAttentes),
    baPhiA: texteOu(brut.baPhiA, d.baPhiA),
    baSigmaA: texteOu(brut.baSigmaA, d.baSigmaA),
  };
}
