package com.example.backend.services.impl;

import com.example.backend.dto.ProgrammeGenerationRequest;
import com.example.backend.entities.*;
import com.example.backend.enums.*;
import com.example.backend.exception.BusinessRuleException;
import com.example.backend.repositories.RefExerciceRepository;
import com.example.backend.repositories.RefPlanningRepository;
import com.example.backend.repositories.RefTimelineRepository;
import com.example.backend.services.apis.ProgrammeGenerationService;
import com.example.backend.services.generation.*;
import com.example.backend.utils.MusculationQueueBuilder;
import com.example.backend.utils.ProgrammeChargeCalculator;
import com.example.backend.utils.RenfoResolver;
import com.example.backend.utils.WeekPercentCalculator;
import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

import static com.example.backend.services.generation.GenerationLabels.*;

/**
 * Implémentation du moteur de génération de programme (RG1..RG12).
 *
 * <p>Suit l'algorithme séquencé du design : timeline → base_percent → cibles
 * finales → mapping des objectifs → file de musculation → semaines (résolution
 * des cases par type d'exercice).</p>
 *
 * <p>Les 6 cibles finales (SN, CJ, FS, BS, SP, CP) sont des entiers saisis
 * à la création (ou relus depuis {@code programmes}) et utilisés tels quels
 * ({@link FinalGoals}). L'objectif de semaine stocké dans {@code programme_weeks} vaut
 * {@code cible × base_percent / 100} avec un <b>arrondi unique</b>. La base des
 * charges d'un set est cette même valeur <b>non arrondie</b> (le
 * {@code base_percent} y est déjà intégré).</p>
 *
 * <p>Les valeurs fixes d'une génération sont portées par {@link GenerationContext},
 * l'état d'une semaine par {@link WeekContext}. La case Épaulé-Jeté est déléguée à
 * {@link CleanJerkEmitter}.</p>
 *
 * <p>Performance : la trame {@code ref_plannings} est chargée une fois, les exercices
 * de référence sont mis en cache local ({@link ExerciceCache}) pour éviter le N+1 sur les
 * semaines, et les groupes de musculation sont lus en une seule requête.</p>
 */
@Service
@Log4j2
@RequiredArgsConstructor
public class ProgrammeGenerationServiceImpl implements ProgrammeGenerationService {

    private static final String TIMELINE_SEPARATOR = "/";

    /**
     * Mouvements simples (un seul mouvement, compteur d'ordre dédié) : type → libellé « à définir ».
     */
    private static final Map<ExerciceType, String> SIMPLE_MOVEMENT_LABELS = Map.of(
            ExerciceType.SN, SNATCH,
            ExerciceType.SQ, SQUAT,
            ExerciceType.PL, PULL);

    private final RefTimelineRepository refTimelineRepository;
    private final RefPlanningRepository refPlanningRepository;
    private final RefExerciceRepository refExerciceRepository;
    private final WeekPercentCalculator weekPercentCalculator;
    private final ProgrammeChargeCalculator chargeCalculator;
    private final MusculationQueueBuilder musculationQueueBuilder;
    private final RenfoResolver renfoResolver;
    private final CleanJerkEmitter cleanJerkEmitter;
    private final SeriesFactory seriesFactory;

    @Override
    // Aucune annotation @Transactional : la génération ne persiste rien (lecture
    // seule des référentiels). La persistance de l'arbre Programme — et donc la
    // transaction read-write — est assurée par le service CRUD appelant
    // (ProgrammeServiceImpl.create, @Transactional) via la cascade One-Many.
    public Programme generate(ProgrammeGenerationRequest request, EvalSummary eval, boolean preferJerkForComplex) {
        int weeks = request.weeks();
        int frequency = request.frequency();
        Archetype archetype = eval.getArchetype();

        // --- ÉTAPE 1 : timeline (RG1) ---
        List<String> timeline = resolveTimeline(archetype, weeks);

        // --- ÉTAPE 2 : base_percent par semaine (RG2) ---
        int[] basePercent = computeBasePercents(weeks);

        // --- ÉTAPE 3 : cibles finales par mouvement (RG3), entières (saisies ou relues) ---
        FinalGoals finalGoals = FinalGoals.of(request);

        // --- ÉTAPE 4bis : files rotatives de renfo spécifique (RG6), une par mouvement ---
        // Goals composés {mouvement}_{objectif technique} dérivés de l'évaluation ; liste
        // vide si l'objectif technique du mouvement est absent. Appelées UNE SEULE FOIS
        // (hors boucle des semaines) : la rotation hebdomadaire se fait ensuite par index.
        RenfoResolver.RenfoQueues renfoQueues = renfoResolver.buildQueues(eval.getSnatch(), eval.getClean(), eval.getJerk());

        // --- ÉTAPE 5 : objectifs de musculation (RG9), calculés une seule fois ---
        List<RefGoal> musculationGoals = musculationQueueBuilder.bitmaskToGoals(eval.getMusculation());

        // File rotative GLOBALE de groupes de musculation, construite UNE SEULE FOIS
        // avant la boucle des semaines : chaque élément est un groupe d'exercices
        // alternatifs (« ou ») correspondant à un (goal, trainingOrder). Le curseur
        // rotatif est partagé pour toute la génération (pas de reset inter-semaines).
        Deque<List<RefExercice>> musculationGroups = buildMusculationGroups(musculationGoals);

        // --- ÉTAPE 4 : mapping des objectifs depuis l'évaluation (RG5) ---
        GenerationContext context = new GenerationContext(
                finalGoals, archetype,
                techniqueGoal(eval.getSnatch()), techniqueGoal(eval.getClean()), techniqueGoal(eval.getJerk()),
                strengthSpeedGoal(eval.getSquat()), strengthSpeedGoal(eval.getPull()),
                renfoQueues, musculationGroups, new ExerciceCache(refExerciceRepository),
                preferJerkForComplex);

        // Trame de séances chargée une fois.
        List<RefPlanning> planning =
                refPlanningRepository.findByWeeksNumbersOrderByTrainingOrderAscExerciceOrderAsc(frequency);

        Programme programme = buildProgramme(request, weeks);

        // --- ÉTAPE 6 : semaines ---
        for (int weekNumber = 1; weekNumber <= weeks; weekNumber++) {
            ProgrammeWeekType weekType = ProgrammeWeekType.valueOf(timeline.get(weekNumber - 1));
            int bp = basePercent[weekNumber];

            ProgrammeWeek week = buildWeek(programme, weekNumber, weekType, bp, finalGoals);

            if (weekType == ProgrammeWeekType.PC) {
                // Semaine de pré-compétition : toutes les cases « à définir ».
                WeekContext pcWeek = new WeekContext(context, week, weekNumber, bp, null);
                planning.forEach(row -> pcWeek.addPlaceholder(row, toDefineLabel(row.getExerciceType())));
                continue;
            }

            WeekContext weekContext = new WeekContext(context, week, weekNumber, bp,
                    WeekTypeRef.valueOf(weekType.name()));
            for (RefPlanning row : planning) {
                resolveCase(weekContext, row);
            }
        }
        return programme;
    }

    /**
     * Résout une case du planning selon le type d'exercice attendu.
     */
    private void resolveCase(WeekContext wc, RefPlanning row) {
        ExerciceType type = row.getExerciceType();
        String simpleLabel = SIMPLE_MOVEMENT_LABELS.get(type);
        if (simpleLabel != null) {
            resolveSimple(wc, row, type, simpleLabel);
            return;
        }
        switch (type) {
            case CJ -> cleanJerkEmitter.resolveCleanJerk(wc, row);
            case MS -> resolveMusculation(wc, row);
            case RF -> resolveRenfo(wc, row);
            case PC -> wc.addPlaceholder(row, PLYO_CARDIO);
            default -> wc.addPlaceholder(row, toDefineLabel(type));
        }
    }

    /**
     * Cases Arraché / Squat / Tirage : un seul mouvement, compteur d'ordre dédié.
     */
    private void resolveSimple(WeekContext wc, RefPlanning row, ExerciceType type, String movementLabel) {
        GenerationContext ctx = wc.generation();
        int order = wc.increment(type);
        RefGoal goal = ctx.simpleGoal(type);
        if (goal == null) {
            wc.addPlaceholder(row, movementLabel + SUFFIX_TO_DEFINE);
            return;
        }
        List<RefExercice> exercices = ctx.exerciceCache().find(type, wc.weekTypeRef(), goal, order);
        if (exercices.isEmpty()) {
            wc.addPlaceholder(row, movementLabel + SUFFIX_TO_DEFINE);
            return;
        }
        exercices.forEach(ex -> emitExercice(wc, row, ex, true));
    }

    /**
     * Case Musculation (RG9 / RG5) : pioche <b>un seul groupe</b> d'exercices
     * alternatifs (« au choix ») dans la file rotative GLOBALE de groupes, construite
     * une fois pour toute la génération par {@link #buildMusculationGroups}. Le
     * curseur avance à chaque case MS (rotation tête → queue) et ne se réinitialise
     * <b>jamais</b> entre les cases ni entre les semaines : la séquence de groupes est
     * consommée de façon continue (puis boucle). Chaque {@link RefExercice} du groupe
     * produit un {@link ProgrammeExercice} (volume sans charge) au même
     * {@code exerciceOrder} que la case → affichage « ex. 1 ou ex. 2 ». File vide
     * (aucune orientation n'a d'exercice MS/F) → case « à définir ».
     */
    private void resolveMusculation(WeekContext wc, RefPlanning row) {
        Deque<List<RefExercice>> musculationGroups = wc.generation().musculationGroups();
        if (musculationGroups.isEmpty()) {
            wc.addPlaceholder(row, MUSCULATION + SUFFIX_TO_DEFINE);
            return;
        }
        // Rotation : pioche le groupe en tête et le replace en fin de file (curseur global).
        List<RefExercice> group = musculationGroups.poll();
        musculationGroups.offer(group);
        // Chaque exercice du groupe = une alternative « ou », volume sans charge.
        group.forEach(exercice -> emitExercice(wc, row, exercice, false));
    }

    /**
     * Case Renfo spécifique (RG5 / RG6) : émet <b>un seul</b> exercice de renfo (pas
     * d'alternatives « ou », contrairement à {@link #resolveMusculation}), choisi par
     * <b>rotation hebdomadaire</b> ({@link RenfoResolver#select}) dans la file du mouvement associé à la case.
     *
     * <p>Les 3 cases RF d'une semaine sont associées, dans leur ordre d'apparition, aux
     * mouvements Arraché / Épaulé / Jeté via le rang ordinal du compteur RF (1 → {@code snatch},
     * 2 → {@code clean}, 3 → {@code jerk}) ; un rang au-delà de 3 (RG7 non tenue) retombe en
     * « à définir » (robustesse). Les compteurs étant réinitialisés à chaque semaine, le rang
     * repart de 1.</p>
     *
     * <p>Chaque mouvement a sa file et son curseur indépendants : l'exercice courant est
     * {@code (weekNumber - 1) % taille_de_sa_liste} sur la liste triée par
     * {@code refExerciceId}. Si la file est vide (objectif technique absent ou aucun
     * protocole pour le goal composé), la case retombe en « à définir » (RG8). Les
     * charges sont calculées par {@link #emitExercice} (référence {@code SN}/{@code CJ}
     * + pourcentage), comme les autres mouvements chargés.</p>
     */
    private void resolveRenfo(WeekContext wc, RefPlanning row) {
        int rfRank = wc.increment(ExerciceType.RF);
        Optional<RefExercice> selected =
                renfoResolver.select(wc.generation().renfoQueues(), rfRank, wc.weekNumber());
        if (selected.isEmpty()) {
            wc.addPlaceholder(row, toDefineLabel(ExerciceType.RF));
            return;
        }
        emitExercice(wc, row, selected.get(), true);
    }

    /**
     * Construit la file rotative GLOBALE de groupes de musculation (RG9 / RG5),
     * <b>une seule fois</b> avant la génération des semaines, avec une seule requête pour
     * tous les objectifs. Un <b>groupe</b> = l'ensemble des exercices de référence
     * {@code MS}/{@link WeekTypeRef#F} d'une orientation ({@code goal}) à un même
     * {@code trainingOrder} (= alternatives « au choix »). La musculation n'étant peuplée
     * qu'en semaine {@code F}, le filtre de type de semaine est constant.
     *
     * <p>La file entrelace les groupes par {@code trainingOrder} croissant puis par
     * {@code goal} (ordre de {@code musculationGoals}) : pour chaque
     * {@code trainingOrder} présent (toutes orientations confondues), on ajoute le
     * groupe de chaque goal qui en possède un (un goal absent à ce cran est sauté).
     * Les exercices d'un groupe sont triés par identifiant croissant pour un ordre
     * déterministe. File vide si aucune orientation n'a d'exercice MS/F (ou si la liste
     * d'objectifs est vide : aucune requête).</p>
     */
    private Deque<List<RefExercice>> buildMusculationGroups(List<RefGoal> musculationGoals) {
        Deque<List<RefExercice>> queue = new ArrayDeque<>();
        if (musculationGoals.isEmpty()) {
            return queue;
        }
        // Pour chaque goal : groupes indexés par trainingOrder, exercices triés par id.
        Map<RefGoal, Map<Integer, List<RefExercice>>> groupsByGoal = refExerciceRepository
                .findByExerciceTypeAndWeekTypeAndGoalInOrderByTrainingOrderAsc(
                        ExerciceType.MS, WeekTypeRef.F, musculationGoals)
                .stream()
                .collect(Collectors.groupingBy(RefExercice::getGoal,
                        Collectors.groupingBy(RefExercice::getTrainingOrder)));
        Set<Integer> trainingOrders = new TreeSet<>();
        groupsByGoal.values().forEach(byOrder -> {
            byOrder.values().forEach(group -> group.sort(Comparator.comparing(RefExercice::getRefExerciceId)));
            trainingOrders.addAll(byOrder.keySet());
        });
        // Entrelacement : trainingOrder croissant, puis goals dans l'ordre.
        for (Integer trainingOrder : trainingOrders) {
            for (RefGoal goal : musculationGoals) {
                List<RefExercice> group = groupsByGoal.getOrDefault(goal, Map.of()).get(trainingOrder);
                if (group != null) {
                    queue.offer(group);
                }
            }
        }
        return queue;
    }

    /**
     * Émet <b>un</b> {@link ProgrammeExercice} (rattaché à la séance de la case,
     * positionné par {@code exerciceOrder}) et <b>une</b> {@link ProgrammeSeries}
     * par série de l'exercice (RG11) pour l'archétype de l'évaluation.
     *
     * @param withCharge calcule les charges de chaque série (si référence et poids sont
     *                   présents) ; {@code false} pour un volume sans charge (musculation)
     */
    private void emitExercice(WeekContext wc, RefPlanning row, RefExercice exercice, boolean withCharge) {
        GenerationContext ctx = wc.generation();
        ProgrammeExercice programmeExercice = wc.addExercice(row, exercice.getExerciceName());
        for (RefExerciceSet set : seriesFactory.setsForArchetype(exercice, ctx.archetype())) {
            ProgrammeSeries series = seriesFactory.newSeries(programmeExercice);
            series.setSetNumber(set.getSetNumber());
            series.setRepNumber(set.getRepNumber());
            if (withCharge) {
                seriesFactory.applyCharge(series, ctx.finalGoals(), exercice.getReference(),
                        set.getWeight(), wc.basePercent());
            }
            programmeExercice.getProgrammeSeries().add(series);
        }
    }

    private Programme buildProgramme(ProgrammeGenerationRequest request, int weeks) {
        Programme programme = new Programme();
        programme.setEvaluationId(request.evaluationId());
        programme.setWeeks(weeks);
        programme.setFrequency(request.frequency());
        programme.setDuration(request.duration());
        programme.setStartDate(request.startDate());
        programme.setEndDate(request.startDate().plusWeeks(weeks).minusDays(1));
        programme.setSnatchGoal(request.snatchGoal());
        programme.setCjGoal(request.cjGoal());
        programme.setFrontSquatGoal(request.frontSquatGoal());
        programme.setBackSquatGoal(request.backSquatGoal());
        programme.setSnatchPullGoal(request.snatchPullGoal());
        programme.setCjPullGoal(request.cjPullGoal());
        return programme;
    }

    private ProgrammeWeek buildWeek(Programme programme, int weekNumber, ProgrammeWeekType weekType,
                                    int basePercent, FinalGoals finalGoals) {
        ProgrammeWeek week = new ProgrammeWeek();
        week.setProgramme(programme);
        week.setWeekNumber(weekNumber);
        LocalDate weekStart = programme.getStartDate().plusWeeks(weekNumber - 1L);
        week.setStartDate(weekStart);
        week.setEndDate(weekStart.plusDays(6));
        week.setWeekType(weekType);
        week.setBasePercent(BigDecimal.valueOf(basePercent));
        finalGoals.applyWeekGoals(week, chargeCalculator, basePercent);
        programme.getProgrammeWeeks().add(week);
        return week;
    }

    /**
     * Timeline (RG1) : séquence de types de semaine ; absente → règle métier (409).
     */
    private List<String> resolveTimeline(Archetype archetype, int weeks) {
        RefTimeline timeline = refTimelineRepository.findByArchetypeAndWeeks(archetype, weeks)
                .orElseThrow(() -> new BusinessRuleException(
                        "Timeline de référence introuvable pour l'archétype " + archetype
                                + " et " + weeks + " semaines."));
        List<String> parts = List.of(timeline.getTimeline().split(TIMELINE_SEPARATOR));
        if (parts.size() != weeks) {
            throw new BusinessRuleException(
                    "Timeline incohérente (" + parts.size() + " semaines) pour " + weeks + " semaines attendues.");
        }
        return parts;
    }

    /**
     * base_percent[1..weeks] ; indice 0 inutilisé ; semaine PC (dernière) = 100.
     */
    private int[] computeBasePercents(int weeks) {
        int usefulWeeks = weeks - 1;
        int[] basePercent = new int[weeks + 1];
        for (int i = 1; i <= usefulWeeks; i++) {
            basePercent[i] = weekPercentCalculator.basePercent(i, usefulWeeks);
        }
        basePercent[weeks] = WeekPercentCalculator.PRE_COMPETITION_PERCENT;
        return basePercent;
    }

    /**
     * Objectif technique depuis la chaîne de l'évaluation (EXT|CATCH|PATH), null si absent.
     */
    private RefGoal techniqueGoal(String value) {
        return value == null || value.isBlank() ? null : RefGoal.valueOf(value);
    }

    /**
     * Mapping profil force-vitesse → objectif squat/tirage (STRENGTH→STR, SPEED→SPD, MID|null→KEEP).
     */
    private RefGoal strengthSpeedGoal(StrengthSpeed strengthSpeed) {
        if (strengthSpeed == StrengthSpeed.STRENGTH) {
            return RefGoal.STR;
        }
        if (strengthSpeed == StrengthSpeed.SPEED) {
            return RefGoal.SPD;
        }
        return RefGoal.KEEP;
    }

    /**
     * Libellé « à définir » par type de case.
     */
    private String toDefineLabel(ExerciceType type) {
        String movement = switch (type) {
            case SN -> SNATCH;
            case CJ, CL, JK -> CLEAN_JERK;
            case SQ -> SQUAT;
            case PL -> PULL;
            case RF -> RENFO;
            case PC -> PLYO_CARDIO;
            case MS -> MUSCULATION;
        };
        return movement + SUFFIX_TO_DEFINE;
    }
}
