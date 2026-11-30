/**
 * Description du calcul pour le classeur Excel commun (fiche 11.3, T5/T6) :
 * les saisies, les formules en syntaxe Excel avec noms definis, et les
 * valeurs du noyau a mettre en cache. La mise en page est celle
 * d'aedificium-ui (`classeurDeCalcul`) ; ce module ne fournit que des donnees.
 *
 * Mode « formules » : le classeur represente UN cas du noyau, une combinaison
 * et un sens de l'action verticale (par defaut le cas gouvernant). Les
 * hypotheses qui choisissent une branche du noyau (generation, base rugueuse,
 * eau a l'interface, dimensions controlees, profondeur comptee, nappe, forme
 * filante ou isolee) sont figees dans le classeur ; les nombres restent
 * modifiables.
 *
 * Verifications ecrites : portance et glissement, en conditions drainees et
 * non drainees, puis l'excentricite (e_B <= B/3 en 1re generation, tableau 5.3
 * de l'ELS en 2e generation). Hors classeur : tassement, couche inferieure et
 * talus (modules et integrales a part). Le classeur s'arrete a la resistance
 * nulle (soulevement, resultante hors de la base), comme le noyau : taux infini.
 *
 * Valeur figee : le facteur de profondeur de la 2e generation quand il
 * demande un arc tangente (absent des fonctions permises).
 *
 * Import de TYPES et de fonctions pures du noyau seulement, rien de `app/`.
 * Unites : m, kN, kPa, kN/m3. Angles saisis en degres.
 */

import type { CartoucheXlsx, ClasseurCalcul, GroupeXlsx, LigneCalculXlsx, LigneDonneeXlsx, VerificationXlsx } from 'aedificium-ui';
import { angleChargeT, contraintesBase, dimensionsEfficaces, type Combinaison } from 'sol-ec7';
import type { CasDraine, CasNonDraine, DonneesSemelle, Options2g, ResultatSemelle, Sens } from './semelle';

/** Cas du noyau mis en classeur ; par defaut, le cas gouvernant. */
export interface CibleClasseur {
  combinaison: string;
  sens: Sens;
}

const donnee = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, source?: string, decimales?: number): LigneDonneeXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales, source,
});
const texte = (grandeur: string, valeur: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '' });
const ligne = (grandeur: string, symbole: string, nom: string, formule: string | undefined, valeur: number, unite: string, clause?: string, decimales?: number): LigneCalculXlsx => ({
  grandeur, symbole, nom, formule, valeur, unite, clause, decimales,
});

const RAD = Math.PI / 180;

/**
 * Classeur d'une semelle superficielle.
 *
 * @param o2 options de la 2e generation, ou null pour la 1re
 * @param combinaisons coefficients partiels de chaque combinaison (`combinaisons1g` / `combinaisons2g`)
 */
export function classeurSemelle(
  d: DonneesSemelle,
  r: ResultatSemelle,
  o2: Options2g | null,
  combinaisons: readonly Combinaison[],
  cartouche: CartoucheXlsx,
  cible?: CibleClasseur
): ClasseurCalcul {
  const g2 = o2 !== null;
  const filante = d.L === null;
  const L = d.L;
  const cb = cible ?? { combinaison: r.gouvernant.combinaison, sens: r.gouvernant.sens };
  const comb = r.combinaisons.find((c) => c.nom === cb.combinaison);
  const coefs = combinaisons.find((c) => c.nom === cb.combinaison);
  if (comb === undefined || coefs === undefined) throw new Error(`Combinaison « ${cb.combinaison} » introuvable.`);
  const cas = comb.cas.find((c) => c.sens === cb.sens);
  if (cas === undefined) throw new Error(`Sens « ${cb.sens} » introuvable.`);
  const defavorable = cb.sens === 'defavorable';

  const phi = d.sol.phi;
  const cu = d.sol.cu;
  const eau = d.sol.Dw !== null;
  const rugueuse = d.sol.baseRugueuse;
  const profondeur = g2 && o2.profondeurComptee;
  const largeurReduite = g2 && !o2.dimensionsControlees;
  const Bcalc = largeurReduite ? d.B - 0.1 : d.B;
  const Bc = largeurReduite ? 'B_c' : 'B';

  const gGdst = coefs.structure.gG_dst.valeur;
  const gGstb = coefs.structure.gG_stb.valeur;
  const gQdst = coefs.structure.gQ_dst.valeur;
  const gPhi = coefs.sol.gPhi.valeur;
  const gC = coefs.sol.gC.valeur;
  const gCu = coefs.sol.gCu.valeur;
  const gRv = coefs.resistance.gRv.valeur;
  const gRh = coefs.resistance.gRh.valeur;
  const a = d.actions;

  // Valeurs que le noyau ne rend pas : calcul local, avec les memes fonctions que lui.
  const base = contraintesBase({ D: d.D, Dw: d.sol.Dw, gamma: d.sol.gamma, gammaSat: d.sol.gammaSat, gammaW: d.sol.gammaW, B: d.B });
  const A0 = d.B * (L ?? 1);
  const hs = d.sol.Dw === null ? d.D - d.ep : Math.min(d.D - d.ep, d.sol.Dw);
  const G0 = d.ep > 0 ? A0 * (d.ep * d.gammaBeton + d.sol.gamma * hs + d.sol.gammaSat * (d.D - d.ep - hs)) : 0;
  const A0c = Bcalc * (L ?? 1);
  const gp = d.sol.gammaSat - d.sol.gammaW;
  const TB = gGdst * a.H_BG + gQdst * a.H_BQ;
  const TL = gGdst * a.H_LG + gQdst * a.H_LQ;
  const MB = gGdst * a.M_BG + gQdst * a.M_BQ;
  const ML = gGdst * a.M_LG + gQdst * a.M_LQ;

  // --- Donnees ---------------------------------------------------------------
  const kN = filante ? 'kN/m' : 'kN';
  const kNm = filante ? 'kN·m/m' : 'kN·m';
  const geometrie: LigneDonneeXlsx[] = [donnee('Largeur de la semelle', 'B', 'B', d.B, 'm', undefined, 2)];
  if (L !== null) geometrie.push(donnee('Longueur de la semelle', 'L', 'L', L, 'm', undefined, 2));
  geometrie.push(
    donnee('Profondeur de la base', 'D', 'D', d.D, 'm', undefined, 2),
    donnee('Épaisseur de la semelle', 'ep', 'ep', d.ep, 'm', undefined, 2),
    donnee('Poids volumique du béton', 'γ_b', 'gamma_b', d.gammaBeton, 'kN/m³', undefined, 1)
  );

  const sol: LigneDonneeXlsx[] = [];
  if (phi !== null) {
    sol.push(donnee('Angle de frottement', 'φ′', 'phi', phi, '°', undefined, 1));
    sol.push(donnee('Cohésion effective', 'c′', 'v_c', d.sol.c, 'kPa', undefined, 1));
  }
  if (cu !== null) sol.push(donnee('Résistance non drainée', 'c_u', 'cu', cu, 'kPa', undefined, 1));
  sol.push(donnee('Poids volumique', 'γ', 'gamma', d.sol.gamma, 'kN/m³', undefined, 1));
  sol.push(donnee('Poids volumique saturé', 'γ_sat', 'gamma_sat', d.sol.gammaSat, 'kN/m³', undefined, 1));
  if (d.sol.Dw !== null) {
    sol.push(donnee('Profondeur de la nappe', 'D_w', 'Dw', d.sol.Dw, 'm', undefined, 2));
    sol.push(donnee('Poids volumique de l’eau', 'γ_w', 'gamma_w', d.sol.gammaW, 'kN/m³', undefined, 1));
  }

  const actions: LigneDonneeXlsx[] = [
    donnee('Charge verticale permanente', 'V_G', 'V_G', a.V_G, kN, undefined, 1),
    donnee('Charge verticale variable', 'V_Q', 'V_Q', a.V_Q, kN, undefined, 1),
    donnee('Effort horizontal permanent selon B', 'H_B,G', 'H_BG', a.H_BG, kN, undefined, 1),
    donnee('Effort horizontal variable selon B', 'H_B,Q', 'H_BQ', a.H_BQ, kN, undefined, 1),
    donnee('Moment permanent selon B', 'M_B,G', 'M_BG', a.M_BG, kNm, undefined, 1),
    donnee('Moment variable selon B', 'M_B,Q', 'M_BQ', a.M_BQ, kNm, undefined, 1),
  ];
  if (!filante) {
    actions.push(
      donnee('Effort horizontal permanent selon L', 'H_L,G', 'H_LG', a.H_LG, kN, undefined, 1),
      donnee('Effort horizontal variable selon L', 'H_L,Q', 'H_LQ', a.H_LQ, kN, undefined, 1),
      donnee('Moment permanent selon L', 'M_L,G', 'M_LG', a.M_LG, kNm, undefined, 1),
      donnee('Moment variable selon L', 'M_L,Q', 'M_LQ', a.M_LQ, kNm, undefined, 1)
    );
  }

  const partiels: LigneDonneeXlsx[] = [
    donnee('Coefficient sur les actions permanentes défavorables', 'γ_G,dst', 'gG_dst', gGdst, '-', coefs.structure.gG_dst.source, 2),
    donnee('Coefficient sur les actions variables défavorables', 'γ_Q,dst', 'gQ_dst', gQdst, '-', coefs.structure.gQ_dst.source, 2),
  ];
  if (!defavorable) partiels.push(donnee('Coefficient sur les actions permanentes favorables', 'γ_G,stb', 'gG_stb', gGstb, '-', coefs.structure.gG_stb.source, 2));
  if (phi !== null) {
    partiels.push(donnee('Coefficient sur tan φ′', 'γ_φ′', 'gPhi', gPhi, '-', coefs.sol.gPhi.source, 2));
    partiels.push(donnee('Coefficient sur c′', 'γ_c′', 'gC', gC, '-', coefs.sol.gC.source, 2));
  }
  if (cu !== null) partiels.push(donnee('Coefficient sur c_u', 'γ_cu', 'gCu', gCu, '-', coefs.sol.gCu.source, 2));
  partiels.push(
    donnee('Coefficient de résistance à la portance', 'γ_Rv', 'gRv', gRv, '-', coefs.resistance.gRv.source, 2),
    donnee('Coefficient de résistance au glissement', 'γ_Rh', 'gRh', gRh, '-', coefs.resistance.gRh.source, 2)
  );

  const hypotheses: LigneDonneeXlsx[] = [
    texte('Génération de normes', g2 ? '2e génération' : '1re génération'),
    texte('Combinaison', coefs.nom),
    texte('Sens de l’action verticale', defavorable ? 'défavorable' : 'favorable'),
    texte('Base de la semelle', rugueuse ? 'rugueuse' : 'lisse'),
  ];
  if (cu !== null) hypotheses.push(texte('Eau à l’interface', d.sol.eauInterface ? 'oui' : 'non'));
  if (g2) {
    hypotheses.push(texte('Dimensions contrôlées', o2.dimensionsControlees ? 'oui' : 'non'));
    hypotheses.push(texte('Profondeur comptée dans la portance', o2.profondeurComptee ? 'oui' : 'non'));
  }

  const donnees: GroupeXlsx<LigneDonneeXlsx>[] = [
    { titre: 'Géométrie', lignes: geometrie },
    { titre: 'Sol', lignes: sol },
    { titre: 'Actions caractéristiques', lignes: actions },
    { titre: 'Coefficients partiels', lignes: partiels },
    { titre: 'Hypothèses', lignes: hypotheses },
  ];

  // --- Poids propre, contraintes a la base, efforts de calcul -----------------
  const Ac = largeurReduite ? 'A_c' : 'A_nom';
  const base1: LigneCalculXlsx[] = [
    ligne('Aire nominale de la base', 'A_0', 'A_nom', filante ? 'B' : 'B*L', A0, 'm²', undefined, 2),
    ligne('Hauteur de terres au-dessus de la nappe', 'h_s', 'h_s', d.sol.Dw === null ? 'D-ep' : 'MIN(D-ep,Dw)', hs, 'm', undefined, 2),
    ligne('Poids propre de la semelle et des terres', 'G_0', 'G_0', 'IF(ep>0,A_nom*(ep*gamma_b+gamma*h_s+gamma_sat*(D-ep-h_s)),0)', G0, kN, '6.5.2', 1),
  ];
  if (eau) base1.push(ligne('Poids volumique déjaugé', 'γ′', 'gamma_p', 'gamma_sat-gamma_w', gp, 'kN/m³', undefined, 1));
  base1.push(
    ligne('Contrainte effective à la base', 'q′', 'q_eff', eau ? 'IF(Dw<D,gamma*Dw+gamma_p*(D-Dw),gamma*D)' : 'gamma*D', base.qEff, 'kPa', undefined, 1),
    ligne('Contrainte totale à la base', 'q', 'q_tot', eau ? 'IF(Dw<D,gamma*Dw+gamma_sat*(D-Dw),gamma*D)' : 'gamma*D', base.qTot, 'kPa', undefined, 1),
    ligne('Pression interstitielle à la base', 'u', 'u_base', eau ? 'IF(Dw<D,gamma_w*(D-Dw),0)' : '0', base.u, 'kPa', undefined, 1)
  );
  if (phi !== null) {
    base1.push(
      ligne(
        'Poids volumique effectif sous la base',
        'γ_eff',
        'gamma_eff',
        eau ? 'IF(Dw<D,gamma_p,IF(Dw<D+1.5*B,gamma_p+(gamma-gamma_p)*(Dw-D)/(1.5*B),gamma))' : 'gamma',
        base.gammaEff,
        'kN/m³',
        undefined,
        2
      )
    );
  }
  if (largeurReduite) {
    base1.push(
      ligne('Largeur de calcul', 'B_c', 'B_c', 'B-0.1', Bcalc, 'm', '5.6.3', 2),
      ligne('Aire de calcul', 'A_c', 'A_c', filante ? 'B_c' : 'B_c*L', A0c, 'm²', undefined, 2)
    );
  }
  base1.push(ligne('Résultante de la pression interstitielle', 'U', 'U_w', `u_base*${Ac}`, cas.U, kN, undefined, 1));

  const efforts: LigneCalculXlsx[] = [
    ligne('Effort horizontal de calcul selon B', 'T_B', 'T_B', 'gG_dst*H_BG+gQ_dst*H_BQ', TB, kN, undefined, 1),
  ];
  if (!filante) efforts.push(ligne('Effort horizontal de calcul selon L', 'T_L', 'T_L', 'gG_dst*H_LG+gQ_dst*H_LQ', TL, kN, undefined, 1));
  efforts.push(ligne('Effort horizontal de calcul', 'T_d', 'T_d', filante ? 'ABS(T_B)' : 'SQRT(POWER(T_B,2)+POWER(T_L,2))', cas.T_d, kN, undefined, 1));
  efforts.push(ligne('Moment de calcul selon B', 'M_B', 'M_Bd', 'gG_dst*M_BG+gQ_dst*M_BQ', MB, kNm, undefined, 1));
  if (!filante) efforts.push(ligne('Moment de calcul selon L', 'M_L', 'M_Ld', 'gG_dst*M_LG+gQ_dst*M_LQ', ML, kNm, undefined, 1));
  efforts.push(
    ligne(
      'Effort vertical de calcul',
      'N_d',
      'N_d',
      defavorable ? 'gG_dst*(V_G+G_0)+gQ_dst*V_Q' : 'gG_stb*(V_G+G_0)',
      cas.N_d,
      kN,
      undefined,
      1
    )
  );

  const calcul: GroupeXlsx<LigneCalculXlsx>[] = [
    { titre: 'Poids propre et contraintes à la base', lignes: base1 },
    { titre: 'Efforts de calcul', lignes: efforts },
  ];
  const verifications: VerificationXlsx[] = [];
  const clPortance = g2 ? 'annexe B.4' : 'annexe D';
  const clGlissement = g2 ? '§5.6.4' : '§6.5.3';

  // Dimensions efficaces, communes aux deux analyses : lignes `e_B`, `e_L`, `B_p`, `L_p` d'un suffixe.
  const dimensions = (s: string, effort: string, c: { eB: number; eL: number; Bp: number; Lp: number | null }): LigneCalculXlsx[] => {
    const eBn = `eB_${s}`;
    const eLn = `eL_${s}`;
    const out: LigneCalculXlsx[] = [ligne('Excentricité selon B', 'e_B', eBn, `ABS(M_Bd)/${effort}`, c.eB, 'm', undefined, 3)];
    if (!filante) out.push(ligne('Excentricité selon L', 'e_L', eLn, `ABS(M_Ld)/${effort}`, c.eL, 'm', undefined, 3));
    if (filante) out.push(ligne('Largeur efficace', 'B′', `B_p_${s}`, `${Bc}-2*${eBn}`, c.Bp, 'm', '5.5', 3));
    else {
      out.push(
        ligne('Largeur efficace', 'B′', `B_p_${s}`, `MIN(${Bc}-2*${eBn},L-2*${eLn})`, c.Bp, 'm', '5.5', 3),
        ligne('Longueur efficace', 'L′', `L_p_${s}`, `MAX(${Bc}-2*${eBn},L-2*${eLn})`, c.Lp as number, 'm', '5.5', 3)
      );
    }
    return out;
  };

  // --- Portance et glissement drainés ----------------------------------------
  if (phi !== null && cas.drainee !== null) {
    const dr: CasDraine = cas.drainee;
    const g: LigneCalculXlsx[] = [ligne('Effort vertical effectif', 'N′', 'N_p', 'N_d-U_w', dr.N, kN, undefined, 1)];
    let resistancePortance = '0';
    let valeurPortance = 0;
    let resistanceGlissement = '0';
    let valeurGlissement = dr.glissement.R_d;
    if (dr.N > 0) {
      g.push(...dimensions('d', 'N_p', dr));
      const phiRad = phi * RAD;
      const tphi = Math.tan(phiRad) / gPhi;
      // Glissement : tan delta (le noyau ne rend pas tan delta).
      const tanDelta = g2 ? ((rugueuse ? 1 : 2 / 3) * Math.tan(phiRad)) / gPhi : (rugueuse ? Math.tan(phiRad) : Math.tan((2 * phiRad) / 3)) / gPhi;
      const fDelta = g2 ? (rugueuse ? 'TAN(RADIANS(phi))/gPhi' : '(2/3)*TAN(RADIANS(phi))/gPhi') : rugueuse ? 'TAN(RADIANS(phi))/gPhi' : 'TAN(2*RADIANS(phi)/3)/gPhi';
      const gl: LigneCalculXlsx[] = [
        ligne('Tangente de l’angle de frottement base-sol', 'tan δ', 'tan_delta', fDelta, tanDelta, '-', g2 ? '5.6.4' : '6.5.3', 4),
        ligne('Résistance au glissement', 'R_h,d', 'R_h_d', 'N_p*tan_delta/gRh', dr.glissement.R_d, kN, clGlissement, 1),
      ];
      resistanceGlissement = 'R_h_d';
      valeurGlissement = dr.glissement.R_d;
      if (!dr.horsBase) {
        const f = dr.facteurs;
        const sphi = tphi / Math.sqrt(1 + tphi * tphi);
        const cCalc = d.sol.c / gC;
        const rr = dr.Lp === null ? 0 : dr.Bp / dr.Lp;
        g.push(
          ligne('Tangente de φ′ de calcul', 'tan φ′_d', 'tphi', 'TAN(RADIANS(phi))/gPhi', tphi, '-', undefined, 4),
          ligne('Sinus de φ′ de calcul', 'sin φ′_d', 'sphi', 'tphi/SQRT(1+POWER(tphi,2))', sphi, '-', undefined, 4),
          ligne('Cohésion de calcul', 'c′_d', 'c_calc', 'v_c/gC', cCalc, 'kPa', undefined, 2),
          ligne('Facteur de portance N_q', 'N_q', 'N_q', 'EXP(PI()*tphi)*(1+sphi)/(1-sphi)', f.Nq, '-', clPortance, 3),
          ligne('Facteur de portance N_c', 'N_c', 'N_c', '(N_q-1)/tphi', f.Nc, '-', clPortance, 3),
          ligne('Facteur de portance N_γ', 'N_γ', 'N_g', g2 ? '2*(N_q+1)*tphi' : '2*(N_q-1)*tphi', f.Ngamma, '-', clPortance, 3),
          ligne('Rapport B′/L′', 'B′/L′', 'ratio_d', filante ? '0' : 'B_p_d/L_p_d', rr, '-', undefined, 3),
          ligne('Facteur de forme s_q', 's_q', 's_q', '1+ratio_d*sphi', f.sq, '-', clPortance, 3),
          ligne('Facteur de forme s_c', 's_c', 's_c', '(s_q*N_q-1)/(N_q-1)', f.sc, '-', clPortance, 3),
          ligne('Facteur de forme s_γ', 's_γ', 's_g', '1-0.3*ratio_d', f.sgamma, '-', clPortance, 3)
        );
        if (filante) {
          g.push(ligne('Exposant d’inclinaison m', 'm', 'm_i', '2', f.m, '-', clPortance, 3));
        } else {
          const permute = dimensionsEfficaces(Bcalc, L, dr.eB, dr.eL).permute;
          const theta = angleChargeT(TB, TL, permute);
          const mB = (2 + rr) / (1 + rr);
          const mL = (2 + 1 / rr) / (1 + 1 / rr);
          g.push(
            ligne('Exposant m_B', 'm_B', 'm_B', '(2+ratio_d)/(1+ratio_d)', mB, '-', clPortance, 3),
            ligne('Exposant m_L', 'm_L', 'm_L', '(2*ratio_d+1)/(ratio_d+1)', mL, '-', clPortance, 3),
            ligne(
              'Carré du cosinus de l’angle θ',
              'cos²θ',
              'cos2_theta',
              `IF(T_d=0,0,IF(L-2*eL_d<${Bc}-2*eB_d,POWER(T_B,2),POWER(T_L,2))/POWER(T_d,2))`,
              Math.cos(theta) ** 2,
              '-',
              clPortance,
              4
            ),
            ligne('Exposant d’inclinaison m', 'm', 'm_i', 'm_L*cos2_theta+m_B*(1-cos2_theta)', f.m, '-', clPortance, 3)
          );
        }
        const aire = dr.A;
        const baseInc = g2 ? Math.max(0, 1 - cas.T_d / dr.N) : Math.max(0, 1 - cas.T_d / (dr.N + (aire * cCalc) / tphi));
        g.push(
          ligne('Aire efficace', 'A′', 'A_d', filante ? 'B_p_d' : 'B_p_d*L_p_d', aire, 'm²', undefined, 3),
          ligne('Base des facteurs d’inclinaison', '', 'base_i', g2 ? 'MAX(0,1-T_d/N_p)' : 'MAX(0,1-T_d/(N_p+A_d*c_calc/tphi))', baseInc, '-', clPortance, 4),
          ligne('Facteur d’inclinaison i_q', 'i_q', 'i_q', 'POWER(base_i,m_i)', f.iq, '-', clPortance, 4),
          ligne('Facteur d’inclinaison i_γ', 'i_γ', 'i_g', 'POWER(base_i,m_i+1)', f.igamma, '-', clPortance, 4),
          ligne('Facteur d’inclinaison i_c', 'i_c', 'i_c', 'MAX(0,i_q-(1-i_q)/(N_c*tphi))', f.ic, '-', clPortance, 4)
        );
        let facteurC = 's_c*i_c';
        let facteurQ = 's_q*i_q';
        if (profondeur) {
          const rapport = d.D / dr.Bp;
          g.push(
            rapport <= 1
              ? ligne('Rapport de profondeur', 'x', 'x_d', 'D/B_p_d', rapport, '-', clPortance, 4)
              : ligne('Arc tangente du rapport de profondeur', 'x', 'x_d', undefined, Math.atan(rapport), '-', clPortance, 4),
            ligne('Facteur de profondeur d_q', 'd_q', 'd_q', '1+2*tphi*POWER(1-sphi,2)*x_d', f.dq, '-', clPortance, 4),
            ligne('Facteur de profondeur d_c', 'd_c', 'd_c', 'd_q-(1-d_q)/(N_c*tphi)', f.dc, '-', clPortance, 4)
          );
          facteurC += '*d_c';
          facteurQ += '*d_q';
        }
        g.push(
          ligne(
            'Résistance du terrain',
            'q_u',
            'q_u_d',
            `c_calc*N_c*${facteurC}+q_eff*N_q*${facteurQ}+0.5*gamma_eff*B_p_d*N_g*s_g*i_g`,
            f.q_u,
            'kPa',
            clPortance,
            1
          ),
          ligne('Résistance de portance', 'R_v,d', 'R_v_d', `q_u_d*A_d/gRv`, dr.R_d, kN, clPortance, 1)
        );
        resistancePortance = 'R_v_d';
        valeurPortance = dr.R_d;
      }
      calcul.push({ titre: 'Portance drainée', lignes: g });
      calcul.push({ titre: 'Glissement drainé', lignes: gl });
    } else {
      calcul.push({ titre: 'Portance drainée', lignes: g });
    }
    verifications.push({ nom: 'Portance drainée', sollicitation: 'N_p', resistance: resistancePortance, unite: kN, valeurSollicitation: dr.N, valeurResistance: valeurPortance, decimales: 1, clause: clPortance });
    verifications.push({ nom: 'Glissement drainé', sollicitation: 'T_d', resistance: resistanceGlissement, unite: kN, valeurSollicitation: cas.T_d, valeurResistance: valeurGlissement, decimales: 1, clause: clGlissement });
  }

  // --- Portance et glissement non drainés ------------------------------------
  if (cu !== null && cas.nonDrainee !== null) {
    const nd: CasNonDraine = cas.nonDrainee;
    let resistancePortance = '0';
    let valeurPortance = 0;
    let resistanceGlissement = '0';
    let valeurGlissement = nd.glissement.R_d;
    if (cas.N_d > 0) {
      const g: LigneCalculXlsx[] = dimensions('u', 'N_d', nd);
      if (!nd.horsBase) {
        const f = nd.facteurs;
        const cud = cu / gCu;
        const rr = nd.Lp === null ? 0 : nd.Bp / nd.Lp;
        g.push(
          ligne('Résistance non drainée de calcul', 'c_u,d', 'cu_calc', 'cu/gCu', cud, 'kPa', undefined, 2),
          ligne('Rapport B′/L′', 'B′/L′', 'ratio_u', filante ? '0' : 'B_p_u/L_p_u', rr, '-', undefined, 3),
          ligne('Facteur de forme s_c', 's_c', 's_c_u', '1+0.2*ratio_u', f.sc, '-', clPortance, 3),
          ligne('Aire efficace', 'A′', 'A_u', filante ? 'B_p_u' : 'B_p_u*L_p_u', nd.A, 'm²', undefined, 3),
          ligne('Facteur d’inclinaison i_c', 'i_c', 'i_c_u', '0.5*(1+SQRT(MAX(0,1-T_d/(A_u*cu_calc))))', f.ic, '-', clPortance, 4)
        );
        let facteurC = 's_c_u*i_c_u';
        if (profondeur) {
          g.push(ligne('Facteur de profondeur d_c', 'd_c', 'd_c_u', undefined, f.dc, '-', clPortance, 4));
          facteurC += '*d_c_u';
        }
        g.push(
          ligne('Résistance du terrain', 'q_u', 'q_u_u', `(PI()+2)*cu_calc*${facteurC}+q_tot`, f.q_u, 'kPa', clPortance, 1),
          ligne('Résistance de portance', 'R_v,d', 'R_v_u', 'q_u_u*A_u/gRv', nd.R_d, kN, clPortance, 1)
        );
        resistancePortance = 'R_v_u';
        valeurPortance = nd.R_d;
        const gl: LigneCalculXlsx[] = [];
        const k = g2 && !rugueuse ? '(2/3)*' : '';
        let formule = `A_u*${k}cu_calc/gRh`;
        if (d.sol.eauInterface) {
          if (g2) gl.push(ligne('Charge verticale représentative', 'N_rep', 'N_rep', 'V_G+G_0', a.V_G + G0, kN, undefined, 1));
          formule = `MIN(${formule},0.4*${g2 ? 'N_rep' : 'N_d'})`;
        }
        gl.push(ligne('Résistance au glissement', 'R_h,d', 'R_h_u', formule, nd.glissement.R_d, kN, clGlissement, 1));
        resistanceGlissement = 'R_h_u';
        valeurGlissement = nd.glissement.R_d;
        calcul.push({ titre: 'Portance non drainée', lignes: g });
        calcul.push({ titre: 'Glissement non drainé', lignes: gl });
      } else {
        calcul.push({ titre: 'Portance non drainée', lignes: g });
      }
    }
    verifications.push({ nom: 'Portance non drainée', sollicitation: 'N_d', resistance: resistancePortance, unite: kN, valeurSollicitation: cas.N_d, valeurResistance: valeurPortance, decimales: 1, clause: clPortance });
    verifications.push({ nom: 'Glissement non drainé', sollicitation: 'T_d', resistance: resistanceGlissement, unite: kN, valeurSollicitation: cas.T_d, valeurResistance: valeurGlissement, decimales: 1, clause: clGlissement });
  }

  // --- Excentricité -----------------------------------------------------------
  if (r.els === null) {
    // 1re generation : e_B <= B/3 (la resultante reste dans le tiers central).
    const dr = cas.drainee !== null && cas.drainee.N > 0 ? cas.drainee : null;
    const nd = cas.nonDrainee !== null && cas.N_d > 0 ? cas.nonDrainee : null;
    const c = dr ?? nd;
    if (c !== null) {
      verifications.push({ nom: 'Excentricité', sollicitation: dr !== null ? 'eB_d' : 'eB_u', resistance: 'B/3', unite: 'm', valeurSollicitation: c.eB, valeurResistance: d.B / 3, decimales: 3, clause: '§6.5.4' });
    }
  } else {
    // 2e generation : tableau 5.3, sous charges permanentes puis sous charges totales.
    const Us = base.u * A0;
    const Nperm = a.V_G + G0 - Us;
    const Ntot = Nperm + a.V_Q;
    const els: LigneCalculXlsx[] = [
      ligne('Résultante de la pression interstitielle nominale', 'U', 'U_s', 'u_base*A_nom', Us, kN, undefined, 1),
      ligne('Effort vertical permanent', 'N_perm', 'N_perm', 'V_G+G_0-U_s', Nperm, kN, undefined, 1),
      ligne('Effort vertical total', 'N_tot', 'N_tot', 'N_perm+V_Q', Ntot, kN, undefined, 1),
    ];
    const ratio = (M: number, N: number): number => Math.abs(M) / N;
    if (r.els.permanentes.valeur !== Infinity && Nperm > 0) {
      els.push(ligne('Excentricité permanente selon B', 'e_B', 'e_Bp', 'ABS(M_BG)/N_perm', ratio(a.M_BG, Nperm), 'm', undefined, 3));
      if (!filante) els.push(ligne('Excentricité permanente selon L', 'e_L', 'e_Lp', 'ABS(M_LG)/N_perm', ratio(a.M_LG, Nperm), 'm', undefined, 3));
      els.push(ligne('Indicateur d’excentricité permanent', '', 'v_perm', filante ? 'e_Bp/B' : 'e_Bp/B+e_Lp/L', r.els.permanentes.valeur, '-', '5.6.3', 4));
      verifications.push({ nom: 'Excentricité, actions permanentes', sollicitation: 'v_perm', resistance: '1/6', unite: '-', valeurSollicitation: r.els.permanentes.valeur, valeurResistance: r.els.permanentes.limite, decimales: 4, clause: '§5.6.3, tableau 5.3' });
    }
    if (r.els.totales.valeur !== Infinity && Ntot > 0) {
      els.push(ligne('Excentricité totale selon B', 'e_B', 'e_Bt', 'ABS(M_BG+M_BQ)/N_tot', ratio(a.M_BG + a.M_BQ, Ntot), 'm', undefined, 3));
      if (!filante) els.push(ligne('Excentricité totale selon L', 'e_L', 'e_Lt', 'ABS(M_LG+M_LQ)/N_tot', ratio(a.M_LG + a.M_LQ, Ntot), 'm', undefined, 3));
      els.push(
        ligne('Indicateur d’excentricité total', '', 'v_tot', filante ? 'e_Bt/B' : 'POWER(e_Bt/B,2)+POWER(e_Lt/L,2)', r.els.totales.valeur, '-', '5.6.3', 4)
      );
      verifications.push({ nom: 'Excentricité, actions totales', sollicitation: 'v_tot', resistance: filante ? '1/3' : '1/9', unite: '-', valeurSollicitation: r.els.totales.valeur, valeurResistance: r.els.totales.limite, decimales: 4, clause: '§5.6.3, tableau 5.3' });
    }
    calcul.push({ titre: 'Excentricité à l’état limite de service', lignes: els });
  }

  return { cartouche, donnees, calcul, verifications };
}
