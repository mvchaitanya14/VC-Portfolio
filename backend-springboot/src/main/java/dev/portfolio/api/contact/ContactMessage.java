package dev.portfolio.api.contact;

import java.time.Instant;
import java.util.UUID;

public record ContactMessage(String id, Instant receivedAt, String name, String email, String subject, String message) {

    public static ContactMessage from(ContactRequest request, Instant now) {
        return new ContactMessage(
                UUID.randomUUID().toString(),
                now,
                request.name().strip(),
                request.email().strip(),
                request.subject() == null ? "" : request.subject().strip(),
                request.message().strip());
    }
}
