import {Archetype} from './archetype.model';

/** Types de semaine alignés sur l'enum backend ProgrammeWeekType. */
export type WeekType = 'F' | 'T' | 'S' | 'A' | 'D' | 'PC';

export const WEEK_TYPES: readonly WeekType[] = ['F', 'T', 'S', 'A', 'D', 'PC'];

/** Nombres de semaines autorisés pour un rythme. */
export const TIMELINE_WEEKS = [8, 12, 16] as const;

/** Rythme de référence tel que renvoyé par l'API (RefTimelineResponse). */
export interface RefTimeline {
  readonly refTimelineId: number;
  readonly archetype: Archetype;
  readonly weeks: number;
  /** Un type par numéro de semaine (index 0 = semaine 1). */
  readonly weekTypes: readonly WeekType[];
}

/** Payload de création (RefTimelineRequest). */
export interface RefTimelineRequest {
  archetype: Archetype;
  weeks: number;
  weekTypes: WeekType[];
}

/** Payload de modification (RefTimelineUpdateRequest) : séquence uniquement. */
export interface RefTimelineUpdateRequest {
  weekTypes: WeekType[];
}

/** Critères de recherche métier des rythmes (hors pagination/tri). */
export interface TimelineFilter {
  archetype: Archetype | null;
  weeks: number | null;
}
