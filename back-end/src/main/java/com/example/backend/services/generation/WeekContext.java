package com.example.backend.services.generation;

import com.example.backend.entities.ProgrammeExercice;
import com.example.backend.entities.ProgrammeTraining;
import com.example.backend.entities.ProgrammeWeek;
import com.example.backend.entities.RefPlanning;
import com.example.backend.enums.ExerciceType;
import com.example.backend.enums.WeekTypeRef;

import java.util.HashMap;
import java.util.Map;

/**
 * État d'une semaine en cours de génération : semaine, séances créées à la demande
 * (indexées par numéro de séance) et compteurs d'ordre par type d'exercice (réinitialisés
 * à chaque semaine).
 */
public final class WeekContext {

    private final GenerationContext generation;
    private final ProgrammeWeek week;
    private final int weekNumber;
    private final int basePercent;
    private final WeekTypeRef weekTypeRef;
    private final Map<Integer, ProgrammeTraining> trainings = new HashMap<>();
    private final Map<ExerciceType, Integer> counters = new HashMap<>();

    /**
     * @param weekTypeRef type de semaine du référentiel ; {@code null} pour une semaine PC
     *                    (aucune résolution de protocole)
     */
    public WeekContext(GenerationContext generation, ProgrammeWeek week, int weekNumber, int basePercent,
                       WeekTypeRef weekTypeRef) {
        this.generation = generation;
        this.week = week;
        this.weekNumber = weekNumber;
        this.basePercent = basePercent;
        this.weekTypeRef = weekTypeRef;
    }

    public GenerationContext generation() {
        return generation;
    }

    public int weekNumber() {
        return weekNumber;
    }

    public int basePercent() {
        return basePercent;
    }

    public WeekTypeRef weekTypeRef() {
        return weekTypeRef;
    }

    /**
     * Incrémente et retourne le compteur d'ordre du type d'exercice (rang dans la semaine).
     */
    public int increment(ExerciceType type) {
        return counters.merge(type, 1, Integer::sum);
    }

    /**
     * Crée un {@link ProgrammeExercice} (nom + {@code exerciceOrder} de la case) rattaché à la
     * séance de la case (récupérée ou créée), et le retourne pour y accrocher ses séries.
     */
    public ProgrammeExercice addExercice(RefPlanning row, String name) {
        ProgrammeTraining training = training(row.getTrainingOrder());
        ProgrammeExercice exercice = new ProgrammeExercice();
        exercice.setProgrammeTraining(training);
        exercice.setExerciceOrder(row.getExerciceOrder());
        exercice.setExerciceName(name);
        training.getProgrammeExercices().add(exercice);
        return exercice;
    }

    /**
     * Ajoute une case à libellé fixe (« à définir », Pliométrie / Cardio) : un exercice sans série.
     */
    public void addPlaceholder(RefPlanning row, String label) {
        addExercice(row, label);
    }

    private ProgrammeTraining training(Integer trainingNumber) {
        return trainings.computeIfAbsent(trainingNumber, number -> {
            ProgrammeTraining training = new ProgrammeTraining();
            training.setProgrammeWeek(week);
            training.setTrainingNumber(number);
            week.getProgrammeTrainings().add(training);
            return training;
        });
    }
}
