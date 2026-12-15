package dev.portfolio.api.web;

import dev.portfolio.api.contact.ContactService;
import dev.portfolio.api.data.PortfolioRepository;
import dev.portfolio.api.data.PortfolioSnapshot;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.boot.SpringBootVersion;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;

@Tag(name = "Stats")
@RestController
public class StatsController {

    private final RequestMetrics metrics;
    private final PortfolioRepository repository;
    private final ContactService contactService;

    public StatsController(RequestMetrics metrics, PortfolioRepository repository, ContactService contactService) {
        this.metrics = metrics;
        this.repository = repository;
        this.contactService = contactService;
    }

    public record Stats(
            Instant startedAt,
            long uptimeSeconds,
            long apiRequestsServed,
            long notModifiedResponses,
            double averageResponseMillis,
            long contactMessagesReceived,
            String dataVersion,
            int dataRevision,
            Instant dataLoadedAt,
            String lastReloadError,
            String runtime
    ) {
    }

    @Operation(summary = "Live server statistics")
    @GetMapping("/api/stats")
    public Stats stats() {
        PortfolioSnapshot snapshot = repository.snapshot();
        return new Stats(
                metrics.startedAt(),
                Duration.between(metrics.startedAt(), Instant.now()).toSeconds(),
                metrics.apiRequests(),
                metrics.notModified(),
                Math.round(metrics.averageMillis() * 100) / 100.0,
                contactService.receivedCount(),
                snapshot.version(),
                snapshot.revision(),
                snapshot.loadedAt(),
                repository.lastReloadError().orElse(null),
                "Java " + Runtime.version().feature() + " · Spring Boot " + SpringBootVersion.getVersion());
    }
}
