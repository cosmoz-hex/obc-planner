package com.example.backend.services.impl;

import com.example.backend.dto.EvaluationCreatedResponse;
import com.example.backend.dto.EvaluationDetailResponse;
import com.example.backend.dto.EvaluationRequest;
import com.example.backend.dto.EvaluationResponse;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.ProgrammeProfileRequest;
import com.example.backend.entities.Athlete;
import com.example.backend.entities.EvalDetail;
import com.example.backend.entities.EvalSummary;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.exception.ValidationException;
import com.example.backend.repositories.AthleteRepository;
import com.example.backend.repositories.EvalDetailRepository;
import com.example.backend.repositories.EvaluationRepository;
import com.example.backend.services.apis.EvaluationService;
import com.example.backend.services.mapper.EvaluationMapper;
import com.example.backend.services.support.PageableSanitizer;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class EvaluationServiceImpl implements EvaluationService {

    /**
     * Propriétés de tri autorisées côté serveur (protection contre le tri
     * arbitraire), mappées vers leur chemin JPQL. Les colonnes de l'athlète
     * vivent sur la relation jointe {@code athlete}.
     */
    private static final Map<String, String> SORTABLE_FIELDS = Map.of(
            "evaluationDate", "evaluationDate",
            "firstName", "athlete.firstName",
            "lastName", "athlete.lastName",
            "archetype", "archetype",
            "strengthSpeed", "strengthSpeed",
            "technique", "technique",
            "endurance", "endurance"
    );

    /** Tri par défaut : date d'évaluation décroissante. */
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "evaluationDate");

    private final EvaluationRepository evaluationRepository;
    private final EvalDetailRepository evalDetailRepository;
    private final AthleteRepository athleteRepository;
    private final EvaluationMapper evaluationMapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<EvaluationResponse> findAll(Pageable pageable) {
        Page<EvaluationResponse> page = evaluationRepository.findAllProjected(
                PageableSanitizer.sanitize(pageable, SORTABLE_FIELDS, DEFAULT_SORT));
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public EvaluationDetailResponse findById(Integer evaluationId) {
        EvalSummary summary = getOrThrow(evaluationId);
        List<EvalDetail> details =
                evalDetailRepository.findByEvaluation_EvaluationIdOrderByEvaluationDetailIdAsc(evaluationId);
        return evaluationMapper.toDetailResponse(summary, details);
    }

    @Override
    @Transactional
    public EvaluationCreatedResponse create(EvaluationRequest request) {
        Athlete athlete = getAthleteOrThrow(request.athleteId());

        EvalSummary summary = evaluationRepository.save(evaluationMapper.toSummary(request, athlete));
        saveDetails(request, summary);

        return new EvaluationCreatedResponse(summary.getEvaluationId());
    }

    @Override
    @Transactional
    public void update(Integer evaluationId, EvaluationRequest request) {
        EvalSummary summary = getOrThrow(evaluationId);

        // Bilan : mise à jour en place (identité et FK préservées, ex. programmes).
        evaluationMapper.updateSummary(summary, request);
        evaluationRepository.save(summary);

        // Détail : remplacement intégral (delete + insert).
        evalDetailRepository.deleteAllByEvaluationId(evaluationId);
        saveDetails(request, summary);
    }

    @Override
    @Transactional
    public EvalSummary resolveForProgramme(Integer athleteId, Integer evaluationId,
                                           ProgrammeProfileRequest profile) {
        Athlete athlete = getAthleteOrThrow(athleteId);

        // Cas (a) : aucune évaluation sélectionnée → nouvelle évaluation, sans mesure.
        if (evaluationId == null) {
            return evaluationRepository.save(
                    evaluationMapper.toNewSummary(profile, athlete, LocalDate.now()));
        }

        EvalSummary source = getOrThrow(evaluationId);
        if (!Objects.equals(source.getAthlete().getAthleteId(), athleteId)) {
            throw new ValidationException(
                    "L'évaluation " + evaluationId + " n'appartient pas à l'athlète " + athleteId + ".");
        }

        // Cas (b) : synthèse identique → réutilisation, aucune écriture.
        if (evaluationMapper.matches(source, profile)) {
            return source;
        }

        // Cas (c) : duplication ; la source et ses eval_details ne sont que lus.
        EvalSummary duplicated = evaluationRepository.save(
                evaluationMapper.toDuplicatedSummary(source, profile, LocalDate.now()));
        List<EvalDetail> copies = evalDetailRepository
                .findByEvaluation_EvaluationIdOrderByEvaluationDetailIdAsc(evaluationId).stream()
                .map(detail -> evaluationMapper.copyDetail(detail, duplicated))
                .toList();
        evalDetailRepository.saveAll(copies);
        return duplicated;
    }

    /** Persiste les lignes de détail de la requête rattachées au bilan. */
    private void saveDetails(EvaluationRequest request, EvalSummary summary) {
        if (request.details() != null && !request.details().isEmpty()) {
            List<EvalDetail> details = request.details().stream()
                    .map(detail -> evaluationMapper.toDetail(detail, summary))
                    .toList();
            evalDetailRepository.saveAll(details);
        }
    }

    @Override
    @Transactional
    public void delete(Integer evaluationId) {
        if (!evaluationRepository.existsById(evaluationId)) {
            throw new ResourceNotFoundException("Évaluation introuvable : " + evaluationId);
        }
        // Les lignes eval_details associées sont supprimées en cascade (FK ON DELETE CASCADE).
        evaluationRepository.deleteById(evaluationId);
    }

    private EvalSummary getOrThrow(Integer evaluationId) {
        return evaluationRepository.findById(evaluationId)
                .orElseThrow(() -> new ResourceNotFoundException("Évaluation introuvable : " + evaluationId));
    }

    private Athlete getAthleteOrThrow(Integer athleteId) {
        return athleteRepository.findById(athleteId)
                .orElseThrow(() -> new ResourceNotFoundException("Athlète introuvable : " + athleteId));
    }
}
