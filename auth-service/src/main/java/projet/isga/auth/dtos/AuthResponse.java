package projet.isga.auth.dtos;

public record AuthResponse(
		String token,
		String email,
		String fullName,
		String role
) {
}