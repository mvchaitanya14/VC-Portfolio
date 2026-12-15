package dev.portfolio.api.data;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import dev.portfolio.api.config.PortfolioProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Owns the portfolio document.
 *
 * <ul>
 *   <li>Loads and schema-validates portfolio.json at startup (fail fast: a broken file never boots).</li>
 *   <li>Polls the file for changes and hot-swaps a new snapshot atomically, so editing the JSON
 *       updates the live site without a restart. Polling (not WatchService) is deliberate:
 *       inotify events don't cross Docker bind mounts on Windows/macOS.</li>
 *   <li>Fail-safe reloads: an invalid edit is logged and ignored, the last good snapshot keeps serving.</li>
 * </ul>
 */
@Repository
public class PortfolioRepository {

    private static final Logger log = LoggerFactory.getLogger(PortfolioRepository.class);

    private final ObjectMapper mapper;
    private final Path dataFile;
    private final PortfolioSchemaValidator validator;
    private final AtomicReference<PortfolioSnapshot> current = new AtomicReference<>();
    private volatile FileTime lastModified;
    private volatile String lastReloadError;

    public PortfolioRepository(ObjectMapper mapper, PortfolioProperties properties) {
        this.mapper = mapper;
        this.dataFile = properties.dataFilePath();
        this.validator = new PortfolioSchemaValidator(mapper, properties.schemaFilePath());
        PortfolioSnapshot initial = load(1);
        current.set(initial);
        log.info("Loaded portfolio from {} (version {})", dataFile, initial.version());
    }

    public PortfolioSnapshot snapshot() {
        return current.get();
    }

    public Optional<JsonNode> section(String name) {
        JsonNode node = snapshot().document().get(name);
        return Optional.ofNullable(node);
    }

    public Optional<String> lastReloadError() {
        return Optional.ofNullable(lastReloadError);
    }

    @Scheduled(fixedDelayString = "${portfolio.reload-interval}", initialDelayString = "${portfolio.reload-interval}")
    public void reloadIfChanged() {
        try {
            FileTime modified = Files.getLastModifiedTime(dataFile);
            if (modified.equals(lastModified)) {
                return;
            }
            PortfolioSnapshot previous = current.get();
            PortfolioSnapshot next = load(previous.revision() + 1);
            if (next.version().equals(previous.version())) {
                return; // touched but content identical
            }
            current.set(next);
            lastReloadError = null;
            log.info("Hot-reloaded portfolio: {} -> {}", previous.version(), next.version());
        } catch (PortfolioValidationException | UncheckedIOException e) {
            lastReloadError = e.getMessage();
            log.warn("Ignoring invalid portfolio edit, still serving last good version: {}", e.getMessage());
        } catch (IOException e) {
            lastReloadError = e.getMessage();
            log.warn("Could not stat {}: {}", dataFile, e.getMessage());
        }
    }

    private PortfolioSnapshot load(int revision) {
        try {
            FileTime modified = Files.getLastModifiedTime(dataFile);
            byte[] bytes = Files.readAllBytes(dataFile);
            // Record the mtime even if validation fails so a broken file isn't re-parsed every tick.
            lastModified = modified;
            JsonNode document = parse(bytes);
            validator.validate(document);
            if (document instanceof ObjectNode object) {
                object.remove("$schema");
            }
            return new PortfolioSnapshot(document, hash(bytes), Instant.now(), revision);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read " + dataFile, e);
        }
    }

    private JsonNode parse(byte[] bytes) {
        try {
            return mapper.readTree(bytes);
        } catch (JsonProcessingException e) {
            throw new PortfolioValidationException("portfolio.json is not valid JSON",
                    java.util.List.of(e.getOriginalMessage()));
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot parse " + dataFile, e);
        }
    }

    private static String hash(byte[] bytes) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
            return HexFormat.of().formatHex(digest, 0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Local unchecked wrapper so the scheduled method can distinguish IO failures. */
    public static class UncheckedIOException extends RuntimeException {
        public UncheckedIOException(String message, IOException cause) {
            super(message + ": " + cause.getMessage(), cause);
        }
    }
}
