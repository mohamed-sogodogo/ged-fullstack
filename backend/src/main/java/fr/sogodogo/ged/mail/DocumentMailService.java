package fr.sogodogo.ged.mail;

import fr.sogodogo.ged.common.ApiException;
import fr.sogodogo.ged.document.Document;
import fr.sogodogo.ged.document.DocumentService;
import fr.sogodogo.ged.storage.FileStorage;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
@EnableConfigurationProperties(MailProperties.class)
class DocumentMailService {

    private static final Logger log = LoggerFactory.getLogger(DocumentMailService.class);
    private static final long MAX_TOTAL_SIZE = 20L * 1024 * 1024;

    private final DocumentService documents;
    private final FileStorage storage;
    private final JavaMailSender sender;
    private final MailProperties properties;

    DocumentMailService(
            DocumentService documents, FileStorage storage, JavaMailSender sender, MailProperties properties) {
        this.documents = documents;
        this.storage = storage;
        this.sender = sender;
        this.properties = properties;
    }

    void send(SendDocumentsRequest request) {
        List<Document> attachments = documents.requireAll(request.documentIds());
        if (attachments.stream().mapToLong(Document::getFileSize).sum() > MAX_TOTAL_SIZE) {
            throw new ApiException(
                    HttpStatus.CONTENT_TOO_LARGE, "EMAIL_TOO_LARGE", "Les documents dépassent 20 Mo au total.");
        }
        try {
            sender.send(compose(request, attachments));
        } catch (MailException e) {
            log.error("Envoi d'email impossible", e);
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY, "MAIL_UNAVAILABLE", "Le serveur de messagerie n'a pas accepté l'envoi.");
        }
    }

    private MimeMessage compose(SendDocumentsRequest request, List<Document> attachments) {
        MimeMessage message = sender.createMimeMessage();
        try {
            var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(properties.from());
            helper.setTo(request.recipient());
            helper.setSubject(request.subject());
            helper.setText(request.message());
            for (Document document : attachments) {
                helper.addAttachment(
                        document.getOriginalName(), storage.load(document.getStorageKey()), document.getMimeType());
            }
            return message;
        } catch (MessagingException e) {
            throw new MailPreparationException(e);
        }
    }
}
