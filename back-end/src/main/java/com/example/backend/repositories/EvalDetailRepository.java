package com.example.backend.repositories;

import com.example.backend.entities.EvalDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/** Accès aux lignes de détail d'évaluation ({@code eval_details}). */
public interface EvalDetailRepository extends JpaRepository<EvalDetail, Integer> {

    /** Lignes de détail d'une évaluation, dans l'ordre de leur identifiant. */
    List<EvalDetail> findByEvaluation_EvaluationIdOrderByEvaluationDetailIdAsc(Integer evaluationId);

    /**
     * Lignes de détail d'une évaluation limitées aux codes de mesure fournis, dans l'ordre
     * de leur identifiant.
     */
    List<EvalDetail> findByEvaluation_EvaluationIdAndExerciceCodeInOrderByEvaluationDetailIdAsc(
            Integer evaluationId, Collection<String> exerciceCodes);

    /**
     * Supprime en une requête toutes les lignes de détail d'une évaluation (remplacement
     * en édition). Le contexte de persistance est vidé en base avant l'exécution.
     */
    @Modifying(flushAutomatically = true)
    @Query("DELETE FROM EvalDetail d WHERE d.evaluation.evaluationId = :evaluationId")
    void deleteAllByEvaluationId(@Param("evaluationId") Integer evaluationId);
}
