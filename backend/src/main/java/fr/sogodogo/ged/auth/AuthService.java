package fr.sogodogo.ged.auth;

import fr.sogodogo.ged.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    /** Comparé quand l'email est inconnu, pour que la réponse prenne le même temps. */
    private final String unknownUserHash;

    AuthService(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.unknownUserHash = passwordEncoder.encode("utilisateur inconnu");
    }

    User authenticate(String email, String password) {
        var user = users.findByEmailAndActiveTrue(User.normalizeEmail(email));
        boolean matches =
                passwordEncoder.matches(password, user.map(User::getPasswordHash).orElse(unknownUserHash));
        return user.filter(found -> matches)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect."));
    }
}
