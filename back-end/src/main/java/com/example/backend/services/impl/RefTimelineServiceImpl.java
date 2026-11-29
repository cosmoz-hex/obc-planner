package com.example.backend.services.impl;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.RefTimelineRequest;
import com.example.backend.dto.RefTimelineResponse;
import com.example.backend.dto.RefTimelineUpdateRequest;
import com.example.backend.entities.RefTimeline;
import com.example.backend.enums.Archetype;
import com.example.backend.exception.BusinessRuleException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.exception.ValidationException;
import com.example.backend.repositories.RefTimelineRepository;
import com.example.backend.services.apis.RefTimelineService;
import com.example.backend.services.mapper.RefTimelineMapper;
import com.example.backend.services.support.PageableSanitizer;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class RefTimelineServiceImpl implements RefTimelineService {

    /** Propriétés autorisées pour le tri côté serveur. */
    private static final Set<String> SORTABLE_FIELDS = Set.of("archetype", "weeks");

    /** Tri par défaut : archétype puis nombre de semaines croissants. */
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "archetype", "weeks");

    /** Durées de programme autorisées. */
    private static final Set<Integer> ALLOWED_WEEKS = Set.of(8, 12, 16);

    private final RefTimelineRepository refTimelineRepository;
    private final RefTimelineMapper refTimelineMapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RefTimelineResponse> findAll(Archetype archetype, Integer weeks, Pageable pageable) {
        return PageResponse.from(refTimelineRepository.findAllFiltered(
                archetype, weeks,
                PageableSanitizer.sanitize(pageable, SORTABLE_FIELDS, DEFAULT_SORT))
                .map(refTimelineMapper::toResponse));
    }

    @Override
    @Transactional(readOnly = true)
    public RefTimelineResponse findById(Integer refTimelineId) {
        return refTimelineMapper.toResponse(getOrThrow(refTimelineId));
    }

    @Override
    @Transactional
    public RefTimelineResponse create(RefTimelineRequest request) {
        if (!ALLOWED_WEEKS.contains(request.weeks())) {
            throw new ValidationException("Le nombre de semaines doit valoir 8, 12 ou 16.");
        }
        checkSize(request.weekTypes().size(), request.weeks());
        if (refTimelineRepository.existsByArchetypeAndWeeks(request.archetype(), request.weeks())) {
            throw new BusinessRuleException("Un rythme existe déjà pour cet archétype et ce nombre de semaines.");
        }
        RefTimeline saved = refTimelineRepository.save(refTimelineMapper.toEntity(request));
        return refTimelineMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public RefTimelineResponse update(Integer refTimelineId, RefTimelineUpdateRequest request) {
        RefTimeline entity = getOrThrow(refTimelineId);
        checkSize(request.weekTypes().size(), entity.getWeeks());
        refTimelineMapper.updateEntity(entity, request.weekTypes());
        return refTimelineMapper.toResponse(refTimelineRepository.save(entity));
    }

    @Override
    @Transactional
    public void delete(Integer refTimelineId) {
        refTimelineRepository.delete(getOrThrow(refTimelineId));
    }

    private void checkSize(int size, Integer weeks) {
        if (weeks == null || size != weeks) {
            throw new ValidationException("Le nombre de types de semaine doit être égal au nombre de semaines.");
        }
    }

    private RefTimeline getOrThrow(Integer refTimelineId) {
        return refTimelineRepository.findById(refTimelineId)
                .orElseThrow(() -> new ResourceNotFoundException("Rythme introuvable : " + refTimelineId));
    }
}
