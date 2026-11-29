package com.example.backend.controllers;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.RefTimelineRequest;
import com.example.backend.dto.RefTimelineResponse;
import com.example.backend.dto.RefTimelineUpdateRequest;
import com.example.backend.enums.Archetype;
import com.example.backend.services.apis.RefTimelineService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * API REST de gestion des rythmes (timelines) de référence. Pagination, filtres
 * (archétype, nombre de semaines) et tri sont gérés côté serveur.
 */
@RestController
@RequestMapping("/ref-timelines")
@RequiredArgsConstructor
public class RefTimelineController {

    private final RefTimelineService refTimelineService;

    /**
     * Liste paginée des rythmes. {@code size=0} (ou absent) désactive la pagination
     * en transmettant un {@link Pageable} non paginé, tri conservé.
     */
    @GetMapping
    public PageResponse<RefTimelineResponse> list(
            @RequestParam(required = false) Archetype archetype,
            @RequestParam(required = false) Integer weeks,
            @RequestParam(name = "size", required = false) Integer size,
            Pageable pageable) {
        Pageable effective = (size == null || size == 0) ? Pageable.unpaged(pageable.getSort()) : pageable;
        return refTimelineService.findAll(archetype, weeks, effective);
    }

    @GetMapping("/{refTimelineId}")
    public RefTimelineResponse get(@PathVariable Integer refTimelineId) {
        return refTimelineService.findById(refTimelineId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RefTimelineResponse create(@Valid @RequestBody RefTimelineRequest request) {
        return refTimelineService.create(request);
    }

    @PutMapping("/{refTimelineId}")
    public RefTimelineResponse update(@PathVariable Integer refTimelineId,
                                      @Valid @RequestBody RefTimelineUpdateRequest request) {
        return refTimelineService.update(refTimelineId, request);
    }

    @DeleteMapping("/{refTimelineId}")
    public ResponseEntity<Void> delete(@PathVariable Integer refTimelineId) {
        refTimelineService.delete(refTimelineId);
        return ResponseEntity.noContent().build();
    }
}
