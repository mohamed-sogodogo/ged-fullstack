package fr.sogodogo.ged.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    record LoginResponse(String token, Instant expiresAt, UserResponse user) {}

    private final AuthService authService;
    private final TokenService tokenService;
    private final CurrentUser currentUser;

    AuthController(AuthService authService, TokenService tokenService, CurrentUser currentUser) {
        this.authService = authService;
        this.tokenService = tokenService;
        this.currentUser = currentUser;
    }

    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest request) {
        User user = authService.authenticate(request.email(), request.password());
        var issued = tokenService.issue(user);
        return new LoginResponse(issued.token(), issued.expiresAt(), UserResponse.from(user));
    }

    @GetMapping("/me")
    UserResponse me() {
        return UserResponse.from(currentUser.require());
    }
}
