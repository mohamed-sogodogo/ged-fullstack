package fr.sogodogo.ged.storage;

import fr.sogodogo.ged.common.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
@EnableConfigurationProperties(StorageProperties.class)
class DiskFileStorage implements FileStorage {

    private final Path directory;

    DiskFileStorage(StorageProperties properties) {
        this.directory = properties.directory().toAbsolutePath();
        try {
            Files.createDirectories(directory);
        } catch (IOException e) {
            throw new UncheckedIOException("Dossier de stockage inaccessible : " + directory, e);
        }
    }

    @Override
    public String store(InputStream content) {
        String key = UUID.randomUUID().toString();
        try {
            Files.copy(content, pathOf(key));
            return key;
        } catch (IOException e) {
            delete(key);
            throw new UncheckedIOException("Enregistrement du fichier impossible", e);
        }
    }

    @Override
    public Resource load(String key) {
        Path path = pathOf(key);
        if (!Files.isRegularFile(path)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "FILE_NOT_FOUND", "Le fichier n'est plus disponible.");
        }
        return new FileSystemResource(path);
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(pathOf(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Suppression du fichier impossible", e);
        }
    }

    /** Seul un UUID est accepté : une clé ne peut donc pas désigner un autre dossier. */
    private Path pathOf(String key) {
        return directory.resolve(UUID.fromString(key).toString());
    }
}
