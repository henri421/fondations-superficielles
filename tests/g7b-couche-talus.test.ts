// Lot G7b : couche inferieure (semelle fictive) et semelle pres d'un talus (Bishop). A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { combinaisons1g, profil1g } from 'sol-ec7';
import { verifierSemelle1g, type DonneesSemelle } from '../src/index';
import { coucheInferieure1g, type CoucheInferieure } from '../src/bicouche';
import { donneesBishopTalus, verifierTalusSemelle } from '../src/talus';

const ZERO = { H_BG: 0, H_BQ: 0, H_LG: 0, H_LQ: 0, M_BG: 0, M_BQ: 0, M_LG: 0, M_LQ: 0 };
const SABLE: DonneesSemelle = {
  B: 2, L: 3, D: 1, ep: 0, gammaBeton: 25,
  actions: { ...ZERO, V_G: 800, V_Q: 300, H_BG: 50, H_BQ: 30, M_BG: 100, M_BQ: 40 },
  sol: { phi: 30, c: 0, cu: null, gamma: 18, gammaSat: 18, Dw: null, gammaW: 10, baseRugueuse: true, eauInterface: true },
};
const p = profil1g();
const argileMolle: CoucheInferieure = { z: 1.5, phi: null, c: 0, cu: 30, gamma: 17, gammaSat: 17, pente: 0.5 };

describe('G7b : couche inferieure, semelle fictive', () => {
  it('argile molle sous le sable : verifiee quand meme, sur B prime x L prime du cas draine', () => {
    const r = verifierSemelle1g(SABLE, 'DA1', p);
    const k = coucheInferieure1g(SABLE, r, argileMolle, 'DA1', p);
    const combis = combinaisons1g('DA1', p);
    expect(k.length).toBe(r.combinaisons.length * 2);
    for (const x of k) {
      expect(x.analyse).toBe('nonDrainee');
      const ic = r.combinaisons.findIndex((c) => c.nom === x.combinaison);
      const cb = combis[ic];
      const cas = r.combinaisons[ic].cas.find((c) => c.sens === x.sens)!;
      const dr = cas.drainee!;
      const B2 = dr.Bp + 1.5;
      const L2 = dr.Lp! + 1.5;
      const A2 = B2 * L2;
      const fG = x.sens === 'defavorable' ? cb.structure.gG_dst.valeur : cb.structure.gG_stb.valeur;
      const N2 = cas.N_d + fG * 18 * 1.5 * A2;
      const cud = 30 / cb.sol.gCu.valeur;
      const sc = 1 + 0.2 * (B2 / L2);
      const icf = 0.5 * (1 + Math.sqrt(Math.max(0, 1 - cas.T_d / (A2 * cud))));
      const Rd = (((Math.PI + 2) * cud * sc * icf + 18 * 2.5) * A2) / cb.resistance.gRv.valeur;
      expect(x.N2).toBeCloseTo(N2, 6);
      expect(x.R_d).toBeCloseTo(Rd, 6);
    }
  });
  it('argile molle sous une semelle en argile ferme : formule (pi + 2) cu sc ic + q sur B2 x L2', () => {
    const ARGILE: DonneesSemelle = { ...SABLE, actions: { ...ZERO, V_G: 500, V_Q: 150, H_BG: 60, H_BQ: 40, M_BG: 50, M_BQ: 20 },
      sol: { phi: null, c: 0, cu: 80, gamma: 19, gammaSat: 19, Dw: null, gammaW: 10, baseRugueuse: true, eauInterface: true } };
    const r = verifierSemelle1g(ARGILE, 'DA1', p);
    const k = coucheInferieure1g(ARGILE, r, argileMolle, 'DA1', p);
    const combis = combinaisons1g('DA1', p);
    expect(k.length).toBe(r.combinaisons.length * 2);
    for (const x of k) {
      const ic = r.combinaisons.findIndex((c) => c.nom === x.combinaison);
      const cb = combis[ic];
      const cas = r.combinaisons[ic].cas.find((c) => c.sens === x.sens)!;
      const nd = cas.nonDrainee!;
      const B2 = nd.Bp + 1.5;
      const L2 = nd.Lp! + 1.5;
      const A2 = B2 * L2;
      const fG = x.sens === 'defavorable' ? cb.structure.gG_dst.valeur : cb.structure.gG_stb.valeur;
      const N2 = cas.N_d + fG * 19 * 1.5 * A2;
      const cud = 30 / cb.sol.gCu.valeur;
      const sc = 1 + 0.2 * (B2 / L2);
      const icf = 0.5 * (1 + Math.sqrt(Math.max(0, 1 - cas.T_d / (A2 * cud))));
      const qu = (Math.PI + 2) * cud * sc * icf + 19 * 2.5;
      const Rd = (qu * A2) / cb.resistance.gRv.valeur;
      expect(x.B2).toBeCloseTo(B2, 9);
      expect(x.N2).toBeCloseTo(N2, 6);
      expect(x.R_d).toBeCloseTo(Rd, 6);
      expect(x.taux).toBeCloseTo(N2 / Rd, 9);
    }
  });
  it('toit au ras de la base, meme sol, sans diffusion : meme taux que la semelle (drainee)', () => {
    const r = verifierSemelle1g(SABLE, 'DA1', p);
    const meme: CoucheInferieure = { z: 1e-7, phi: 30, c: 0, cu: null, gamma: 18, gammaSat: 18, pente: 0 };
    const k = coucheInferieure1g(SABLE, r, meme, 'DA1', p);
    expect(k.length).toBe(r.combinaisons.length * 2);
    for (const x of k) {
      const cas = r.combinaisons.find((c) => c.nom === x.combinaison)!.cas.find((c) => c.sens === x.sens)!;
      expect(x.taux).toBeCloseTo(cas.drainee!.taux, 5);
    }
  });
  it('diffusion plus large : taux plus faible ; refus des saisies incoherentes', () => {
    const r = verifierSemelle1g(SABLE, 'DA1', p);
    const sable2 = (pente: number): CoucheInferieure => ({ z: 2, phi: 25, c: 0, cu: null, gamma: 18, gammaSat: 18, pente });
    const t0 = coucheInferieure1g(SABLE, r, sable2(0.25), 'DA1', p)[0].taux;
    const t1 = coucheInferieure1g(SABLE, r, sable2(0.5), 'DA1', p)[0].taux;
    expect(t1).toBeLessThan(t0);
    expect(() => coucheInferieure1g(SABLE, r, { ...argileMolle, z: 0 }, 'DA1', p)).toThrow(/toit/);
    expect(() => coucheInferieure1g(SABLE, r, { ...argileMolle, cu: null }, 'DA1', p)).toThrow(/c_u/);
  });
});

describe('G7b : semelle pres d un talus (Bishop)', () => {
  const talus = { h: 5, beta: 33.69, a: 1 };
  it('pression de la semelle en bande : (V_G + poids propre) / (B L) et V_Q / (B L)', () => {
    const d = { ...SABLE, ep: 0.5 };
    const b = donneesBishopTalus(d, talus, combinaisons1g('DA1', p)[0] as never).bandes;
    expect(b[0].q).toBeCloseTo((800 + 25 * 0.5 * 6) / 6, 9);
    expect(b[1].q).toBeCloseTo(300 / 6, 9);
    expect(b[0].x0).toBe(1);
    expect(b[0].x1).toBe(3);
  });
  it('une entree par combinaison de stabilite ; F diminue quand la semelle se rapproche de l arete', () => {
    // Talus stable seul (beta < phi'd) : la semelle a l'arete fait baisser F.
    const loin = verifierTalusSemelle(SABLE, { ...talus, beta: 20, a: 8 }, { generation: 1, approche: 'DA3' });
    const pres = verifierTalusSemelle(SABLE, { ...talus, beta: 20, a: 0 }, { generation: 1, approche: 'DA3' });
    expect(pres.length).toBeGreaterThan(0);
    expect(pres[0].F).toBeLessThan(loin[0].F);
    for (const x of pres) {
      expect(x.taux).toBeCloseTo(1 / x.F, 9);
      expect(x.conforme).toBe(x.taux <= 1);
    }
  });
  it('2e generation et refus', () => {
    const r2 = verifierTalusSemelle(SABLE, talus, { generation: 2, cc: 'CC2' });
    expect(r2.length).toBeGreaterThan(0);
    expect(() => verifierTalusSemelle(SABLE, { ...talus, beta: 0 }, { generation: 1, approche: 'DA3' })).toThrow(/angle/);
    expect(() => verifierTalusSemelle(SABLE, { ...talus, a: -1 }, { generation: 1, approche: 'DA3' })).toThrow(/distance/);
  });
  it('nappe qui sortirait du talus : elle suit le parement et le pied, F reste fini et positif', () => {
    const d = { ...SABLE, sol: { ...SABLE.sol, Dw: 2 } };
    const pz = donneesBishopTalus(d, talus, combinaisons1g('DA1', p)[0] as never).piezo!;
    const xs = -2 / Math.tan(talus.beta * Math.PI / 180);
    expect(pz.map((q) => q.y)).toEqual([-5, -5, -2, -2]);
    expect(pz[2].x).toBeCloseTo(xs, 9);
    expect(pz[1].x).toBeCloseTo(-5 / Math.tan(talus.beta * Math.PI / 180), 9);
    const profonde = donneesBishopTalus({ ...SABLE, sol: { ...SABLE.sol, Dw: 8 } }, talus, combinaisons1g('DA1', p)[0] as never).piezo!;
    expect(profonde.map((q) => q.y)).toEqual([-8, -8]);
    const sec = verifierTalusSemelle(SABLE, talus, { generation: 1, approche: 'DA3' })[0].F;
    const mouille = verifierTalusSemelle(d, talus, { generation: 1, approche: 'DA3' })[0].F;
    expect(mouille).toBeGreaterThan(0.1 * sec);
    expect(mouille).toBeLessThan(sec);
  });
});
