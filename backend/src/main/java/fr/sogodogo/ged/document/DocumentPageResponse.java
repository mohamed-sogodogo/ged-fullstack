package fr.sogodogo.ged.document;

import java.util.List;
import org.springframework.data.domain.Page;

record DocumentPageResponse(List<DocumentResponse> documents, Pagination pagination) {

    record Pagination(int page, int limit, long total) {}

    static DocumentPageResponse from(Page<Document> page) {
        return new DocumentPageResponse(
                page.map(DocumentResponse::from).getContent(),
                new Pagination(page.getNumber() + 1, page.getSize(), page.getTotalElements()));
    }
}
