package com.example.backend.services.impl;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.RefPlanningRequest;
import com.example.backend.dto.RefPlanningResponse;
import com.example.backend.entities.RefPlanning;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repositories.RefPlanningRepository;
import com.example.backend.services.apis.RefPlanningService;
import com.example.backend.services.support.PageableSanitizer;
import com.example.backend.services.mapper.RefPlanningMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class RefPlanningServiceImpl implements RefPlanningService {

    /**
     * Propriétés autorisées pour le tri côté serveur (protection contre le tri arbitraire).
     */
    private static final Set<String> SORTABLE_FIELDS =
            Set.of("weeksNumbers", "trainingOrder", "exerciceOrder", "exerciceType");

    /** Tri par défaut : semaines, ordre de séance puis ordre d'exercice. */
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "weeksNumbers", "trainingOrder", "exerciceOrder");

    private final RefPlanningRepository refPlanningRepository;
    private final RefPlanningMapper refPlanningMapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RefPlanningResponse> findAll(Integer weeksNumbers, Integer trainingOrder, Pageable pageable) {
        return PageResponse.from(refPlanningRepository.findAllFiltered(
                weeksNumbers, trainingOrder,
                PageableSanitizer.sanitize(pageable, SORTABLE_FIELDS, DEFAULT_SORT)));
    }

    @Override
    @Transactional(readOnly = true)
    public RefPlanningResponse findById(Integer refPlanningId) {
        return refPlanningMapper.toResponse(getOrThrow(refPlanningId));
    }

    @Override
    @Transactional
    public RefPlanningResponse create(RefPlanningRequest request) {
        RefPlanning saved = refPlanningRepository.save(refPlanningMapper.toEntity(request));
        return refPlanningMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public RefPlanningResponse update(Integer refPlanningId, RefPlanningRequest request) {
        RefPlanning refPlanning = getOrThrow(refPlanningId);
        refPlanningMapper.updateEntity(refPlanning, request);
        return refPlanningMapper.toResponse(refPlanningRepository.save(refPlanning));
    }

    @Override
    @Transactional
    public void delete(Integer refPlanningId) {
        RefPlanning refPlanning = getOrThrow(refPlanningId);
        refPlanningRepository.delete(refPlanning);
    }

    private RefPlanning getOrThrow(Integer refPlanningId) {
        return refPlanningRepository.findById(refPlanningId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Ligne de planning introuvable : " + refPlanningId));
    }
}
