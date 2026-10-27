package projet.isga.gestion_enseignement;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class GestionEnseignementApplication {

	public static void main(String[] args) {
		SpringApplication.run(GestionEnseignementApplication.class, args);
	}

}
