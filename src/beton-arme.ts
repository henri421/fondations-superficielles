/**
 * Beton arme d'une semelle de poteau ou de voile — EN 1992-1-1:2004.
 *
 * - flexion : bielle du §9.8.2.2 (figure 9.13, eq. (9.13), e = 0,15 b,
 *   z_i = 0,9 d) et console au nu (§6.1, moteur beton-ec2) ; la plus grande
 *   section requise est retenue ;
 * - tranchant sans armatures a d du nu (§6.2.2, beton-ec2) ;
 * - poinconnement des semelles (§6.4.4(2), moteur poinconnement) ;
 * - ancrage des barres de semelle a x = h/2 (§9.8.2.2(5)) et des attentes du
 *   poteau, comprimees (§8.4, moteur dispositions-constructives) ;
 * - dispositions : A_s,min (§9.2.1.1(1), par analogie), phi_min (§9.8.2.1(1)),
 *   espacement libre (§8.2(2)).
 *
 * Pression de calcul : celle des SEULES charges du poteau. Le poids propre de
 * la semelle et les terres qui la surmontent sont repris directement par le
 * sol sans flechir la semelle. Pression lineaire : trapeze, ou triangle au-dela
 * du noyau central.
 *
 * L'outil constate : les barres sont saisies, les verdicts restent separes.
 *
 * Unites : mm, kN, kN.m, MPa (la geotechnique de l'outil reste en m, kN, kPa).
 */

import {
  armatureMinimaleFlexion,
  armatureRequise,
  createConcrete,
  createSteel,
  rectangularSection,
  shearWithoutLinks,
  type NormProfile,
} from 'beton-ec2';
import { ec2Recommande, verifierAncrage, type ResultatAncrage } from 'dispositions-constructives';
import { poinconnementSemelle, type ResultatPoinconnementSemelle } from 'poinconnement';
import type { Profil1g } from 'sol-ec7';
import type { ActionsSemelle } from './semelle';

const N_PAR_KN = 1000;
const NMM_PAR_KNM = 1e6;
const MM_PAR_M = 1000;
const ES = 200000;
/** Largeur de la bande de calcul d'une semelle filante (mm). */
const BANDE_FILANTE = 1000;
/** Diametre minimal des barres de semelle, §9.8.2.1(1), valeur recommandee (NDP). */
const PHI_MIN = 8;
/** Excentricite de N_Ed dans le poteau, figure 9.13 : e = 0,15 b. */
const E_BIELLE = 0.15;
/** Bras de levier interne de la bielle, §9.8.2.2(2) : z_i = 0,9 d. */
const ZI_SUR_D = 0.9;

export interface BarresDirection {
  phi: number;
  s: number;
}

export interface CombinaisonBA {
  nom: string;
  N_Ed: number;
  M_EdB: number;
  M_EdL: number;
}

export interface DonneesSemelleBA {
  B: number;
  /** null : semelle filante, calculee sur une bande de 1000 mm. */
  L: number | null;
  h: number;
  poteau: { bx: number; by: number } | { voile: number };
  combinaisons: CombinaisonBA[];
  f_ck: number;
  f_yk: number;
  d_g: number;
  c_nom: number;
  barresB: BarresDirection;
  barresL: BarresDirection | null;
  /** null : sans objet. sigma_sd null : f_yd. */
  attentes: { phi: number; sigma_sd: number | null } | null;
  norme: NormProfile;
}

export interface FlexionDirection {
  direction: 'B' | 'L';
  combinaison: string;
  d: number;
  /** Debord de la semelle au-dela du nu (mm). */
  console: number;
  z_i: number;
  M_nu: number;
  A_s_console: number;
  M_bielle: number;
  F_s: number;
  A_s_bielle: number;
  modele: 'bielle' | 'console';
  rigide: boolean;
  A_s_req: number;
  A_s_min: number;
  A_s_prov: number;
  taux: number;
  combinaisonV: string;
  V_Ed: number;
  V_Rd_c: number | null;
  tauxV: number | null;
  motifV: string | null;
  ancrage: ResultatAncrage;
  /** Longueur droite disponible depuis le bord, x - c_nom (mm). */
  l_dispo: number;
  dispositions: { phiMin: boolean; espacementLibre: boolean; motifs: string[] };
}

export interface PressionCombinaison {
  combinaison: string;
  direction: 'B' | 'L';
  sigmaMax: number;
  sigmaMin: number;
  longueurComprimee: number;
}

export interface ResultatSemelleBA {
  applicable: boolean;
  motif: string | null;
  pression: PressionCombinaison[];
  flexion: FlexionDirection[];
  poinconnement: ResultatPoinconnementSemelle | null;
  combinaisonPoinconnement: string | null;
  motifPoinconnement: string | null;
  attentes: ResultatAncrage | null;
  /** Hauteur disponible pour les attentes, h - c_nom - phi_B - phi_L (mm). */
  l_dispoAttentes: number | null;
  verdict: 'conforme' | 'non-conforme' | 'non-applicable';
  avertissements: string[];
}

export interface Pression {
  sigmaMax: number;
  sigmaMin: number;
  longueurComprimee: number;
  /** Pression (MPa) a la distance x (mm) du bord le plus charge. */
  sigma(x: number): number;
}

function positif(v: number, nom: string, unite: string): void {
  if (!Number.isFinite(v) || v <= 0) throw new Error(`${nom} doit être un nombre strictement positif (${unite}).`);
}

/**
 * Pression lineaire sous la semelle due a N (kN) et M (kN.m) sur une largeur B
 * (mm) et une longueur L (mm). Trapeze si e <= B/6, sinon triangle de longueur
 * 3(B/2 - e) et de sommet 2N/(3L(B/2 - e)). x est compte depuis le bord le plus
 * charge.
 */
export function pressionSousSemelle(N: number, M: number, B: number, L: number): Pression {
  positif(N, "L'effort N", 'kN');
  positif(B, 'La largeur B', 'mm');
  positif(L, 'La longueur L', 'mm');
  if (!Number.isFinite(M)) throw new Error('Le moment M doit être fini (kN.m).');
  const n = N * N_PAR_KN;
  const e = (Math.abs(M) * NMM_PAR_KNM) / n;
  if (e >= B / 2) throw new Error(`Excentricité e = ${(e / MM_PAR_M).toFixed(3)} m hors de la semelle (B/2 = ${(B / 2 / MM_PAR_M).toFixed(3)} m).`);
  if (e <= B / 6) {
    const sMax = (n / (B * L)) * (1 + (6 * e) / B);
    const sMin = (n / (B * L)) * (1 - (6 * e) / B);
    return { sigmaMax: sMax, sigmaMin: sMin, longueurComprimee: B, sigma: (x) => sMax - ((sMax - sMin) * x) / B };
  }
  const lc = 3 * (B / 2 - e);
  const sMax = (2 * n) / (3 * L * (B / 2 - e));
  return { sigmaMax: sMax, sigmaMin: 0, longueurComprimee: lc, sigma: (x) => (x <= lc ? sMax * (1 - x / lc) : 0) };
}

/** Integrale de f sur [a ; b] par Simpson, exacte pour un polynome de degre <= 3. */
function simpson(f: (x: number) => number, a: number, b: number): number {
  if (b <= a) return 0;
  return ((b - a) / 6) * (f(a) + 4 * f((a + b) / 2) + f(b));
}

/**
 * Integrale de sigma(x) g(x) sur [0 ; c], g lineaire ; la pression etant
 * lineaire par morceaux (cassure en longueurComprimee), l'integrale est
 * decoupee a la cassure pour rester exacte.
 */
function integrer(p: Pression, total: number, c: number, g: (x: number) => number, miroir: boolean): number {
  const s = (x: number): number => p.sigma(miroir ? total - x : x);
  const cassure = miroir ? total - p.longueurComprimee : p.longueurComprimee;
  const f = (x: number): number => s(x) * g(x);
  if (cassure > 0 && cassure < c) return simpson(f, 0, cassure) + simpson(f, cassure, c);
  return simpson(f, 0, c);
}

/** Combinaisons STR de la 1re generation : gamma_G sup ou inf, avec ou sans Q (jeu A1). Moments en sous-face. */
export function combinaisonsSTR(a: ActionsSemelle, ep: number, profil: Profil1g): CombinaisonBA[] {
  const gs = profil.A1.gG_dst.valeur;
  const gi = profil.A1.gG_stb.valeur;
  const gq = profil.A1.gQ_dst.valeur;
  const fr = (v: number): string => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const out: CombinaisonBA[] = [];
  for (const gG of [gs, gi]) {
    for (const gQ of [gq, 0]) {
      out.push({
        nom: gQ > 0 ? `STR ${fr(gG)} G + ${fr(gQ)} Q` : `STR ${fr(gG)} G`,
        N_Ed: gG * a.V_G + gQ * a.V_Q,
        M_EdB: gG * (a.M_BG + a.H_BG * ep) + gQ * (a.M_BQ + a.H_BQ * ep),
        M_EdL: gG * (a.M_LG + a.H_LG * ep) + gQ * (a.M_LQ + a.H_LQ * ep),
      });
    }
  }
  return out;
}

interface Direction {
  direction: 'B' | 'L';
  portee: number;
  largeur: number;
  b: number;
  d: number;
  barres: BarresDirection;
  moment: (c: CombinaisonBA) => number;
}

function aireBarres(b: BarresDirection, largeur: number): number {
  return ((Math.PI * b.phi * b.phi) / 4) * (largeur / b.s);
}

function verifierDirection(dir: Direction, donnees: DonneesSemelleBA, avert: string[], pressions: PressionCombinaison[]): FlexionDirection {
  const { portee, largeur, b, d, barres } = dir;
  const console_ = (portee - b) / 2;
  const ce = console_ + E_BIELLE * b;
  const z_i = ZI_SUR_D * d;
  const beton = createConcrete(donnees.f_ck, donnees.norme);
  const acier = createSteel(donnees.f_yk, ES, donnees.norme);
  const A_s_prov = aireBarres(barres, largeur);
  const section = (As: number) => rectangularSection({ width: largeur, height: donnees.h, concrete: beton, rebars: [{ depthFromTop: d, area: As, steel: acier }] });

  interface Etat { c: CombinaisonBA; p: Pression; miroir: boolean; M_nu: number; M_bielle: number; V: number }
  const etats: Etat[] = [];
  for (const c of donnees.combinaisons) {
    const p = pressionSousSemelle(c.N_Ed, dir.moment(c), portee, largeur);
    pressions.push({ combinaison: c.nom, direction: dir.direction, sigmaMax: p.sigmaMax, sigmaMin: p.sigmaMin, longueurComprimee: p.longueurComprimee });
    if (p.longueurComprimee < portee) avert.push(`${c.nom}, direction ${dir.direction} : semelle partiellement décomprimée (longueur comprimée ${(p.longueurComprimee / MM_PAR_M).toFixed(2)} m).`);
    for (const miroir of [false, true]) {
      const M_nu = (largeur * integrer(p, portee, console_, (x) => console_ - x, miroir)) / NMM_PAR_KNM;
      const M_bielle = (largeur * integrer(p, portee, ce, (x) => ce - x, miroir)) / NMM_PAR_KNM;
      const V = console_ > d ? (largeur * integrer(p, portee, console_ - d, () => 1, miroir)) / N_PAR_KN : 0;
      etats.push({ c, p, miroir, M_nu, M_bielle, V });
    }
  }

  const fyd = donnees.f_yk / donnees.norme.gammaS;
  const besoin = (e: Etat) => {
    const F_s = (e.M_bielle * NMM_PAR_KNM) / z_i / N_PAR_KN;
    const A_s_bielle = (F_s * N_PAR_KN) / fyd;
    const req = armatureRequise(section, e.M_nu, donnees.norme, { Amax: 0.04 * largeur * donnees.h, d });
    return { F_s, A_s_bielle, A_s_console: req.As };
  };
  let gouv = etats[0];
  let bg = besoin(gouv);
  for (const e of etats.slice(1)) {
    const be = besoin(e);
    if (Math.max(be.A_s_bielle, be.A_s_console) > Math.max(bg.A_s_bielle, bg.A_s_console)) {
      gouv = e;
      bg = be;
    }
  }
  const modele = bg.A_s_bielle >= bg.A_s_console ? 'bielle' : 'console';
  const A_s_req = Math.max(bg.A_s_bielle, bg.A_s_console);
  const A_s_min = armatureMinimaleFlexion({ generation: '2004', fck: donnees.f_ck, fyk: donnees.f_yk, b_t: largeur, h: donnees.h, d });

  // Tranchant : combinaison la plus chargee a d du nu.
  const eV = etats.reduce((m, e) => (e.V > m.V ? e : m));
  let V_Rd_c: number | null = null;
  let tauxV: number | null = null;
  let motifV: string | null = null;
  if (console_ <= d) {
    motifV = `section à d du nu hors de la semelle (débord ${console_.toFixed(0)} mm ≤ d = ${d.toFixed(0)} mm) : pas de tranchant à vérifier`;
  } else {
    V_Rd_c = shearWithoutLinks(section(A_s_prov), 0, donnees.norme).VRdc;
    tauxV = eV.V / V_Rd_c;
  }

  // Ancrage a x = h/2 (§9.8.2.2(5)), barres droites.
  const x = Math.min(donnees.h / 2, ce);
  const Fx = (largeur * integrer(gouv.p, portee, x, (t) => ce - t, gouv.miroir)) / z_i / N_PAR_KN;
  const ancrage = verifierAncrage({
    phi: barres.phi, groupe: null, fck: donnees.f_ck, fyk: donnees.f_yk, sollicitation: 'traction',
    adherence: { mode: 'declarees', conditions: 'bonnes' },
    contrainte: { mode: 'saisie', sigma_sd: Math.max((Fx * N_PAR_KN) / A_s_prov, 1e-9) },
    forme: 'droite', a: barres.s - barres.phi, c1: donnees.c_nom, c: donnees.c_nom,
    confinement: null, barresTransversalesSoudees: false, pressionTransversale: 0, methode: 'generale',
    longueurDisponible: x - donnees.c_nom,
  }, ec2Recommande());

  const motifs: string[] = [];
  const phiMin = barres.phi >= PHI_MIN;
  if (!phiMin) motifs.push(`φ = ${barres.phi} mm < φ_min = ${PHI_MIN} mm (§9.8.2.1(1))`);
  const libreMin = Math.max(barres.phi, donnees.d_g + 5, 20);
  const espacementLibre = barres.s - barres.phi >= libreMin;
  if (!espacementLibre) motifs.push(`espacement libre ${(barres.s - barres.phi).toFixed(0)} mm < ${libreMin.toFixed(0)} mm (§8.2(2))`);

  return {
    direction: dir.direction, combinaison: gouv.c.nom, d, console: console_, z_i,
    M_nu: gouv.M_nu, A_s_console: bg.A_s_console, M_bielle: gouv.M_bielle, F_s: bg.F_s, A_s_bielle: bg.A_s_bielle,
    modele, rigide: console_ <= 2 * donnees.h, A_s_req, A_s_min, A_s_prov, taux: Math.max(A_s_req, A_s_min) / A_s_prov,
    combinaisonV: eV.c.nom, V_Ed: eV.V, V_Rd_c, tauxV, motifV, ancrage, l_dispo: x - donnees.c_nom,
    dispositions: { phiMin, espacementLibre, motifs },
  };
}

/** Resultat « non applicable » (2e generation, BA non demande), avec son motif. */
export function semelleBANonApplicable(motif: string): ResultatSemelleBA {
  return {
    applicable: false, motif, pression: [], flexion: [], poinconnement: null, combinaisonPoinconnement: null,
    motifPoinconnement: null, attentes: null, l_dispoAttentes: null, verdict: 'non-applicable', avertissements: [],
  };
}

/** Verification BA de la semelle sous l'enveloppe des combinaisons STR. */
export function verifierSemelleBA(d: DonneesSemelleBA): ResultatSemelleBA {
  positif(d.h, "L'épaisseur h", 'mm');
  positif(d.B, 'La largeur B', 'mm');
  if (d.L !== null) positif(d.L, 'La longueur L', 'mm');
  positif(d.f_ck, 'f_ck', 'MPa');
  positif(d.f_yk, 'f_yk', 'MPa');
  positif(d.c_nom, "L'enrobage c_nom", 'mm');
  if (!(d.d_g >= 0)) throw new Error('La dimension du granulat d_g doit être positive ou nulle (mm).');
  positif(d.barresB.phi, 'Le diamètre des barres selon B', 'mm');
  positif(d.barresB.s, "L'espacement des barres selon B", 'mm');
  if (d.combinaisons.length === 0) throw new Error('Aucune combinaison STR.');
  for (const c of d.combinaisons) positif(c.N_Ed, `L'effort N_Ed (${c.nom})`, 'kN');

  const filante = d.L === null;
  const bx = 'voile' in d.poteau ? d.poteau.voile : d.poteau.bx;
  positif(bx, 'La largeur du poteau ou du voile', 'mm');
  if (!(d.B > bx)) throw new Error('La largeur B doit dépasser celle du poteau ou du voile (mm).');
  const largeurB = filante ? BANDE_FILANTE : (d.L as number);

  const avert: string[] = [];
  const pression: PressionCombinaison[] = [];
  const dB = d.h - d.c_nom - d.barresB.phi / 2;
  if (!(dB > 0)) throw new Error('La hauteur utile selon B est négative : h trop faible (mm).');
  const flexion: FlexionDirection[] = [
    verifierDirection({ direction: 'B', portee: d.B, largeur: largeurB, b: bx, d: dB, barres: d.barresB, moment: (c) => c.M_EdB }, d, avert, pression),
  ];

  let poinconnement: ResultatPoinconnementSemelle | null = null;
  let combinaisonPoinconnement: string | null = null;
  let motifPoinconnement: string | null = null;
  let phiL = 0;
  if (filante || 'voile' in d.poteau) {
    motifPoinconnement = filante ? 'semelle filante : pas de poinçonnement' : 'voile : pas de poinçonnement';
    avert.push('Semelle filante : armature de répartition non vérifiée.');
  } else {
    if (d.barresL === null) throw new Error('Les barres selon L sont requises pour une semelle isolée.');
    positif(d.barresL.phi, 'Le diamètre des barres selon L', 'mm');
    positif(d.barresL.s, "L'espacement des barres selon L", 'mm');
    const L = d.L as number;
    const by = d.poteau.by;
    positif(by, 'Le côté by du poteau', 'mm');
    if (!(L > by)) throw new Error('La longueur L doit dépasser le côté by du poteau (mm).');
    phiL = d.barresL.phi;
    const dL = d.h - d.c_nom - d.barresB.phi - d.barresL.phi / 2;
    if (!(dL > 0)) throw new Error('La hauteur utile selon L est négative : h trop faible (mm).');
    const fL = verifierDirection({ direction: 'L', portee: L, largeur: d.B, b: by, d: dL, barres: d.barresL, moment: (c) => c.M_EdL }, d, avert, pression);
    flexion.push(fL);
    const dm = (dB + dL) / 2;
    for (const c of d.combinaisons) {
      const r = poinconnementSemelle({
        c1: bx, c2: by, B: d.B, L, d: dm, V_Ed: c.N_Ed, M_Ed1: c.M_EdB, M_Ed2: c.M_EdL,
        rho_ly: flexion[0].A_s_prov / (L * dB), rho_lz: fL.A_s_prov / (d.B * dL), f_ck: d.f_ck,
        gamma_c: d.norme.gammaC, alpha_cc: d.norme.alphaCc,
      });
      if (poinconnement === null || r.taux > poinconnement.taux) {
        poinconnement = r;
        combinaisonPoinconnement = c.nom;
      }
    }
  }

  let attentes: ResultatAncrage | null = null;
  if (d.attentes !== null) {
    positif(d.attentes.phi, 'Le diamètre des attentes', 'mm');
    attentes = verifierAncrage({
      phi: d.attentes.phi, groupe: null, fck: d.f_ck, fyk: d.f_yk, sollicitation: 'compression',
      adherence: { mode: 'declarees', conditions: 'bonnes' },
      contrainte: d.attentes.sigma_sd === null ? { mode: 'f_yd' } : { mode: 'saisie', sigma_sd: d.attentes.sigma_sd },
      forme: 'droite', a: 100, c1: d.c_nom, c: d.c_nom, confinement: null, barresTransversalesSoudees: false,
      pressionTransversale: 0, methode: 'generale',
      longueurDisponible: d.h - d.c_nom - d.barresB.phi - phiL,
    }, ec2Recommande());
  }

  const ok =
    flexion.every((f) => f.taux <= 1 && (f.tauxV === null || f.tauxV <= 1) && f.ancrage.verdict === 'conforme'
      && f.dispositions.phiMin && f.dispositions.espacementLibre)
    && (poinconnement === null || poinconnement.verdict === 'conforme')
    && (attentes === null || attentes.verdict === 'conforme');
  return {
    applicable: true, motif: null, pression, flexion, poinconnement, combinaisonPoinconnement, motifPoinconnement,
    attentes, l_dispoAttentes: attentes === null ? null : d.h - d.c_nom - d.barresB.phi - phiL, verdict: ok ? 'conforme' : 'non-conforme', avertissements: [...new Set(avert)],
  };
}
