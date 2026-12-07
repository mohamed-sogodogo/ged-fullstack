/** Catégories proposées, avec leur identifiant dans la base du serveur. */
const CATEGORY_IDS: Record<string, number> = {
  Relevé: 1,
  Assurance: 2,
  "Pièce d'identité": 3,
  Crédit: 4,
  Facture: 5,
  Contrat: 6,
};

export const DOCUMENT_CATEGORIES = Object.keys(CATEGORY_IDS);

export function getCategoryId(category: string): number | undefined {
  return CATEGORY_IDS[category];
}
