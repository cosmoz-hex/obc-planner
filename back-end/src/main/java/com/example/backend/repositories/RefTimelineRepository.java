package com.example.backend.repositories;

import com.example.backend.entities.RefTimeline;
import com.example.backend.enums.Archetype;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/**
 * Accès aux données des timelines de référence.
 *
 * <p>Lecture par le moteur de génération (résolution de la séquence de types de
 * semaine d'un couple archétype/durée, unique en base via
 * {@code uq_ref_timelines_1}) et CRUD du référentiel (liste filtrée paginée,
 * contrôle d'unicité à la création).</p>
 */
public interface RefTimelineRepository extends JpaRepository<RefTimeline, Integer> {

    /** Timeline d'un archétype pour une durée de programme donnée. */
    Optional<RefTimeline> findByArchetypeAndWeeks(Archetype archetype, Integer weeks);

    /**
     * Liste paginée, filtrable (archétype, nombre de semaines) et triable côté serveur.
     * Un filtre {@code null} est désactivé. Retourne les entités : la conversion de
     * {@code timeline} en liste de types est faite par le mapper.
     */
    @Query("""
            SELECT t
            FROM RefTimeline t
            WHERE (:archetype IS NULL OR t.archetype = :archetype)
              AND (:weeks IS NULL OR t.weeks = :weeks)
            """)
    Page<RefTimeline> findAllFiltered(
            @Param("archetype") Archetype archetype,
            @Param("weeks") Integer weeks,
            Pageable pageable
    );

    /** Indique si un rythme existe déjà pour ce couple (archétype, nombre de semaines). */
    boolean existsByArchetypeAndWeeks(Archetype archetype, Integer weeks);
}
