const CATEGORY_COLOR_MAP: Record<string, string> = {
  Rapports: 'blue',
  Contrats: 'orange',
  Factures: 'blue',
  Présentations: 'orange',
  Financier: 'green',
  Relevé: 'blue',
  Assurance: 'orange',
  "Pièce d'identité": 'green',
  Crédit: 'purple',
  Facture: 'red',
  Contrat: 'cyan',
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLOR_MAP[category] ?? 'default';
}
