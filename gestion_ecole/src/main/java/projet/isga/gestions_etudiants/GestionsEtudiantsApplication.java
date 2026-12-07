package projet.isga.gestions_etudiants;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.kafka.annotation.EnableKafka;

@EnableKafka
@SpringBootApplication
public class GestionsEtudiantsApplication {

	public static void main(String[] args) {
		SpringApplication.run(GestionsEtudiantsApplication.class, args);
	}

}
