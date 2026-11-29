package com.example.backend.services.mapper;

import com.example.backend.dto.RefTimelineRequest;
import com.example.backend.dto.RefTimelineResponse;
import com.example.backend.entities.RefTimeline;
import com.example.backend.enums.ProgrammeWeekType;
import com.example.backend.exception.BusinessRuleException;

import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Conversions entre l'entité {@link RefTimeline} et ses DTOs.
 *
 * <p>Format de stockage de {@code timeline} : types en majuscules séparés par
 * {@value #SEPARATOR} sans espace (ex. {@code F/T/S/PC}), identique à celui lu par le
 * moteur de génération ({@code TIMELINE_SEPARATOR}). Les valeurs de l'enum
 * {@code Archetype} correspondent directement aux codes de la colonne
 * {@code archetype} ({@code @Enumerated(STRING)}).</p>
 *
 * <p>Lecture défensive : une valeur {@code timeline} illisible (type inconnu) lève
 * une {@link BusinessRuleException} explicite (409) plutôt qu'une erreur 500.</p>
 */
@Component
public class RefTimelineMapper {

    /** Séparateur de la chaîne stockée (même valeur que le moteur de génération). */
    public static final String SEPARATOR = "/";

    public RefTimeline toEntity(RefTimelineRequest request) {
        RefTimeline entity = new RefTimeline();
        entity.setArchetype(request.archetype());
        entity.setWeeks(request.weeks());
        entity.setTimeline(join(request.weekTypes()));
        return entity;
    }

    /** Met à jour uniquement la séquence (archétype et semaines sont immuables). */
    public void updateEntity(RefTimeline entity, List<ProgrammeWeekType> weekTypes) {
        entity.setTimeline(join(weekTypes));
    }

    public RefTimelineResponse toResponse(RefTimeline entity) {
        return new RefTimelineResponse(
                entity.getRefTimelineId(),
                entity.getArchetype(),
                entity.getWeeks(),
                split(entity)
        );
    }

    private String join(List<ProgrammeWeekType> weekTypes) {
        return weekTypes.stream().map(Enum::name).collect(Collectors.joining(SEPARATOR));
    }

    private List<ProgrammeWeekType> split(RefTimeline entity) {
        try {
            return Arrays.stream(entity.getTimeline().split(SEPARATOR))
                    .map(ProgrammeWeekType::valueOf)
                    .toList();
        } catch (IllegalArgumentException e) {
            throw new BusinessRuleException("Le rythme de référence " + entity.getRefTimelineId()
                    + " contient un type de semaine illisible.");
        }
    }
}
