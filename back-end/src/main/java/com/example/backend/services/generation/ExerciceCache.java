package com.example.backend.services.generation;

import com.example.backend.entities.RefExercice;
import com.example.backend.enums.ExerciceType;
import com.example.backend.enums.RefGoal;
import com.example.backend.enums.WeekTypeRef;
import com.example.backend.repositories.RefExerciceRepository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Cache local (durée d'une génération) des exercices de référence par case, pour éviter
 * le N+1 sur les semaines.
 */
public final class ExerciceCache {

    private final RefExerciceRepository repository;
    private final Map<Key, List<RefExercice>> cache = new HashMap<>();

    /** Crée un cache vide adossé au repository des exercices de référence. */
    public ExerciceCache(RefExerciceRepository repository) {
        this.repository = repository;
    }

    /**
     * Exercices de référence d'une case (type, type de semaine, objectif, ordre dans la séance).
     */
    public List<RefExercice> find(ExerciceType type, WeekTypeRef weekType, RefGoal goal, int order) {
        return cache.computeIfAbsent(
                new Key(type, weekType, goal, order),
                key -> repository.findByExerciceTypeAndWeekTypeAndGoalAndTrainingOrder(
                        key.type(), key.weekType(), key.goal(), key.order()));
    }

    private record Key(ExerciceType type, WeekTypeRef weekType, RefGoal goal, Integer order) {
    }
}
