package com.example.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/**
 * Payload de modification du format et des objectifs d'un programme existant.
 *
 * <p>Les annotations de validation dupliquent celles de {@link ProgrammeCreateRequest}
 * (les records ne se dérivent pas) ; la cohérence des domaines fonctionnels est garantie par
 * la validation de domaine partagée du service. L'athlète, l'évaluation et la synthèse ne sont
 * pas modifiables. La date de fin est recalculée côté serveur.</p>
 */
public record ProgrammeUpdateRequest(
        @NotNull @Min(8) @Max(16) Integer weeks,
        @NotNull @Min(3) @Max(5) Integer frequency,
        @Min(90) @Max(150) Integer duration,
        @NotNull LocalDate startDate,
        @NotNull @Min(1) Integer snatchGoal,
        @NotNull @Min(1) Integer cjGoal,
        @NotNull @Min(1) Integer frontSquatGoal,
        @NotNull @Min(1) Integer backSquatGoal,
        @NotNull @Min(1) Integer snatchPullGoal,
        @NotNull @Min(1) Integer cjPullGoal
) {

    /**
     * Projette cette requête sur les paramètres de génération, pour l'évaluation source du programme.
     *
     * @param evaluationId identifiant de l'évaluation source du programme
     */
    public ProgrammeGenerationRequest toGenerationRequest(Integer evaluationId) {
        return new ProgrammeGenerationRequest(
                evaluationId, weeks, frequency, duration, startDate, snatchGoal, cjGoal,
                frontSquatGoal, backSquatGoal, snatchPullGoal, cjPullGoal);
    }
}
