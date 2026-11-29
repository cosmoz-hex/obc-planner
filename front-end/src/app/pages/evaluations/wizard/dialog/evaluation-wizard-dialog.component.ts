import {
	ChangeDetectionStrategy,
	Component,
	computed,
	CUSTOM_ELEMENTS_SCHEMA,
	effect,
	input,
	model,
	output,
	untracked,
	viewChild,
	viewChildren
} from '@angular/core';
import {WizardDialogComponent} from '../../../../components/wizard/wizard-dialog.component';
import {WizardStepComponent} from '../../../../components/wizard/wizard-step.component';
import {EvalWizardStep} from '../eval-wizard-step';
import {EvalWizardAthleteComponent} from '../athlete/eval-wizard-athlete.component';
import {EvalWizardSpeedComponent} from '../speed/eval-wizard-speed.component';
import {EvalWizardStrengthComponent} from '../strength/eval-wizard-strength.component';
import {EvalWizardSnatchComponent} from '../snatch/eval-wizard-snatch.component';
import {EvalWizardCleanComponent} from '../clean/eval-wizard-clean.component';
import {EvalWizardJerkComponent} from '../jerk/eval-wizard-jerk.component';
import {EvalWizardSquatComponent} from '../squat/eval-wizard-squat.component';
import {EvalWizardCompetitionComponent} from '../competition/eval-wizard-competition.component';
import {EvalWizardEnduranceComponent} from '../endurance/eval-wizard-endurance.component';
import {EvalWizardPsychoComponent} from '../psycho/eval-wizard-psycho.component';
import {EvalWizardSummaryComponent} from '../summary/eval-wizard-summary.component';
import {EvalDetail} from '../../../../models/eval-detail.model';
import {EvaluationDetail} from '../../../../models/evaluation-detail.model';
import {EvalDetailRequest, EvaluationRequest} from '../../../../models/evaluation-request.model';

/**
 * Modale d'ajout d'une évaluation : héberge le {@link WizardDialogComponent} et ses
 * étapes métier — 8 volets physiques (Vitesse, Force, Arraché, Épaulé, Jeté,
 * Squat, Réussite en compétition, Endurance) puis 7 volets du profil
 * psychologique (Gestion émotionnelle, Confiance en soi, Motivation,
 * Concentration, Comportement compétitif, Rapport à l'échec, Autonomie et
 * responsabilisation).
 *
 * Les 7 étapes psychologiques sont rendues par itération sur
 * {@link EvalWizardPsychoComponent.BLOCKS} : la connaissance des blocs
 * (codes, libellés, affirmations) est portée par le composant psycho lui-même ;
 * la modale ne fait qu'itérer et passer la clé du bloc.
 *
 * Chaque étape est un composant autonome qui expose sa validité ; la modale se
 * contente de les câbler dans le wizard et de relayer la validation finale.
 */
@Component({
  selector: 'app-evaluation-wizard-dialog',
  standalone: true,
  imports: [
    WizardDialogComponent,
    WizardStepComponent,
    EvalWizardAthleteComponent,
    EvalWizardSpeedComponent,
    EvalWizardStrengthComponent,
    EvalWizardSnatchComponent,
    EvalWizardCleanComponent,
    EvalWizardJerkComponent,
    EvalWizardSquatComponent,
    EvalWizardCompetitionComponent,
    EvalWizardEnduranceComponent,
    EvalWizardPsychoComponent,
    EvalWizardSummaryComponent
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './evaluation-wizard-dialog.component.html',
})
export class EvaluationWizardDialogComponent {

  /** Les 7 blocs du profil psychologique, portés par le composant psycho. */
  protected readonly psychoBlocks = EvalWizardPsychoComponent.BLOCKS;

  /** Clé i18n du libellé (titre) d'un bloc psychologique. */
  protected readonly psychoLabel = EvalWizardPsychoComponent.labelOf;

  /** Rang de la première étape physique (après l'étape Athlète). */
  protected readonly firstPhysicalStep = 2;

  /** Rang de la première étape psycho (après l'étape Athlète + 8 volets physiques). */
  protected readonly firstPsychoStep = this.firstPhysicalStep + 8;

  /** Rang de l'étape Synthèse (après Athlète + 8 volets physiques + 7 blocs psycho). */
  protected readonly summaryStep = this.firstPsychoStep + EvalWizardPsychoComponent.BLOCKS.length;

  /** Instances psycho projetées (ordre DOM = ordre des blocs). */
  private readonly psychoInstances = viewChildren(EvalWizardPsychoComponent);

  /** Résultats agrégés des 7 blocs psycho, dans l'ordre des blocs. */
  protected readonly psychoResults = computed<readonly (readonly EvalDetail[])[]>(
    () => this.psychoInstances().map((instance) => instance.value())
  );

  /** Ouverture pilotée par le parent. */
  readonly open = model<boolean>(false);

  /** Mode du wizard : création d'une nouvelle évaluation ou édition. */
  readonly mode = input<'create' | 'edit'>('create');
  /** Requête de validation en cours (bouton « Valider » en chargement). */
  readonly submitting = input<boolean>(false);

  /**
   * Évaluation à éditer (bilan + détail), fournie par le parent en mode édition.
   * `null` en création. À l'ouverture, les mesures sont réinjectées dans chaque
   * étape ; la synthèse n'est pas rechargée (elle est recalculée par le wizard).
   */
  readonly evaluation = input<EvaluationDetail | null>(null);

  /** Demande de fermeture (croix, Échap, clic hors modale). */
  readonly close = output<void>();

  /** Validation finale : émet le payload complet (création ou mise à jour). */
  readonly validated = output<EvaluationRequest>();

  constructor() {
    // Mémorise le déclencheur à l'ouverture pour lui rendre le focus à la fermeture.
    effect(() => {
      if (this.open()) {
        untracked(() => {
          const active = document.activeElement;
          this.opener = active instanceof HTMLElement ? active : null;
        });
      }
    });

    // Pré-remplissage : à l'ouverture en édition, charger athlète + mesures.
    // On ne dépend QUE de (open, mode, evaluation) ; les étapes (viewChildren)
    // sont lues en untracked pour ne pas relancer l'effect quand leurs modèles
    // changent (sinon boucle infinie : load → set → re-run). Un garde-fou évite
    // de recharger plusieurs fois la même évaluation.
    effect(() => {
      const evaluation = this.evaluation();
      const shouldLoad = this.open() && this.mode() === 'edit' && evaluation != null;
      if (!shouldLoad) {
        if (!this.open()) {
          this.loadedEvaluationId = null;
        }
        return;
      }
      if (this.loadedEvaluationId === evaluation.evaluationId) {
        return;
      }
      this.loadedEvaluationId = evaluation.evaluationId;
      untracked(() => {
        this.athleteStep().load(evaluation.athleteId, evaluation.evaluationDate);
        // Chaque étape ne retient que les lignes dont elle connaît l'exerciceCode.
        this.steps().forEach((step) => step.load(evaluation.details));
      });
    });
  }

  /** Identifiant de l'évaluation déjà chargée dans le wizard (anti-rechargement). */
  private loadedEvaluationId: number | null = null;

  /** Élément ayant ouvert la modale, pour lui rendre le focus à la fermeture. */
  private opener: HTMLElement | null = null;

  /** Étape 1 : sélection de l'athlète et de la date. */
  private readonly athleteStep = viewChild.required(EvalWizardAthleteComponent);

  /** Étape finale : synthèse (bilan `eval_summaries`). */
  private readonly summaryComponent = viewChild.required(EvalWizardSummaryComponent);

  /** Toutes les étapes implémentant {@link EvalWizardStep} : détails + reset. */
  private readonly steps = viewChildren(EvalWizardStep);

  /**
   * Fermeture effective du dialogue (garde wa-after-hide et retour à l'étape 1
   * portés par `app-wizard-dialog`) : notifie le parent, réinitialise les étapes
   * métier et rend le focus au déclencheur.
   */
  protected onDialogHide(): void {
    this.close.emit();
    this.athleteStep().reset();
    this.steps().forEach((step) => step.reset());
    this.opener?.focus();
    this.opener = null;
  }

  /**
   * Agrège l'athlète, la date, le bilan et toutes les lignes de détail (ordre
   * DOM des étapes, qui suit l'ordre du wizard) en un {@link EvaluationRequest}.
   */
  protected onValidate(): void {
    if (this.submitting()) {
      return;
    }
    const athlete = this.athleteStep();
    const athleteId = athlete.athleteId();
    if (athleteId == null) {
      return;
    }
    const summary = this.summaryComponent().summary();
    const details: EvalDetailRequest[] = this.steps().flatMap((step) =>
      step.value().map((row) => ({
        evalCategorie: row.evalCategorie,
        exerciceCode: row.exerciceCode,
        realValue: row.realValue,
        result: row.result
      }))
    );

    this.validated.emit({
      athleteId,
      evaluationDate: athlete.evaluationDate(),
      archetype: summary.archetype,
      strengthSpeed: summary.strengthSpeed,
      technique: summary.technique,
      endurance: summary.endurance,
      squat: summary.squat,
      pull: summary.pull,
      musculation: summary.musculation,
      snatch: summary.snatch,
      clean: summary.clean,
      jerk: summary.jerk,
      psychoStrength: summary.psychoStrength,
      psychoWeakness: summary.psychoWeakness,
      details
    });
  }
}
