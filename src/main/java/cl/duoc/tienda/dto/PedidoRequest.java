package cl.duoc.tienda.dto;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

public record PedidoRequest(
        @NotEmpty(message = "El pedido debe tener al menos un producto")
        @Valid List<LineaPedido> lineas,
        String nombreCliente,
        String apellidosCliente,
        String emailCliente,
        String calle,
        String depto,
        String region,
        String comuna,
        String indicaciones
) {
        public PedidoRequest(List<LineaPedido> lineas) {
                this(lineas, null, null, null, null, null, null, null, null);
        }
}