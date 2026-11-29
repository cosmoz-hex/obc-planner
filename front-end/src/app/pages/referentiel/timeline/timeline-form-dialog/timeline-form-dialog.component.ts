import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  input,
  output,
  signal
} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {applyEach, disabled, form, FormField, required} from '@angular/forms/signals';
import {WaSelectControlDirective} from '../../../../directives/wa-forms/wa-select-control.directive';
import {WaFieldErrorDirective} from '../../../../directives/wa-forms/wa-field-error.directive';
import {ARCHETYPES, Archetype} from '../../../../models/archetype.model';
import {
  RefTimeline,
  RefTimelineRequest,
  TIMELINE_WEEKS,
  WEEK_TYPES,
  WeekType
} from '../../../../models/timeline.model';

// Composants WebAwesome utilisés (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/button/button.js';

/** Mode d'affichage de la modale. */
export type TimelineFormMode = 'create' | 'edit';

/**
 * Modèle interne du formulaire. Toutes les valeurs sont des chaînes pour
 * s'interfacer avec les value accessors WebAwesome.
 */
interface TimelineFormModel {
  archetype: string;
  weeks: string;
  weekTypes: string[];
}

/**
 * Modale de gestion d'un rythme de référence (création / modification).
 *
 * Après le choix du nombre de semaines, une liste de type de semaine est affichée
 * par semaine ; elles sont toutes obligatoires. En modification, l'archétype et le
 * nombre de semaines sont figés. La suppression n'est pas gérée ici.
 */
@Component({
  selector: 'app-timeline-form-dialog',
  standalone: true,
  imports: [TranslatePipe, FormField, WaSelectControlDirective, WaFieldErrorDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-form-dialog.component.html'
})
export class TimelineFormDialogComponent {

  readonly open = input<boolean>(false);

  /** Requête de sauvegarde en cours : bouton en chargement, double soumission bloquée. */
  readonly submitting = input<boolean>(false);
  readonly mode = input<TimelineFormMode>('create');
  readonly row = input<RefTimeline | null>(null);

  readonly save = output<RefTimelineRequest>();
  readonly close = output<void>();

  protected readonly archetypes = ARCHETYPES;
  protected readonly weeksOptions = TIMELINE_WEEKS;
  protected readonly weekTypeOptions = WEEK_TYPES;

  /** Source de vérité du formulaire. */
  protected readonly model = signal<TimelineFormModel>(this.emptyModel());

  protected readonly timelineForm = form(this.model, (path) => {
    required(path.archetype, {message: 'timeline.form.errors.archetype'});
    required(path.weeks, {message: 'timeline.form.errors.weeks'});
    applyEach(path.weekTypes, (item) => {
      required(item, {message: 'timeline.form.errors.weekType'});
    });
    // Clé immuable en modification.
    disabled(path.archetype, () => this.mode() === 'edit');
    disabled(path.weeks, () => this.mode() === 'edit');
  });

  protected readonly title = computed(() =>
    this.mode() === 'create' ? 'timeline.form.title.create' : 'timeline.form.title.edit'
  );

  /** Numéros de semaine (1..N) à afficher ; vide tant que le nombre de semaines n'est pas choisi. */
  protected readonly weekNumbers = computed(() =>
    Array.from({length: Number(this.model().weeks) || 0}, (_, i) => i + 1)
  );

  constructor() {
    // Réinitialise le formulaire à chaque (ré)ouverture ou changement de ligne.
    effect(() => {
      this.open();
      const source = this.row();
      this.model.set(source ? this.toModel(source) : this.emptyModel());
    });
  }

  /** Changement du nombre de semaines : les listes sont recréées vides. */
  protected onWeeksChange(event: Event): void {
    const weeks = Number((event.target as HTMLSelectElement).value) || 0;
    this.model.update((m) => ({...m, weekTypes: Array.from({length: weeks}, () => '')}));
  }

  protected onSubmit(): void {
    if (this.timelineForm().invalid() || this.submitting()) {
      this.timelineForm().markAsTouched();
      return;
    }
    const m = this.model();
    this.save.emit({
      archetype: m.archetype as Archetype,
      weeks: Number(m.weeks),
      weekTypes: m.weekTypes as WeekType[]
    });
  }

  protected onClose(): void {
    this.close.emit();
  }

  /**
   * Ferme la modale uniquement si l'événement provient du dialog lui-même
   * (les `<wa-select>` internes émettent aussi `wa-after-hide` en bubbling).
   */
  protected onDialogHide(event: Event): void {
    if (event.target === event.currentTarget) {
      this.onClose();
    }
  }

  private emptyModel(): TimelineFormModel {
    return {archetype: '', weeks: '', weekTypes: []};
  }

  private toModel(row: RefTimeline): TimelineFormModel {
    return {
      archetype: row.archetype,
      weeks: String(row.weeks),
      weekTypes: [...row.weekTypes]
    };
  }
}
