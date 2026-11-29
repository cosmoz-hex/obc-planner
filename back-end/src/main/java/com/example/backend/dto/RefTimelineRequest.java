package com.example.backend.dto;

import com.example.backend.enums.Archetype;
import com.example.backend.enums.ProgrammeWeekType;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Payload de création d'un rythme (timeline) de référence.
 * La cohérence {@code weeks} ∈ {8, 12, 16} et {@code weekTypes.size() == weeks}
 * est contrôlée par le service.
 */
public record RefTimelineRequest(
        @NotNull Archetype archetype,
        @NotNull Integer weeks,
        @NotNull @NotEmpty List<@NotNull ProgrammeWeekType> weekTypes
) {
}
