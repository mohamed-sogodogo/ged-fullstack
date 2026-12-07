package fr.sogodogo.ged.auth;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailAndActiveTrue(String email);

    Optional<User> findByUuidAndActiveTrue(UUID uuid);

    long countByActiveTrue();
}
