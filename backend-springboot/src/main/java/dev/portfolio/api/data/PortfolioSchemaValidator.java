package dev.portfolio.api.data;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.networknt.schema.JsonSchema;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SpecVersion;
import com.networknt.schema.ValidationMessage;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;

/**
 * Validates portfolio documents against the same JSON Schema that CI uses,
 * so a bad edit can never reach users from either side.
 */
public class PortfolioSchemaValidator {

    private final JsonSchema schema;

    public PortfolioSchemaValidator(ObjectMapper mapper, Path schemaFile) {
        try {
            JsonNode schemaNode = mapper.readTree(Files.readString(schemaFile));
            this.schema = JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V7).getSchema(schemaNode);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read JSON schema at " + schemaFile, e);
        }
    }

    public void validate(JsonNode document) {
        Set<ValidationMessage> messages = schema.validate(document);
        if (!messages.isEmpty()) {
            List<String> errors = messages.stream().map(ValidationMessage::getMessage).sorted().toList();
            throw new PortfolioValidationException("portfolio.json does not match the schema", errors);
        }
    }
}
