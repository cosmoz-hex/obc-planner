package com.example.backend.services.generation;

import com.example.backend.dto.ProgrammeGenerationRequest;
import com.example.backend.entities.ProgrammeWeek;
import com.example.backend.enums.RefReference;
import com.example.backend.utils.ProgrammeChargeCalculator;

/**
 * Cibles finales (kg) des 6 mouvements de référence, lues telles quelles dans la requête.
 * Aucun calcul ni valeur de repli : les valeurs sont validées en amont (création) ou
 * relues de {@code programmes} (actualisation).
 */
public record FinalGoals(Integer snatch, Integer cj, Integer backSquat, Integer frontSquat,
                         Integer snatchPull, Integer cjPull) {

    /**
     * Construit les cibles finales depuis les paramètres de génération.
     */
    public static FinalGoals of(ProgrammeGenerationRequest request) {
        return new FinalGoals(request.snatchGoal(), request.cjGoal(), request.backSquatGoal(),
                request.frontSquatGoal(), request.snatchPullGoal(), request.cjPullGoal());
    }

    /**
     * Cible finale d'une référence de charge ; {@code null} si la référence ou la cible est absente
     * (aucune charge ne doit alors être calculée).
     */
    public Integer goalOf(RefReference reference) {
        if (reference == null) {
            return null;
        }
        return switch (reference) {
            case SN -> snatch;
            case CJ -> cj;
            case BS -> backSquat;
            case FS -> frontSquat;
            case SP -> snatchPull;
            case CP -> cjPull;
        };
    }

    /**
     * Renseigne les 6 objectifs de semaine ({@code cible × base_percent / 100}, arrondi unique).
     */
    public void applyWeekGoals(ProgrammeWeek week, ProgrammeChargeCalculator calculator, int basePercent) {
        week.setSnatchGoal(calculator.weekGoal(snatch, basePercent));
        week.setCjGoal(calculator.weekGoal(cj, basePercent));
        week.setBackSquatGoal(calculator.weekGoal(backSquat, basePercent));
        week.setFrontSquatGoal(calculator.weekGoal(frontSquat, basePercent));
        week.setSnatchPullGoal(calculator.weekGoal(snatchPull, basePercent));
        week.setCjPullGoal(calculator.weekGoal(cjPull, basePercent));
    }
}
