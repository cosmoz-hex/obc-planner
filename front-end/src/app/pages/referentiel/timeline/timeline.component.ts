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
import {form, FormField} from '@angular/forms/signals';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {DataGridComponent} from '../../../components/data-grid/data-grid.component';
import {ConfirmDialogComponent} from '../../../components/confirm-dialog/confirm-dialog.component';
import {ColumnDef, GridFilter, SortState} from '../../../models/data-grid.model';
import {ARCHETYPES, Archetype} from '../../../models/archetype.model';
import {RefTimeline, RefTimelineRequest, TIMELINE_WEEKS, TimelineFilter} from '../../../models/timeline.model';
import {WaSelectControlDirective} from '../../../directives/wa-forms/wa-select-control.directive';
import {NotificationService} from '../../../services/notification.service';
import {TimelineService} from '../../../services/timeline.service';
import {TimelineFormDialogComponent, TimelineFormMode} from './timeline-form-dialog/timeline-form-dialog.component';

// Composants WebAwesome utilisés (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/tag/tag.js';
import '@awesome.me/webawesome/dist/components/dropdown/dropdown.js';
import '@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js';

/** Écran du référentiel « Rythme global » : CRUD des rythmes de référence. */
@Component({
	selector: 'app-timeline',
	standalone: true,
	imports: [TranslatePipe, FormField, WaSelectControlDirective, DataGridComponent, TimelineFormDialogComponent, ConfirmDialogComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './timeline.component.html',
	host: {class: 'flex flex-1 min-h-0'}
})
export class TimelineComponent {

	private readonly timelineService = inject(TimelineService);
	private readonly translate = inject(TranslateService);
	private readonly notifications = inject(NotificationService);

	protected readonly archetypes = ARCHETYPES;
	protected readonly weekOptions = TIMELINE_WEEKS;

	protected readonly rowId = (row: RefTimeline): number => row.refTimelineId;

	/** Traduction impérative (pour aria-label). */
	protected t(key: string): string {
		return this.translate.instant(key);
	}

	/** Rythme affiché « F / F / T / S / A » (mise en forme visuelle). */
	protected rhythm(row: RefTimeline): string {
		return row.weekTypes.join(' / ');
	}

	// --- Critères de recherche ---

	/** Filtre métier (chaînes vides = pas de filtre ; valeurs de wa-select en string). */
	private readonly filtersModel = signal<{ archetype: Archetype | ''; weeks: string }>({archetype: '', weeks: ''});

	protected readonly filtersForm = form(this.filtersModel);

	protected readonly page = signal(0);
	protected readonly pageSize = signal(10);
	protected readonly sort = signal<SortState | null>({key: 'archetype', direction: 'asc'});

	private readonly timelineFilter = computed<TimelineFilter>(() => {
		const {archetype, weeks} = this.filtersModel();
		return {archetype: archetype || null, weeks: weeks ? Number(weeks) : null};
	});

	private readonly gridFilter = computed<GridFilter>(() => ({
		page: this.page(),
		size: this.pageSize(),
		sort: this.sort() ? `${this.sort()!.key},${this.sort()!.direction}` : null
	}));

	protected readonly query = computed<TimelineFilter & GridFilter>(() => ({
		...this.timelineFilter(),
		...this.gridFilter()
	}));

	protected readonly timelinesResource = this.timelineService.getAll(this.query);

	protected readonly rows = computed<readonly RefTimeline[]>(() => this.timelinesResource.value()?.content ?? []);
	protected readonly totalElements = computed(() => this.timelinesResource.value()?.totalElements ?? 0);
	protected readonly loading = computed(() => this.timelinesResource.isLoading());

	// --- Modale de formulaire ---
	protected readonly dialogOpen = signal(false);
	protected readonly dialogMode = signal<TimelineFormMode>('create');
	protected readonly selectedRow = signal<RefTimeline | null>(null);

	// --- Confirmation de suppression ---
	protected readonly confirmOpen = signal(false);
	protected readonly rowToDelete = signal<RefTimeline | null>(null);

	protected readonly saving = signal(false);
	protected readonly deleting = signal(false);

	private readonly archetypeTpl = viewChild<TemplateRef<{ $implicit: RefTimeline }>>('archetypeCell');
	private readonly timelineTpl = viewChild<TemplateRef<{ $implicit: RefTimeline }>>('timelineCell');
	private readonly actionsTpl = viewChild<TemplateRef<{ $implicit: RefTimeline }>>('actionsCell');

	protected readonly columns = computed<readonly ColumnDef<RefTimeline>[]>(() => {
		const archetype = this.archetypeTpl();
		const timeline = this.timelineTpl();
		const actions = this.actionsTpl();
		if (!archetype || !timeline || !actions) {
			return [];
		}
		return [
			{key: 'archetype', headerLabel: 'timeline.fields.archetype', sortable: true, hideable: false, align: 'start', cellTemplate: archetype},
			{key: 'weeks', headerLabel: 'timeline.fields.weeks', sortable: true, hideable: false, align: 'start'},
			{key: 'timeline', headerLabel: 'timeline.fields.timeline', sortable: false, hideable: false, align: 'start', cellTemplate: timeline},
			{key: 'actions', headerLabel: 'timeline.fields.actions', hideable: false, actions: true, align: 'end', width: '80px', cellTemplate: actions}
		];
	});

	constructor() {
		// Revenir à la première page dès que les filtres changent.
		effect(() => {
			this.filtersModel();
			this.page.set(0);
		});
	}

	protected onPageSizeChange(): void {
		this.page.set(0);
	}

	protected onSortChange(sort: SortState): void {
		this.sort.set(sort);
		this.page.set(0);
	}

	// --- Modale ---
	protected openCreate(): void {
		this.selectedRow.set(null);
		this.dialogMode.set('create');
		this.dialogOpen.set(true);
	}

	protected openEdit(row: RefTimeline): void {
		this.selectedRow.set(row);
		this.dialogMode.set('edit');
		this.dialogOpen.set(true);
	}

	protected closeDialog(): void {
		this.dialogOpen.set(false);
	}

	protected async onSave(request: RefTimelineRequest): Promise<void> {
		if (this.saving()) {
			return;
		}
		this.saving.set(true);
		try {
			const current = this.selectedRow();
			if (current) {
				await this.timelineService.updateWeekTypes(current.refTimelineId, {weekTypes: request.weekTypes});
			} else {
				await this.timelineService.create(request);
			}
			this.dialogOpen.set(false);
			this.timelinesResource.reload();
		} catch (error) {
			this.notifications.error(this.t(this.isConflict(error) ? 'timeline.errors.duplicate' : 'timeline.errors.save'));
		} finally {
			this.saving.set(false);
		}
	}

	// --- Suppression ---
	protected askDelete(row: RefTimeline): void {
		this.rowToDelete.set(row);
		this.confirmOpen.set(true);
	}

	protected onRowAction(row: RefTimeline, event: Event): void {
		const detail = (event as CustomEvent<{ item?: Element }>).detail;
		const action = detail?.item?.getAttribute('value');
		if (action === 'edit') {
			this.openEdit(row);
		} else if (action === 'delete') {
			this.askDelete(row);
		}
	}

	protected cancelDelete(): void {
		this.confirmOpen.set(false);
		this.rowToDelete.set(null);
	}

	protected async confirmDelete(): Promise<void> {
		const row = this.rowToDelete();
		if (!row || this.deleting()) {
			return;
		}
		this.deleting.set(true);
		try {
			await this.timelineService.delete(row.refTimelineId);
			this.confirmOpen.set(false);
			this.rowToDelete.set(null);
			this.timelinesResource.reload();
		} catch {
			this.notifications.error(this.t('timeline.errors.delete'));
		} finally {
			this.deleting.set(false);
		}
	}

	/** Détecte un conflit d'unicité (HTTP 409) renvoyé par le backend. */
	private isConflict(error: unknown): boolean {
		return typeof error === 'object' && error !== null && (error as { status?: number }).status === 409;
	}
}