package fr.sogodogo.ged.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.validation.autoconfigure.ValidationAutoConfiguration;

class JwtPropertiesTest {

    @ParameterizedTest
    @ValueSource(strings = {"", "trop-court"})
    void refusesToStartWithoutAStrongSecret(String secret) {
        contextWith(secret).run(context -> assertThat(context).hasFailed());
    }

    @Test
    void startsWithAStrongSecret() {
        contextWith("x".repeat(32)).run(context -> assertThat(context).hasNotFailed());
    }

    private static ApplicationContextRunner contextWith(String secret) {
        return new ApplicationContextRunner()
                .withConfiguration(AutoConfigurations.of(ValidationAutoConfiguration.class))
                .withUserConfiguration(JwtConfig.class)
                .withPropertyValues("ged.jwt.secret=" + secret, "ged.jwt.lifetime=2h");
    }
}
