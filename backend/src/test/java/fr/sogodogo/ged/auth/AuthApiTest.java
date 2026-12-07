package fr.sogodogo.ged.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.emptyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import fr.sogodogo.ged.IntegrationTest;
import fr.sogodogo.ged.TestData;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@IntegrationTest
class AuthApiTest {

    private static final String SECRET = "secret-utilise-uniquement-par-les-tests";

    @Autowired MockMvc mvc;
    @Autowired TestData data;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtDecoder decoder;

    User admin;

    @BeforeEach
    void setUp() {
        data.reset();
        admin = data.user("Alice", Role.ADMIN);
    }

    @Test
    void returnsATokenValidForTwoHours() throws Exception {
        login("Alice@Example.test", TestData.PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyString())))
                .andExpect(jsonPath("$.expiresAt").exists())
                .andExpect(jsonPath("$.user.uuid").value(admin.getUuid().toString()))
                .andExpect(jsonPath("$.user.email").value("alice@example.test"))
                .andExpect(jsonPath("$.user.firstName").value("Alice"))
                .andExpect(jsonPath("$.user.role").value("admin"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());

        var jwt = decoder.decode(data.bearer(admin).substring("Bearer ".length()));
        assertThat(Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt())).isEqualTo(Duration.ofHours(2));
    }

    @Test
    void givesTheSameAnswerForAnUnknownEmailAndAWrongPassword() throws Exception {
        String unknown = login("inconnu@example.test", TestData.PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andReturn().getResponse().getContentAsString();
        String wrong = login("alice@example.test", "faux")
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();

        assertThat(wrong).isEqualTo(unknown);
    }

    @Test
    void refusesAnInactiveAccount() throws Exception {
        jdbc.update("update users set active = false");

        login("alice@example.test", TestData.PASSWORD).andExpect(status().isUnauthorized());
        me(data.bearer(admin)).andExpect(status().isUnauthorized());
    }

    @Test
    void refusesAnInvalidEmail() throws Exception {
        login("pas-un-email", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
    }

    @Test
    void identifiesTheUserFromTheToken() throws Exception {
        me(data.bearer(admin)).andExpect(status().isOk()).andExpect(jsonPath("$.firstName").value("Alice"));
    }

    @Test
    void refusesMissingExpiredAndForgedTokens() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        Instant now = Instant.now();
        me(token(SECRET, now.minus(Duration.ofHours(3)), now.minus(Duration.ofHours(1))))
                .andExpect(status().isUnauthorized());
        me(token("un-autre-secret-de-plus-de-32-octets!!", now, now.plus(Duration.ofHours(1))))
                .andExpect(status().isUnauthorized());
        me(token(SECRET, now, now.plus(Duration.ofHours(1)))).andExpect(status().isOk());
    }

    @Test
    void exposesOnlyTheHealthStatusWithoutAToken() throws Exception {
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.components").doesNotExist());
        mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
    }

    private String token(String secret, Instant issuedAt, Instant expiresAt) {
        var encoder = new JwtConfig().jwtEncoder(new JwtProperties(secret, Duration.ofHours(2)));
        return "Bearer " + TokenService.encode(encoder, admin, issuedAt, expiresAt);
    }

    private ResultActions me(String authorization) throws Exception {
        return mvc.perform(get("/api/auth/me").header("Authorization", authorization));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email": "%s", "password": "%s"}""".formatted(email, password)));
    }
}
