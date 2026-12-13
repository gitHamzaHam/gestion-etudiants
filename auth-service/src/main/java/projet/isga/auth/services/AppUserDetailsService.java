package projet.isga.auth.services;

import java.util.Locale;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import projet.isga.auth.entities.AppUser;
import projet.isga.auth.repositories.AppUserRepository;

@Service
public class AppUserDetailsService implements UserDetailsService {

	private final AppUserRepository appUserRepository;

	public AppUserDetailsService(AppUserRepository appUserRepository) {
		this.appUserRepository = appUserRepository;
	}

	@Override
	public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
		String normalizedEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
		AppUser user = appUserRepository.findByEmail(normalizedEmail)
				.orElseThrow(() -> new UsernameNotFoundException("Identifiants invalides"));

		if (user.getPassword() == null || user.getPassword().isBlank()) {
			throw new BadCredentialsException("Aucun mot de passe défini pour ce compte.");
		}

		return User.withUsername(user.getEmail())
				.password(user.getPassword())
				.authorities(user.getRole().name())
				.build();
	}
}