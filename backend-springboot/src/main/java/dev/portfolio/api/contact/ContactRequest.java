package dev.portfolio.api.contact;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Payload of the "Reach me" form.
 * {@code website} is a honeypot: humans never see it, naive bots fill it in.
 */
public record ContactRequest(
        @NotBlank(message = "Please tell me your name") @Size(max = 100) String name,
        @NotBlank(message = "An email is needed so I can reply") @Email(message = "That email doesn't look right") @Size(max = 200) String email,
        @Size(max = 120) String subject,
        @NotBlank(message = "Message can't be empty") @Size(min = 10, max = 5000, message = "Message should be 10–5000 characters") String message,
        String website
) {

    public boolean isLikelyBot() {
        return website != null && !website.isBlank();
    }
}
