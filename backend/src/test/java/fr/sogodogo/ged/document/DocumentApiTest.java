package fr.sogodogo.ged.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import fr.sogodogo.ged.IntegrationTest;
import fr.sogodogo.ged.TestData;
import fr.sogodogo.ged.auth.Role;
import fr.sogodogo.ged.auth.User;
import fr.sogodogo.ged.storage.FileStorage;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class DocumentApiTest {

    @Autowired MockMvc mvc;
    @Autowired TestData data;
    @Autowired JdbcTemplate jdbc;
    @Autowired DocumentService service;
    @Autowired FileStorage storage;
    @Autowired TransactionTemplate transaction;

    User alice;
    User bob;
    User admin;

    @BeforeEach
    void setUp() {
        data.reset();
        alice = data.user("Alice", Role.USER);
        bob = data.user("Bob", Role.USER);
        admin = data.user("Ada", Role.ADMIN);
    }

    // ---------- Liste ----------

    @Test
    void pagesThroughDocumentsOfTheSameDateWithoutLossOrRepeat() throws Exception {
        IntStream.range(0, 25).forEach(i -> create("Document " + i));
        jdbc.update("update documents set created_at = '2026-01-10T10:00:00Z'");

        List<String> seen = new ArrayList<>();
        for (int page = 1; page <= 3; page++) {
            String json = list("page", "" + page, "limit", "10")
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.pagination.page").value(page))
                    .andExpect(jsonPath("$.pagination.limit").value(10))
                    .andExpect(jsonPath("$.pagination.total").value(25))
                    .andReturn().getResponse().getContentAsString();
            seen.addAll(JsonPath.read(json, "$.documents[*].uuid"));
        }
        assertThat(seen).hasSize(25).doesNotHaveDuplicates();
    }

    @Test
    void describesADocumentAsTheFrontExpects() throws Exception {
        create("Sans catégorie");

        list().andExpect(jsonPath("$.documents[0].displayName").value("Sans catégorie"))
                .andExpect(jsonPath("$.documents[0].originalName").value("fichier.txt"))
                .andExpect(jsonPath("$.documents[0].mimeType").value("text/plain"))
                .andExpect(jsonPath("$.documents[0].fileSize").value(7))
                .andExpect(jsonPath("$.documents[0].category").value(nullValue()))
                .andExpect(jsonPath("$.documents[0].uploadedBy").value("Alice Test"))
                .andExpect(jsonPath("$.documents[0].createdAt").value(org.hamcrest.Matchers.endsWith("Z")))
                .andExpect(jsonPath("$.documents[0].storageKey").doesNotExist())
                .andExpect(jsonPath("$.pagination.limit").value(20));
    }

    @ParameterizedTest
    @ValueSource(strings = {"énergie", "ENERGIE", "Énergie", "energie"})
    void searchIgnoresCaseAndAccents(String search) throws Exception {
        create("Facture Énergie");
        create("Loyer");

        expectNames(list("search", search), "Facture Énergie");
    }

    @Test
    void searchCoversTheFileNameAndTheDescription() throws Exception {
        upload(alice, "impots-2026.txt", "text/plain", "displayName", "Avis").andExpect(status().isCreated());
        upload(alice, "a.txt", "text/plain", "displayName", "Bail", "description", "Appartement de Lyon")
                .andExpect(status().isCreated());

        expectNames(list("search", "impots"), "Avis");
        expectNames(list("search", "lyon"), "Bail");
    }

    @ParameterizedTest
    @CsvSource({"%, Remise 10%", "_, note_finale", "!, Urgent !", "\\, a\\b"})
    void searchTakesSpecialCharactersLiterally(String search, String expected) throws Exception {
        List.of("Remise 10%", "note_finale", "Urgent !", "a\\b", "Autre").forEach(this::create);

        expectNames(list("search", search), expected);
    }

    @Test
    void filtersByCategoryAndSortsByDate() throws Exception {
        for (String name : List.of("Ancien", "Récent")) {
            upload(alice, "f.txt", "text/plain", "displayName", name, "categoryId", "5").andExpect(status().isCreated());
        }
        create("Hors catégorie");
        jdbc.update("update documents set created_at = '2020-01-01T00:00:00Z' where display_name = 'Ancien'");

        expectNames(list("category", "Facture"), "Récent", "Ancien");
        expectNames(list("category", "Facture", "sortOrder", "asc"), "Ancien", "Récent");
        list("category", "Facture").andExpect(jsonPath("$.documents[0].category.color").value("#f5222d"));
    }

    @ParameterizedTest
    @CsvSource({"page, 0", "limit, 0", "limit, 101", "page, abc", "sortOrder, autre"})
    void refusesInvalidListParameters(String name, String value) throws Exception {
        list(name, value).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
    }

    // ---------- Dépôt ----------

    @Test
    void recordsTheConnectedUserAsTheAuthorAndCleansTags() throws Exception {
        upload(bob, "f.txt", "text/plain", "displayName", "  Loyer ", "tags", "a, a, ,b")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.displayName").value("Loyer"))
                .andExpect(jsonPath("$.uploadedBy").value("Bob Test"))
                .andExpect(jsonPath("$.tags", contains("a", "b")));
        upload(bob, "g.txt", "text/plain", "displayName", "Autre", "tags", "b").andExpect(status().isCreated());

        list("search", "Loyer").andExpect(jsonPath("$.documents[0].tags", contains("a", "b")));
    }

    @Test
    void refusesInvalidUploads() throws Exception {
        upload(alice, "page.html", "text/html", "displayName", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_FILE_TYPE"));
        upload(alice, "f.txt", "text/plain", "displayName", "x", "categoryId", "99")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CATEGORY_NOT_FOUND"));
        upload(alice, "f.txt", "text/plain", "displayName", " ").andExpect(status().isBadRequest());
        upload(alice, "f.txt", "text/plain", "displayName", "x".repeat(256)).andExpect(status().isBadRequest());
        upload(alice, "f.txt", "text/plain", "displayName", "x", "tags", "t".repeat(51))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/documents")
                        .file(new MockMultipartFile("document", "vide.txt", "text/plain", new byte[0]))
                        .param("displayName", "x")
                        .header("Authorization", data.bearer(alice)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("EMPTY_FILE"));
        mvc.perform(multipart("/api/documents").param("displayName", "x").header("Authorization", data.bearer(alice)))
                .andExpect(status().isBadRequest());

        assertThat(count()).isZero();
    }

    @Test
    void removesTheFileWhenTheDatabaseRollsBack() {
        String key = transaction.execute(status -> {
            create("Annulé");
            status.setRollbackOnly();
            return storageKey("Annulé");
        });

        assertThat(count()).isZero();
        assertThat(isStored(key)).isFalse();
    }

    // ---------- Téléchargement ----------

    @Test
    void downloadsTheOriginalFileUnderItsOwnName() throws Exception {
        UUID uuid = uploaded(upload(alice, "../../Relevé \"mai\".txt", "text/plain", "displayName", "Relevé"));

        String disposition = download(uuid)
                .andExpect(status().isOk())
                .andExpect(content().bytes("contenu".getBytes()))
                .andExpect(header().string("Content-Type", "text/plain"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn().getResponse().getHeader("Content-Disposition");

        var parsed = ContentDisposition.parse(disposition);
        assertThat(parsed.isAttachment()).isTrue();
        assertThat(parsed.getFilename()).isEqualTo("Relevé \"mai\".txt");
        assertThat(storageKey("Relevé")).doesNotContain("Relev");
    }

    @Test
    void reportsMissingDocumentsAndFiles() throws Exception {
        download(UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DOCUMENT_NOT_FOUND"));

        UUID uuid = create("Perdu");
        storage.delete(storageKey("Perdu"));
        download(uuid).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("FILE_NOT_FOUND"));
        remove(uuid, alice).andExpect(status().isNoContent());
    }

    // ---------- Suppression ----------

    @Test
    void letsOnlyTheAuthorAndAdministratorsDelete() throws Exception {
        UUID first = create("Premier");
        UUID second = create("Second");
        String key = storageKey("Premier");

        remove(first, bob).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("DELETE_FORBIDDEN"));
        assertThat(count()).isEqualTo(2);
        assertThat(isStored(key)).isTrue();

        remove(first, alice).andExpect(status().isNoContent());
        remove(second, admin).andExpect(status().isNoContent());
        assertThat(count()).isZero();
        assertThat(isStored(key)).isFalse();
        remove(first, alice).andExpect(status().isNotFound());
    }

    @Test
    void reportsAMissingDocumentWhenSeveralPeopleDeleteItAtOnce() throws Exception {
        try (var executor = Executors.newFixedThreadPool(6)) {
            for (int round = 0; round < 5; round++) {
                UUID uuid = create("Partagé " + round);
                Callable<Integer> deletion =
                        () -> remove(uuid, alice).andReturn().getResponse().getStatus();

                List<Integer> statuses = new ArrayList<>();
                for (var result : executor.invokeAll(Collections.nCopies(6, deletion))) {
                    statuses.add(result.get());
                }

                assertThat(statuses).containsExactlyInAnyOrder(204, 404, 404, 404, 404, 404);
            }
        }
    }

    @Test
    void keepsTheFileWhenTheDeletionRollsBack() {
        UUID uuid = create("Conservé");
        String key = storageKey("Conservé");

        transaction.executeWithoutResult(status -> {
            service.delete(uuid, alice);
            status.setRollbackOnly();
        });

        assertThat(count()).isEqualTo(1);
        assertThat(isStored(key)).isTrue();
    }

    // ---------- Accès ----------

    @Test
    void requiresATokenEverywhere() throws Exception {
        UUID uuid = create("Privé");
        for (var request : List.of(
                get("/api/documents"),
                get("/api/documents/{uuid}/download", uuid),
                delete("/api/documents/{uuid}", uuid),
                post("/api/documents/send-email"),
                get("/api/stats/dashboard"))) {
            mvc.perform(request).andExpect(status().isUnauthorized());
        }
        mvc.perform(multipart("/api/documents")).andExpect(status().isUnauthorized());
        assertThat(count()).isEqualTo(1);
    }

    // ---------- Aides ----------

    private UUID create(String name) {
        try {
            return uploaded(upload(alice, "fichier.txt", "text/plain", "displayName", name));
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    private static UUID uploaded(ResultActions result) throws Exception {
        String json = result.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(json, "$.uuid"));
    }

    private ResultActions upload(User user, String fileName, String type, String... params) throws Exception {
        MockMultipartHttpServletRequestBuilder request = multipart("/api/documents")
                .file(new MockMultipartFile("document", fileName, type, "contenu".getBytes()));
        for (int i = 0; i < params.length; i += 2) request.param(params[i], params[i + 1]);
        return mvc.perform(request.header("Authorization", data.bearer(user)));
    }

    private ResultActions list(String... params) throws Exception {
        var request = get("/api/documents").header("Authorization", data.bearer(bob));
        for (int i = 0; i < params.length; i += 2) request.param(params[i], params[i + 1]);
        return mvc.perform(request);
    }

    private ResultActions download(UUID uuid) throws Exception {
        return mvc.perform(get("/api/documents/{uuid}/download", uuid).header("Authorization", data.bearer(bob)));
    }

    private ResultActions remove(UUID uuid, User user) throws Exception {
        return mvc.perform(delete("/api/documents/{uuid}", uuid).header("Authorization", data.bearer(user)));
    }

    private static void expectNames(ResultActions result, String... names) throws Exception {
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$.documents[*].displayName", contains(names)))
                .andExpect(jsonPath("$.pagination.total").value(names.length));
    }

    private int count() {
        return jdbc.queryForObject("select count(*) from documents", Integer.class);
    }

    private String storageKey(String displayName) {
        return jdbc.queryForObject(
                "select storage_key from documents where display_name = ?", String.class, displayName);
    }

    private boolean isStored(String key) {
        try {
            storage.load(key);
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
