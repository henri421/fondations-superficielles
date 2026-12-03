/**
 * Rendu du beton arme de la semelle : cartes de verdict, volet de detail et
 * blocs du CSV et de la note. PUR : tout vient de `ResultatSemelleBA`.
 */

import { type BlocResultat, type VerificationNote, langueCourante, nombreAffiche, tauxAffiche } from 'aedificium-ui';
import type { SaisieBA } from './form';
import type { FlexionDirection, ResultatSemelleBA } from '../../src/beton-arme';

const l = (fr: string, en: string): string => (langueCourante() === 'en' ? en : fr);
const aff = (v: number, d = 1): string => (Number.isFinite(v) ? nombreAffiche(v, d) : '—');
const taux = (v: number): string => (Number.isFinite(v) ? tauxAffiche(v) : '—');
const largeur = (t: number): string => (Number.isFinite(t) ? String(Math.min(100, Math.max(0, Math.round(t * 1000) / 10))) : '100');

function carte(nom: string, clause: string, t: number | null, detail: string, depasse = false): string {
  const hors = t !== null && !(t <= 1);
  const jauge = t === null ? '' : `<div class="jauge"><i style="width:${largeur(t)}%"></i></div><span class="taux">${taux(t)}</span>`;
  return (
    `<div class="verdict${hors || depasse ? ' depasse' : ''}" data-verification="ba">` +
    `<h3>${nom} <span class="clause">${clause}</span></h3>${jauge}<p>${detail}</p></div>`
  );
}

const sens = (f: FlexionDirection): string => l(`selon ${f.direction}`, `along ${f.direction}`);

function cartesDirection(f: FlexionDirection): string {
  const modele = f.modele === 'bielle' ? l('bielle (fig. 9.13)', 'strut (fig. 9.13)') : l('console au nu', 'cantilever at the face');
  const flex = carte(
    `${l('Flexion', 'Bending')} ${sens(f)}`,
    '§9.8.2.2, §6.1, §9.2.1.1',
    f.taux,
    `${f.combinaison} : ${l('modèle', 'model')} ${modele} ; M<sub>nu</sub> = ${aff(f.M_nu)} kN·m, M<sub>bielle</sub> = ${aff(f.M_bielle)} kN·m, ` +
      `F<sub>s</sub> = ${aff(f.F_s)} kN ; A<sub>s,req</sub> = ${aff(f.A_s_req, 0)}, A<sub>s,min</sub> = ${aff(f.A_s_min, 0)}, ` +
      `A<sub>s,prov</sub> = ${aff(f.A_s_prov, 0)} mm² (d = ${aff(f.d, 0)} mm).` +
      (f.rigide ? '' : ` ${l('Débord > 2h : semelle souple, la bielle unique est peu représentative.', 'Overhang > 2h: flexible footing, a single strut is not representative.')}`),
  );
  const tranchant = f.V_Rd_c === null
    ? carte(`${l('Tranchant', 'Shear')} ${sens(f)}`, '§6.2.2', null, l('Non applicable : ', 'Not applicable: ') + (f.motifV ?? ''))
    : carte(`${l('Tranchant', 'Shear')} ${sens(f)}`, '§6.2.2', f.tauxV, `${f.combinaisonV} : V<sub>Ed</sub> = ${aff(f.V_Ed)} kN ${l('à d du nu', 'at d from the face')}, V<sub>Rd,c</sub> = ${aff(f.V_Rd_c)} kN.`);
  const anc = carte(
    `${l('Ancrage des barres', 'Bar anchorage')} ${sens(f)}`,
    '§9.8.2.2(5), §8.4',
    f.ancrage.l_bd / f.l_dispo,
    `x = h/2 : σ<sub>sd</sub> = ${aff(f.ancrage.sigma_sd)} MPa, l<sub>b,rqd</sub> = ${aff(f.ancrage.l_b_rqd, 0)} mm, l<sub>bd</sub> = ${aff(f.ancrage.l_bd, 0)} mm ; ` +
      `${l('disponible', 'available')} ${aff(f.l_dispo, 0)} mm${f.ancrage.verdict === 'conforme' ? '' : l(' : prévoir des crochets ou des coudes.', ': provide hooks or bends.')}`,
  );
  const ok = f.dispositions.phiMin && f.dispositions.espacementLibre;
  const disp = carte(
    `${l('Dispositions', 'Detailing')} ${sens(f)}`,
    '§9.8.2.1, §8.2',
    null,
    ok ? l('φ ≥ 8 mm et espacement libre respectés.', 'φ ≥ 8 mm and clear spacing satisfied.') : f.dispositions.motifs.join(' ; '),
    !ok,
  );
  return flex + tranchant + anc + disp;
}

/** Groupe de verdicts « Béton armé » ; vide sans beton arme. */
export function groupeBetonHtml(r: ResultatSemelleBA | null): string {
  if (r === null) return '';
  const titre = l('Béton armé (EN 1992-1-1:2004)', 'Reinforced concrete (EN 1992-1-1:2004)');
  if (!r.applicable) return `<section class="groupe-verdicts" data-groupe="ba"><h2>${titre}</h2><p class="alerte">${r.motif ?? ''}</p></section>`;
  let cartes = r.flexion.map(cartesDirection).join('');
  if (r.poinconnement !== null) {
    const p = r.poinconnement;
    cartes += carte(
      l('Poinçonnement', 'Punching'),
      '§6.4.4(2), §6.4.5(3)',
      p.taux,
      `${r.combinaisonPoinconnement ?? ''} : a<sub>crit</sub> = ${aff(p.critique.a, 0)} mm, u = ${aff(p.critique.u, 0)} mm, ` +
        `ΔV<sub>Ed</sub> = ${aff(p.critique.deltaV)} kN, v<sub>Ed</sub> = ${aff(p.critique.v_Ed, 3)} MPa, v<sub>Rd</sub> = ${aff(p.critique.v_Rd, 3)} MPa ; ` +
        `${l('au nu', 'at the face')} v<sub>Ed,0</sub> = ${aff(p.v_Ed0, 3)} ≤ v<sub>Rd,max</sub> = ${aff(p.v_Rd_max, 3)} MPa.`,
    );
  } else if (r.motifPoinconnement !== null) {
    cartes += carte(l('Poinçonnement', 'Punching'), '§6.4.4(2)', null, l('Non applicable : ', 'Not applicable: ') + r.motifPoinconnement);
  }
  if (r.attentes !== null && r.l_dispoAttentes !== null) {
    const a = r.attentes;
    cartes += carte(
      l('Attentes du poteau', 'Column starter bars'),
      '§8.4, ' + l('compression', 'compression'),
      a.l_bd / r.l_dispoAttentes,
      `σ<sub>sd</sub> = ${aff(a.sigma_sd)} MPa, l<sub>b,rqd</sub> = ${aff(a.l_b_rqd, 0)} mm, l<sub>bd</sub> = ${aff(a.l_bd, 0)} mm ; ` +
        `${l('hauteur disponible', 'available height')} ${aff(r.l_dispoAttentes, 0)} mm. ${l('En compression, les coudes ne comptent pas.', 'In compression, bends do not count.')}`,
    );
  }
  const alertes = r.avertissements.map((x) => `<p class="alerte">${x}</p>`).join('');
  return `<section class="groupe-verdicts" data-groupe="ba"><h2>${titre}</h2>${cartes}${alertes}</section>`;
}

/** Volet de detail : pression par combinaison et hypotheses. */
export function voletBetonHtml(r: ResultatSemelleBA | null): string {
  if (r === null || !r.applicable) return '';
  const lignes = r.pression
    .map((p) => `<tr><td>${p.combinaison}</td><td>${p.direction}</td><td class="n">${aff(p.sigmaMax * 1000)}</td><td class="n">${aff(p.sigmaMin * 1000)}</td><td class="n">${aff(p.longueurComprimee / 1000, 2)}</td></tr>`)
    .join('');
  const hyp = [
    l('Pression des seules charges du poteau : poids propre et terres sur la semelle ne la fléchissent pas.', 'Pressure from the column loads only: self-weight and soil on the footing do not bend it.'),
    l('Bielle : e = 0,15 b, z<sub>i</sub> = 0,9 d (§9.8.2.2) ; console : moment au nu, section rectangulaire (beton-ec2). La plus grande section est retenue.', 'Strut: e = 0.15 b, z<sub>i</sub> = 0.9 d (§9.8.2.2); cantilever: moment at the face, rectangular section (beton-ec2). The larger area governs.'),
    l('Tranchant à d du nu sans réduction a<sub>v</sub>/2d (choix conservatif).', 'Shear at d from the face without the a<sub>v</sub>/2d reduction (conservative).'),
    l('Poinçonnement : périmètres à a ≤ 2d balayés, déduction à la pression moyenne, (6.51) sommée sur les deux directions.', 'Punching: perimeters at a ≤ 2d scanned, deduction at the mean pressure, (6.51) summed over both directions.'),
    l('Combinaisons STR : γ<sub>G</sub> défavorable ou favorable, avec ou sans Q (jeu A1 du profil).', 'STR combinations: unfavourable or favourable γ<sub>G</sub>, with or without Q (set A1 of the profile).'),
  ];
  return (
    `<details class="deriv"><summary>${l('Béton armé : pression sous la semelle', 'Reinforced concrete: pressure under the footing')}</summary>` +
    `<div class="defile"><table><thead><tr><th>${l('Combinaison', 'Combination')}</th><th>${l('Direction', 'Direction')}</th>` +
    `<th class="n">σ<sub>max</sub> (kPa)</th><th class="n">σ<sub>min</sub> (kPa)</th><th class="n">${l('Longueur comprimée (m)', 'Compressed length (m)')}</th></tr></thead>` +
    `<tbody>${lignes}</tbody></table><ul>${hyp.map((h) => `<li>${h}</li>`).join('')}</ul></div></details>`
  );
}

/** Blocs du CSV et de la note de calcul. */
export function blocsBeton(r: ResultatSemelleBA | null): BlocResultat[] {
  if (r === null) return [];
  const titre = l('Béton armé', 'Reinforced concrete');
  if (!r.applicable) return [{ titre, lignes: [], note: r.motif }];
  const out: BlocResultat[] = r.flexion.map((f) => ({
    titre: `${titre}, ${sens(f)}`,
    lignes: [
      { symbole: 'd', libelle: l('Hauteur utile', 'Effective depth'), valeur: `${aff(f.d, 0)} mm` },
      { symbole: 'M_nu', libelle: l('Moment au nu', 'Moment at the face'), valeur: `${aff(f.M_nu)} kN·m` },
      { symbole: 'M_bielle', libelle: l('Moment à 0,15 b du nu', 'Moment at 0.15 b from the face'), valeur: `${aff(f.M_bielle)} kN·m` },
      { symbole: 'F_s', libelle: l('Effort du tirant (9.13)', 'Tie force (9.13)'), valeur: `${aff(f.F_s)} kN` },
      { symbole: 'A_s,req', libelle: l('Section requise', 'Required area'), valeur: `${aff(f.A_s_req, 0)} mm²` },
      { symbole: 'A_s,min', libelle: l('Section minimale', 'Minimum area'), valeur: `${aff(f.A_s_min, 0)} mm²` },
      { symbole: 'A_s,prov', libelle: l('Section fournie', 'Provided area'), valeur: `${aff(f.A_s_prov, 0)} mm²` },
      { symbole: 'taux', libelle: l('Flexion', 'Bending'), valeur: taux(f.taux) },
      { symbole: 'V_Ed', libelle: l('Tranchant à d du nu', 'Shear at d from the face'), valeur: `${aff(f.V_Ed)} kN` },
      { symbole: 'V_Rd,c', libelle: l('Résistance sans armatures', 'Resistance without links'), valeur: f.V_Rd_c === null ? (f.motifV ?? '—') : `${aff(f.V_Rd_c)} kN` },
      { symbole: 'l_bd', libelle: l('Ancrage à h/2', 'Anchorage at h/2'), valeur: `${aff(f.ancrage.l_bd, 0)} / ${aff(f.l_dispo, 0)} mm` },
    ],
    note: f.dispositions.motifs.length ? f.dispositions.motifs.join(' ; ') : null,
  }));
  if (r.poinconnement !== null) {
    const p = r.poinconnement;
    out.push({
      titre: `${titre}, ${l('poinçonnement', 'punching')}`,
      lignes: [
        { symbole: 'a_crit', libelle: l('Périmètre critique', 'Critical perimeter'), valeur: `${aff(p.critique.a, 0)} mm` },
        { symbole: 'v_Ed', libelle: l('Contrainte sollicitante', 'Design shear stress'), valeur: `${aff(p.critique.v_Ed, 3)} MPa` },
        { symbole: 'v_Rd', libelle: l('Résistance (6.50)', 'Resistance (6.50)'), valeur: `${aff(p.critique.v_Rd, 3)} MPa` },
        { symbole: 'taux', libelle: l('Poinçonnement', 'Punching'), valeur: taux(p.taux) },
      ],
      note: r.combinaisonPoinconnement,
    });
  }
  if (r.attentes !== null) {
    out.push({
      titre: `${titre}, ${l('attentes', 'starter bars')}`,
      lignes: [
        { symbole: 'l_bd', libelle: l('Longueur d’ancrage', 'Anchorage length'), valeur: `${aff(r.attentes.l_bd, 0)} mm` },
        { symbole: 'h_dispo', libelle: l('Hauteur disponible', 'Available height'), valeur: `${aff(r.l_dispoAttentes ?? NaN, 0)} mm` },
      ],
      note: r.attentes.verdict === 'conforme' ? null : r.attentes.motif,
    });
  }
  return out;
}

/** Verifications de la note : un taux par constat, separes (resistance, ancrage, dispositions). */
export function verificationsBeton(r: ResultatSemelleBA | null): VerificationNote[] {
  if (r === null || !r.applicable) return [];
  const v = (nom: string, clause: string, t: number): VerificationNote => ({ nom, clause, taux: t, ok: Number.isFinite(t) && t <= 1 });
  const out: VerificationNote[] = [];
  for (const f of r.flexion) {
    out.push(v(`${l('Flexion', 'Bending')} ${sens(f)}`, '§9.8.2.2, §6.1', f.taux));
    if (f.tauxV !== null) out.push(v(`${l('Tranchant', 'Shear')} ${sens(f)}`, '§6.2.2', f.tauxV));
    out.push(v(`${l('Ancrage des barres', 'Bar anchorage')} ${sens(f)}`, '§9.8.2.2(5)', f.ancrage.l_bd / f.l_dispo));
    out.push(v(`${l('Dispositions', 'Detailing')} ${sens(f)}`, '§9.8.2.1, §8.2', f.dispositions.phiMin && f.dispositions.espacementLibre ? 0 : Infinity));
  }
  if (r.poinconnement !== null) out.push(v(l('Poinçonnement', 'Punching'), '§6.4.4(2)', r.poinconnement.taux));
  if (r.attentes !== null && r.l_dispoAttentes !== null) out.push(v(l('Attentes du poteau', 'Column starter bars'), '§8.4', r.attentes.l_bd / r.l_dispoAttentes));
  return out;
}

/** Lignes d'entree du beton arme (note et CSV). */
export function entreesBeton(ba: SaisieBA | null): { symbole: string; libelle: string; valeur: string }[] {
  if (ba === null) return [];
  const p = 'voile' in ba.poteau
    ? [{ symbole: 'b_voile', libelle: l('Épaisseur du voile', 'Wall thickness'), valeur: `${aff(ba.poteau.voile, 0)} mm` }]
    : [
        { symbole: 'b_x', libelle: l('Poteau, côté selon B', 'Column, side along B'), valeur: `${aff(ba.poteau.bx, 0)} mm` },
        { symbole: 'b_y', libelle: l('Poteau, côté selon L', 'Column, side along L'), valeur: `${aff(ba.poteau.by, 0)} mm` },
      ];
  return [
    ...p,
    { symbole: 'f_ck', libelle: l('Béton', 'Concrete'), valeur: `${aff(ba.f_ck, 0)} MPa` },
    { symbole: 'f_yk', libelle: l('Acier', 'Steel'), valeur: `${aff(ba.f_yk, 0)} MPa` },
    { symbole: 'd_g', libelle: l('Granulat', 'Aggregate'), valeur: `${aff(ba.d_g, 0)} mm` },
    { symbole: 'c_nom', libelle: l('Enrobage nominal', 'Nominal cover'), valeur: `${aff(ba.c_nom, 0)} mm` },
    { symbole: 'φ_B / s_B', libelle: l('Barres selon B (lit inférieur)', 'Bars along B (bottom layer)'), valeur: `HA${ba.barresB.phi} e = ${aff(ba.barresB.s, 0)} mm` },
    ...(ba.barresL ? [{ symbole: 'φ_L / s_L', libelle: l('Barres selon L', 'Bars along L'), valeur: `HA${ba.barresL.phi} e = ${aff(ba.barresL.s, 0)} mm` }] : []),
    ...(ba.attentes ? [{ symbole: 'φ_a', libelle: l('Attentes du poteau', 'Column starter bars'), valeur: `HA${ba.attentes.phi}, σ_sd = ${ba.attentes.sigma_sd === null ? 'f_yd' : `${aff(ba.attentes.sigma_sd, 0)} MPa`}` }] : []),
  ];
}
