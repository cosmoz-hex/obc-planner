import {ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {FormField} from '@angular/forms/signals';
import {WaSelectControlDirective} from '../../../directives/wa-forms/wa-select-control.directive';
import {WaInputControlDirective} from '../../../directives/wa-forms/wa-input-control.directive';
import {WaNumberInputControlDirective} from '../../../directives/wa-forms/wa-number-input-control.directive';
import {WaFieldErrorDirective} from '../../../directives/wa-forms/wa-field-error.directive';
import {DURATION_OPTIONS, FREQUENCY_OPTIONS, WEEKS_OPTIONS} from '../../../models/programme.model';
import {ProgrammeFormatState} from './programme-format-state';

// Composants WebAwesome utilisés (enregistrement ciblé).
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/input/input.js';

/**
 * Champs « Format du programme » et « Objectifs », partagés entre l'étape 2 du wizard
 * de création et la modale « Modifier ». Composant présentationnel : l'état (modèles,
 * formulaires, validité) est porté par le parent via {@link ProgrammeFormatState}.
 */
@Component({
  selector: 'app-programme-format-fields',
  standalone: true,
  imports: [
    TranslatePipe,
    FormField,
    WaSelectControlDirective,
    WaInputControlDirective,
    WaNumberInputControlDirective,
    WaFieldErrorDirective
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './programme-format-fields.component.html'
})
export class ProgrammeFormatFieldsComponent {
  readonly state = input.required<ProgrammeFormatState>();

  protected readonly weeksOptions = WEEKS_OPTIONS;
  protected readonly frequencyOptions = FREQUENCY_OPTIONS;
  protected readonly durationOptions = DURATION_OPTIONS;
}
