package com.example.backend.services.apis;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.RefTimelineRequest;
import com.example.backend.dto.RefTimelineResponse;
import com.example.backend.dto.RefTimelineUpdateRequest;
import com.example.backend.enums.Archetype;
import org.springframework.data.domain.Pageable;

/** Opérations métier sur les rythmes (timelines) de référence. */
public interface RefTimelineService {

    /** Liste paginée, filtrée (archétype, nombre de semaines) et triée côté serveur. */
    PageResponse<RefTimelineResponse> findAll(Archetype archetype, Integer weeks, Pageable pageable);

    /** Consultation d'un rythme par son identifiant. */
    RefTimelineResponse findById(Integer refTimelineId);

    /** Création d'un rythme (couple archétype / nombre de semaines unique). */
    RefTimelineResponse create(RefTimelineRequest request);

    /** Modification de la séquence de types de semaine d'un rythme existant. */
    RefTimelineResponse update(Integer refTimelineId, RefTimelineUpdateRequest request);

    /** Suppression d'un rythme (sans restriction). */
    void delete(Integer refTimelineId);
}
