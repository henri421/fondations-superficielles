import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { phraseDuLien, vDepuisActions } from '../../app/src/liens';

describe('charges recues par action (fiche V0, T8)', () => {
  it('G et P en V_G, toutes les variables en V_Q, l accidentelle ecartee', () => {
    expect(vDepuisActions({ G: 100, P: 5, Q_A: 40, S: 10, A: 30 })).toEqual({ VG: 105, VQ: 50, ignorees: ['A'] });
  });

  it('la phrase dit la somme des variables et ce qui n est pas repris', () => {
    const t = phraseDuLien({ G: 100, Q_A: 40, S: 10, A: 30 }, ['C1 › Poteau › Feuille 1 › Effort normal en pied']);
    expect(t).toMatch(/V_G = 100 kN, V_Q = 50 kN \(somme de Q_A, S, sans réduction par psi_0 : côté sûr\)/);
    expect(t).toMatch(/reçu de : C1 › Poteau/);
    expect(t).toMatch(/Action accidentelle non reprise : A/);
  });

  it('une seule variable : pas de mention de somme', () => {
    expect(phraseDuLien({ G: 100, Q_A: 40 }, ['x'])).not.toMatch(/somme/);
  });

  it('la barre recoit V et les pages ont la zone de provenance', () => {
    const m = readFileSync(new URL('../../app/src/main.ts', import.meta.url), 'utf8');
    expect(m).toMatch(/groupes: \[\{ cle: GROUPE_V/);
    expect(m).toMatch(/appliquerLien:/);
    for (const page of ['app/index.html', 'app/en/index.html']) {
      expect(readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8')).toContain('data-role="lien-v"');
    }
  });
});
