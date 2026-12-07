package fr.sogodogo.ged.mail;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

record SendDocumentsRequest(
        @NotBlank @Email String recipient,
        // Un retour à la ligne permettrait d'ajouter des en-têtes au message.
        @NotBlank @Size(max = 200) @Pattern(regexp = "[^\r\n]*") String subject,
        @NotBlank @Size(max = 5000) String message,
        @NotEmpty @Size(max = 10) List<@NotNull UUID> documentIds) {}
