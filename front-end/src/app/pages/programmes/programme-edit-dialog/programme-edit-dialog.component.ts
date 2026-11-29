import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {NotificationService} from '../../../services/notification.service';
import {ProgrammeService} from '../../../services/programme.service';
import {ProgrammeUpdateRequest} from '../../../models/programme.model';
import {ProgrammeFormatFieldsComponent} from '../programme-format-fields/programme-format-fields.component';
import {createProgrammeFormatState} from '../programme-format-fields/programme-format-state';

// Composants WebAwesome utilisés (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/callout/callout.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';

/**
 * Modale « Modifier » d'un programme : format (semaines, fréquence, début) et objectifs.
 * Les valeurs en base sont préremplies telles quelles (objectifs squat/tirage non recalculés
 * à l'ouverture) ; le recalcul n'a lieu que si le coach modifie l'arraché ou l'épaulé-jeté.
 * La durée d'une séance, masquée, est renvoyée inchangée. La validation émet `save` ;
 * l'appel HTTP et la fermeture sont gérés par le parent.
 */
@Component({
  selector: 'app-programme-edit-dialog',
  standalone: true,
  imports: [TranslatePipe, ProgrammeFormatFieldsComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './programme-edit-dialog.component.html'
})
export class ProgrammeEditDialogComponent {

  private readonly programmeService = inject(ProgrammeService);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);

  readonly open = input<boolean>(false);
  readonly programmeId = input<number | null>(null);
  /** Vrai pendant l'appel de modification (piloté par le parent) : bloque « Valider ». */
  readonly submitting = input<boolean>(false);

  readonly save = output<ProgrammeUpdateRequest>();
  readonly close = output<void>();

  protected readonly state = createProgrammeFormatState();

  /** Vrai pendant le chargement du détail : bloque « Valider ». */
  protected readonly loading = signal(false);

  /** Numéro de requête de chargement : écarte les réponses obsolètes. */
  private loadSeq = 0;

  /** Élément ayant déclenché l'ouverture (focus rendu à la fermeture). */
  private opener: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const id = this.programmeId();
      untracked(() => {
        const seq = ++this.loadSeq;
        this.state.reset(null);
        if (!isOpen || id === null) {
          this.loading.set(false);
          return;
        }
        const active = document.activeElement;
        this.opener = active instanceof HTMLElement ? active : null;
        void this.load(id, seq);
      });
    });
  }

  private async load(id: number, seq: number): Promise<void> {
    this.loading.set(true);
    try {
      const detail = await this.programmeService.getDetail(id);
      if (seq !== this.loadSeq) {
        return;
      }
      this.state.reset(detail);
    } catch {
      if (seq !== this.loadSeq) {
        return;
      }
      this.notifications.error(this.translate.instant('programmes.errors.load'));
      this.onClose();
    } finally {
      if (seq === this.loadSeq) {
        this.loading.set(false);
      }
    }
  }

  protected onSubmit(): void {
    if (this.loading() || this.submitting()) {
      return;
    }
    if (!this.state.valid()) {
      this.state.markAllAsTouched();
      return;
    }
    this.save.emit(this.state.toValue());
  }

  protected onClose(): void {
    this.close.emit();
  }

  /**
   * Ferme la modale uniquement si l'événement provient du dialog lui-même (les `wa-select`
   * internes émettent aussi `wa-after-hide` en bubbling), puis rend le focus au déclencheur.
   */
  protected onDialogHide(event: Event): void {
    if (event.target === event.currentTarget) {
      this.onClose();
      this.opener?.focus();
      this.opener = null;
    }
  }
}
