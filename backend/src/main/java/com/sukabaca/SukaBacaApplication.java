package com.sukabaca;

import com.sukabaca.security.EnvLoader;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class SukaBacaApplication {

    private static final String[] ENV_KEYS = {
            "SERVER_PORT",
            "SERVER_ADDRESS",
            "DB_URL",
            "DB_USERNAME",
            "DB_PASSWORD"
    };

    public static void main(String[] args) {
        for (String key : ENV_KEYS) {
            if (System.getProperty(key) == null && System.getenv(key) == null) {
                String val = EnvLoader.get(key);
                if (val != null && !val.isBlank()) {
                    System.setProperty(key, val);
                }
            }
        }
        SpringApplication.run(SukaBacaApplication.class, args);
    }
}
