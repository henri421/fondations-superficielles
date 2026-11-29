/**
 * Charges recues d'autres feuilles du projet (fiche V0, T8) : une semelle sous un poteau.
 *
 * L'outil saisit V par action, en deux colonnes G et Q, et forme lui-meme ses combinaisons
 * (EN 1990 et EN 1997). Les charges recues y sont rangees ainsi :
 * - G : les actions permanentes (G et P) ;
 * - Q : la SOMME des actions variables (Q de toutes categories, neige, vent, temperature),
 *   chacune a sa valeur caracteristique. L'outil n'ayant qu'une action variable, c'est le parti
 *   sur : aucune reduction par psi_0 n'est faite sur les variables d'accompagnement.
 * Une action accidentelle recue n'est pas reprise, et la phrase de provenance le dit.
 */
import { ACTIONS, langueCourante, type ParAction } from 'aedificium-ui';

/** Cle du groupe de charges verticales recu en tete de la semelle. */
export const GROUPE_V = 'V';

/** V_G et V_Q (kN) depuis les charges par action, et la liste des actions non reprises. */
export function vDepuisActions(v: ParAction): { VG: number; VQ: number; ignorees: string[] } {
  let VG = 0;
  let VQ = 0;
  const ignorees: string[] = [];
  for (const a of ACTIONS) {
    const x = v[a.cle];
    if (x === undefined || x === 0) continue;
    if (a.nature === 'permanente') VG += x;
    else if (a.nature === 'variable') VQ += x;
    else ignorees.push(a.cle);
  }
  return { VG, VQ, ignorees };
}

const nombre = (x: number): string => x.toLocaleString(langueCourante() === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 });

/** Phrase affichee sous le tableau des actions quand V vient d'un lien. */
export function phraseDuLien(v: ParAction, provenance: string[]): string {
  const { VG, VQ, ignorees } = vDepuisActions(v);
  const variables = Object.keys(v).filter((k) => ACTIONS.find((a) => a.cle === k)?.nature === 'variable');
  if (langueCourante() === 'en') {
    return `V_G = ${nombre(VG)} kN, V_Q = ${nombre(VQ)} kN${variables.length > 1 ? ` (sum of ${variables.join(', ')}, no psi_0 reduction: on the safe side)` : ''}, from: ${provenance.join(' + ')}.${ignorees.length ? ` Accidental action not taken: ${ignorees.join(', ')}.` : ''}`;
  }
  return `V_G = ${nombre(VG)} kN, V_Q = ${nombre(VQ)} kN${variables.length > 1 ? ` (somme de ${variables.join(', ')}, sans réduction par psi_0 : côté sûr)` : ''}, reçu de : ${provenance.join(' + ')}.${ignorees.length ? ` Action accidentelle non reprise : ${ignorees.join(', ')}.` : ''}`;
}
