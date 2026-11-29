import {
	ChangeDetectionStrategy,
	Component,
	computed,
	CUSTOM_ELEMENTS_SCHEMA,
	effect,
	inject,
	signal,
	TemplateRef,
	viewChild
} from '@angular/core';
import {FormField, form} from '@angular/forms/signals';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {DataGridComponent} from '../../components/data-grid/data-grid.component';
import {ColumnDef, GridFilter, SortState} from '../../models/data-grid.model';
import {AthleteFormDialogComponent, AthleteFormMode} from './athlete-form-dialog/athlete-form-dialog.component';
import {ConfirmDialogComponent} from '../../components/confirm-dialog/confirm-dialog.component';
import {WaSelectControlDirective} from '../../directives/wa-forms/wa-select-control.directive';
import {AthleteService} from '../../services/athlete.service';
import {NotificationService} from '../../services/notification.service';
import {LocalizedDatePipe} from '../../pipes/localized-date.pipe';
import {AGE_CATEGORIES, AgeCategorie, Athlete, AthleteFilter, AthleteRequest, Sexe, SEXES} from '../../models/athlete.model';

// Composants WebAwesome utilisés (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/tooltip/tooltip.js';
import '@awesome.me/webawesome/dist/components/badge/badge.js';
import '@awesome.me/webawesome/dist/components/dropdown/dropdown.js';
import '@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js';

@Component({
  selector: 'app-athletes',
  standalone: true,
  imports: [TranslatePipe, FormField, WaSelectControlDirective, DataGridComponent, AthleteFormDialogComponent, ConfirmDialogComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './athletes.component.html',
  host: {class: 'flex flex-1 min-h-0'},
  providers: [LocalizedDatePipe]
})
export class AthletesComponent {

  private readonly athleteService = inject(AthleteService);
  private readonly translate = inject(TranslateService);
  private readonly notifications = inject(NotificationService);
  private readonly localizedDatePipe = inject(LocalizedDatePipe);

  protected readonly sexes = SEXES;
  protected readonly ageCategories = AGE_CATEGORIES;

  /** Identité d'une ligne du grid : l'identifiant de l'athlète. */
  protected readonly rowId = (athlete: Athlete): number => athlete.athleteId;

  /** Traduction impérative (pour aria-label). */
  protected t(key: string): string {
    return this.translate.instant(key);
  }

  // --- Critères de recherche (pilotent la ressource HTTP) ---

  /** Filtre métier (chaînes vides = pas de filtre). */
  private readonly filtersModel = signal<{ sexe: Sexe | ''; ageCategorie: AgeCategorie | '' }>({sexe: '', ageCategorie: ''});
  /** Formulaire de filtres (Signal Forms) — sans validation, source des critères. */
  protected readonly filtersForm = form(this.filtersModel);

  protected readonly page = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly sort = signal<SortState | null>({key: 'lastName', direction: 'asc'});

  /** Filtre métier normalisé (chaînes vides → null). */
  private readonly athleteFilter = computed<AthleteFilter>(() => {
    const {sexe, ageCategorie} = this.filtersModel();
    return {
      sexe: sexe || null,
      ageCategorie: ageCategorie || null
    };
  });

  /** Filtre de grille (pagination + tri). */
  private readonly gridFilter = computed<GridFilter>(() => ({
    page: this.page(),
    size: this.pageSize(),
    sort: this.sort() ? `${this.sort()!.key},${this.sort()!.direction}` : null
  }));

  /** Requête complète : combinaison du filtre métier et du filtre de grille. */
  protected readonly query = computed<AthleteFilter & GridFilter>(() => ({
    ...this.athleteFilter(),
    ...this.gridFilter()
  }));

  /** Ressource réactive : se recharge automatiquement quand `query` change. */
  protected readonly athletesResource = this.athleteService.getAll(this.query);

  protected readonly rows = computed<readonly Athlete[]>(() => this.athletesResource.value()?.content ?? []);
  protected readonly totalElements = computed(() => this.athletesResource.value()?.totalElements ?? 0);
  protected readonly loading = computed(() => this.athletesResource.isLoading());

  // --- Modale de formulaire ---
  protected readonly dialogOpen = signal(false);
  protected readonly dialogMode = signal<AthleteFormMode>('create');
  protected readonly selectedAthlete = signal<Athlete | null>(null);

  // --- Confirmation de suppression ---
  protected readonly confirmOpen = signal(false);
  protected readonly athleteToDelete = signal<Athlete | null>(null);

  // --- Requêtes en cours (boutons de validation en chargement) ---
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);

  // Templates de cellule déclarés dans le HTML de la page.
  private readonly sexeTpl = viewChild<TemplateRef<{ $implicit: Athlete }>>('sexeCell');
  private readonly ageTpl = viewChild<TemplateRef<{ $implicit: Athlete }>>('ageCell');
  private readonly levelTpl = viewChild<TemplateRef<{ $implicit: Athlete }>>('levelCell');
  private readonly actionsTpl = viewChild<TemplateRef<{ $implicit: Athlete }>>('actionsCell');

  /**
   * Définition des colonnes, dérivée des templates de cellule. Retourne `[]` tant
   * que les templates ne sont pas disponibles (premier rendu).
   */
  protected readonly columns = computed<readonly ColumnDef<Athlete>[]>(() => {
    // Recrée les formatters lorsque la langue active change.
    this.localizedDatePipe.currentLocale();
    const sexe = this.sexeTpl();
    const age = this.ageTpl();
    const level = this.levelTpl();
    const actions = this.actionsTpl();
    if (!sexe || !age || !level || !actions) {
      return [];
    }
    return [
      {key: 'lastName', headerLabel: 'athletes.fields.name', sortable: true, hideable: false, formatter: (a) => `${a.firstName} ${a.lastName}`},
      {key: 'sexe', headerLabel: 'athletes.fields.sexe', sortable: true, align: 'center', width: '15%', cellTemplate: sexe},
      {key: 'ageCategorie', headerLabel: 'athletes.fields.ageCategorie', sortable: true, align: 'center', width: '15%', cellTemplate: age},
      {key: 'compLevel', headerLabel: 'athletes.fields.compLevel', sortable: true, align: 'center', width: '15%', cellTemplate: level},
      {
        key: 'lastEvaluationDate',
        headerLabel: 'athletes.fields.lastEvaluation',
        align: 'center',
        width: '15%',
        formatter: (a) => a.lastEvaluationDate
          ? (this.localizedDatePipe.transform(a.lastEvaluationDate, 'mediumDate') ?? '—')
          : '—'
      },
      {key: 'actions', headerLabel: 'athletes.fields.actions', hideable: false, actions: true, align: 'end', width: '5%', cellTemplate: actions}
    ];
  });

  constructor() {
    // Revenir à la première page dès que les filtres changent.
    effect(() => {
      this.filtersModel();
      this.page.set(0);
    });
  }

  // --- Pagination / tri (server-side) ---
  protected onPageSizeChange(): void {
    // Le grid a déjà mis à jour `pageSize` (double binding) ; on revient page 1.
    this.page.set(0);
  }

  protected onSortChange(sort: SortState): void {
    this.sort.set(sort);
    this.page.set(0);
  }

  // --- Modale ---
  protected openCreate(): void {
    this.selectedAthlete.set(null);
    this.dialogMode.set('create');
    this.dialogOpen.set(true);
  }

  protected openEdit(athlete: Athlete): void {
    this.selectedAthlete.set(athlete);
    this.dialogMode.set('edit');
    this.dialogOpen.set(true);
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
  }

  /** Succès : fermeture de la modale puis rechargement ; échec : toast, modale conservée. */
  protected async onSave(request: AthleteRequest): Promise<void> {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    try {
      const current = this.selectedAthlete();
      if (current) {
        await this.athleteService.update(current.athleteId, request);
      } else {
        await this.athleteService.create(request);
      }
      this.dialogOpen.set(false);
      this.athletesResource.reload();
    } catch {
      this.notifications.error(this.t('athletes.errors.save'));
    } finally {
      this.saving.set(false);
    }
  }

  // --- Suppression ---
  protected askDelete(athlete: Athlete): void {
    this.athleteToDelete.set(athlete);
    this.confirmOpen.set(true);
  }

  /** Route l'action choisie dans l'action-menu (souris ou clavier via wa-select). */
  protected onRowAction(athlete: Athlete, event: Event): void {
    const detail = (event as CustomEvent<{ item?: Element }>).detail;
    const action = detail?.item?.getAttribute('value');
    if (action === 'delete') {
      this.askDelete(athlete);
    }
  }

  protected cancelDelete(): void {
    this.confirmOpen.set(false);
    this.athleteToDelete.set(null);
  }

  protected async confirmDelete(): Promise<void> {
    const athlete = this.athleteToDelete();
    if (!athlete || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    try {
      await this.athleteService.delete(athlete.athleteId);
      this.confirmOpen.set(false);
      this.athleteToDelete.set(null);
      this.athletesResource.reload();
    } catch {
      this.notifications.error(this.t('athletes.errors.delete'));
    } finally {
      this.deleting.set(false);
    }
  }
}

