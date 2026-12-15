package dev.portfolio.api.web;

import dev.portfolio.api.contact.ContactMessage;
import dev.portfolio.api.contact.ContactRequest;
import dev.portfolio.api.contact.ContactService;
import dev.portfolio.api.ratelimit.TokenBucketRateLimiter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Contact")
@RestController
@RequestMapping("/api/contact")
public class ContactController {

    private final ContactService contactService;
    private final TokenBucketRateLimiter rateLimiter;

    public ContactController(ContactService contactService, TokenBucketRateLimiter rateLimiter) {
        this.contactService = contactService;
        this.rateLimiter = rateLimiter;
    }

    @Operation(summary = "Send a message to the portfolio owner", description = "Validated, honeypot-protected and rate limited per client IP.")
    @PostMapping
    public ResponseEntity<Map<String, Object>> submit(@Valid @RequestBody ContactRequest request, HttpServletRequest http) {
        TokenBucketRateLimiter.Decision decision = rateLimiter.tryAcquire(http.getRemoteAddr());
        if (!decision.allowed()) {
            throw new RateLimitedException(decision.retryAfter().toSeconds() + 1);
        }
        if (request.isLikelyBot()) {
            // Pretend it worked so bots learn nothing; drop it silently.
            return accepted(UUID.randomUUID().toString(), decision.remaining());
        }
        ContactMessage message = contactService.submit(request);
        return accepted(message.id(), decision.remaining());
    }

    @Scheduled(fixedDelay = 15 * 60 * 1000)
    void evictIdleBuckets() {
        rateLimiter.evictIdle();
    }

    private static ResponseEntity<Map<String, Object>> accepted(String id, int remaining) {
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .header("X-RateLimit-Remaining", String.valueOf(remaining))
                .body(Map.of("id", id, "status", "received"));
    }

    public static class RateLimitedException extends RuntimeException {
        private final long retryAfterSeconds;

        public RateLimitedException(long retryAfterSeconds) {
            super("Too many messages — please try again later");
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public long retryAfterSeconds() {
            return retryAfterSeconds;
        }
    }
}
