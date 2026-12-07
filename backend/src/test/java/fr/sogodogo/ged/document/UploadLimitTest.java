package fr.sogodogo.ged.document;

import static org.assertj.core.api.Assertions.assertThat;

import fr.sogodogo.ged.IntegrationTest;
import fr.sogodogo.ged.TestData;
import fr.sogodogo.ged.auth.Role;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** La limite de taille est appliquée par Tomcat : il faut un vrai serveur pour la tester. */
@IntegrationTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class UploadLimitTest {

    private static final int TEN_MEGABYTES = 10 * 1024 * 1024;

    @LocalServerPort int port;
    @Autowired TestData data;

    @Test
    void acceptsTenMegabytesAndRefusesMore() throws Exception {
        data.reset();
        String bearer = data.bearer(data.user("Alice", Role.USER));

        assertThat(upload(bearer, TEN_MEGABYTES).statusCode()).isEqualTo(201);

        var refused = upload(bearer, TEN_MEGABYTES + 1);
        assertThat(refused.statusCode()).isEqualTo(413);
        assertThat(refused.body()).contains("FILE_TOO_LARGE", "Le fichier dépasse 10 Mo.");
    }

    private HttpResponse<String> upload(String bearer, int size) throws Exception {
        String body = """
                --limite\r
                Content-Disposition: form-data; name="displayName"\r
                \r
                Gros fichier\r
                --limite\r
                Content-Disposition: form-data; name="document"; filename="gros.txt"\r
                Content-Type: text/plain\r
                \r
                %s\r
                --limite--\r
                """.formatted("x".repeat(size));
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/documents"))
                .header("Authorization", bearer)
                .header("Content-Type", "multipart/form-data; boundary=limite")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }
}
