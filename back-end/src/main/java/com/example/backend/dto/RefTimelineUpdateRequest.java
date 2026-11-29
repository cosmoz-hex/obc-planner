package com.example.backend.dto;

import com.example.backend.enums.ProgrammeWeekType;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Payload de modification d'un rythme de référence : seule la séquence des types
 * de semaine est modifiable (archétype et nombre de semaines sont immuables).
 */
public record RefTimelineUpdateRequest(
        @NotNull @NotEmpty List<@NotNull ProgrammeWeekType> weekTypes
) {
}
