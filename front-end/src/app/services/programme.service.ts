import {Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {
  ProgrammeCellUpdateRequest,
  ProgrammeCreateRequest,
  ProgrammeDetail,
  ProgrammeFilter,
  ProgrammeRow,
  ProgrammeUpdateRequest
} from '../models/programme.model';
import {ListService} from './crud.service';
import {FilterValue} from './http-params.util';

/** Base de l'API programmes (routée vers le backend via proxy en dev, context-path /api). */
const PROGRAMMES_URL = '/api/programmes';

/**
 * Service HTTP du domaine « programmes d'entraînement ».
 * Liste réactive héritée de {@link ListService} ; les opérations propres (détail,
 * actualisation, cellule, suppression) restent spécifiques à ce domaine.
 */
@Injectable({providedIn: 'root'})
export class ProgrammeService extends ListService<ProgrammeRow, ProgrammeFilter> {

  constructor() {
    super(PROGRAMMES_URL);
  }

  protected toFilterParams(q: ProgrammeFilter): Record<string, FilterValue> {
    return {athleteId: q.athleteId};
  }

  /** Récupère le détail complet d'un programme par son identifiant. */
  getDetail(id: number): Promise<ProgrammeDetail> {
    return firstValueFrom(this.http.get<ProgrammeDetail>(`${this.baseUrl}/${id}`));
  }

  /** Régénère le contenu d'un programme avec ses paramètres d'origine (même identifiant). */
  refresh(id: number): Promise<ProgrammeRow> {
    return firstValueFrom(this.http.post<ProgrammeRow>(`${this.baseUrl}/${id}/refresh`, null));
  }

  /** Crée un programme à partir d'une évaluation. */
  create(request: ProgrammeCreateRequest): Promise<ProgrammeRow> {
    return firstValueFrom(this.http.post<ProgrammeRow>(this.baseUrl, request));
  }

  /** Modifie le format et les objectifs d'un programme puis le régénère (contenu manuel perdu). */
  updateFormat(id: number, request: ProgrammeUpdateRequest): Promise<ProgrammeRow> {
    return firstValueFrom(this.http.put<ProgrammeRow>(`${this.baseUrl}/${id}/format`, request));
  }

  /** Met à jour une cellule (séance) d'un programme et renvoie le détail à jour. */
  updateCell(id: number, request: ProgrammeCellUpdateRequest): Promise<ProgrammeDetail> {
    return firstValueFrom(this.http.put<ProgrammeDetail>(`${this.baseUrl}/${id}/cell`, request));
  }

  /** Supprime un programme. */
  remove(id: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.baseUrl}/${id}`));
  }
}
