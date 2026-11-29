import {Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {Archetype, ProtocoleFilter, RefExercice, RefExerciceRequest} from '../models/protocole.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API protocoles / exercices de référence (context-path /api). */
const REF_EXERCICES_URL = '/api/ref-exercices';

/**
 * Service HTTP du domaine « protocoles » (exercices de référence et leurs séries).
 * Liste réactive et CRUD hérités de {@link CrudService}.
 */
@Injectable({providedIn: 'root'})
export class ProtocoleService extends CrudService<RefExercice, RefExerciceRequest, ProtocoleFilter> {

  constructor() {
    super(REF_EXERCICES_URL);
  }

  protected toFilterParams(q: ProtocoleFilter): Record<string, FilterValue> {
    return {
      exerciceType: q.exerciceType,
      weekType: q.weekType,
      goal: q.goal,
      archetype: q.archetype
    };
  }

  /**
   * Supprime les séries d'un archétype donné pour un exercice de référence.
   * Côté backend, si l'exercice n'a plus aucune série, il est supprimé.
   */
  deleteArchetypeSets(refExerciceId: number, archetype: Archetype): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.baseUrl}/${refExerciceId}/sets`, {params: {archetype}})
    );
  }
}
