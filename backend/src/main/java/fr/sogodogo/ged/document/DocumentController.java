package fr.sogodogo.ged.document;

import fr.sogodogo.ged.auth.CurrentUser;
import fr.sogodogo.ged.storage.FileStorage;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/documents")
class DocumentController {

    private final DocumentService service;
    private final FileStorage storage;
    private final CurrentUser currentUser;

    DocumentController(DocumentService service, FileStorage storage, CurrentUser currentUser) {
        this.service = service;
        this.storage = storage;
        this.currentUser = currentUser;
    }

    @GetMapping
    DocumentPageResponse list(
            @RequestParam(defaultValue = "1") @Min(1) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit,
            @RequestParam(defaultValue = "") String search,
            @RequestParam(defaultValue = "") String category,
            @RequestParam(defaultValue = "desc") @Pattern(regexp = "asc|desc") String sortOrder) {
        return service.search(search, category, page, limit, Sort.Direction.fromString(sortOrder));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    DocumentResponse upload(
            @RequestParam MultipartFile document,
            @RequestParam @NotBlank @Size(max = 255) String displayName,
            @RequestParam(required = false) @Size(max = 2000) String description,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String tags) {
        var source = new NewDocument(
                displayName,
                Objects.requireNonNullElse(document.getOriginalFilename(), ""),
                Objects.requireNonNullElse(document.getContentType(), ""),
                document.getSize(),
                description,
                categoryId,
                NewDocument.splitTags(tags),
                document);
        return service.upload(source, currentUser.require());
    }

    @GetMapping("/{uuid}/download")
    ResponseEntity<Resource> download(@PathVariable UUID uuid) {
        Document document = service.require(uuid);
        Resource content = storage.load(document.getStorageKey());
        var disposition = ContentDisposition.attachment()
                .filename(document.getOriginalName(), StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(document.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(content);
    }

    @DeleteMapping("/{uuid}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID uuid) {
        service.delete(uuid, currentUser.require());
    }
}
