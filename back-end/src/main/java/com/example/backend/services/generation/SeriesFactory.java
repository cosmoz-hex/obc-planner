package com.example.backend.services.generation;

import com.example.backend.entities.ProgrammeExercice;
import com.example.backend.entities.ProgrammeSeries;
import com.example.backend.entities.RefExercice;
import com.example.backend.entities.RefExerciceSet;
import com.example.backend.enums.Archetype;
import com.example.backend.enums.RefReference;
import com.example.backend.utils.ProgrammeChargeCalculator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

/**
 * Outils communs de construction des séries : sélection des séries de référence par
 * archétype, création d'une série et calcul de ses charges.
 */
@Component
@RequiredArgsConstructor
public class SeriesFactory {

    private final ProgrammeChargeCalculator chargeCalculator;

    /**
     * Séries d'un exercice pour un archétype donné, triées par identifiant croissant. Le tri
     * garantit un ordre stable (ordre d'insertion) pour l'appariement par index des mouvements
     * combinés (Épaulé/Jeté) et pour l'affichage des séries simples.
     */
    public List<RefExerciceSet> setsForArchetype(RefExercice exercice, Archetype archetype) {
        return exercice.getSets().stream()
                .filter(set -> set.getArchetype() == archetype)
                .sorted(Comparator.comparing(RefExerciceSet::getRefExerciceSetId))
                .toList();
    }

    /**
     * Crée une {@link ProgrammeSeries} rattachée à un exercice (valeurs à compléter).
     */
    public ProgrammeSeries newSeries(ProgrammeExercice exercice) {
        ProgrammeSeries series = new ProgrammeSeries();
        series.setProgrammeExercice(exercice);
        return series;
    }

    /**
     * Applique les charges min/max d'une série si référence, poids et cible finale sont présents.
     */
    public void applyCharge(ProgrammeSeries series, FinalGoals finalGoals, RefReference reference,
                            BigDecimal weight, int basePercent) {
        if (reference == null || weight == null) {
            return;
        }
        Integer finalGoal = finalGoals.goalOf(reference);
        if (finalGoal == null) {
            return;
        }
        double weekBase = chargeCalculator.weekBase(finalGoal, basePercent);
        series.setMinWeight(chargeCalculator.minWeight(weekBase, weight));
        series.setMaxWeight(chargeCalculator.maxWeight(weekBase, weight));
    }
}
