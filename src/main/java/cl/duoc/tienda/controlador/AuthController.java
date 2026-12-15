package cl.duoc.tienda.controlador;

import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cl.duoc.tienda.config.JwtService;
import cl.duoc.tienda.dto.LoginRequest;
import cl.duoc.tienda.dto.LoginResponse;
import cl.duoc.tienda.modelo.Usuario;
import cl.duoc.tienda.repositorio.UsuarioRepository;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        if (request == null || request.getEmail() == null || request.getPassword() == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Debe ingresar email y password"));
        }

        Optional<Usuario> usuarioOpt = usuarioRepository.findByEmail(request.getEmail().trim());
        if (usuarioOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Credenciales inválidas"));
        }

        Usuario usuario = usuarioOpt.get();
        if (!passwordEncoder.matches(request.getPassword(), usuario.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Credenciales inválidas"));
        }

        String token = jwtService.generarToken(usuario.getEmail(), usuario.getRol());
        return ResponseEntity.ok(new LoginResponse(
                token,
                usuario.getEmail(),
                usuario.getNombre(),
                usuario.getRol()));
    }

    @PostMapping("/registro")
    public ResponseEntity<?> registro(@RequestBody Map<String, String> body) {
        String nombre = body.get("nombre") != null ? body.get("nombre").trim() : "";
        String email = body.get("email") != null ? body.get("email").trim().toLowerCase() : "";
        String password = body.get("password") != null ? body.get("password") : "";

        if (nombre.isBlank() || email.isBlank() || password.length() < 4) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Nombre, correo y contraseña (mínimo 4 caracteres) son obligatorios."));
        }

        if (usuarioRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Ya existe una cuenta registrada con ese correo."));
        }

        Usuario nuevo = new Usuario();
        nuevo.setNombre(nombre);
        nuevo.setEmail(email);
        nuevo.setPassword(passwordEncoder.encode(password));
        nuevo.setRol("ROLE_CLIENTE");
        usuarioRepository.save(nuevo);

        String token = jwtService.generarToken(nuevo.getEmail(), nuevo.getRol());
        return ResponseEntity.status(HttpStatus.CREATED).body(new LoginResponse(
                token,
                nuevo.getEmail(),
                nuevo.getNombre(),
                nuevo.getRol()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Sesión inválida o expirada."));
        }

        String email = authentication.getName();
        Optional<Usuario> usuarioOpt = usuarioRepository.findByEmail(email);

        if (usuarioOpt.isPresent()) {
            Usuario usuario = usuarioOpt.get();
            String nuevoToken = jwtService.generarToken(usuario.getEmail(), usuario.getRol());
            return ResponseEntity.ok(new LoginResponse(
                    nuevoToken,
                    usuario.getEmail(),
                    usuario.getNombre(),
                    usuario.getRol()));
        }

        // Respaldo para usuarios en memoria (admin@levelup.cl / vendedor@levelup.cl)
        String rol = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse("ROLE_CLIENTE");

        String nuevoToken = jwtService.generarToken(email, rol);
        return ResponseEntity.ok(new LoginResponse(
                nuevoToken,
                email,
                email,
                rol));
    }
}