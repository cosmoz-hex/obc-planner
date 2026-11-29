package com.example.backend.dto;

import com.example.backend.enums.Archetype;
import com.example.backend.enums.ProgrammeWeekType;

import java.util.List;

/**
 * Représentation d'un rythme de référence renvoyée au frontend.
 */
public record RefTimelineResponse(
        Integer refTimelineId,
        Archetype archetype,
        Integer weeks,
        List<ProgrammeWeekType> weekTypes
) {
}
