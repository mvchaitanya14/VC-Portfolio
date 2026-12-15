package dev.portfolio.api.contact;

/** A destination for contact messages (file, email, ...). Sinks are independent: one failing doesn't block others. */
public interface MessageSink {

    String name();

    void deliver(ContactMessage message) throws Exception;
}
