import {Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {RefTimeline, RefTimelineRequest, RefTimelineUpdateRequest, TimelineFilter} from '../models/timeline.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API rythmes (routée vers le backend via proxy en dev, context-path /api). */
const REF_TIMELINES_URL = '/api/ref-timelines';

/**
 * Service HTTP du domaine « rythmes de référence » (timelines).
 * Liste réactive, lecture, création et suppression héritées de {@link CrudService}.
 * La modification n'envoie que la séquence : utiliser {@link updateWeekTypes}
 * (l'archétype et le nombre de semaines sont immuables).
 */
@Injectable({providedIn: 'root'})
export class TimelineService extends CrudService<RefTimeline, RefTimelineRequest, TimelineFilter> {

  constructor() {
    super(REF_TIMELINES_URL);
  }

  /** Modifie la séquence des types de semaine d'un rythme existant. */
  updateWeekTypes(id: number, request: RefTimelineUpdateRequest): Promise<RefTimeline> {
    return firstValueFrom(this.http.put<RefTimeline>(`${this.baseUrl}/${id}`, request));
  }

  protected toFilterParams(q: TimelineFilter): Record<string, FilterValue> {
    return {
      archetype: q.archetype,
      weeks: q.weeks
    };
  }
}
