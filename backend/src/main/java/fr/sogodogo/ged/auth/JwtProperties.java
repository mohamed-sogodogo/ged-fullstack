package fr.sogodogo.ged.auth;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("ged.jwt")
record JwtProperties(
        @NotNull @Size(min = 32, message = "JWT_SECRET doit contenir au moins 32 caractères") String secret,
        @NotNull Duration lifetime) {}
