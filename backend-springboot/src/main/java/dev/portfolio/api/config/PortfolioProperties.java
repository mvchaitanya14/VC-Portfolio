package dev.portfolio.api.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

/**
 * Every tunable of the API lives here and is bound from application.yml / env vars.
 * Nothing about the person whose portfolio this is lives in code: that is all in portfolio.json.
 */
@Validated
@ConfigurationProperties(prefix = "portfolio")
public record PortfolioProperties(
        @NotBlank String dataDir,
        @NotBlank String dataFile,
        @NotBlank String schemaFile,
        @NotNull Duration reloadInterval,
        List<String> corsOrigins,
        @Valid @NotNull Contact contact
) {

    /** Bound as a String: Spring's String->Path conversion goes through ResourceLoader and rejects "../data" inside a jar. */
    public Path dataDirPath() {
        return Path.of(dataDir).toAbsolutePath().normalize();
    }

    public Path dataFilePath() {
        return dataDirPath().resolve(dataFile).toAbsolutePath().normalize();
    }

    public Path schemaFilePath() {
        return dataDirPath().resolve(schemaFile).toAbsolutePath().normalize();
    }

    public record Contact(
            @NotBlank String storeFile,
            boolean mailEnabled,
            String mailFrom,
            @Valid @NotNull RateLimit rateLimit
    ) {
        public Path storeFilePath() {
            return Path.of(storeFile).toAbsolutePath().normalize();
        }
    }

    public record RateLimit(@Min(1) int capacity, @NotNull Duration refillPeriod) {
    }
}
