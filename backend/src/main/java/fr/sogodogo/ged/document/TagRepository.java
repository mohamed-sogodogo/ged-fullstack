package fr.sogodogo.ged.document;

import java.util.Collection;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface TagRepository extends JpaRepository<Tag, Long> {

    /** Sans erreur si deux dépôts simultanés créent le même tag. */
    @Modifying
    @Query(value = "insert into tags (name) values (:name) on conflict (name) do nothing", nativeQuery = true)
    void createIfMissing(String name);

    Set<Tag> findByNameIn(Collection<String> names);
}
