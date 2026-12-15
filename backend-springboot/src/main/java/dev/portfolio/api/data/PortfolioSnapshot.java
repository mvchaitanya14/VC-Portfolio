package dev.portfolio.api.data;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;

/**
 * Immutable, validated view of portfolio.json at a point in time.
 * Readers grab one reference and never see a half-reloaded document.
 *
 * @param document the validated JSON (with "$schema" stripped)
 * @param version  content hash, used as the HTTP ETag and shown in /api/stats
 * @param loadedAt when this snapshot became live
 * @param revision how many successful loads have happened (1 = initial load)
 */
public record PortfolioSnapshot(JsonNode document, String version, Instant loadedAt, int revision) {

    public String etag() {
        return "\"" + version + "\"";
    }

    public String text(String pointer) {
        JsonNode node = document.at(pointer);
        return node.isMissingNode() || node.isNull() ? "" : node.asText("");
    }
}
