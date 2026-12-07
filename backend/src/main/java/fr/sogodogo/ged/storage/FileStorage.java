package fr.sogodogo.ged.storage;

import java.io.InputStream;
import org.springframework.core.io.Resource;

/** Conserve le contenu des documents. Le disque peut être remplacé par un stockage cloud. */
public interface FileStorage {

    /** Enregistre le contenu et renvoie la clé qui permet de le relire. */
    String store(InputStream content);

    Resource load(String key);

    /** Ne fait rien si le fichier n'existe plus. */
    void delete(String key);
}
