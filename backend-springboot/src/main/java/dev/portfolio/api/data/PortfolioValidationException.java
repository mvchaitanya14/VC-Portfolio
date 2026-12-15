package dev.portfolio.api.data;

import java.util.List;

public class PortfolioValidationException extends RuntimeException {

    private final List<String> errors;

    public PortfolioValidationException(String message, List<String> errors) {
        super(message + (errors.isEmpty() ? "" : ": " + String.join("; ", errors)));
        this.errors = List.copyOf(errors);
    }

    public List<String> errors() {
        return errors;
    }
}
