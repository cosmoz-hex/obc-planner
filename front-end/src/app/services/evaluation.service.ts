import {Injectable} from '@angular/core';
import {Evaluation} from '../models/evaluation.model';
import {EvaluationDetail} from '../models/evaluation-detail.model';
import {EvaluationRequest} from '../models/evaluation-request.model';
import {GridFilter} from '../models/data-grid.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API évaluations (context-path /api). */
const EVALUATIONS_URL = '/api/evaluations';

/** Identifiant renvoyé à la création d'une évaluation (EvaluationCreatedResponse). */
interface EvaluationCreatedResponse {
  evaluationId: number;
}

/**
 * Service HTTP du domaine « évaluations ».
 * Liste réactive (pagination + tri seuls) et CRUD hérités de {@link CrudService} ;
 * la lecture renvoie le détail complet, la création l'identifiant, la modification rien.
 */
@Injectable({providedIn: 'root'})
export class EvaluationService extends CrudService<
  Evaluation,
  EvaluationRequest,
  GridFilter,
  EvaluationDetail,
  EvaluationCreatedResponse,
  void
> {

  constructor() {
    super(EVALUATIONS_URL);
  }

  /** Aucun filtre métier : seuls pagination et tri s'appliquent. */
  protected toFilterParams(): Record<string, FilterValue> {
    return {};
  }
}
