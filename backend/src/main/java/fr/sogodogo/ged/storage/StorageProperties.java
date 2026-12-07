package fr.sogodogo.ged.storage;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("ged.storage")
record StorageProperties(Path directory) {}
