package dev.portfolio.api.web;

import com.fasterxml.jackson.databind.JsonNode;
import dev.portfolio.api.data.PortfolioRepository;
import dev.portfolio.api.data.PortfolioSnapshot;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Tag(name = "Portfolio")
@RestController
@RequestMapping("/api/portfolio")
public class PortfolioController {

    /** Browsers must revalidate (cheap 304 thanks to the ETag) so edits show up immediately. */
    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ZERO).cachePublic().mustRevalidate();

    private final PortfolioRepository repository;

    public PortfolioController(PortfolioRepository repository) {
        this.repository = repository;
    }

    @Operation(summary = "The whole portfolio document", description = "Supports If-None-Match; returns 304 when unchanged.")
    @GetMapping
    public ResponseEntity<JsonNode> portfolio(WebRequest request) {
        PortfolioSnapshot snapshot = repository.snapshot();
        if (request.checkNotModified(snapshot.etag())) {
            return null; // Spring has already written the 304
        }
        return ok(snapshot, snapshot.document());
    }

    @Operation(summary = "A single top-level section, e.g. profile, skills, projects")
    @GetMapping("/{section}")
    public ResponseEntity<JsonNode> section(@PathVariable String section, WebRequest request) {
        PortfolioSnapshot snapshot = repository.snapshot();
        JsonNode node = snapshot.document().get(section);
        if (node == null) {
            throw new ResponseStatusException(NOT_FOUND, "No section named '" + section + "'");
        }
        String etag = "\"" + snapshot.version() + "-" + section + "\"";
        if (request.checkNotModified(etag)) {
            return null;
        }
        return ResponseEntity.ok()
                .eTag(etag)
                .cacheControl(CACHE)
                .header("X-Data-Version", snapshot.version())
                .body(node);
    }

    private static ResponseEntity<JsonNode> ok(PortfolioSnapshot snapshot, JsonNode body) {
        return ResponseEntity.ok()
                .eTag(snapshot.etag())
                .cacheControl(CACHE)
                .header("X-Data-Version", snapshot.version())
                .body(body);
    }
}
