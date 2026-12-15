package dev.portfolio.api.data;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.portfolio.api.config.PortfolioProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PortfolioRepositoryTest {

    private static final Path REAL_DATA = Path.of("..", "data");

    @TempDir
    Path dir;

    private PortfolioProperties properties;

    @BeforeEach
    void copyRealData() throws Exception {
        Files.copy(REAL_DATA.resolve("portfolio.json"), dir.resolve("portfolio.json"), StandardCopyOption.REPLACE_EXISTING);
        Files.copy(REAL_DATA.resolve("portfolio.schema.json"), dir.resolve("portfolio.schema.json"), StandardCopyOption.REPLACE_EXISTING);
        properties = new PortfolioProperties(dir.toString(), "portfolio.json", "portfolio.schema.json", Duration.ofSeconds(1), List.of(),
                new PortfolioProperties.Contact(dir.resolve("messages.jsonl").toString(), false, "",
                        new PortfolioProperties.RateLimit(3, Duration.ofMinutes(1))));
    }

    @Test
    void theShippedPortfolioJsonIsValid() {
        PortfolioRepository repository = new PortfolioRepository(new ObjectMapper(), properties);

        PortfolioSnapshot snapshot = repository.snapshot();
        assertThat(snapshot.revision()).isEqualTo(1);
        assertThat(snapshot.version()).hasSize(16);
        assertThat(snapshot.text("/profile/name")).isNotBlank();
        assertThat(snapshot.document().has("$schema")).as("$schema is stripped from responses").isFalse();
    }

    @Test
    void refusesToStartWithAnInvalidDocument() throws Exception {
        Files.writeString(dir.resolve("portfolio.json"), "{\"meta\": {}}");

        assertThatThrownBy(() -> new PortfolioRepository(new ObjectMapper(), properties))
                .isInstanceOf(PortfolioValidationException.class);
    }

    @Test
    void hotReloadsValidEditsAndKeepsLastGoodVersionOnInvalidOnes() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        PortfolioRepository repository = new PortfolioRepository(mapper, properties);
        Path file = dir.resolve("portfolio.json");
        String original = Files.readString(file);

        // valid edit -> new snapshot
        Files.writeString(file, original.replace("\"headline\": \"", "\"headline\": \"Edited "));
        bumpMtime(file, 10);
        repository.reloadIfChanged();
        assertThat(repository.snapshot().revision()).isEqualTo(2);
        assertThat(repository.snapshot().text("/profile/headline")).startsWith("Edited ");

        // broken edit -> still serving revision 2, error is reported
        Files.writeString(file, "{ not json");
        bumpMtime(file, 20);
        repository.reloadIfChanged();
        assertThat(repository.snapshot().revision()).isEqualTo(2);
        assertThat(repository.lastReloadError()).isPresent();
    }

    private static void bumpMtime(Path file, int seconds) throws Exception {
        Files.setLastModifiedTime(file, FileTime.from(Instant.now().plusSeconds(seconds)));
    }
}
