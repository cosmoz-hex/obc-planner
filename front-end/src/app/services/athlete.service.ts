import {Injectable} from '@angular/core';
import {Athlete, AthleteFilter, AthleteRequest} from '../models/athlete.model';
import {CrudService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API athlètes (routée vers le backend via proxy en dev, context-path /api). */
const ATHLETES_URL = '/api/athletes';

/**
 * Service HTTP du domaine « athlètes ».
 * Liste réactive et CRUD hérités de {@link CrudService}.
 */
@Injectable({providedIn: 'root'})
export class AthleteService extends CrudService<Athlete, AthleteRequest, AthleteFilter> {

  constructor() {
    super(ATHLETES_URL);
  }

  protected toFilterParams(q: AthleteFilter): Record<string, FilterValue> {
    return {sexe: q.sexe, ageCategorie: q.ageCategorie};
  }
}
