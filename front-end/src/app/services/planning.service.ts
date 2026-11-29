import {Injectable} from '@angular/core';
import {PlanningFilter, RefPlanning, RefPlanningRequest} from '../models/planning.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API planning de référence (context-path /api). */
const REF_PLANNINGS_URL = '/api/ref-plannings';

/**
 * Service HTTP du domaine « planning de référence » (ref_plannings).
 * Liste réactive et CRUD hérités de {@link CrudService}.
 */
@Injectable({providedIn: 'root'})
export class PlanningService extends CrudService<RefPlanning, RefPlanningRequest, PlanningFilter> {

  constructor() {
    super(REF_PLANNINGS_URL);
  }

  protected toFilterParams(q: PlanningFilter): Record<string, FilterValue> {
    return {weeksNumbers: q.weeksNumbers, trainingOrder: q.trainingOrder};
  }
}
