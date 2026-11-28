// Lot G7b, interface : couche inferieure plus faible et semelle pres d'un talus. A ne pas modifier.
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, noteDeCalculHtml, texteVisible, type ElementNote } from 'aedificium-ui';
import { profil2g } from 'sol-ec7';
import { lireSaisie, profil1gDe, relire, saisieParDefaut, serialiser, type Calcul, type Saisie } from '../../app/src/form';
import { blocEntrees, verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { coupe, talusSvg, vueGouvernante } from '../../app/src/dessin';
import { STYLES_TRACE } from '../../app/src/export';
import { coucheInferieure1g, coucheInferieure2g } from '../../src/bicouche';
import { verifierTalusSemelle } from '../../src/talus';
import { calculer, lire } from './_commun';

const CARTOUCHE = { projet: 'Essai', element: 'S1', date: '28/11/2026' };
const groupes = (html: string): string[] => [...html.matchAll(/data-groupe="([a-z]+)"/g)].map((m) => m[1]);
const verifications = (html: string): string[] => [...html.matchAll(/data-verification="([A-Za-z]+)"/g)].map((m) => m[1]);
const symboles = (els: ElementNote[] | undefined): string[] => (els ?? []).flatMap((e) => (e.type === 'bloc' ? e.bloc.lignes.map((l) => l.symbole) : []));
const figures = (els: ElementNote[] | undefined): number => (els ?? []).filter((e) => e.type === 'figure').length;

const inferieure = (s: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), avecInferieure: true, ...s });
const talus = (s: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), avecTalus: true, ...s });
const site = (s: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), avecInferieure: true, avecTalus: true, ...s });

function lu(s: Saisie): Calcul {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return l.calcul;
}

/** Bloc d'une carte de verdict, de son ouverture a la suivante. */
function carte(html: string, cle: string): string {
  const i = html.indexOf(`data-verification="${cle}"`);
  if (i < 0) return '';
  const debut = html.lastIndexOf('<div class="verdict', i);
  const fin = html.indexOf('<div class="verdict', i);
  return html.slice(debut, fin < 0 ? undefined : fin);
}

describe('G7b : saisie', () => {
  it('par defaut : ni couche inferieure ni talus, rien de change', () => {
    const s = saisieParDefaut();
    expect(s.avecInferieure).toBe(false);
    expect(s.avecTalus).toBe(false);
    const { calcul, r } = calculer(s);
    expect(calcul.inferieure).toBeNull();
    expect(calcul.talus).toBeNull();
    expect(r.inferieure).toBeNull();
    expect(r.talus).toBeNull();
    expect(groupes(verdictsHtml(r))).toEqual(['elu', 'excentricite']);
  });

  it('valeurs par defaut des champs', () => {
    const s = saisieParDefaut();
    expect([s.infZ, s.infComportement, s.infPhi, s.infC, s.infCu, s.infGamma, s.infGammaSat, s.infPente]).toEqual([
      '1,5', 'non_draine', '25', '0', '30', '18', '19', '0,5',
    ]);
    expect([s.talusH, s.talusBeta, s.talusA]).toEqual(['3', '20', '1']);
  });

  it('couche inferieure : comportement et champs lus', () => {
    expect(lu(inferieure()).inferieure).toEqual({ z: 1.5, phi: null, c: 0, cu: 30, gamma: 18, gammaSat: 19, pente: 0.5 });
    expect(lu(inferieure({ infComportement: 'draine', infPhi: '22', infC: '5', infCu: 'x' })).inferieure).toEqual({
      z: 1.5, phi: 22, c: 5, cu: null, gamma: 18, gammaSat: 19, pente: 0.5,
    });
    expect(lu(inferieure({ infComportement: 'les_deux' })).inferieure).toEqual({ z: 1.5, phi: 25, c: 0, cu: 30, gamma: 18, gammaSat: 19, pente: 0.5 });
  });

  it('talus : champs lus', () => {
    expect(lu(talus({ talusH: '4,5', talusBeta: '25', talusA: '0,5' })).talus).toEqual({ h: 4.5, beta: 25, a: 0.5 });
  });

  it('cases decochees : leurs champs ne sont pas lus', () => {
    const l = lireSaisie({ ...saisieParDefaut(), infZ: 'x', infCu: 'x', talusH: 'x', talusBeta: 'x', talusA: 'x' });
    expect(l.ok).toBe(true);
  });

  it('champ illisible ou incoherent : refus, sans exception', () => {
    for (const s of [
      inferieure({ infZ: 'x' }),
      inferieure({ infZ: '0' }),
      inferieure({ infCu: '0' }),
      inferieure({ infComportement: 'draine', infPhi: '95' }),
      talus({ talusH: 'x' }),
      talus({ talusBeta: '90' }),
      talus({ talusA: '-1' }),
    ]) {
      const l = lireSaisie(s);
      expect(l.ok).toBe(false);
    }
  });

  it('enregistrer puis relire rend la meme saisie ; un ancien document prend les valeurs par defaut', () => {
    const s = site({ infZ: '2', infComportement: 'les_deux', talusBeta: '28' });
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of ['avecInferieure', 'infZ', 'infComportement', 'avecTalus', 'talusH']) delete ancien[k];
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
    expect(relire(serialiser({ ...s, infComportement: 'autre' as never })).infComportement).toBe('non_draine');
  });
});

describe('G7b : calcul', () => {
  it('1re generation : resultats du noyau, memes combinaisons', () => {
    const { calcul, r } = calculer(site());
    if (calcul.generation !== '1re') throw new Error('1re attendue');
    const p = profil1gDe(calcul.profilNormatif, calcul.risque);
    expect(r.inferieure).toEqual(coucheInferieure1g(calcul.donnees, r, calcul.inferieure!, calcul.approche, p));
    expect(r.talus).toEqual(verifierTalusSemelle(calcul.donnees, calcul.talus!, { generation: 1, approche: calcul.approche, profil: p }));
    expect(r.inferieure!.length).toBeGreaterThan(0);
    expect(r.talus!.length).toBeGreaterThan(0);
  });

  it('2e generation : resultats du noyau', () => {
    const { calcul, r } = calculer(site({ generation: '2e' }));
    if (calcul.generation !== '2e') throw new Error('2e attendue');
    expect(r.inferieure).toEqual(coucheInferieure2g(calcul.donnees, r, calcul.inferieure!, calcul.options, profil2g()));
    expect(r.talus).toEqual(verifierTalusSemelle(calcul.donnees, calcul.talus!, { generation: 2, cc: calcul.options.consequences }));
  });
});

describe('G7b : verdicts', () => {
  it('groupe « site » apres l excentricite, deux cartes', () => {
    const h = verdictsHtml(calculer(site()).r);
    expect(groupes(h)).toEqual(['elu', 'excentricite', 'site']);
    expect(verifications(h)).toContain('coucheInferieure');
    expect(verifications(h)).toContain('talus');
    expect(verifications(verdictsHtml(calculer(inferieure()).r))).not.toContain('talus');
    expect(verifications(verdictsHtml(calculer(talus()).r))).not.toContain('coucheInferieure');
  });

  it('avec le tassement, le groupe site vient avant', () => {
    const s: Saisie = {
      ...site(),
      avecTassement: true,
      couches: [{ h: '2', gammaEff: '10', Cc: '0,25', Cs: '0,04', e0: '0,8', sigmaP: '120' }],
    };
    expect(groupes(verdictsHtml(calculer(s).r))).toEqual(['elu', 'excentricite', 'site', 'tassement']);
  });

  it('couche tres molle : carte depassee ; couche raide : carte conforme', () => {
    const molle = verdictsHtml(calculer(inferieure({ infCu: '5' })).r);
    expect(carte(molle, 'coucheInferieure')).toContain('verdict depasse');
    const raide = verdictsHtml(calculer(inferieure({ infCu: '400' })).r);
    expect(carte(raide, 'coucheInferieure')).not.toContain('depasse');
  });

  it('talus raide pres de l arete : carte depassee ; talus doux et loin : conforme', () => {
    const raide = verdictsHtml(calculer(talus({ talusBeta: '40', talusA: '0', avecNappe: false })).r);
    expect(carte(raide, 'talus')).toContain('verdict depasse');
    const doux = verdictsHtml(calculer(talus({ talusBeta: '12', talusA: '6', talusH: '2', avecNappe: false })).r);
    expect(carte(doux, 'talus')).not.toContain('depasse');
  });
});

describe('G7b : note de calcul', () => {
  it('une verification par combinaison pour chacun, apres les autres, au pire cas', () => {
    const { calcul, r } = calculer(site());
    const base = noteDuCalcul(...(() => { const x = calculer(saisieParDefaut()); return [x.calcul, x.r] as const; })(), CARTOUCHE).verifications;
    const v = noteDuCalcul(calcul, r, CARTOUCHE).verifications;
    const n = r.combinaisons.length;
    expect(v.length).toBe(base.length + n + r.talus!.length);
    const inf = v.slice(base.length, base.length + n);
    r.combinaisons.forEach((c, i) => {
      const pire = Math.max(...r.inferieure!.filter((x) => x.combinaison === c.nom).map((x) => x.taux));
      expect(inf[i].taux).toBeCloseTo(pire, 12);
      expect((inf[i].clause ?? "").trim().length).toBeGreaterThan(0);
    });
    const tal = v.slice(base.length + n);
    r.talus!.forEach((t, i) => {
      expect(tal[i].taux).toBeCloseTo(t.taux, 12);
      expect(tal[i].ok).toBe(t.taux <= 1);
    });
  });

  it('toutes les lignes d entree rangees une fois', () => {
    for (const s of [site(), site({ generation: '2e', infComportement: 'les_deux' })]) {
      const { calcul, r } = calculer(s);
      const sec = noteDuCalcul(calcul, r, CARTOUCHE).sections;
      const ranges = [...symboles(sec.geometrie), ...symboles(sec.materiaux), ...symboles(sec.hypotheses), ...symboles(sec.charges)];
      expect([...ranges].sort()).toEqual(blocEntrees(calcul).lignes.map((l) => l.symbole).sort());
      expect(blocEntrees(calcul).lignes.length).toBeGreaterThan(blocEntrees(calculer(saisieParDefaut()).calcul).lignes.length + 7);
    }
  });

  it('figure du talus dans la geometrie, seulement avec le talus', () => {
    const a = calculer(site());
    expect(figures(noteDuCalcul(a.calcul, a.r, CARTOUCHE).sections.geometrie)).toBe(3);
    const b = calculer(inferieure());
    expect(figures(noteDuCalcul(b.calcul, b.r, CARTOUCHE).sections.geometrie)).toBe(2);
  });

  it('avertissement : methode de la semelle fictive, indicative', () => {
    const a = calculer(inferieure());
    const b = calculer(saisieParDefaut());
    expect(noteDuCalcul(a.calcul, a.r, CARTOUCHE).avertissements?.length).toBe(noteDuCalcul(b.calcul, b.r, CARTOUCHE).avertissements!.length + 1);
  });
});

describe('G7b : dessins', () => {
  it('talusSvg : vide sans talus ; profil, semelle et cercle critique avec', () => {
    const sans = calculer(saisieParDefaut());
    expect(talusSvg(sans.calcul, sans.r)).toBe('');
    const { calcul, r } = calculer(site());
    const svg = talusSvg(calcul, r);
    expect(svg.startsWith('<svg')).toBe(true);
    for (const c of ['talus-profil', 'talus-semelle', 'cercle-critique']) expect(svg).toContain(`class="${c}"`);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it('coupe : toit de la couche inferieure et diffusion, seulement si saisie', () => {
    const a = calculer(inferieure());
    const avec = coupe(a.calcul, a.r, vueGouvernante(a.r), { cotes: false });
    expect(avec).toContain('class="couche-inferieure"');
    expect(avec).toContain('class="diffusion"');
    expect(avec).not.toMatch(/NaN|Infinity/);
    const b = calculer(saisieParDefaut());
    expect(coupe(b.calcul, b.r, vueGouvernante(b.r), { cotes: false })).not.toContain('couche-inferieure');
  });
});

describe('G7b : pages et affichage', () => {
  afterEach(() => definirLangue('fr'));

  it('les deux pages ont les champs', () => {
    for (const page of [lire('../../app/index.html'), lire('../../app/en/index.html')]) {
      for (const champ of ['avecInferieure', 'infZ', 'infComportement', 'infPhi', 'infC', 'infCu', 'infGamma', 'infGammaSat', 'infPente', 'avecTalus', 'talusH', 'talusBeta', 'talusA']) {
        expect(page).toContain(`data-champ="${champ}"`);
      }
      expect(page).toContain('data-role="talus"');
    }
  });

  for (const langue of ['fr', 'en'] as const) {
    it(`sans faute d affichage (${langue})`, () => {
      definirLangue(langue);
      for (const s of [site(), site({ generation: '2e', infComportement: 'les_deux' }), site({ infCu: '5', talusBeta: '40', talusA: '0' })]) {
        const { calcul, r } = calculer(s);
        expect(constatsAffichage(texteVisible(verdictsHtml(r)), { langue })).toEqual([]);
        const note = noteDeCalculHtml(noteDuCalcul(calcul, r, CARTOUCHE), STYLES_TRACE);
        expect(constatsAffichage(texteVisible(note), { langue })).toEqual([]);
      }
    });
  }
});
