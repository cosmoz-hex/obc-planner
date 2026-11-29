package com.example.backend.services.generation;

import com.example.backend.entities.RefExercice;
import com.example.backend.enums.Archetype;
import com.example.backend.enums.ExerciceType;
import com.example.backend.enums.RefGoal;
import com.example.backend.utils.RenfoResolver;

import java.util.Deque;
import java.util.List;

/**
 * Valeurs fixes d'une génération de programme, calculées une fois avant la boucle des semaines.
 *
 * <p>{@code musculationGroups} est la file rotative GLOBALE de groupes d'exercices alternatifs
 * (mutable : le curseur avance à chaque case Musculation, sans reset entre semaines).</p>
 *
 * @param preferJerkForComplex arbitrage des séries « complex » (true → Jeté, false → Épaulé)
 */
public record GenerationContext(FinalGoals finalGoals, Archetype archetype,
                                RefGoal goalSN, RefGoal goalCL, RefGoal goalJK, RefGoal goalSQ, RefGoal goalPL,
                                RenfoResolver.RenfoQueues renfoQueues,
                                Deque<List<RefExercice>> musculationGroups,
                                ExerciceCache exerciceCache,
                                boolean preferJerkForComplex) {

    /**
     * Objectif des mouvements simples (Arraché, Squat, Tirage) ; {@code null} pour les autres types.
     */
    public RefGoal simpleGoal(ExerciceType type) {
        return switch (type) {
            case SN -> goalSN;
            case SQ -> goalSQ;
            case PL -> goalPL;
            default -> null;
        };
    }
}
