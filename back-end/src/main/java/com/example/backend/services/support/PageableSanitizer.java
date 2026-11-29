package com.example.backend.services.support;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Map;
import java.util.Set;

/**
 * Assainit les {@link Pageable} reçus de l'API : tris restreints à une liste blanche
 * (protection contre le tri arbitraire) et taille de page bornée.
 *
 * <p>Un {@link Pageable} non paginé (déclenché par {@code size=0} côté API) est conservé
 * tel quel, tous les résultats étant retournés, avec un tri assaini.</p>
 */
public final class PageableSanitizer {

    /** Taille de page maximale autorisée (protection contre les requêtes trop larges). */
    public static final int MAX_PAGE_SIZE = 100;

    private PageableSanitizer() {
    }

    /**
     * Ne conserve que les tris sur des champs autorisés ; applique {@code defaultSort} si aucun ne reste.
     *
     * @param pageable       pagination demandée
     * @param sortableFields propriétés triables (noms exposés = propriétés JPA)
     * @param defaultSort    tri appliqué si aucun tri autorisé n'est demandé
     * @return pagination assainie
     */
    public static Pageable sanitize(Pageable pageable, Set<String> sortableFields, Sort defaultSort) {
        Sort sanitized = Sort.by(pageable.getSort().stream()
                .filter(order -> sortableFields.contains(order.getProperty()))
                .toList());
        return build(pageable, sanitized, defaultSort);
    }

    /**
     * Comme {@link #sanitize(Pageable, Set, Sort)}, en traduisant le nom exposé vers la propriété JPA.
     *
     * @param pageable       pagination demandée
     * @param sortableFields nom exposé -> propriété JPA (chemin JPQL)
     * @param defaultSort    tri appliqué si aucun tri autorisé n'est demandé
     * @return pagination assainie
     */
    public static Pageable sanitize(Pageable pageable, Map<String, String> sortableFields, Sort defaultSort) {
        Sort sanitized = Sort.by(pageable.getSort().stream()
                .filter(order -> sortableFields.containsKey(order.getProperty()))
                .map(order -> order.withProperty(sortableFields.get(order.getProperty())))
                .toList());
        return build(pageable, sanitized, defaultSort);
    }

    private static Pageable build(Pageable pageable, Sort sanitized, Sort defaultSort) {
        Sort sort = sanitized.isUnsorted() ? defaultSort : sanitized;
        if (pageable.isUnpaged()) {
            return Pageable.unpaged(sort);
        }
        int size = Math.clamp(pageable.getPageSize(), 1, MAX_PAGE_SIZE);
        return PageRequest.of(pageable.getPageNumber(), size, sort);
    }
}