package fr.sogodogo.ged.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import fr.sogodogo.ged.common.ApiException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class DiskFileStorageTest {

    @TempDir Path directory;
    DiskFileStorage storage;

    @BeforeEach
    void setUp() {
        storage = new DiskFileStorage(new StorageProperties(directory.resolve("files")));
    }

    @Test
    void returnsTheStoredContentUntilItIsDeleted() throws IOException {
        String key = storage.store(new ByteArrayInputStream("contenu".getBytes()));
        assertThat(storage.load(key).getContentAsByteArray()).isEqualTo("contenu".getBytes());

        storage.delete(key);
        assertThatThrownBy(() -> storage.load(key))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("FILE_NOT_FOUND"));
        assertThatCode(() -> storage.delete(key)).doesNotThrowAnyException();
    }

    @Test
    void refusesAKeyThatLeavesTheDirectory() throws IOException {
        Path outside = Files.writeString(directory.resolve("secret.txt"), "secret");

        assertThatThrownBy(() -> storage.load("../secret.txt")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storage.delete("../secret.txt")).isInstanceOf(IllegalArgumentException.class);
        assertThat(outside).exists();
    }

    @Test
    void leavesNothingBehindWhenReadingFails() throws IOException {
        InputStream broken = new InputStream() {
            private int remaining = 10;

            @Override
            public int read() throws IOException {
                if (remaining-- <= 0) throw new IOException("coupure");
                return 'x';
            }
        };

        assertThatThrownBy(() -> storage.store(broken)).isInstanceOf(RuntimeException.class);
        try (var files = Files.list(directory.resolve("files"))) {
            assertThat(files).isEmpty();
        }
    }
}
