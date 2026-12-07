package fr.sogodogo.ged.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import fr.sogodogo.ged.IntegrationTest;
import fr.sogodogo.ged.TestData;
import fr.sogodogo.ged.auth.Role;
import fr.sogodogo.ged.auth.User;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeUtility;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Properties;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@IntegrationTest
class MailApiTest {

    private static final int NINE_MEGABYTES = 9 * 1024 * 1024;

    @Autowired MockMvc mvc;
    @Autowired TestData data;
    @MockitoBean JavaMailSender sender;

    User alice;
    MimeMessage message;

    @BeforeEach
    void setUp() {
        data.reset();
        alice = data.user("Alice", Role.USER);
        message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
    }

    @Test
    void sendsTheChosenDocumentsAsAttachments() throws Exception {
        UUID first = data.document("Relevé", 5, alice);
        UUID second = data.document("Contrat", 6, alice);

        send("Vos documents", List.of(first, second, first)).andExpect(status().isNoContent());

        verify(sender).send(message);
        message.saveChanges();
        assertThat(message.getAllRecipients()).extracting(Object::toString).containsExactly("client@example.test");
        assertThat(message.getFrom()).extracting(Object::toString).containsExactly("ged@example.test");
        assertThat(message.getSubject()).isEqualTo("Vos documents");
        var raw = new ByteArrayOutputStream();
        message.writeTo(raw);
        assertThat(attachmentNames()).containsExactlyInAnyOrder("Relevé.txt", "Contrat.txt");
        assertThat(raw.toString()).contains("Bonjour");
    }

    @Test
    void refusesInvalidRequests() throws Exception {
        UUID uuid = data.document("Relevé", 5, alice);
        List<UUID> eleven = new ArrayList<>(Collections.nCopies(11, uuid));

        send("Sujet", eleven).andExpect(status().isBadRequest());
        send("Sujet", List.of()).andExpect(status().isBadRequest());
        send("Sujet\\r\\nBcc: autre@example.test", List.of(uuid)).andExpect(status().isBadRequest());
        send("Sujet", List.of(UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("DOCUMENT_NOT_FOUND"));

        verify(sender, never()).send(any(MimeMessage.class));
    }

    @Test
    void refusesMoreThanTwentyMegabytes() throws Exception {
        List<UUID> documents = List.of(
                data.document("A", NINE_MEGABYTES, alice),
                data.document("B", NINE_MEGABYTES, alice),
                data.document("C", NINE_MEGABYTES, alice));

        send("Sujet", documents)
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.code").value("EMAIL_TOO_LARGE"));
        send("Sujet", documents.subList(0, 2)).andExpect(status().isNoContent());
    }

    @Test
    void reportsAnUnavailableMailServer() throws Exception {
        doThrow(new MailSendException("hors service")).when(sender).send(any(MimeMessage.class));

        send("Sujet", List.of(data.document("Relevé", 5, alice)))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("MAIL_UNAVAILABLE"));
    }

    private List<String> attachmentNames() throws Exception {
        var parts = (jakarta.mail.Multipart) message.getContent();
        List<String> names = new ArrayList<>();
        for (int i = 0; i < parts.getCount(); i++) {
            String name = parts.getBodyPart(i).getFileName();
            if (name != null) names.add(MimeUtility.decodeText(name));
        }
        return names;
    }

    private ResultActions send(String subject, List<UUID> documents) throws Exception {
        String ids = documents.stream().map(id -> "\"" + id + "\"").collect(Collectors.joining(","));
        return mvc.perform(post("/api/documents/send-email")
                .header("Authorization", data.bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"recipient": "client@example.test", "subject": "%s", "message": "Bonjour", "documentIds": [%s]}"""
                        .formatted(subject, ids)));
    }
}
