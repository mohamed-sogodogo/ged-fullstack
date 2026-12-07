package fr.sogodogo.ged.document;

import java.util.Arrays;
import java.util.List;
import org.springframework.core.io.InputStreamSource;

/** Document à déposer, avec ses champs nettoyés. */
public record NewDocument(
        String displayName,
        String originalName,
        String mimeType,
        long size,
        String description,
        Long categoryId,
        List<String> tags,
        InputStreamSource content) {

    public NewDocument {
        displayName = displayName.strip();
        // Certains clients envoient un chemin complet : seul le nom du fichier est gardé.
        originalName = originalName.substring(
                Math.max(originalName.lastIndexOf('/'), originalName.lastIndexOf('\\')) + 1);
        description = description == null ? "" : description.strip();
        tags = tags.stream().map(String::strip).filter(tag -> !tag.isEmpty()).distinct().toList();
    }

    static List<String> splitTags(String tags) {
        return tags == null ? List.of() : Arrays.asList(tags.split(","));
    }
}
