package fr.sogodogo.ged.mail;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MailController {

    private final DocumentMailService service;

    MailController(DocumentMailService service) {
        this.service = service;
    }

    @PostMapping("/api/documents/send-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void send(@Valid @RequestBody SendDocumentsRequest request) {
        service.send(request);
    }
}
