package dev.portfolio.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "portfolio.data-dir=../data",
        "portfolio.contact.store-file=target/test-messages.jsonl",
        "portfolio.contact.rate-limit.capacity=2",
        "portfolio.contact.rate-limit.refill-period=PT1H"
})
@AutoConfigureMockMvc
class ApiIntegrationTest {

    private static final String VALID = """
            {"name":"Ada","email":"ada@example.com","subject":"Hi","message":"Hello there, nice portfolio!","website":""}
            """;

    @Autowired
    MockMvc mvc;

    @Test
    void servesPortfolioWithEtagAndHonoursIfNoneMatch() throws Exception {
        MvcResult first = mvc.perform(get("/api/portfolio"))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", notNullValue()))
                .andExpect(header().string("X-Response-Time", notNullValue()))
                .andExpect(jsonPath("$.profile.name").isNotEmpty())
                .andReturn();

        String etag = first.getResponse().getHeader("ETag");
        mvc.perform(get("/api/portfolio").header("If-None-Match", etag))
                .andExpect(status().isNotModified());
    }

    @Test
    void servesSingleSectionsAnd404sUnknownOnes() throws Exception {
        mvc.perform(get("/api/portfolio/skills")).andExpect(status().isOk()).andExpect(jsonPath("$.categories").isArray());
        mvc.perform(get("/api/portfolio/nope")).andExpect(status().isNotFound());
    }

    @Test
    void contactValidatesThenRateLimits() throws Exception {
        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"nope\",\"message\":\"short\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.message").exists());

        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(VALID))
                .andExpect(status().isAccepted());
        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(VALID))
                .andExpect(status().isAccepted());
        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(VALID))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }

    @Test
    void servesResumeAndStatsAndHealth() throws Exception {
        mvc.perform(get("/api/resume")).andExpect(status().isOk()).andExpect(header().string("Content-Type", "application/pdf"));
        mvc.perform(get("/api/stats")).andExpect(status().isOk()).andExpect(jsonPath("$.dataVersion").isNotEmpty());
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
    }
}
