package projet.isga.auth.repositories;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import projet.isga.auth.entities.AppUser;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

	Optional<AppUser> findByEmail(String email);

	boolean existsByEmail(String email);
}