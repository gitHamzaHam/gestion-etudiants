package projet.isga.gestions_etudiants.configs;

import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableFeignClients(basePackages = "projet.isga.gestions_etudiants.clients")
public class FeignConfig {
}
