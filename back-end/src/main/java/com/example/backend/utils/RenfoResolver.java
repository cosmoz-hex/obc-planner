package com.example.backend.utils;

import com.example.backend.entities.RefExercice;
import com.example.backend.enums.ExerciceType;
import com.example.backend.enums.RefGoal;
import com.example.backend.repositories.RefExerciceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

/**
 * Sélection des exercices de <b>Renfo spécifique</b> ({@code RF}) du moteur de génération.
 *
 * <p>Trois files indépendantes (Arraché {@code SN}, Épaulé {@code CL}, Jeté {@code JK}),
 * chacune constituée des exercices {@code RF} du goal composé
 * {@code {mouvement}_{objectif technique de l'évaluation}}, triés par {@code refExerciceId}.
 * L'exercice de la semaine est {@code (weekNumber - 1) % taille_de_la_file}. L'émission
 * de l'exercice (charges, séries) reste du ressort du moteur.</p>
 */
@Component
@RequiredArgsConstructor
public class RenfoResolver {

    private final RefExerciceRepository refExerciceRepository;

    /** Files de renfo par mouvement (listes vides si objectif technique absent). */
    public record RenfoQueues(List<RefExercice> snatch, List<RefExercice> clean, List<RefExercice> jerk) {
    }

    /**
     * Construit les 3 files, à appeler UNE SEULE FOIS par génération (hors boucle des semaines).
     */
    public RenfoQueues buildQueues(String snatchTechnique, String cleanTechnique, String jerkTechnique) {
        return new RenfoQueues(
                findRenfoExercices(composeRenfoGoal("SN", snatchTechnique)),
                findRenfoExercices(composeRenfoGoal("CL", cleanTechnique)),
                findRenfoExercices(composeRenfoGoal("JK", jerkTechnique)));
    }

    /**
     * Exercice de la case RF : le rang ordinal de la case dans la semaine (1 = arraché,
     * 2 = épaulé, 3 = jeté) désigne la file ; vide si rang hors 1..3 ou file vide
     * (le moteur retombe alors en « à définir »).
     */
    public Optional<RefExercice> select(RenfoQueues queues, int rfRank, int weekNumber) {
        List<RefExercice> list = switch (rfRank) {
            case 1 -> queues.snatch();
            case 2 -> queues.clean();
            case 3 -> queues.jerk();
            default -> List.of();
        };
        if (list.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(list.get((weekNumber - 1) % list.size()));
    }

    /**
     * Compose le goal {@code {mouvement}_{objectif technique}} ; {@code null} si l'objectif
     * technique est absent.
     */
    private RefGoal composeRenfoGoal(String movementPrefix, String evalTechnique) {
        return evalTechnique == null || evalTechnique.isBlank()
                ? null
                : RefGoal.valueOf(movementPrefix + "_" + evalTechnique);
    }

    /**
     * Exercices {@code RF} du goal, triés par {@code refExerciceId} ; liste vide si goal nul.
     */
    private List<RefExercice> findRenfoExercices(RefGoal goal) {
        return goal == null
                ? List.of()
                : refExerciceRepository.findByExerciceTypeAndGoalOrderByRefExerciceIdAsc(ExerciceType.RF, goal);
    }
}