package fr.sogodogo.ged.demo;

import fr.sogodogo.ged.auth.Role;
import fr.sogodogo.ged.auth.User;
import fr.sogodogo.ged.auth.UserRepository;
import fr.sogodogo.ged.document.DocumentService;
import fr.sogodogo.ged.document.NewDocument;
import java.io.IOException;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Comptes et documents fictifs, créés au premier démarrage. Les mots de passe sont publics. */
@Component
@Profile("demo")
class DemoData implements ApplicationRunner {

    private record Sample(String file, String name, Long categoryId, int ageInDays, List<String> tags) {}

    private static final List<Sample> SAMPLES = List.of(
            new Sample("notes-rendez-vous", "Notes de rendez-vous", null, 0, List.of()),
            new Sample("facture-energie", "Facture Énergie", 5L, 1, List.of("logement")),
            new Sample("releve-novembre", "Relevé de novembre", 1L, 3, List.of("banque")),
            new Sample("facture-internet", "Facture internet", 5L, 6, List.of("logement")),
            new Sample("releve-octobre", "Relevé d'octobre", 1L, 33, List.of("banque")),
            new Sample("assurance-habitation", "Assurance habitation", 2L, 60, List.of("logement")),
            new Sample("assurance-auto", "Assurance auto", 2L, 75, List.of("voiture")),
            new Sample("contrat-location", "Contrat de location", 6L, 120, List.of("logement")),
            new Sample("pret-immobilier", "Offre de prêt immobilier", 4L, 150, List.of("banque", "logement")),
            new Sample("carte-identite", "Pièce d'identité", 3L, 200, List.of()));

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final DocumentService documents;
    private final JdbcTemplate jdbc;

    DemoData(UserRepository users, PasswordEncoder passwordEncoder, DocumentService documents, JdbcTemplate jdbc) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.documents = documents;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws IOException {
        if (users.count() > 0) return;

        User admin = users.save(
                new User("admin@ged.example", passwordEncoder.encode("demo-admin"), "Camille", "Admin", Role.ADMIN));
        User alice = users.save(
                new User("alice@ged.example", passwordEncoder.encode("demo-alice"), "Alice", "Exemple", Role.USER));

        for (int i = 0; i < SAMPLES.size(); i++) {
            create(SAMPLES.get(i), i % 2 == 0 ? alice : admin);
        }
    }

    private void create(Sample sample, User author) throws IOException {
        String fileName = sample.file() + ".pdf";
        var content = new ClassPathResource("demo/" + fileName);
        var uuid = documents
                .upload(
                        new NewDocument(
                                sample.name(),
                                fileName,
                                "application/pdf",
                                content.contentLength(),
                                "Document fictif",
                                sample.categoryId(),
                                sample.tags(),
                                content),
                        author)
                .uuid();
        jdbc.update(
                "update documents set created_at = created_at - make_interval(days => ?),"
                        + " updated_at = updated_at - make_interval(days => ?) where uuid = ?",
                sample.ageInDays(),
                sample.ageInDays(),
                uuid);
    }
}
