package fr.sogodogo.ged.document;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    /**
     * @param pattern motif LIKE dont les caractères spéciaux sont précédés de « ! »
     * @param category nom exact, ou chaîne vide pour toutes les catégories
     */
    @EntityGraph(attributePaths = {"category", "uploadedBy"})
    @Query("""
            select d from Document d left join d.category c
            where (:category = '' or c.name = :category)
              and (lower(function('unaccent', d.displayName)) like lower(function('unaccent', :pattern)) escape '!'
                or lower(function('unaccent', d.originalName)) like lower(function('unaccent', :pattern)) escape '!'
                or lower(function('unaccent', d.description)) like lower(function('unaccent', :pattern)) escape '!')
            """)
    Page<Document> search(String pattern, String category, Pageable pageable);

    Optional<Document> findByUuid(UUID uuid);

    /** Une suppression simultanée attend la fin de la première, puis ne trouve plus rien. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Document> findForDeletionByUuid(UUID uuid);

    List<Document> findByUuidIn(Collection<UUID> uuids);

    long countByCreatedAtGreaterThanEqual(Instant since);
}
