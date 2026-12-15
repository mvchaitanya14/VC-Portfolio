package dev.portfolio.api.contact;

import dev.portfolio.api.config.PortfolioProperties;
import dev.portfolio.api.ratelimit.TokenBucketRateLimiter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class ContactBeans {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    TokenBucketRateLimiter contactRateLimiter(PortfolioProperties properties, Clock clock) {
        PortfolioProperties.RateLimit limit = properties.contact().rateLimit();
        return new TokenBucketRateLimiter(limit.capacity(), limit.refillPeriod(), clock);
    }
}
