package fr.sogodogo.ged.stats;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import fr.sogodogo.ged.IntegrationTest;
import fr.sogodogo.ged.TestData;
import fr.sogodogo.ged.auth.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
class StatsApiTest {

    @Autowired MockMvc mvc;
    @Autowired TestData data;
    @Autowired JdbcTemplate jdbc;

    @Test
    void countsActiveUsersAndDocumentsOfTheLastSevenDays() throws Exception {
        data.reset();
        var alice = data.user("Alice", Role.USER);
        data.user("Bob", Role.USER);
        data.user("Parti", Role.USER);
        jdbc.update("update users set active = false where first_name = 'Parti'");
        data.document("Récent", 10, alice);
        data.document("Six jours", 10, alice);
        data.document("Huit jours", 10, alice);
        jdbc.update("update documents set created_at = now() - interval '6 days' where display_name = 'Six jours'");
        jdbc.update("update documents set created_at = now() - interval '8 days' where display_name = 'Huit jours'");

        mvc.perform(get("/api/stats/dashboard").header("Authorization", data.bearer(alice)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overview.totalDocuments").value(3))
                .andExpect(jsonPath("$.overview.recentDocuments").value(2))
                .andExpect(jsonPath("$.overview.totalUsers").value(2));
    }
}
