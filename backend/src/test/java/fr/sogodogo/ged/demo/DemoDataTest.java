package fr.sogodogo.ged.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import fr.sogodogo.ged.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
@ActiveProfiles({"test", "demo"})
class DemoDataTest {

    @Autowired DemoData demoData;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;

    @Test
    void createsTheDemonstrationOnlyOnce() throws Exception {
        demoData.run(null);

        assertThat(count("users")).isEqualTo(2);
        assertThat(count("documents")).isEqualTo(10);
        for (String account : new String[] {"admin", "alice"}) {
            mvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"email": "%s@ged.example", "password": "demo-%s"}""".formatted(account, account)))
                    .andExpect(status().isOk());
        }
    }

    private int count(String table) {
        return jdbc.queryForObject("select count(*) from " + table, Integer.class);
    }
}
