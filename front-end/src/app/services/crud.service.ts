import {inject, Signal} from '@angular/core';
import {HttpClient, httpResource, HttpResourceRef} from '@angular/common/http';
import {firstValueFrom} from 'rxjs';
import {GridFilter, PageResponse} from '../models/data-grid.model';
import {buildListParams, FilterValue} from './http-params.util';

/**
 * Base des services de liste paginée : lecture réactive via {@link httpResource}.
 * Le parent fournit un signal de critères, la ressource se recharge à chaque changement.
 * @typeParam T type d'une ligne de la liste.
 * @typeParam Filter filtre métier (hors pagination et tri).
 */
export abstract class ListService<T, Filter extends object> {

  protected readonly http = inject(HttpClient);

  /** @param baseUrl URL de base de l'API (context-path /api inclus). */
  protected constructor(protected readonly baseUrl: string) {
  }

  /** Projette le filtre métier en paramètres de requête (clé = nom du paramètre HTTP). */
  protected abstract toFilterParams(filter: Filter): Record<string, FilterValue>;

  /**
   * Crée une ressource réactive listant les éléments selon les critères fournis.
   * @param query signal combinant le filtre métier et le filtre de grille (pagination, tri).
   */
  getAll(query: Signal<Filter & GridFilter>): HttpResourceRef<PageResponse<T> | undefined> {
    return httpResource<PageResponse<T>>(() => {
      const q = query();
      return {url: this.baseUrl, params: buildListParams(q, this.toFilterParams(q))};
    });
  }
}

/**
 * Base des services CRUD : liste réactive + lecture, création, modification, suppression
 * impératives (Promises).
 * @typeParam T type d'une ligne de la liste.
 * @typeParam Req corps des requêtes de création et de modification.
 * @typeParam Filter filtre métier de la liste.
 * @typeParam Detail type renvoyé par la lecture unitaire (défaut : T).
 * @typeParam Created type renvoyé par la création (défaut : T).
 * @typeParam Updated type renvoyé par la modification (défaut : T).
 */
export abstract class CrudService<
  T,
  Req,
  Filter extends object,
  Detail = T,
  Created = T,
  Updated = T
> extends ListService<T, Filter> {

  /** Récupère un élément par son identifiant. */
  getById(id: number): Promise<Detail> {
    return firstValueFrom(this.http.get<Detail>(`${this.baseUrl}/${id}`));
  }

  /** Crée un élément. */
  create(request: Req): Promise<Created> {
    return firstValueFrom(this.http.post<Created>(this.baseUrl, request));
  }

  /** Modifie un élément existant. */
  update(id: number, request: Req): Promise<Updated> {
    return firstValueFrom(this.http.put<Updated>(`${this.baseUrl}/${id}`, request));
  }

  /** Supprime un élément. */
  delete(id: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.baseUrl}/${id}`));
  }
}