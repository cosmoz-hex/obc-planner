import {Injectable} from '@angular/core';
import {ArchetypeFilter, RefArchetype, RefArchetypeRequest} from '../models/archetype.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API archétypes (routée vers le backend via proxy en dev, context-path /api). */
const REF_ARCHETYPES_URL = '/api/ref-archetypes';

/**
 * Service HTTP du domaine « archétypes de référence ».
 * Liste réactive et CRUD hérités de {@link CrudService}.
 */
@Injectable({providedIn: 'root'})
export class ArchetypeService extends CrudService<RefArchetype, RefArchetypeRequest, ArchetypeFilter> {

  constructor() {
    super(REF_ARCHETYPES_URL);
  }

  protected toFilterParams(q: ArchetypeFilter): Record<string, FilterValue> {
    return {
      archetype: q.archetype,
      strengthSpeed: q.strengthSpeed,
      technique: q.technique,
      endurance: q.endurance
    };
  }
}
