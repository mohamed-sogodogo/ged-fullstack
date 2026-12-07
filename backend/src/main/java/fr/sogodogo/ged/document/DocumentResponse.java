package fr.sogodogo.ged.document;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DocumentResponse(
        UUID uuid,
        String displayName,
        String originalName,
        String mimeType,
        long fileSize,
        String description,
        CategoryResponse category,
        List<String> tags,
        String uploadedBy,
        Instant createdAt,
        Instant updatedAt) {

    public record CategoryResponse(String name, String color) {}

    static DocumentResponse from(Document document) {
        Category category = document.getCategory();
        return new DocumentResponse(
                document.getUuid(),
                document.getDisplayName(),
                document.getOriginalName(),
                document.getMimeType(),
                document.getFileSize(),
                document.getDescription(),
                category == null ? null : new CategoryResponse(category.getName(), category.getColor()),
                document.getTags().stream().map(Tag::getName).sorted().toList(),
                document.getUploadedBy().getFullName(),
                document.getCreatedAt(),
                document.getUpdatedAt());
    }
}
