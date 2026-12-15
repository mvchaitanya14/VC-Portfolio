package dev.portfolio.api.contact;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.portfolio.api.config.PortfolioProperties;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/** Appends each message as one JSON line. Always on, so nothing is lost even without SMTP. */
@Component
public class FileMessageSink implements MessageSink {

    private final ObjectMapper mapper;
    private final Path file;

    public FileMessageSink(ObjectMapper mapper, PortfolioProperties properties) {
        this.mapper = mapper;
        this.file = properties.contact().storeFilePath();
    }

    @Override
    public String name() {
        return "file";
    }

    @Override
    public synchronized void deliver(ContactMessage message) throws IOException {
        Path parent = file.getParent();
        if (parent != null) {
            Files.createDirectories(parent);
        }
        String line = mapper.writeValueAsString(message) + System.lineSeparator();
        Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }
}
