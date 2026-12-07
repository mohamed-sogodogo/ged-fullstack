package fr.sogodogo.ged.stats;

import fr.sogodogo.ged.auth.UserRepository;
import fr.sogodogo.ged.document.DocumentRepository;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;

@Service
class StatsService {

    private static final Duration RECENT = Duration.ofDays(7);

    private final DocumentRepository documents;
    private final UserRepository users;

    StatsService(DocumentRepository documents, UserRepository users) {
        this.documents = documents;
        this.users = users;
    }

    DashboardResponse dashboard() {
        return new DashboardResponse(new DashboardResponse.Overview(
                documents.count(),
                users.countByActiveTrue(),
                documents.countByCreatedAtGreaterThanEqual(Instant.now().minus(RECENT))));
    }
}
