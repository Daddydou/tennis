import { unstable_cache } from 'next/cache';
import { detailEvenementFantasy, listerEvenementsFantasy } from '@/externe/gameTrackerFantasyClient';

/**
 * COPIE LOCALE des réponses Fantasy de Game Tracker, à la demande de leur
 * admin : au plus UN appel par route toutes les 15 minutes, quels que soient
 * le nombre de clics et d'écrans. Cache de données de Next : aucune table.
 * Une erreur n'est jamais gardée (la fonction lève, rien n'est écrit).
 */
export const DUREE_COPIE_MS = 15 * 60_000;

/**
 * La tranche de 15 minutes fait partie de la clé : passé ce délai, on relit
 * vraiment. Avec `revalidate` seul, Next rendrait d'abord la copie périmée
 * (de la veille, par exemple) et ne relirait qu'en arrière-plan.
 */
const tranche = () => Math.floor(Date.now() / DUREE_COPIE_MS);
const options = { revalidate: DUREE_COPIE_MS / 1000 };

const evenements = unstable_cache(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- la tranche ne sert que de clé
  async (_tranche: number) => ({ luA: new Date().toISOString(), evenements: await listerEvenementsFantasy() }),
  ['gt-fantasy-evenements'],
  options,
);
const detail = unstable_cache(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- idem
  async (id: string, _tranche: number) => ({ luA: new Date().toISOString(), detail: await detailEvenementFantasy(id) }),
  ['gt-fantasy-detail'],
  options,
);

export const evenementsEnCopie = () => evenements(tranche());
export const detailEnCopie = (id: string) => detail(id, tranche());
