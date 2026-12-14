package cl.duoc.tienda.repositorio;
import org.springframework.data.jpa.repository.JpaRepository;
import cl.duoc.tienda.modelo.Pedido;
import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    List<Pedido> findByEmailUsuarioOrderByIdDesc(String emailUsuario);
}

