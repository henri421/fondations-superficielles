// Tests d'acceptation de la semelle en beton arme (PLAN-semelle-ba.md, T2 a T6).
// Valeurs calculees a la main, hors du code de l'outil. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { ec2Recommended } from 'beton-ec2';
import { profil1g } from 'sol-ec7';
import { combinaisonsSTR, pressionSousSemelle, verifierSemelleBA, type DonneesSemelleBA } from '../src/beton-arme';

/** Cas S1 : B = L = 2000, h = 500, poteau 400 x 400, C25/30, B500, c_nom = 50, HA12 e = 150, N_Ed = 1000 kN. */
function s1(): DonneesSemelleBA {
  return {
    B: 2000, L: 2000, h: 500,
    poteau: { bx: 400, by: 400 },
    combinaisons: [{ nom: 'S1', N_Ed: 1000, M_EdB: 0, M_EdL: 0 }],
    f_ck: 25, f_yk: 500, d_g: 20, c_nom: 50,
    barresB: { phi: 12, s: 150 },
    barresL: { phi: 12, s: 150 },
    attentes: { phi: 16, sigma_sd: null },
    norme: ec2Recommended(),
  };
}

const dir = (r: ReturnType<typeof verifierSemelleBA>, x: 'B' | 'L') => r.flexion.find((f) => f.direction === x)!;

describe('pression sous la semelle (charges du poteau seules)', () => {
  it('centree : 0,25 MPa', () => {
    const p = pressionSousSemelle(1000, 0, 2000, 2000);
    expect(p.sigmaMax).toBeCloseTo(0.25, 9);
    expect(p.sigmaMin).toBeCloseTo(0.25, 9);
    expect(p.longueurComprimee).toBeCloseTo(2000, 9);
  });
  it('trapeze, e = 0,15 m <= B/6', () => {
    const p = pressionSousSemelle(1000, 150, 2000, 2000);
    expect(p.sigmaMax).toBeCloseTo(0.3625, 9);
    expect(p.sigmaMin).toBeCloseTo(0.1375, 9);
    expect(p.sigma(0)).toBeCloseTo(0.3625, 9);
    expect(p.sigma(2000)).toBeCloseTo(0.1375, 9);
  });
  it('triangle, e = 0,4 m > B/6 : sigma_max = 2N/(3L(B/2 - e))', () => {
    const p = pressionSousSemelle(1000, 400, 2000, 2000);
    expect(p.sigmaMax).toBeCloseTo(0.555556, 5);
    expect(p.sigmaMin).toBe(0);
    expect(p.longueurComprimee).toBeCloseTo(1800, 6);
  });
  it('refuse N <= 0 et e >= B/2', () => {
    expect(() => pressionSousSemelle(0, 0, 2000, 2000)).toThrow(/N/);
    expect(() => pressionSousSemelle(1000, 1000, 2000, 2000)).toThrow(/excentricit/i);
  });
});

describe('combinaisons STR (jeu A1 du profil, 1re generation)', () => {
  const actions = { V_G: 800, V_Q: 300, H_BG: 50, H_BQ: 30, H_LG: 0, H_LQ: 0, M_BG: 100, M_BQ: 40, M_LG: 0, M_LQ: 0 };
  const c = combinaisonsSTR(actions, 0.5, profil1g());
  it('quatre combinaisons : gamma_G sup/inf x gamma_Q / 0', () => {
    expect(c).toHaveLength(4);
  });
  it('1,35 G + 1,5 Q, moments ramenes en sous-face (M + H ep)', () => {
    const m = c.reduce((a, b) => (b.N_Ed > a.N_Ed ? b : a));
    expect(m.N_Ed).toBeCloseTo(1.35 * 800 + 1.5 * 300, 9); // 1530
    expect(m.M_EdB).toBeCloseTo(1.35 * (100 + 50 * 0.5) + 1.5 * (40 + 30 * 0.5), 9); // 251,25
    expect(m.M_EdL).toBeCloseTo(0, 9);
  });
  it('1,0 G seul', () => {
    const m = c.reduce((a, b) => (b.N_Ed < a.N_Ed ? b : a));
    expect(m.N_Ed).toBeCloseTo(800, 9);
    expect(m.M_EdB).toBeCloseTo(125, 9);
  });
});

describe('cas S1, centre', () => {
  const r = verifierSemelleBA(s1());

  it('applicable', () => {
    expect(r.applicable).toBe(true);
    expect(r.motif).toBeNull();
  });

  it('hauteurs utiles : lit inferieur selon B, lit superieur selon L', () => {
    expect(dir(r, 'B').d).toBeCloseTo(444, 9);
    expect(dir(r, 'L').d).toBeCloseTo(432, 9);
  });

  it('console au nu, §6.1 : M = 160 kN.m, A_s au bloc rectangulaire 839 mm2 (+-1,5 %)', () => {
    const f = dir(r, 'B');
    expect(f.console).toBeCloseTo(800, 9);
    expect(f.M_nu).toBeCloseTo(160, 6);
    expect(Math.abs(f.A_s_console / 839.17 - 1)).toBeLessThan(0.015);
  });

  it('bielle, §9.8.2.2 (9.13) : e = 0,15 b, z_i = 0,9 d', () => {
    const f = dir(r, 'B');
    expect(f.M_bielle).toBeCloseTo(184.9, 6);
    expect(f.z_i).toBeCloseTo(399.6, 9);
    expect(f.F_s).toBeCloseTo(462.7127, 3);
    expect(f.A_s_bielle).toBeCloseTo(1064.239, 2);
    expect(f.modele).toBe('bielle');
    expect(f.A_s_req).toBeCloseTo(1064.239, 2);
  });

  it('semelle rigide : console 800 <= 2h = 1000', () => {
    expect(dir(r, 'B').rigide).toBe(true);
  });

  it('minimum §9.2.1.1(1) et section fournie', () => {
    const f = dir(r, 'B');
    expect(f.A_s_min).toBeCloseTo(1184.398, 2);
    expect(f.A_s_prov).toBeCloseTo(1507.964, 2);
    // taux = max(A_s,req ; A_s,min) / A_s,prov
    expect(f.taux).toBeCloseTo(1184.398 / 1507.964, 4);
  });

  it('tranchant a d du nu, §6.2.2 : V_Ed = 178 kN, V_Rd,c = 335,72 kN (v_min)', () => {
    const f = dir(r, 'B');
    expect(f.V_Ed).toBeCloseTo(178, 6);
    expect(f.V_Rd_c!).toBeCloseTo(335.719, 2);
    expect(f.tauxV!).toBeCloseTo(0.5302, 4);
  });

  it('ancrage des barres de semelle a x = h/2, §9.8.2.2', () => {
    const a = dir(r, 'B').ancrage;
    expect(a.sigma_sd).toBeCloseTo(152.469, 2);
    expect(a.l_b_rqd).toBeCloseTo(169.837, 2);
    expect(a.verdict).toBe('conforme');
  });

  it('poinconnement, §6.4.4(2)', () => {
    expect(r.poinconnement).not.toBeNull();
    expect(r.poinconnement!.critique.taux).toBeCloseTo(0.4581, 3);
    expect(r.motifPoinconnement).toBeNull();
  });

  it('attentes HA16 a f_yd : l_b,rqd = 645,75 mm > 426 mm disponibles', () => {
    expect(r.attentes!.l_b_rqd).toBeCloseTo(645.746, 2);
    expect(r.attentes!.verdict).toBe('non-conforme');
    expect(r.verdict).toBe('non-conforme');
  });

  it('attentes avec sigma_sd saisie 200 MPa : l_b,rqd = 4 x 200 / 2,69321 = 297,04 mm, conforme', () => {
    const r2 = verifierSemelleBA({ ...s1(), attentes: { phi: 16, sigma_sd: 200 } });
    expect(r2.attentes!.l_b_rqd).toBeCloseTo(297.042, 2);
    expect(r2.attentes!.verdict).toBe('conforme');
    expect(r2.verdict).toBe('conforme');
  });
});

describe('cas S2, M_EdB = 150 kN.m', () => {
  const r = verifierSemelleBA({ ...s1(), combinaisons: [{ nom: 'S2', N_Ed: 1000, M_EdB: 150, M_EdL: 0 }] });
  it('flexion selon B sur le cote le plus charge', () => {
    const f = dir(r, 'B');
    expect(f.M_nu).toBeCloseTo(212.8, 6);
    expect(f.M_bielle).toBeCloseTo(244.2529, 3);
    expect(f.F_s).toBeCloseTo(611.2435, 3);
  });
  it('direction L inchangee', () => {
    expect(dir(r, 'L').M_nu).toBeCloseTo(160, 6);
  });
  it('poinconnement excentre (6.51)', () => {
    expect(r.poinconnement!.critique.taux).toBeCloseTo(0.6086, 3);
  });
});

describe('enveloppe des combinaisons', () => {
  it('retient la combinaison la plus defavorable par direction', () => {
    const r = verifierSemelleBA({
      ...s1(),
      combinaisons: [
        { nom: 'faible', N_Ed: 500, M_EdB: 0, M_EdL: 0 },
        { nom: 'forte', N_Ed: 1000, M_EdB: 0, M_EdL: 0 },
      ],
    });
    expect(dir(r, 'B').M_nu).toBeCloseTo(160, 6);
  });
});

describe('branches', () => {
  it('semelle filante : direction B seule, poinconnement non applicable', () => {
    const r = verifierSemelleBA({ ...s1(), L: null, poteau: { voile: 400 }, barresL: null, combinaisons: [{ nom: 'F', N_Ed: 500, M_EdB: 0, M_EdL: 0 }] });
    expect(r.flexion.map((f) => f.direction)).toEqual(['B']);
    expect(r.poinconnement).toBeNull();
    expect(r.motifPoinconnement).toMatch(/filante/);
    // bande de 1000 mm : sigma = 0,25 MPa, M_nu = 0,25 x 1000 x 800^2 / 2 = 80 kN.m
    expect(r.flexion[0].M_nu).toBeCloseTo(80, 6);
  });
  it('phi < 8 mm : phi_min non respecte (§9.8.2.1(1))', () => {
    const r = verifierSemelleBA({ ...s1(), barresB: { phi: 6, s: 100 } });
    expect(dir(r, 'B').dispositions.phiMin).toBe(false);
    expect(r.verdict).toBe('non-conforme');
  });
  it('espacement libre trop faible (§8.2(2))', () => {
    // HA12 e = 30 : libre 18 < max(12 ; 25 ; 20) = 25
    const r = verifierSemelleBA({ ...s1(), barresB: { phi: 12, s: 30 } });
    expect(dir(r, 'B').dispositions.espacementLibre).toBe(false);
  });
  it('section a d du nu hors de la semelle : tranchant sans objet', () => {
    // h = 1000 : d = 944 > console 800
    const r = verifierSemelleBA({ ...s1(), h: 1000 });
    const f = dir(r, 'B');
    expect(f.V_Rd_c).toBeNull();
    expect(f.motifV).toMatch(/hors/);
  });
  it('refuse les grandeurs nulles ou negatives', () => {
    expect(() => verifierSemelleBA({ ...s1(), h: 0 })).toThrow(/h/);
    expect(() => verifierSemelleBA({ ...s1(), B: 300 })).toThrow(/B/);
    expect(() => verifierSemelleBA({ ...s1(), combinaisons: [{ nom: 'x', N_Ed: -1, M_EdB: 0, M_EdL: 0 }] })).toThrow(/N_Ed/);
  });
});
