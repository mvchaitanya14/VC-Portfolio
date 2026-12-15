package dev.portfolio.api.contact;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class ContactService {

    private static final Logger log = LoggerFactory.getLogger(ContactService.class);

    private final FileMessageSink fileSink;
    private final MailMessageSink mailSink;
    private final Clock clock;
    private final AtomicLong received = new AtomicLong();

    public ContactService(FileMessageSink fileSink, MailMessageSink mailSink, Clock clock) {
        this.fileSink = fileSink;
        this.mailSink = mailSink;
        this.clock = clock;
    }

    /**
     * Delivers to every active sink. Succeeds if at least one sink accepted the message,
     * so an SMTP outage never loses a message that was written to disk.
     */
    public ContactMessage submit(ContactRequest request) {
        ContactMessage message = ContactMessage.from(request, clock.instant());
        List<MessageSink> sinks = new ArrayList<>(List.of(fileSink));
        if (mailSink.isActive()) {
            sinks.add(mailSink);
        }

        int delivered = 0;
        for (MessageSink sink : sinks) {
            try {
                sink.deliver(message);
                delivered++;
            } catch (Exception e) {
                log.error("Contact sink '{}' failed for message {}: {}", sink.name(), message.id(), e.getMessage());
            }
        }
        if (delivered == 0) {
            throw new DeliveryFailedException();
        }
        received.incrementAndGet();
        log.info("Contact message {} delivered to {}/{} sinks", message.id(), delivered, sinks.size());
        return message;
    }

    public long receivedCount() {
        return received.get();
    }

    public static class DeliveryFailedException extends RuntimeException {
        public DeliveryFailedException() {
            super("Message could not be delivered right now");
        }
    }
}
