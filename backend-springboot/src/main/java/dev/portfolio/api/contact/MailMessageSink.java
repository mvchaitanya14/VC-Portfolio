package dev.portfolio.api.contact;

import dev.portfolio.api.config.PortfolioProperties;
import dev.portfolio.api.data.PortfolioRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Emails the message to the portfolio owner. The recipient is read from portfolio.json
 * (profile.email) on every send, so changing the data file changes where mail goes.
 * Only active when SMTP is configured and portfolio.contact.mail-enabled=true.
 */
@Component
public class MailMessageSink implements MessageSink {

    private final ObjectProvider<JavaMailSender> mailSender;
    private final PortfolioRepository repository;
    private final PortfolioProperties properties;

    public MailMessageSink(ObjectProvider<JavaMailSender> mailSender, PortfolioRepository repository, PortfolioProperties properties) {
        this.mailSender = mailSender;
        this.repository = repository;
        this.properties = properties;
    }

    public boolean isActive() {
        return properties.contact().mailEnabled() && mailSender.getIfAvailable() != null;
    }

    @Override
    public String name() {
        return "mail";
    }

    @Override
    public void deliver(ContactMessage message) {
        JavaMailSender sender = mailSender.getObject();
        String owner = repository.snapshot().text("/profile/email");
        String from = properties.contact().mailFrom();

        SimpleMailMessage mail = new SimpleMailMessage();
        mail.setTo(owner);
        mail.setFrom(from == null || from.isBlank() ? owner : from);
        mail.setReplyTo(message.email());
        mail.setSubject("[Portfolio] " + (message.subject().isBlank() ? "New message" : message.subject()) + " — " + message.name());
        mail.setText("""
                From: %s <%s>
                Received: %s

                %s
                """.formatted(message.name(), message.email(), message.receivedAt(), message.message()));
        sender.send(mail);
    }
}
