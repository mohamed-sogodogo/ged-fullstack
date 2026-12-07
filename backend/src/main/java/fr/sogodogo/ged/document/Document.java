package fr.sogodogo.ged.document;

import fr.sogodogo.ged.auth.User;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "documents")
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private UUID uuid;
    private String displayName;
    private String originalName;
    private String storageKey;
    private String mimeType;
    private long fileSize;
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY)
    private User uploadedBy;

    @ManyToMany
    @JoinTable(
            name = "document_tags",
            joinColumns = @JoinColumn(name = "document_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    private Set<Tag> tags;

    private Instant createdAt;
    private Instant updatedAt;

    protected Document() {}

    Document(NewDocument source, String storageKey, Category category, Set<Tag> tags, User uploadedBy) {
        this.uuid = UUID.randomUUID();
        this.displayName = source.displayName();
        this.originalName = source.originalName();
        this.storageKey = storageKey;
        this.mimeType = source.mimeType();
        this.fileSize = source.size();
        this.description = source.description();
        this.category = category;
        this.tags = tags;
        this.uploadedBy = uploadedBy;
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
    }

    boolean canBeDeletedBy(User user) {
        return user.isAdmin() || uploadedBy.getId().equals(user.getId());
    }

    UUID getUuid() {
        return uuid;
    }

    String getDisplayName() {
        return displayName;
    }

    public String getOriginalName() {
        return originalName;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public String getMimeType() {
        return mimeType;
    }

    public long getFileSize() {
        return fileSize;
    }

    String getDescription() {
        return description;
    }

    Category getCategory() {
        return category;
    }

    User getUploadedBy() {
        return uploadedBy;
    }

    Set<Tag> getTags() {
        return tags;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }
}
