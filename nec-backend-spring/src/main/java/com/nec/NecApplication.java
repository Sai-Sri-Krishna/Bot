package com.nec;

import com.nec.config.NeonEnvConfig;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class NecApplication {
    public static void main(String[] args) {
        NeonEnvConfig.apply();
        SpringApplication.run(NecApplication.class, args);
    }
}
