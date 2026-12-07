package fr.sogodogo.ged.auth;

import fr.sogodogo.ged.common.ApiException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Retrouve en base l'utilisateur désigné par le jeton de la requête. */
@Component
public class CurrentUser {

    private final UserRepository users;

    CurrentUser(UserRepository users) {
        this.users = users;
    }

    public User require() {
        String subject = SecurityContextHolder.getContext().getAuthentication().getName();
        return users.findByUuidAndActiveTrue(UUID.fromString(subject))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Ce compte n'est plus disponible."));
    }
}
