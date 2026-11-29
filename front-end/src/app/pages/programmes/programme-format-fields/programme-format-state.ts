import {computed, linkedSignal, Signal, signal, WritableSignal} from '@angular/core';
import {form, min, required} from '@angular/forms/signals';
import {ProgrammeUpdateRequest} from '../../../models/programme.model';
import {defaultSquatPullGoals} from './programme-goals.util';

/** Modèle du format (listes en chaînes : `wa-select` compare ses valeurs en string ; `''` = non renseigné). */
export interface FormatFormModel {
  weeks: string;
  frequency: string;
  duration: string;
  startDate: string;
  snatchGoal: number | null;
  cjGoal: number | null;
}

/** Modèle des objectifs squat / tirage (préremplis depuis l'arraché et l'épaulé-jeté, modifiables). */
export interface GoalsFormModel {
  frontSquatGoal: number | null;
  backSquatGoal: number | null;
  snatchPullGoal: number | null;
  cjPullGoal: number | null;
}

/** Valeurs d'initialisation de l'état (même forme que le détail d'un programme). */
export type ProgrammeFormatValue = ProgrammeUpdateRequest;

/** Champs de format et objectifs de l'étape « Format » (création) ou de la modale « Modifier ». */
export interface ProgrammeFormatState {
  readonly formatModel: WritableSignal<FormatFormModel>;
  readonly goalsModel: WritableSignal<GoalsFormModel>;
  readonly formatForm: ReturnType<typeof createFormatForm>;
  readonly goalsForm: ReturnType<typeof createGoalsForm>;
  /** Date de fin calculée : `startDate + weeks*7 - 1 jour`. */
  readonly endDate: Signal<string>;
  readonly valid: Signal<boolean>;
  /** Valeurs à envoyer (à n'appeler que si `valid()`). */
  toValue(): ProgrammeUpdateRequest;
  /** Réinitialise : `null` = formulaire vide ; sinon valeurs fournies, objectifs squat/tirage tels quels (sans recalcul). */
  reset(value: ProgrammeFormatValue | null): void;
  /** Marque tous les champs comme touchés (affichage des erreurs). */
  markAllAsTouched(): void;
}

function emptyFormat(): FormatFormModel {
  return {weeks: '', frequency: '', duration: '', startDate: '', snatchGoal: null, cjGoal: null};
}

function emptyGoals(): GoalsFormModel {
  return {frontSquatGoal: null, backSquatGoal: null, snatchPullGoal: null, cjPullGoal: null};
}

function createFormatForm(model: WritableSignal<FormatFormModel>) {
  return form(model, (path) => {
    required(path.weeks, {message: 'programmes.create.errors.weeks'});
    required(path.frequency, {message: 'programmes.create.errors.frequency'});
    required(path.startDate, {message: 'programmes.create.errors.startDate'});
    required(path.snatchGoal, {message: 'programmes.create.errors.snatchGoal'});
    min(path.snatchGoal, 1, {message: 'programmes.create.errors.snatchGoalMin'});
    required(path.cjGoal, {message: 'programmes.create.errors.cjGoal'});
    min(path.cjGoal, 1, {message: 'programmes.create.errors.cjGoalMin'});
  });
}

function createGoalsForm(model: WritableSignal<GoalsFormModel>) {
  return form(model, (path) => {
    required(path.frontSquatGoal, {message: 'programmes.create.errors.frontSquatGoal'});
    min(path.frontSquatGoal, 1, {message: 'programmes.create.errors.frontSquatGoalMin'});
    required(path.backSquatGoal, {message: 'programmes.create.errors.backSquatGoal'});
    min(path.backSquatGoal, 1, {message: 'programmes.create.errors.backSquatGoalMin'});
    required(path.snatchPullGoal, {message: 'programmes.create.errors.snatchPullGoal'});
    min(path.snatchPullGoal, 1, {message: 'programmes.create.errors.snatchPullGoalMin'});
    required(path.cjPullGoal, {message: 'programmes.create.errors.cjPullGoal'});
    min(path.cjPullGoal, 1, {message: 'programmes.create.errors.cjPullGoalMin'});
  });
}

/** Parse une date ISO `yyyy-MM-dd` en Date locale (évite le décalage UTC). */
function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formate une Date locale en chaîne ISO `yyyy-MM-dd`. */
function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Crée l'état partagé du format et des objectifs. À appeler en contexte d'injection
 * (initialiseur de champ ou constructeur) : `form()` en a besoin.
 *
 * Les objectifs squat / tirage sont un `linkedSignal` : recalculés (écrasant toute saisie
 * manuelle) quand l'arraché ou l'épaulé-jeté change, chacun selon sa seule source.
 * La source est composée de primitifs : semaines / fréquence / date ne déclenchent aucun recalcul.
 * L'état vit hors du composant d'affichage pour survivre au masquage de l'étape.
 */
export function createProgrammeFormatState(): ProgrammeFormatState {
  const formatModel = signal<FormatFormModel>(emptyFormat());
  const snatchGoalValue = computed<number | null>(() => formatModel().snatchGoal);
  const cjGoalValue = computed<number | null>(() => formatModel().cjGoal);

  const goalsModel = linkedSignal<{snatch: number | null; cj: number | null}, GoalsFormModel>({
    source: () => ({snatch: snatchGoalValue(), cj: cjGoalValue()}),
    computation: (src) => defaultSquatPullGoals(src.snatch, src.cj)
  });

  const formatForm = createFormatForm(formatModel);
  const goalsForm = createGoalsForm(goalsModel);

  const endDate = computed<string>(() => {
    const {startDate, weeks} = formatModel();
    if (!startDate || !weeks) {
      return '';
    }
    const start = parseIsoDate(startDate);
    if (!start) {
      return '';
    }
    const end = new Date(start.getTime());
    end.setDate(end.getDate() + Number(weeks) * 7 - 1);
    return formatIsoDate(end);
  });

  const valid = computed(() => !formatForm().invalid() && !goalsForm().invalid());

  return {
    formatModel,
    goalsModel,
    formatForm,
    goalsForm,
    endDate,
    valid,
    toValue: () => {
      const f = formatModel();
      const g = goalsModel();
      return {
        weeks: Number(f.weeks),
        frequency: Number(f.frequency),
        duration: f.duration ? Number(f.duration) : null,
        startDate: f.startDate,
        snatchGoal: Number(f.snatchGoal),
        cjGoal: Number(f.cjGoal),
        frontSquatGoal: Number(g.frontSquatGoal),
        backSquatGoal: Number(g.backSquatGoal),
        snatchPullGoal: Number(g.snatchPullGoal),
        cjPullGoal: Number(g.cjPullGoal)
      };
    },
    reset: (value) => {
      if (!value) {
        formatModel.set(emptyFormat());
        goalsModel.set(emptyGoals());
        return;
      }
      // Ordre impératif : le format d'abord (sa source fait recalculer le linkedSignal),
      // puis les objectifs en base, qui doivent rester la valeur lue (aucun recalcul à l'ouverture).
      formatModel.set({
        weeks: String(value.weeks),
        frequency: String(value.frequency),
        duration: value.duration != null ? String(value.duration) : '',
        startDate: value.startDate,
        snatchGoal: value.snatchGoal,
        cjGoal: value.cjGoal
      });
      goalsModel.set({
        frontSquatGoal: value.frontSquatGoal,
        backSquatGoal: value.backSquatGoal,
        snatchPullGoal: value.snatchPullGoal,
        cjPullGoal: value.cjPullGoal
      });
    },
    markAllAsTouched: () => {
      formatForm().markAsTouched();
      goalsForm().markAsTouched();
    }
  };
}
