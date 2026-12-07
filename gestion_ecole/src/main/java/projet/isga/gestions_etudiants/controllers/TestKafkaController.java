package projet.isga.gestions_etudiants.controllers;

import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TestKafkaController {

    private final KafkaTemplate<String, String> kafkaTemplate;

    public TestKafkaController(KafkaTemplate<String, String> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }

    @GetMapping("/test-kafka")
    public String envoyerBonjour() {
        kafkaTemplate.send("test-topic", "Bonjour depuis le backend Spring Boot !");
        return "ok";
    }
}