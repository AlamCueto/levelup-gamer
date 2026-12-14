package cl.duoc.tienda.servicio;

import java.util.List;
import java.util.Set;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.tienda.error.RecursoNoEncontradoException;
import cl.duoc.tienda.modelo.Producto;
import cl.duoc.tienda.repositorio.ProductoRepository;

@Service
public class ProductoService {

    private static final Set<String> CATEGORIAS_VALIDAS = Set.of("audio", "computacion", "hogar");
    private final ProductoRepository repositorio;

    public ProductoService(ProductoRepository repositorio) {
        this.repositorio = repositorio;
    }

    private void validarCategoria(String categoria) {
        if (categoria == null || !CATEGORIAS_VALIDAS.contains(categoria.trim().toLowerCase())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Categoría inválida. Valores permitidos: audio, computacion, hogar.");
        }
    }

    public List<Producto> listar(String categoria) {
        if (categoria == null || categoria.isBlank()) {
            return repositorio.findAll(Sort.by("id"));
        }
        return repositorio.findByCategoriaOrderById(categoria);
    }

    public Producto buscar(Long id) {
        return repositorio.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el producto " + id));
    }

    public Producto crear(Producto producto) {
        validarCategoria(producto.getCategoria());
        producto.setCategoria(producto.getCategoria().trim().toLowerCase());
        producto.setId(null);
        return repositorio.save(producto);
    }

    public Producto actualizar(Long id, Producto datos) {
        validarCategoria(datos.getCategoria());
        Producto actual = buscar(id);
        actual.setNombre(datos.getNombre());
        actual.setCategoria(datos.getCategoria().trim().toLowerCase());
        actual.setPrecio(datos.getPrecio());
        actual.setStock(datos.getStock());
        actual.setDescripcion(datos.getDescripcion());
        actual.setEmoji(datos.getEmoji());
        return repositorio.save(actual);
    }

    public void eliminar(Long id) {
        Producto producto = buscar(id);
        try {
            repositorio.delete(producto);
            repositorio.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "No se puede eliminar el producto porque ya tiene boletas o ventas asociadas.");
        }
    }
}