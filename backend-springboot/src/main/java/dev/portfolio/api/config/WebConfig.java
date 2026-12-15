package dev.portfolio.api.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final PortfolioProperties properties;

    public WebConfig(PortfolioProperties properties) {
        this.properties = properties;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        List<String> origins = properties.corsOrigins() == null ? List.of() : properties.corsOrigins();
        registry.addMapping("/api/**")
                .allowedOriginPatterns(origins.toArray(String[]::new))
                .allowedMethods("GET", "POST", "OPTIONS")
                .exposedHeaders("ETag", "X-Response-Time", "X-Data-Version", "Retry-After")
                .maxAge(3600);
    }
}
