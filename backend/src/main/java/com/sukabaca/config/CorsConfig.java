package com.sukabaca.config;

import com.sukabaca.security.EnvLoader;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Arrays;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private static final String[] DEFAULT_ALLOWED_ORIGINS = {
            "https://sukabapak.me",
            "https://www.sukabapak.me",
            "http://localhost:5175",
            "http://localhost:5173"
    };

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String raw = EnvLoader.get("CORS_ALLOWED_ORIGINS");
        String[] origins = (raw != null && !raw.isBlank())
                ? Arrays.stream(raw.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty() && !"*".equals(s))
                    .toArray(String[]::new)
                : DEFAULT_ALLOWED_ORIGINS;
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true);
    }
}
