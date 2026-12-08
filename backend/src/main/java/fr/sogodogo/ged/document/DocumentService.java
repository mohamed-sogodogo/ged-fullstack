package fr.sogodogo.ged.document;

import fr.sogodogo.ged.auth.User;
import fr.sogodogo.ged.common.ApiException;
import fr.sogodogo.ged.storage.FileStorage;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private static final int MAX_NAME_LENGTH = 255;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "application/vnd.ms-powerpoint",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/gif",
            "image/webp",
            "text/plain",
            "application/xml",
            "text/xml");

    private final DocumentRepository documents;
    private final CategoryRepository categories;
    private final TagRepository tags;
    private final FileStorage storage;

    DocumentService(
            DocumentRepository documents, CategoryRepository categories, TagRepository tags, FileStorage storage) {
        this.documents = documents;
        this.categories = categories;
        this.tags = tags;
        this.storage = storage;
    }

    @Transactional(readOnly = true)
    DocumentPageResponse search(String search, String category, int page, int limit, Sort.Direction direction) {
        // L'identifiant départage les documents de même date : la pagination reste stable.
        var pageable = PageRequest.of(page - 1, limit, Sort.by(direction, "createdAt", "id"));
        return DocumentPageResponse.from(documents.search(containing(search), category, pageable));
    }

    @Transactional
    public DocumentResponse upload(NewDocument source, User author) {
        validate(source);
        Category category = source.categoryId() == null
                ? null
                : categories.findById(source.categoryId())
                        .orElseThrow(() -> badRequest("CATEGORY_NOT_FOUND", "Cette catégorie n'existe pas."));
        Set<Tag> documentTags = findOrCreateTags(source.tags());

        String key = store(source);
        onCompletion(TransactionSynchronization.STATUS_ROLLED_BACK, key);
        return DocumentResponse.from(documents.save(new Document(source, key, category, documentTags, author)));
    }

    public Document require(UUID uuid) {
        return documents.findByUuid(uuid).orElseThrow(DocumentService::notFound);
    }

    public List<Document> requireAll(Collection<UUID> uuids) {
        var requested = new HashSet<>(uuids);
        var found = documents.findByUuidIn(requested);
        if (found.size() < requested.size()) throw notFound();
        return found;
    }

    @Transactional
    public void delete(UUID uuid, User user) {
        Document document = documents.findForDeletionByUuid(uuid).orElseThrow(DocumentService::notFound);
        if (!document.canBeDeletedBy(user)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "DELETE_FORBIDDEN",
                    "Seuls l'auteur du document et un administrateur peuvent le supprimer.");
        }
        documents.delete(document);
        onCompletion(TransactionSynchronization.STATUS_COMMITTED, document.getStorageKey());
    }

    private static void validate(NewDocument source) {
        if (!ALLOWED_TYPES.contains(source.mimeType())) {
            throw badRequest("INVALID_FILE_TYPE", "Ce type de fichier n'est pas accepté.");
        }
        if (source.size() == 0) {
            throw badRequest("EMPTY_FILE", "Le fichier est vide.");
        }
        if (source.originalName().length() > MAX_NAME_LENGTH) {
            throw badRequest("INVALID_REQUEST", "Le nom du fichier est trop long.");
        }
        if (source.tags().stream().anyMatch(tag -> tag.length() > Tag.MAX_LENGTH)) {
            throw badRequest("INVALID_REQUEST", "Un tag ne peut pas dépasser 50 caractères.");
        }
    }

    private Set<Tag> findOrCreateTags(List<String> names) {
        if (names.isEmpty()) return Set.of();
        // Toujours dans le même ordre, pour que deux dépôts simultanés ne se bloquent pas.
        names.stream().sorted().forEach(tags::createIfMissing);
        return tags.findByNameIn(names);
    }

    private String store(NewDocument source) {
        try (InputStream content = source.content().getInputStream()) {
            return storage.store(content);
        } catch (IOException e) {
            throw new UncheckedIOException("Lecture du fichier impossible", e);
        }
    }

    /** Efface le fichier seulement si la transaction se termine avec ce statut. */
    private void onCompletion(int expectedStatus, String key) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != expectedStatus) return;
                try {
                    storage.delete(key);
                } catch (RuntimeException e) {
                    log.warn("Fichier {} non effacé", key, e);
                }
            }
        });
    }

    private static String containing(String search) {
        return "%" + search.strip().replaceAll("[!%_]", "!$0") + "%";
    }

    private static ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND", "Document introuvable.");
    }
}
