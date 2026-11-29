import {GridFilter} from '../models/data-grid.model';

/** Valeur d'un filtre métier : absente (null/undefined) ou vide ('') = non transmise. */
export type FilterValue = string | number | null | undefined;

/**
 * Construit les paramètres de requête d'une liste paginée : `page`, `size`, les filtres
 * définis et non vides (valeurs converties en chaîne), puis `sort` s'il est renseigné.
 * @param query critères de grille (pagination et tri).
 * @param extraFilters filtres métier, clé = nom du paramètre HTTP.
 */
export function buildListParams(
  query: GridFilter,
  extraFilters: Readonly<Record<string, FilterValue>> = {}
): Record<string, string> {
  const params: Record<string, string> = {
    page: String(query.page),
    size: String(query.size)
  };
  for (const [key, value] of Object.entries(extraFilters)) {
    if (value !== null && value !== undefined && value !== '') {
      params[key] = String(value);
    }
  }
  if (query.sort) {
    params['sort'] = query.sort;
  }
  return params;
}