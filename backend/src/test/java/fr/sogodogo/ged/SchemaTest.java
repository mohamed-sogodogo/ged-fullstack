package fr.sogodogo.ged;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

@IntegrationTest
class SchemaTest {

    @Autowired JdbcTemplate jdbc;

    @Test
    void categoriesKeepTheIdsKnownByTheFront() {
        assertThat(jdbc.queryForList("select id || ':' || name from categories order by id", String.class))
                .containsExactly("1:Relevé", "2:Assurance", "3:Pièce d'identité", "4:Crédit", "5:Facture", "6:Contrat");
    }
}
