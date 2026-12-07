package fr.sogodogo.ged;

import fr.sogodogo.ged.auth.Role;
import fr.sogodogo.ged.auth.TokenService;
import fr.sogodogo.ged.auth.User;
import fr.sogodogo.ged.auth.UserRepository;
import fr.sogodogo.ged.document.DocumentService;
import fr.sogodogo.ged.document.NewDocument;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@TestComponent
public class TestData {

    public static final String PASSWORD = "mot-de-passe-de-test";

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final DocumentService documents;

    TestData(
            JdbcTemplate jdbc,
            UserRepository users,
            PasswordEncoder passwordEncoder,
            TokenService tokens,
            DocumentService documents) {
        this.jdbc = jdbc;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.documents = documents;
    }

    public void reset() {
        jdbc.execute("truncate document_tags, tags, documents, users restart identity");
    }

    public User user(String firstName, Role role) {
        return users.save(new User(
                firstName.toLowerCase() + "@example.test", passwordEncoder.encode(PASSWORD), firstName, "Test", role));
    }

    public String bearer(User user) {
        return "Bearer " + tokens.issue(user).token();
    }

    public UUID document(String name, int size, User author) {
        var content = new ByteArrayResource(new byte[size]);
        return documents
                .upload(new NewDocument(name, name + ".txt", "text/plain", size, "", null, List.of(), content), author)
                .uuid();
    }
}
