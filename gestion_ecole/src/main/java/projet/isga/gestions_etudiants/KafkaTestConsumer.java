package projet.isga.gestions_etudiants.controllers;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;


@Component
public class KafkaTestConsumer {

    // Écoute en permanence le canal "test-topic"
    @KafkaListener(topics = "test-topic", groupId = "groupe-medpredict-1")
    public void ecouterMessage(String message) {
        System.out.println("📩 Message intercepté par Spring Boot : " + message);
    }
}
