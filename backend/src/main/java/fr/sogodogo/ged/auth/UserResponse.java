package fr.sogodogo.ged.auth;

import java.util.Locale;
import java.util.UUID;

record UserResponse(UUID uuid, String email, String firstName, String lastName, String role) {

    static UserResponse from(User user) {
        return new UserResponse(
                user.getUuid(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getRole().name().toLowerCase(Locale.ROOT));
    }
}
