package dev.portfolio.api.web;

import dev.portfolio.api.config.PortfolioProperties;
import dev.portfolio.api.data.PortfolioRepository;
import dev.portfolio.api.data.PortfolioSnapshot;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.springframework.http.HttpStatus.FOUND;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Tag(name = "Resume")
@RestController
@RequestMapping("/api/resume")
public class ResumeController {

    private final PortfolioRepository repository;
    private final Path dataDir;

    public ResumeController(PortfolioRepository repository, PortfolioProperties properties) {
        this.repository = repository;
        this.dataDir = properties.dataDirPath();
    }

    @Operation(summary = "The resume named in portfolio.json (resume.file or resume.url)")
    @GetMapping
    public ResponseEntity<Resource> resume(@RequestParam(defaultValue = "false") boolean download) {
        PortfolioSnapshot snapshot = repository.snapshot();
        String externalUrl = snapshot.text("/resume/url");
        if (!externalUrl.isBlank()) {
            return ResponseEntity.status(FOUND).header(HttpHeaders.LOCATION, externalUrl).build();
        }

        String fileName = snapshot.text("/resume/file");
        Path file = dataDir.resolve(fileName).normalize();
        // Path-traversal guard: "../../etc/passwd" in the JSON must not escape the data dir.
        if (fileName.isBlank() || !file.startsWith(dataDir) || !Files.isRegularFile(file)) {
            throw new ResponseStatusException(NOT_FOUND, "Resume is not available");
        }

        String downloadName = snapshot.text("/resume/downloadName");
        ContentDisposition disposition = (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(downloadName.isBlank() ? file.getFileName().toString() : downloadName, StandardCharsets.UTF_8)
                .build();
        MediaType type = MediaTypeFactory.getMediaType(file.getFileName().toString()).orElse(MediaType.APPLICATION_OCTET_STREAM);

        return ResponseEntity.ok()
                .contentType(type)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-cache")
                .body(new FileSystemResource(file));
    }
}
