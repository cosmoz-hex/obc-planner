package com.example.backend.services.generation;

import com.example.backend.entities.ProgrammeExercice;
import com.example.backend.entities.ProgrammeSeries;
import com.example.backend.entities.RefExercice;
import com.example.backend.entities.RefExerciceSet;
import com.example.backend.entities.RefPlanning;
import com.example.backend.enums.Archetype;
import com.example.backend.enums.ExerciceType;
import com.example.backend.enums.RefGoal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

import static com.example.backend.services.generation.GenerationLabels.CLEAN_JERK;
import static com.example.backend.services.generation.GenerationLabels.SUFFIX_TO_DEFINE;

/**
 * Résolution et émission des cases Épaulé-Jeté (RG8) : appariement des mouvements CL et JK
 * par index, exercices normaux (combiné « Épaulé + Jeté ») et exercices « complex »
 * (un seul mouvement : le point faible de l'athlète).
 */
@Component
@RequiredArgsConstructor
public class CleanJerkEmitter {

    private final SeriesFactory seriesFactory;

    /**
     * Mouvement (Épaulé ou Jeté) d'un couple : exercice de référence et ses séries
     * pour l'archétype.
     */
    private record Move(RefExercice exercice, List<RefExerciceSet> sets) {

        /**
         * Série d'index donné, {@code null} si absente.
         */
        RefExerciceSet setAt(int index) {
            return index < sets.size() ? sets.get(index) : null;
        }
    }

    /**
     * Case Épaulé-Jeté : appariement des mouvements CL et JK par index. Le choix des séries
     * « complex » (Jeté ou Épaulé) suit {@link GenerationContext#preferJerkForComplex()}.
     */
    public void resolveCleanJerk(WeekContext wc, RefPlanning row) {
        GenerationContext ctx = wc.generation();
        int order = wc.increment(ExerciceType.CJ);
        if (ctx.goalCL() == null || ctx.goalJK() == null) {
            wc.addPlaceholder(row, CLEAN_JERK + SUFFIX_TO_DEFINE);
            return;
        }
        List<RefExercice> cleans = find(wc, ExerciceType.CL, ctx.goalCL(), order);
        List<RefExercice> jerks = find(wc, ExerciceType.JK, ctx.goalJK(), order);
        if (cleans.isEmpty() || jerks.isEmpty()) {
            wc.addPlaceholder(row, CLEAN_JERK + SUFFIX_TO_DEFINE);
            return;
        }
        int pairs = Math.min(cleans.size(), jerks.size());
        for (int i = 0; i < pairs; i++) {
            emitCombined(wc, row, cleans.get(i), jerks.get(i));
        }
    }

    private List<RefExercice> find(WeekContext wc, ExerciceType type, RefGoal goal, int order) {
        return wc.generation().exerciceCache().find(type, wc.weekTypeRef(), goal, order);
    }

    /**
     * Émet un exercice Épaulé-Jeté. Si l'Épaulé ou le Jeté n'a aucune série pour l'archétype,
     * la case retombe en « à définir ». Sinon, le type est déterminé par la première série
     * de l'Épaulé : « complex » (voir {@link #emitComplexCombined}) ou normal
     * (voir {@link #emitNormalCombined}).
     *
     * <p>Les séries CL et JK sont normalement identiques en base ; si leurs nombres
     * diffèrent, l'Épaulé fait foi : une série est émise par série CL, la série JK absente
     * étant traitée comme nulle.</p>
     */
    private void emitCombined(WeekContext wc, RefPlanning row, RefExercice clean, RefExercice jerk) {
        Archetype archetype = wc.generation().archetype();
        Move cleanMove = new Move(clean, seriesFactory.setsForArchetype(clean, archetype));
        Move jerkMove = new Move(jerk, seriesFactory.setsForArchetype(jerk, archetype));
        if (cleanMove.sets().isEmpty() || jerkMove.sets().isEmpty()) {
            wc.addPlaceholder(row, CLEAN_JERK + SUFFIX_TO_DEFINE);
            return;
        }
        if (isComplexSet(cleanMove.sets().get(0))) {
            emitComplexCombined(wc, row, cleanMove, jerkMove);
        } else {
            emitNormalCombined(wc, row, cleanMove, jerkMove);
        }
    }

    /**
     * Exercice « complex » (séries sans {@code rep_number}) : un seul mouvement, le point faible
     * de l'athlète (Jeté si {@code preferJerkForComplex}, sinon Épaulé). Le <b>nom</b> de
     * l'exercice est celui de ce seul mouvement (pas « {Épaulé} + {Jeté} »).
     */
    private void emitComplexCombined(WeekContext wc, RefPlanning row, Move clean, Move jerk) {
        boolean useJerk = wc.generation().preferJerkForComplex();
        String name = useJerk ? jerk.exercice().getExerciceName() : clean.exercice().getExerciceName();
        emitSeries(wc, wc.addExercice(row, name), clean, jerk);
    }

    /**
     * Exercice normal (séries avec {@code rep_number}) : nom composé
     * {@code "{Épaulé} + {Jeté}"}, une série combinée par série CL.
     */
    private void emitNormalCombined(WeekContext wc, RefPlanning row, Move clean, Move jerk) {
        String name = clean.exercice().getExerciceName() + " + " + jerk.exercice().getExerciceName();
        emitSeries(wc, wc.addExercice(row, name), clean, jerk);
    }

    /**
     * Émet une série par série CL ; chacune est « complex » ou normale selon ses propres valeurs.
     */
    private void emitSeries(WeekContext wc, ProgrammeExercice programmeExercice, Move clean, Move jerk) {
        for (int i = 0; i < clean.sets().size(); i++) {
            RefExerciceSet cleanSet = clean.sets().get(i);
            RefExerciceSet jerkSet = jerk.setAt(i);
            if (isComplexSet(cleanSet)) {
                emitComplexSeries(wc, programmeExercice, clean, jerk, i);
            } else {
                emitNormalSeries(wc, programmeExercice, cleanSet, jerkSet, clean.exercice());
            }
        }
    }

    /**
     * Série normale : combiné CL + JK (label combiné, charge sur la série CL, référence
     * Épaulé-Jeté).
     */
    private void emitNormalSeries(WeekContext wc, ProgrammeExercice programmeExercice,
                                  RefExerciceSet cleanSet, RefExerciceSet jerkSet, RefExercice clean) {
        String repsJK = jerkSet == null ? null : jerkSet.getRepNumber();
        ProgrammeSeries series = seriesFactory.newSeries(programmeExercice);
        series.setSetNumber(cleanSet.getSetNumber());
        series.setRepNumber(combinedRepLabel(cleanSet.getRepNumber(), repsJK));
        seriesFactory.applyCharge(series, wc.generation().finalGoals(), clean.getReference(),
                cleanSet.getWeight(), wc.basePercent());
        programmeExercice.getProgrammeSeries().add(series);
    }

    /**
     * Détecte une série <b>combinée « complex »</b> : {@code set_number} renseigné et
     * {@code rep_number} NULL. Un seul mouvement (CL ou JK) est alors émis.
     */
    private boolean isComplexSet(RefExerciceSet cleanSet) {
        return cleanSet.getSetNumber() != null && cleanSet.getRepNumber() == null;
    }

    /**
     * Émet une <b>unique</b> série pour un couple « complex » : le Jeté si
     * {@code preferJerkForComplex} et que la série JK d'index {@code index} existe, sinon
     * l'Épaulé. Aucun label combiné ; la charge s'appuie sur le poids de la série retenue.
     */
    private void emitComplexSeries(WeekContext wc, ProgrammeExercice programmeExercice,
                                   Move clean, Move jerk, int index) {
        RefExerciceSet jerkSet = jerk.setAt(index);
        boolean useJerk = wc.generation().preferJerkForComplex() && jerkSet != null;
        RefExerciceSet chosenSet = useJerk ? jerkSet : clean.sets().get(index);
        RefExercice chosenExercice = useJerk ? jerk.exercice() : clean.exercice();

        ProgrammeSeries series = seriesFactory.newSeries(programmeExercice);
        series.setSetNumber(chosenSet.getSetNumber());
        series.setRepNumber(chosenSet.getRepNumber());
        seriesFactory.applyCharge(series, wc.generation().finalGoals(), chosenExercice.getReference(),
                chosenSet.getWeight(), wc.basePercent());
        programmeExercice.getProgrammeSeries().add(series);
    }

    /**
     * Label de répétitions d'une série combinée (RG8), porté par {@code repNumber}.
     *
     * <ul>
     *   <li>CL et JK nuls → {@code null} (aucun label).</li>
     *   <li>reps égales → {@code "n (1 + 1) ou (n + n)"}.</li>
     *   <li>sinon → {@code "(repsCL + repsJK)"}, chaque reps absent remplacé par une chaîne vide.</li>
     * </ul>
     */
    private String combinedRepLabel(String repsCL, String repsJK) {
        if (repsCL == null && repsJK == null) {
            return null;
        }
        if (repsCL != null && repsCL.equals(repsJK)) {
            return repsCL + " (1 + 1) ou (" + repsCL + " + " + repsCL + ")";
        }
        return "(" + nullToEmpty(repsCL) + " + " + nullToEmpty(repsJK) + ")";
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
