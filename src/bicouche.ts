/**
Couche plus faible sous la base (lot G7b) : methode de la semelle fictive. Noyau pur.

La charge de la semelle est diffusee dans la couche superieure avec une pente donnee (0,5 :
diffusion « 2 pour 1 ») jusqu'au toit de la couche inferieure, a la profondeur z sous la base.
Semelle fictive : B2 = B' + 2 z p, L2 = L' + 2 z p (filante : L2 = null), a la profondeur D + z.
Charge : celle du cas de la semelle (N_d - U en drainee, N_d en non drainee), sur les dimensions
efficaces du cas (drainee si calculee, sinon non drainee), quel que soit le sol de la semelle, plus le poids
du sol du prisme de diffusion, majore comme les actions permanentes du cas (pris sur B2 x L2 :
majorant du tronc de pyramide). Resistance : portance de la couche inferieure (memes formules et
memes coefficients de la combinaison), avec la contrainte du terrain au niveau du toit.
L'effort horizontal est conserve (majorant). Methode courante, indicative : l'EN 1997 n'en donne
pas, elle demande seulement de tenir compte des couches (EN 1997-3:2025, 5.5).
*/
import {
  combinaisons1g,
  combinaisons2g,
  contraintesBase,
  portanceDrainee1g,
  portanceDrainee2g,
  portanceNonDrainee1g,
  portanceNonDrainee2g,
  type Approche,
  type Profil1g,
  type Profil2g,
} from 'sol-ec7';
import type { DonneesSemelle, Options2g, ResultatSemelle, Sens } from './semelle';

const RAD = Math.PI / 180;

export interface CoucheInferieure {
  /** Profondeur du toit de la couche sous la base de la semelle (m). */
  z: number;
  /** phi' (degres) ou null ; c' (kPa) ; cu (kPa) ou null. */
  phi: number | null;
  c: number;
  cu: number | null;
  gamma: number;
  gammaSat: number;
  /** Pente de diffusion (horizontal / vertical), 0,5 par defaut. */
  pente: number;
}

export interface CasCoucheInferieure {
  combinaison: string;
  sens: Sens;
  analyse: 'drainee' | 'nonDrainee';
  B2: number;
  L2: number | null;
  /** Charge au toit, resistance de calcul (kN, ou kN/m en filante), taux. */
  N2: number;
  R_d: number;
  taux: number;
}

type Combinaison = ReturnType<typeof combinaisons1g>[number];

function verifier(c: CoucheInferieure): void {
  if (!(c.z > 0)) throw new Error('La profondeur du toit de la couche inférieure doit être strictement positive (m).');
  if (!(c.pente >= 0)) throw new Error('La pente de diffusion doit être positive ou nulle.');
  if (c.phi === null && c.cu === null) throw new Error('Couche inférieure : ni φ′ ni c_u ne sont saisis.');
  if (!(c.gamma > 0 && c.gammaSat > 0)) throw new Error('Couche inférieure : poids volumiques strictement positifs (kN/m³).');
}

function calculer(
  d: DonneesSemelle,
  r: ResultatSemelle,
  c: CoucheInferieure,
  combinaisons: Combinaison[],
  generation: 1 | 2,
): CasCoucheInferieure[] {
  verifier(c);
  const prof = d.D + c.z;
  // Terrain au niveau du toit (couche superieure au-dessus) et sous le toit (couche inferieure).
  const dessus = contraintesBase({ D: prof, Dw: d.sol.Dw, gamma: d.sol.gamma, gammaSat: d.sol.gammaSat, gammaW: d.sol.gammaW, B: d.B });
  const dessous = contraintesBase({ D: prof, Dw: d.sol.Dw, gamma: c.gamma, gammaSat: c.gammaSat, gammaW: d.sol.gammaW, B: d.B });
  // Poids du prisme : effectif (drainee) ou total (non drainee), entre la base et le toit.
  const baseSemelle = contraintesBase({ D: d.D, Dw: d.sol.Dw, gamma: d.sol.gamma, gammaSat: d.sol.gammaSat, gammaW: d.sol.gammaW, B: d.B });
  const prismeEff = dessus.qEff - baseSemelle.qEff;
  const prismeTot = dessus.qTot - baseSemelle.qTot;

  const out: CasCoucheInferieure[] = [];
  r.combinaisons.forEach((rc, ic) => {
    const cb = combinaisons[ic];
    const gG = cb.structure.gG_dst.valeur;
    const gGstb = cb.structure.gG_stb.valeur;
    const gPhi = cb.sol.gPhi.valeur;
    const gC = cb.sol.gC.valeur;
    const gCu = cb.sol.gCu.valeur;
    const gRv = cb.resistance.gRv.valeur;
    for (const cas of rc.cas) {
      const fG = cas.sens === 'defavorable' ? gG : gGstb;
      const dims = (Bp: number, Lp: number | null) => {
        const B2 = Bp + 2 * c.z * c.pente;
        const L2 = Lp === null ? null : Lp + 2 * c.z * c.pente;
        return { B2, L2, A2: B2 * (L2 ?? 1) };
      };
      // Dimensions efficaces du cas de la semelle : drainee si calculee, sinon non drainee. La
      // couche inferieure se verifie quel que soit le sol de la semelle.
      const dr = cas.drainee && !cas.drainee.horsBase && cas.drainee.A > 0 ? cas.drainee : null;
      const nd = cas.nonDrainee && !cas.nonDrainee.horsBase && cas.nonDrainee.A > 0 ? cas.nonDrainee : null;
      const ref = dr ?? nd;
      if (!ref) continue;
      const { B2, L2, A2 } = dims(ref.Bp, ref.Lp);
      const Neff = cas.N_d - cas.U;
      if (c.phi !== null && Neff > 0) {
        const N2 = Neff + fG * prismeEff * A2;
        const p = {
          Bp: B2, Lp: L2, T: cas.T_d, N: N2,
          phi: Math.atan(Math.tan(c.phi * RAD) / gPhi), c: c.c / gC,
          gammaEff: dessous.gammaEff, q: dessus.qEff,
        };
        const f = generation === 1 ? portanceDrainee1g(p) : portanceDrainee2g(p);
        const R_d = (f.q_u * A2) / gRv;
        out.push({ combinaison: rc.nom, sens: cas.sens, analyse: 'drainee', B2, L2, N2, R_d, taux: R_d > 0 ? N2 / R_d : Infinity });
      }
      if (c.cu !== null && cas.N_d > 0) {
        const N2 = cas.N_d + fG * prismeTot * A2;
        const p = { Bp: B2, Lp: L2, T: cas.T_d, cu: c.cu / gCu, q: dessus.qTot };
        const f = generation === 1 ? portanceNonDrainee1g(p) : portanceNonDrainee2g({ ...p, B: B2 });
        const R_d = (f.q_u * A2) / gRv;
        out.push({ combinaison: rc.nom, sens: cas.sens, analyse: 'nonDrainee', B2, L2, N2, R_d, taux: R_d > 0 ? N2 / R_d : Infinity });
      }
    }
  });
  return out;
}

/** Couche inferieure, 1re generation : memes combinaisons que `verifierSemelle1g`. */
export function coucheInferieure1g(d: DonneesSemelle, r: ResultatSemelle, c: CoucheInferieure, approche: Approche, p: Profil1g): CasCoucheInferieure[] {
  return calculer(d, r, c, combinaisons1g(approche, p), 1);
}

/** Couche inferieure, 2e generation : memes combinaisons que `verifierSemelle2g`. */
export function coucheInferieure2g(d: DonneesSemelle, r: ResultatSemelle, c: CoucheInferieure, o: Options2g, p: Profil2g): CasCoucheInferieure[] {
  return calculer(d, r, c, combinaisons2g(o.approche, o.consequences, p), 2);
}
