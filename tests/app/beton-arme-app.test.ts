/** T7 : beton arme de la semelle dans l'interface (PLAN-semelle-ba.md). A ne pas modifier. */

import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser } from '../../app/src/form';
import { blocsBeton, entreesBeton, groupeBetonHtml, verificationsBeton } from '../../app/src/beton';
import { calculer, filante } from './_commun';

const avecBA = () => ({ ...saisieParDefaut(), avecBA: true });

describe('saisie du beton arme', () => {
  it('desactive par defaut : aucun resultat BA', () => {
    expect(calculer(saisieParDefaut()).r.ba).toBeNull();
  });

  it('reprend la semelle sans ressaisie : B, L, h en mm, poteau en mm', () => {
    const { calcul } = calculer(avecBA());
    expect(calcul.ba).not.toBeNull();
    expect(calcul.ba!.B).toBeCloseTo(2000, 9);
    expect(calcul.ba!.L).toBeCloseTo(3000, 9);
    expect(calcul.ba!.h).toBeCloseTo(400, 9);
    expect(calcul.ba!.poteau).toEqual({ bx: 400, by: 400 });
    expect(calcul.ba!.attentes).toEqual({ phi: 16, sigma_sd: null });
  });

  it('combinaisons STR tirees des actions : 1,35 G + 1,5 Q gouverne la flexion selon B', () => {
    // N = 1530 kN ; M_B = 1,35 (100 + 50 x 0,4) + 1,5 (40 + 30 x 0,4) = 240 kN.m ; e = 156,86 mm
    // sigma = 0,375 / 0,135 MPa ; M_nu = 3000 (0,375 x 800^2/2 - 1,2e-4 x 800^3/6) = 329,28 kN.m
    const { r } = calculer(avecBA());
    const fB = r.ba!.flexion.find((f) => f.direction === 'B')!;
    expect(fB.combinaison).toBe('STR 1,35 G + 1,5 Q');
    expect(fB.M_nu).toBeCloseTo(329.28, 4);
    expect(r.ba!.flexion.map((f) => f.direction)).toEqual(['B', 'L']);
    expect(r.ba!.poinconnement).not.toBeNull();
  });

  it('refuse un champ illisible en le nommant', () => {
    const l = lireSaisie({ ...avecBA(), baFck: 'abc' });
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/f_ck/);
  });

  it('semelle filante : voile, direction B seule', () => {
    const { r } = calculer({ ...filante(), avecBA: true });
    expect(r.ba!.flexion.map((f) => f.direction)).toEqual(['B']);
    expect(r.ba!.poinconnement).toBeNull();
  });

  it('2e generation : beton arme non applicable, avec son motif', () => {
    const { r } = calculer({ ...avecBA(), generation: '2e' });
    expect(r.ba!.applicable).toBe(false);
    expect(r.ba!.motif).toMatch(/1992-1-1:2023/);
    expect(groupeBetonHtml(r.ba)).toContain('1992-1-1:2023');
    expect(verificationsBeton(r.ba)).toEqual([]);
  });

  it('enregistrement et relecture des champs BA', () => {
    const s = { ...avecBA(), baPhiB: '14', baSB: '125', avecAttentes: false, baSigmaA: '250' };
    const r = relire(serialiser(s));
    expect(r.avecBA).toBe(true);
    expect(r.baPhiB).toBe('14');
    expect(r.baSB).toBe('125');
    expect(r.avecAttentes).toBe(false);
    expect(r.baSigmaA).toBe('250');
  });

  it('un ancien fichier sans champs BA se relit avec le BA desactive', () => {
    const ancien = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of Object.keys(ancien)) if (k.startsWith('ba') || k === 'avecBA' || k === 'avecAttentes') delete ancien[k];
    expect(relire(JSON.stringify(ancien)).avecBA).toBe(false);
  });
});

describe('rendu', () => {
  const { calcul, r } = calculer(avecBA());
  it('cartes de verdict : flexion, tranchant, ancrage, dispositions, poinconnement, attentes', () => {
    const h = groupeBetonHtml(r.ba);
    for (const m of ['Flexion selon B', 'Flexion selon L', 'Tranchant', 'Ancrage des barres', 'Dispositions', 'Poinçonnement', 'Attentes du poteau']) {
      expect(h).toContain(m);
    }
  });
  it('verifications de la note, separees', () => {
    const v = verificationsBeton(r.ba);
    expect(v.length).toBe(2 * 4 + 1 + 1);
  });
  it('blocs du CSV et lignes d entree', () => {
    expect(blocsBeton(r.ba).length).toBe(2 + 1 + 1);
    expect(entreesBeton(calcul.ba).map((x) => x.symbole)).toContain('c_nom');
  });
});
