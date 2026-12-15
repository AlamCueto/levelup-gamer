package cl.duoc.tienda.servicio;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cl.duoc.tienda.dto.LineaPedido;
import cl.duoc.tienda.dto.PedidoRequest;
import cl.duoc.tienda.error.RecursoNoEncontradoException;
import cl.duoc.tienda.error.StockInsuficienteException;
import cl.duoc.tienda.modelo.DetalleBoleta;
import cl.duoc.tienda.modelo.Pedido;
import cl.duoc.tienda.modelo.Producto;
import cl.duoc.tienda.repositorio.PedidoRepository;
import cl.duoc.tienda.repositorio.ProductoRepository;

@Service
public class PedidoService {

    private final ProductoRepository productos;
    private final PedidoRepository pedidos;

    public PedidoService(ProductoRepository productos, PedidoRepository pedidos) {
        this.productos = productos;
        this.pedidos = pedidos;
    }

    public List<Pedido> listar() {
        return pedidos.findAll(Sort.by(Sort.Direction.DESC, "id"));
    }

    public List<Pedido> listarPorUsuario(String emailUsuario) {
        return pedidos.findByEmailUsuarioOrderByIdDesc(emailUsuario);
    }

    public Pedido buscar(Long id) {
        return pedidos.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la orden " + id));
    }

    @Transactional
    public Pedido crear(PedidoRequest solicitud) {
        return crear(solicitud, solicitud.emailCliente());
    }

    @Transactional
    public Pedido crear(PedidoRequest solicitud, String emailUsuario) {
        int unidades = 0;
        int subtotal = 0;
        Pedido nuevoPedido = new Pedido(LocalDateTime.now(), 0, 0);

        for (LineaPedido linea : solicitud.lineas()) {
            Producto producto = productos.findById(linea.productoId())
                    .orElseThrow(() -> new RecursoNoEncontradoException(
                            "No existe el producto " + linea.productoId()));

            if (producto.getStock() < linea.cantidad()) {
                throw new StockInsuficienteException("Error: stock no disponible de «" + producto.getNombre()
                        + "» (quedan " + producto.getStock() + " unidades).");
            }

            producto.setStock(producto.getStock() - linea.cantidad());
            unidades += linea.cantidad();
            subtotal += producto.getPrecio() * linea.cantidad();

            DetalleBoleta detalle = new DetalleBoleta(nuevoPedido, producto, linea.cantidad(), producto.getPrecio());
            nuevoPedido.agregarDetalle(detalle);
        }

        boolean esDuoc = emailUsuario != null &&
                ((emailUsuario.toLowerCase().endsWith("@duoc.cl") ||
                        emailUsuario.toLowerCase().endsWith("@duocuc.cl") ||
                        emailUsuario.toLowerCase().endsWith("@profesor.duoc.cl")));
        int totalFinal = esDuoc ? (int) Math.round(subtotal * 0.8) : subtotal;

        nuevoPedido.setUnidades(unidades);
        nuevoPedido.setTotal(totalFinal);
        nuevoPedido.setEmailUsuario(emailUsuario);
        String nombreCompleto = ((solicitud.nombreCliente() != null ? solicitud.nombreCliente() : "") + " " +
                (solicitud.apellidosCliente() != null ? solicitud.apellidosCliente() : "")).trim();
        nuevoPedido.setNombreCliente(nombreCompleto.isEmpty() ? emailUsuario : nombreCompleto);
        nuevoPedido.setCalle(solicitud.calle());
        nuevoPedido.setDepto(solicitud.depto());
        nuevoPedido.setRegion(solicitud.region());
        nuevoPedido.setComuna(solicitud.comuna());
        nuevoPedido.setIndicaciones(solicitud.indicaciones());

        return pedidos.save(nuevoPedido);
    }
}
