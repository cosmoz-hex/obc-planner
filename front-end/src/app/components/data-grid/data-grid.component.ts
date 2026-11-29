import {ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, effect, input, linkedSignal, model, output} from '@angular/core';
import {NgClass, NgTemplateOutlet} from '@angular/common';
import {TranslatePipe} from '@ngx-translate/core';
import {CellClickEvent, ColumnDef, SortDirection, SortState} from '../../models/data-grid.model';

// Composants WebAwesome utilisés par ce grid (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/spinner/spinner.js';
import '@awesome.me/webawesome/dist/components/pagination/pagination.js';

/**
 * Data-grid réutilisable inspiré d'AG Grid, piloté par le parent.
 *
 * La pagination et le tri sont gérés CÔTÉ SERVEUR : le composant n'effectue
 * aucun tri ni découpage local, il émet des événements que le parent traduit
 * en requêtes. Rendu en <table> HTML natif accessible (thead / th scope / aria-sort).
 *
 * @template T type d'une ligne de données.
 */
@Component({
  selector: 'app-data-grid',
  standalone: true,
  imports: [NgClass, NgTemplateOutlet, TranslatePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-grid.component.html',
  host: {class: 'block'}
})
export class DataGridComponent<T> {

  /** Lignes de la page courante (déjà paginées côté serveur). */
  readonly rows = input.required<readonly T[]>();
  /** Définition des colonnes. */
  readonly columns = input.required<readonly ColumnDef<T>[]>();
  /** Libellé accessible du tableau (clé i18n). */
  readonly caption = input<string>('');
  /** Indique un chargement en cours. */
  readonly loading = input<boolean>(false);

  /** Numéro de page courant (0-based, comme Spring). Double binding : le grid le met à jour lui-même. */
  readonly page = model<number>(0);
  /** Taille de page courante. Double binding : le grid la met à jour lui-même. */
  readonly pageSize = model<number>(10);
  /** Options de taille de page. */
  readonly pageSizeOptions = input<readonly number[]>([10, 25, 50]);
  /** Nombre total d'éléments (toutes pages). */
  readonly totalElements = input<number>(0);

  /**
   * Active la pagination (défaut : true). Quand `false`, les contrôles de
   * pagination et de taille de page sont masqués et le grid impose
   * `page = 0` / `pageSize = 0`. Par convention avec le backend, `pageSize = 0`
   * signifie « retourner tous les résultats » (pas de découpage).
   */
  readonly pageable = input<boolean>(true);

  /**
   * Total « stable » utilisé pour la pagination. Le parent peut faire retomber
   * `totalElements` à 0 pendant un rechargement (ex. `httpResource` repasse sa
   * valeur à `undefined` durant le fetch). Ce 0 transitoire ferait recalculer le
   * nombre de pages à `<wa-pagination>`, qui reclamperait sa page interne à 1 et
   * émettrait un `wa-page-change` parasite ramenant à la première page.
   *
   * Tant que `loading()` est vrai, on conserve donc la dernière valeur connue ;
   * dès la fin du chargement on prend la valeur réelle (y compris 0 pour une
   * recherche sans résultat). Interne à la grille : transparent pour les écrans.
   */
  protected readonly stableTotal = linkedSignal<{ total: number; loading: boolean }, number>({
    source: () => ({total: this.totalElements(), loading: this.loading()}),
    computation: (curr, previous) => (curr.loading ? (previous?.value ?? curr.total) : curr.total)
  });

  /** État de tri courant (ou null). */
  readonly sort = input<SortState | null>(null);

  /**
   * Clés des colonnes actuellement visibles. Initialisé depuis la config des
   * colonnes (toute colonne dont `hidden !== true`) et recalculé si la liste des
   * colonnes change, tout en restant modifiable par l'utilisateur via le
   * sélecteur de colonnes (`linkedSignal`).
   */
  protected readonly visibleKeys = linkedSignal<readonly ColumnDef<T>[], string[]>({
    source: () => this.columns(),
    computation: (columns) => columns.filter((column) => column.hidden !== true).map((column) => column.key)
  });

  /** Colonnes réellement rendues dans le tableau (visibles). */
  protected readonly displayedColumns = computed<readonly ColumnDef<T>[]>(() => {
    const visible = new Set(this.visibleKeys());
    return this.columns().filter((column) => visible.has(column.key));
  });

  /** Colonnes proposées dans le sélecteur d'affichage (`hideable !== false`). */
  protected readonly hideableColumns = computed<readonly ColumnDef<T>[]>(() =>
    this.columns().filter((column) => column.hideable !== false)
  );

  /** Indique si au moins une colonne peut être masquée/affichée. */
  protected readonly hasHideableColumns = computed<boolean>(() => this.hideableColumns().length > 0);

  constructor() {
    // Pagination désactivée : imposer page=0 / pageSize=0 (le backend interprète
    // pageSize=0 comme « tous les résultats »). Le double binding propage la
    // valeur au parent qui construit la requête serveur.
    effect(() => {
      if (!this.pageable()) {
        if (this.page() !== 0) {
          this.page.set(0);
        }
        if (this.pageSize() !== 0) {
          this.pageSize.set(0);
        }
      }
    });
  }

  /**
   * Rend les lignes interactives (cliquables + navigables au clavier) et émet
   * `rowClick`. Laisser à false si la navigation passe par un contrôle dans une
   * cellule (ex. lien/bouton), pour éviter une action de ligne non accessible.
   */
  readonly rowInteractive = input<boolean>(false);

  /** Identité d'une ligne pour le suivi du rendu (défaut : index). */
  readonly rowId = input<(row: T, index: number) => unknown>((_, index) => index);

  /** Émis lors d'un changement de tri. */
  readonly sortChange = output<SortState>();
  /** Émis lors d'un clic sur une ligne. */
  readonly rowClick = output<T>();
  /** Émis lors d'un clic sur une cellule. */
  readonly cellClick = output<CellClickEvent<T>>();

  /** Rendu texte d'une cellule (hors template custom). */
  protected renderCell(row: T, column: ColumnDef<T>): string {
    if (column.formatter) {
      return column.formatter(row);
    }
    const raw = column.value ? column.value(row) : (row as Record<string, unknown>)[column.key];
    return raw == null ? '' : String(raw);
  }

  /** Classe(s) CSS d'une cellule, résolue(s) depuis `cellClass` (statique ou fonction). */
  protected cellClass(row: T, column: ColumnDef<T>): string[] {
    const value = typeof column.cellClass === 'function' ? column.cellClass(row) : column.cellClass;
    return value ? ([] as string[]).concat(value as string | string[]) : [];
  }

  /** Classe(s) CSS d'un en-tête, résolue(s) depuis `headerClass`. */
  protected headerClass(column: ColumnDef<T>): string[] {
    return column.headerClass ? ([] as string[]).concat(column.headerClass as string | string[]) : [];
  }

  /** Valeur de l'attribut aria-sort pour une colonne. */
  protected ariaSort(column: ColumnDef<T>): 'ascending' | 'descending' | 'none' {
    const current = this.sort();
    if (!column.sortable || !current || current.key !== column.key) {
      return 'none';
    }
    return current.direction === 'asc' ? 'ascending' : 'descending';
  }

  /** Bascule le tri d'une colonne triable et émet le nouvel état. */
  protected onSort(column: ColumnDef<T>): void {
    if (!column.sortable) {
      return;
    }
    const current = this.sort();
    const direction: SortDirection =
      current && current.key === column.key && current.direction === 'asc' ? 'desc' : 'asc';
    this.sortChange.emit({key: column.key, direction});
  }

  /** Convertit l'événement de pagination WebAwesome (page 1-based) en page 0-based. */
  protected onPageChange(event: Event): void {
    const detail = (event as CustomEvent<{ page: number }>).detail;
    if (detail && Number.isFinite(detail.page)) {
      const zeroBased = detail.page - 1;
      if (zeroBased !== this.page()) {
        // Double binding : set() met à jour le parent et émet `pageChange`.
        this.page.set(zeroBased);
      }
    }
  }

  protected onPageSizeChange(event: Event): void {
    const value = (event.target as { value?: string | string[] | null }).value;
    const raw = Array.isArray(value) ? value[0] : value;
    const size = Number(raw);
    if (size && size !== this.pageSize()) {
      // Double binding : set() met à jour le parent et émet `pageSizeChange`.
      this.pageSize.set(size);
    }
  }

  /**
   * Met à jour les colonnes visibles depuis le sélecteur multiple. La `value`
   * d'un `<wa-select multiple>` est un tableau des valeurs sélectionnées. Les
   * colonnes non « hideable » ne figurent pas dans le sélecteur : on préserve
   * donc leur visibilité courante en plus des clés cochées.
   */
  protected onColumnsVisibilityChange(event: Event): void {
    const value = (event.target as { value?: string | string[] | null }).value;
    const selected = Array.isArray(value) ? value : value ? [value] : [];
    const alwaysVisible = this.columns()
      .filter((column) => column.hideable === false && this.visibleKeys().includes(column.key))
      .map((column) => column.key);
    this.visibleKeys.set([...new Set([...alwaysVisible, ...selected])]);
  }

  /** Clic sur la ligne : ignoré s'il provient d'une colonne d'actions (`ColumnDef.actions`). */
  protected onRowClick(row: T, event: MouseEvent): void {
    if (this.rowInteractive() && !this.isFromActionsCell(event)) {
      this.rowClick.emit(row);
    }
  }

  private isFromActionsCell(event: Event): boolean {
    return event.target instanceof Element && event.target.closest('[data-grid-actions]') !== null;
  }

  /** Active la ligne au clavier (Enter/Espace) si elle est interactive. */
  protected onRowKeydown(row: T, event: KeyboardEvent): void {
    // Seule la ligne focalisée elle-même est activée : les contrôles imbriqués gardent leur clavier.
    if (!this.rowInteractive() || event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.rowClick.emit(row);
    }
  }

  protected onCellClick(row: T, column: ColumnDef<T>): void {
    if (column.actions) {
      return;
    }
    this.cellClick.emit({row, column});
  }

  /** Identité d'une ligne pour @for. */
  protected trackRow = (index: number, row: T): unknown => this.rowId()(row, index);

  /** trackBy pour les colonnes. */
  protected columnKey = (_: number, column: ColumnDef<T>): string => column.key;
}
