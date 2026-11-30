/**
 * Classeur Excel a formules (fiche 11.3, T5/T6) : le classeur dit la meme
 * chose que le noyau sur chaque branche (generations, analyses drainee et non
 * drainee, filante et isolee, nappe, base lisse, eau a l'interface, dimensions
 * efficaces permutees, soulevement, resultante hors base, ELS de la 2e
 * generation) et respecte le gabarit commun.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { classeurDeCalcul, definirLangue, ecartsDeConcordance, FONCTIONS_XLSX_PERMISES, verifierGabaritXlsx, type CartoucheXlsx, type ClasseurCalcul } from 'aedificium-ui';
import { combinaisons1g, combinaisons2g, profil1g, profil2g, type Approche, type Approche2e, type ClasseConsequences } from 'sol-ec7';
import {
  classeurSemelle,
  verifierSemelle1g,
  verifierSemelle2g,
  type CibleClasseur,
  type DonneesSemelle,
  type Options2g,
} from '../src/index';
import { classeurDuCalcul } from '../app/src/excel';
import { saisieParDefaut } from '../app/src/form';
import { argile, calculer } from './app/_commun';

const CARTOUCHE: CartoucheXlsx = {
  titre: 'Fondations superficielles',
  projet: 'Essai',
  element: 'Semelle S1',
  outil: 'fondations-superficielles',
  version: '0.3.0 (test)',
  norme: 'EN 1997-1:2004',
  date: '2026-11-29',
};

const sol = (o: Partial<DonneesSemelle['sol']> = {}): DonneesSemelle['sol'] => ({
  phi: 30, c: 0, cu: null, gamma: 18, gammaSat: 20, Dw: 1.5, gammaW: 10, baseRugueuse: true, eauInterface: true, ...o,
});

const semelle = (o: Partial<Omit<DonneesSemelle, 'actions' | 'sol'>> & { actions?: Partial<DonneesSemelle['actions']>; sol?: Partial<DonneesSemelle['sol']> } = {}): DonneesSemelle => ({
  B: 2, L: 3, D: 1, ep: 0.4, gammaBeton: 25,
  ...o,
  actions: { V_G: 800, V_Q: 300, H_BG: 50, H_BQ: 30, H_LG: 0, H_LQ: 0, M_BG: 100, M_BQ: 40, M_LG: 0, M_LQ: 0, ...o.actions },
  sol: sol(o.sol),
});

const cas1g = (d: DonneesSemelle, approche: Approche = 'DA1', cible?: CibleClasseur): ClasseurCalcul => {
  const p = profil1g();
  return classeurSemelle(d, verifierSemelle1g(d, approche, p), null, combinaisons1g(approche, p), CARTOUCHE, cible);
};

const cas2g = (d: DonneesSemelle, o: Partial<Options2g> = {}, cible?: CibleClasseur): ClasseurCalcul => {
  const opt: Options2g = { approche: 'a+b' as Approche2e, consequences: 'CC2' as ClasseConsequences, dimensionsControlees: false, profondeurComptee: false, ...o };
  const p = profil2g();
  return classeurSemelle(d, verifierSemelle2g(d, opt, p), opt, combinaisons2g(opt.approche, opt.consequences, p), CARTOUCHE, cible);
};

const FILANTE = semelle({ B: 1.5, L: null, D: 0.8, ep: 0.3, actions: { V_G: 200, V_Q: 80, H_BG: 15, H_BQ: 10, M_BG: 20, M_BQ: 10 } });
const ARGILE = semelle({ actions: { V_G: 500, V_Q: 150, H_BG: 60, H_BQ: 40, M_BG: 50, M_BQ: 20 }, sol: { phi: null, cu: 60 } });
const SOULEVEE = semelle({ ep: 0, actions: { V_G: 20, V_Q: 0 }, sol: { Dw: 0 } });
const HORS_BASE = semelle({ actions: { M_BG: 100000 } });

const CAS: Array<[string, () => ClasseurCalcul]> = [
  ['1re, DA1 drainee, cas gouvernant (base rugueuse, nappe)', () => cas1g(semelle())],
  ['1re, DA1-1 favorable', () => cas1g(semelle(), 'DA1', { combinaison: 'DA1-1', sens: 'favorable' })],
  ['1re, DA2 les deux analyses, base lisse', () => cas1g(semelle({ sol: { cu: 60, baseRugueuse: false, eauInterface: false } }), 'DA2')],
  ['1re, DA3 non drainee, eau a l’interface', () => cas1g(ARGILE, 'DA3')],
  ['1re, DA3 non drainee, plafond 0,4 N atteint', () => cas1g(semelle({ actions: { V_G: 500, V_Q: 150, H_BG: 60, H_BQ: 40, M_BG: 50, M_BQ: 20 }, sol: { phi: null, cu: 400 } }), 'DA3')],
  ['1re, non drainee, nappe profonde, sans eau a l’interface', () => cas1g({ ...ARGILE, sol: sol({ phi: null, cu: 60, Dw: 20, eauInterface: false }) })],
  ['1re, filante, sans nappe', () => cas1g({ ...FILANTE, sol: sol({ Dw: null }) })],
  ['1re, filante, nappe haute, deux analyses', () => cas1g({ ...FILANTE, sol: sol({ cu: 50, Dw: 0.5 }) })],
  ['1re, sans poids propre, deux directions (permutation possible)', () => cas1g(semelle({ ep: 0, actions: { H_LG: 20, M_LG: 120 } }))],
  ['1re, efforts de L : dimensions efficaces permutees', () => cas1g(semelle({ actions: { M_LG: 600 } }), 'DA1', { combinaison: 'DA1-1', sens: 'favorable' })],
  ['1re, soulevement (N\' negatif)', () => cas1g(SOULEVEE, 'DA1', { combinaison: 'DA1-1', sens: 'favorable' })],
  ['1re, resultante hors base, deux analyses', () => cas1g({ ...HORS_BASE, sol: sol({ cu: 60 }) })],
  ['1re, non conforme (charge excessive)', () => cas1g(semelle({ actions: { V_G: 3000, V_Q: 1500, H_BG: 400, H_BQ: 200 } }))],
  ['2e, a+b, largeur reduite de 0,10 m', () => cas2g(semelle())],
  ['2e, c, CC3, base lisse non drainee', () => cas2g(semelle({ sol: { cu: 60, baseRugueuse: false } }), { approche: 'c', consequences: 'CC3' })],
  ['2e, dimensions controlees, profondeur comptee (D/B\' <= 1)', () => cas2g(semelle(), { dimensionsControlees: true, profondeurComptee: true })],
  ['2e, profondeur comptee (D/B\' > 1, arc tangente figee), deux analyses', () => cas2g(semelle({ B: 1, L: 2, D: 1.8, ep: 0.4, sol: { cu: 60 } }), { profondeurComptee: true })],
  ['2e, filante, ELS', () => cas2g({ ...FILANTE, sol: sol({ Dw: null }) }, { approche: 'd', dimensionsControlees: true })],
  ['2e, non drainee, eau a l’interface', () => cas2g(ARGILE)],
  ['2e, soulevement', () => cas2g(SOULEVEE)],
  ['2e, resultante hors base', () => cas2g(HORS_BASE)],
];

const noms = (c: ClasseurCalcul): string[] => c.calcul.flatMap((g) => g.lignes.map((l) => l.nom));
const verif = (c: ClasseurCalcul, nom: string) => c.verifications.find((v) => v.nom === nom);

describe('classeur de la semelle superficielle', () => {
  for (const [nom, fabrique] of CAS) {
    it(`${nom} : concordance et gabarit`, () => {
      const c = fabrique();
      expect(ecartsDeConcordance(c)).toEqual([]);
      expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
      expect(c.verifications.length).toBeGreaterThan(0);
      for (const v of c.verifications) {
        expect(Number.isFinite(v.valeurSollicitation)).toBe(true);
        expect(Number.isFinite(v.valeurResistance)).toBe(true);
      }
    });
  }

  it('les formules n’emploient que les fonctions permises', () => {
    const permises = new Set(FONCTIONS_XLSX_PERMISES);
    for (const [, fabrique] of CAS) {
      const c = fabrique();
      const formules = [...c.calcul.flatMap((g) => g.lignes.map((l) => l.formule ?? '')), ...c.verifications.flatMap((v) => [v.sollicitation, v.resistance])];
      for (const f of formules) for (const m of f.matchAll(/([A-Z]+)\(/g)) expect(permises.has(m[1]), `${m[1]} dans ${f}`).toBe(true);
    }
  });

  it('les noms de calcul sont uniques, sans casse', () => {
    for (const [, fabrique] of CAS) {
      const n = noms(fabrique()).map((x) => x.toLowerCase());
      expect(new Set(n).size).toBe(n.length);
    }
  });

  it('les resistances et sollicitations sont celles du noyau (cas gouvernant, DA1)', () => {
    const d = semelle();
    const p = profil1g();
    const r = verifierSemelle1g(d, 'DA1', p);
    const c = cas1g(d);
    const cb = r.combinaisons.find((x) => x.nom === r.gouvernant.combinaison)!;
    const k = cb.cas.find((x) => x.sens === r.gouvernant.sens)!;
    const pd = verif(c, 'Portance drainée')!;
    expect(pd.valeurSollicitation).toBe(k.drainee!.N);
    expect(pd.valeurResistance).toBe(k.drainee!.R_d);
    const gd = verif(c, 'Glissement drainé')!;
    expect(gd.valeurSollicitation).toBe(k.T_d);
    expect(gd.valeurResistance).toBe(k.drainee!.glissement.R_d);
    expect(verif(c, 'Excentricité')!.valeurSollicitation).toBe(k.drainee!.eB);
    expect(c.verifications.map((v) => v.nom)).not.toContain('Portance non drainée');
  });

  it('en non drainee avec eau a l’interface, le plafond 0,4 N est une formule (1re et 2e generation)', () => {
    const a = cas1g(ARGILE, 'DA3');
    const f1 = a.calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'R_h_u')!;
    expect(f1.formule).toContain('MIN(');
    expect(f1.formule).toContain('N_d');
    const b = cas2g(ARGILE);
    const f2 = b.calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'R_h_u')!;
    expect(f2.formule).toContain('N_rep');
    expect(noms(b)).toContain('N_rep');
  });

  it('le plafond 0,4 N est reellement atteint : resistance egale a celle du noyau, concordance conservee', () => {
    const dur = semelle({ actions: { V_G: 500, V_Q: 150, H_BG: 60, H_BQ: 40, M_BG: 50, M_BQ: 20 }, sol: { phi: null, cu: 400 } });
    const p = profil1g();
    const r1 = verifierSemelle1g(dur, 'DA3', p);
    const k1 = r1.combinaisons[0].cas.find((x) => x.sens === r1.gouvernant.sens)!;
    expect(k1.nonDrainee!.glissement.limite04).toBe(true);
    const c1 = cas1g(dur, 'DA3');
    expect(ecartsDeConcordance(c1)).toEqual([]);
    expect(verif(c1, 'Glissement non drainé')!.valeurResistance).toBe(k1.nonDrainee!.glissement.R_d);
    const opt: Options2g = { approche: 'a+b', consequences: 'CC2', dimensionsControlees: false, profondeurComptee: false };
    const r2 = verifierSemelle2g(dur, opt, profil2g());
    expect(r2.combinaisons.some((c) => c.cas.some((x) => x.nonDrainee?.glissement.limite04))).toBe(true);
    const c2 = cas2g(dur);
    expect(ecartsDeConcordance(c2)).toEqual([]);
    const k2 = r2.combinaisons.find((x) => x.nom === r2.gouvernant.combinaison)!.cas.find((x) => x.sens === r2.gouvernant.sens)!;
    expect(verif(c2, 'Glissement non drainé')!.valeurResistance).toBe(k2.nonDrainee!.glissement.R_d);
  });

  it('1re generation : excentricite e_B <= B/3 ; 2e generation : tableau 5.3 de l’ELS', () => {
    const c1 = cas1g(semelle());
    expect(verif(c1, 'Excentricité')).toBeDefined();
    expect(c1.verifications.some((v) => v.nom.startsWith('Excentricité,'))).toBe(false);
    const c2 = cas2g(semelle());
    expect(verif(c2, 'Excentricité')).toBeUndefined();
    expect(verif(c2, 'Excentricité, actions permanentes')).toBeDefined();
    expect(verif(c2, 'Excentricité, actions totales')).toBeDefined();
  });

  it('la 2e generation fige l’arc tangente seulement quand le rapport D/B\' depasse 1', () => {
    const peu = cas2g(semelle(), { profondeurComptee: true }).calcul.flatMap((g) => g.lignes).find((l) => l.nom === 'x_d')!;
    expect(peu.formule).toBe('D/B_p_d');
    const beaucoup = cas2g(semelle({ B: 1, L: 2, D: 1.8, sol: { cu: 60 } }), { profondeurComptee: true });
    const fige = beaucoup.calcul.flatMap((g) => g.lignes).filter((l) => l.formule === undefined).map((l) => l.nom);
    expect(fige).toEqual(expect.arrayContaining(['x_d', 'd_c_u']));
  });

  it('une combinaison inconnue est refusee', () => {
    const d = semelle();
    const p = profil1g();
    expect(() => classeurSemelle(d, verifierSemelle1g(d, 'DA1', p), null, combinaisons1g('DA1', p), CARTOUCHE, { combinaison: 'DA9', sens: 'defavorable' })).toThrow();
  });

  it('soulevement et resultante hors base : resistance nulle, taux infini, comme le noyau', () => {
    const s = cas1g(SOULEVEE, 'DA1', { combinaison: 'DA1-1', sens: 'favorable' });
    expect(verif(s, 'Portance drainée')!.valeurResistance).toBe(0);
    const h = cas1g(HORS_BASE);
    expect(h.verifications.some((v) => v.valeurResistance === 0)).toBe(true);
  });
});

describe('classeur de l’application (cartouche et traduction)', () => {
  afterEach(() => definirLangue('fr'));
  const infos = { titre: 'Fondations superficielles', projet: 'Essai', element: '', date: '2026-11-29' };
  const textesDe = (c: ClasseurCalcul): string[] => [
    ...c.donnees.flatMap((g) => [g.titre, ...g.lignes.flatMap((l) => [l.grandeur, ...(typeof l.valeur === 'string' ? [l.valeur] : [])])]),
    ...c.calcul.flatMap((g) => [g.titre, ...g.lignes.map((l) => l.grandeur)]),
    ...c.verifications.map((v) => v.nom),
  ];
  const SAISIES: Array<[string, Parameters<typeof calculer>[0]]> = [
    ['1re generation, drainee', saisieParDefaut()],
    ['1re generation, non drainee', argile()],
    ['2e generation', { ...saisieParDefaut(), generation: '2e' }],
  ];

  for (const [nom, saisie] of SAISIES) {
    it(`${nom} : francais puis anglais, concordance, gabarit, aucun libelle francais en anglais`, () => {
      const { calcul, r } = calculer(saisie);
      definirLangue('fr');
      const fr = classeurDuCalcul(calcul, r, infos);
      expect(ecartsDeConcordance(fr)).toEqual([]);
      definirLangue('en');
      const en = classeurDuCalcul(calcul, r, infos);
      expect(ecartsDeConcordance(en)).toEqual([]);
      expect(verifierGabaritXlsx(classeurDeCalcul(en))).toEqual([]);
      const a = textesDe(fr);
      const b = textesDe(en);
      expect(b.length).toBe(a.length);
      // Chaque libelle francais composé de mots (pas un simple symbole) a ete traduit.
      a.forEach((t, i) => {
        if (/[a-zàâéèêîôûç]{3,}/i.test(t) && !/^DA/.test(t)) expect(b[i], t).not.toBe(t);
      });
      expect(b.join(' ')).not.toMatch(/[àâéèêîôûç]/i);
    });
  }
});
