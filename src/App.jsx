import { useState, useEffect, Fragment } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import './App.css';

// Cambiá esta IP por la de tu PC cuando quieras probar desde el celular en la misma red WiFi
const API_URL = import.meta.env.VITE_API_URL || 'http://192.168.0.18:3000';

const formatQ = (monto) => `Q${Number(monto || 0).toLocaleString('es-GT')}`;

// CAMBIO: config central de categorías que manejan medidas técnicas. Agregar una
// categoría nueva en el futuro (ej. "Cojinetes de dirección") es solo agregar una
// entrada más aquí - el resto del código (formularios, edición, búsqueda) es genérico
// y se adapta solo. "categoria" debe escribirse EXACTO como está en la base de datos.
const CATEGORIAS_CON_MEDIDAS = {
  Rodamientos: {
    campos: ['diametro_interior', 'diametro_exterior', 'ancho'],
    etiquetas: { diametro_interior: 'Diámetro interior', diametro_exterior: 'Diámetro exterior', ancho: 'Ancho' },
  },
  Retenedores: {
    campos: ['diametro_interior', 'diametro_exterior', 'altura'],
    etiquetas: { diametro_interior: 'Diámetro interior', diametro_exterior: 'Diámetro exterior', altura: 'Altura' },
  },
};

// Busca la config de medidas para una categoría, sin importar mayúsculas/espacios
const buscarConfigMedidas = (categoria) => {
  const buscado = (categoria || '').trim().toLowerCase();
  const encontrada = Object.keys(CATEGORIAS_CON_MEDIDAS).find((cat) => cat.toLowerCase() === buscado);
  return encontrada ? { nombre: encontrada, ...CATEGORIAS_CON_MEDIDAS[encontrada] } : null;
};

// Crea un objeto { campo: '' } vacío a partir de los campos de una config de medidas
const medidasVacias = (config) =>
  config ? Object.fromEntries(config.campos.map((campo) => [campo, ''])) : {};

function App() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));
  // CAMBIO: nuevo estado "usuario", cargado desde localStorage al abrir la app (igual que el token)
  const [usuario, setUsuario] = useState(() => {
    const guardado = localStorage.getItem('usuario');
    return guardado ? JSON.parse(guardado) : null;
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [cantidades, setCantidades] = useState({});
  const [mensajeVenta, setMensajeVenta] = useState('');
  const [nuevoProducto, setNuevoProducto] = useState({
    nombre: '',
    sku: '',
    categoria: '',
    marca: '',
    precio: '',
    costo: '',
    stock: '',
    stock_minimo: '',
  });
  const [errorProducto, setErrorProducto] = useState('');
  // CAMBIO: especificaciones técnicas (por ahora solo rodamientos: diámetro interior, exterior, ancho)
  // CAMBIO: genérico para cualquier categoría con medidas (antes era solo rodamientos)
  const [medidasNuevo, setMedidasNuevo] = useState({});
  const [medidasEdicion, setMedidasEdicion] = useState({});
  const [productoEditando, setProductoEditando] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({});
  const [vista, setVista] = useState('dashboard');
  const [reporteVentasHoy, setReporteVentasHoy] = useState(null);
  const [reporteMasVendidos, setReporteMasVendidos] = useState(null);
  const [reporteStockBajo, setReporteStockBajo] = useState(null);
  const [reporteAbierto, setReporteAbierto] = useState(null);
  const [ventasSemana, setVentasSemana] = useState([]);
  const [reporteDetalleHoy, setReporteDetalleHoy] = useState(null);
  const [historialVentas, setHistorialVentas] = useState(null);
  const [carrito, setCarrito] = useState([]); // [{ producto_id, nombre, cantidad, precio }]
  const [clienteVenta, setClienteVenta] = useState({ nombre: '', telefono: '' });
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [efectivoRecibido, setEfectivoRecibido] = useState('');
  const [temaOscuro, setTemaOscuro] = useState(false);
  const [busquedaVenta, setBusquedaVenta] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');
  const [modelos, setModelos] = useState([]);
  const [modeloSeleccionado, setModeloSeleccionado] = useState('');
  const [productosCompatibles, setProductosCompatibles] = useState(null);
  const [modelosCompatiblesNuevo, setModelosCompatiblesNuevo] = useState([]);
  const [modelosCompatiblesEdicion, setModelosCompatiblesEdicion] = useState([]);
  const [nuevoModelo, setNuevoModelo] = useState({ marca: '', modelo: '' });
  const [errorModelo, setErrorModelo] = useState('');
  // CAMBIO: genérico - una lista y un filtro por CADA categoría configurada en CATEGORIAS_CON_MEDIDAS,
  // en vez de un estado fijo solo para rodamientos. Ej: { Rodamientos: [...], Retenedores: [...] }
  const [listasPorCategoria, setListasPorCategoria] = useState({});
  const [filtrosPorCategoria, setFiltrosPorCategoria] = useState(
    Object.fromEntries(Object.entries(CATEGORIAS_CON_MEDIDAS).map(([cat, cfg]) => [cat, medidasVacias(cfg)]))
  );
  // CAMBIO: estados para editar un modelo existente
  const [modeloEditando, setModeloEditando] = useState(null);
  const [datosEdicionModelo, setDatosEdicionModelo] = useState({});

  // CAMBIO: estados para la gestión de usuarios (crear, editar, resetear contraseña)
  const [usuarios, setUsuarios] = useState([]);
  const [nuevoUsuario, setNuevoUsuario] = useState({ nombre: '', email: '', password: '', rol: 'vendedor' });
  const [errorUsuario, setErrorUsuario] = useState('');
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [datosEdicionUsuario, setDatosEdicionUsuario] = useState({});
  const [passwordsReset, setPasswordsReset] = useState({}); // { [usuarioId]: 'nueva clave escrita' }

  // CAMBIO: atajo para no repetir "usuario?.rol === 'admin'" en todo el archivo
  const esAdmin = usuario?.rol === 'admin';

  const cargarProductos = () => {
    fetch(`${API_URL}/productos`)
      .then((res) => res.json())
      .then((data) => {
        setProductos(data);
        setCargando(false);
      })
      .catch((error) => {
        console.error('Error al traer productos:', error);
        setCargando(false);
      });
  };

  useEffect(() => {
    cargarProductos();
    cargarModelos();
    cargarTodasLasMedidas();
  }, []);

  const cargarModelos = () => {
    fetch(`${API_URL}/modelos`)
      .then((res) => res.json())
      .then((data) => setModelos(data))
      .catch((error) => console.error(error));
  };

  // CAMBIO: genérico - trae los productos de UNA categoría con sus medidas ya aplanadas
  // (de { especificaciones: { diametro_interior: 15, ... } } a { diametro_interior: 15, ... }
  // directo en el objeto), para poder filtrar y mostrar en tabla fácilmente.
  const cargarMedidasDeCategoria = (categoria, campos) => {
    fetch(`${API_URL}/productos/por-categoria?categoria=${encodeURIComponent(categoria)}`)
      .then((res) => res.json())
      .then((data) => {
        const aplanado = data.map((p) => {
          const medidas = {};
          for (const campo of campos) medidas[campo] = p.especificaciones[campo] ?? null;
          return { id: p.id, nombre: p.nombre, sku: p.sku, precio: p.precio, stock: p.stock, ...medidas };
        });
        setListasPorCategoria((prev) => ({ ...prev, [categoria]: aplanado }));
      })
      .catch((error) => console.error(error));
  };

  // Carga las medidas de TODAS las categorías configuradas de una vez (usado al iniciar la app)
  const cargarTodasLasMedidas = () => {
    for (const [categoria, config] of Object.entries(CATEGORIAS_CON_MEDIDAS)) {
      cargarMedidasDeCategoria(categoria, config.campos);
    }
  };

  const buscarPorModelo = async () => {
    if (!modeloSeleccionado) return;

    try {
      const res = await fetch(`${API_URL}/modelos/${modeloSeleccionado}/productos`);
      const data = await res.json();
      setProductosCompatibles(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleCrearModelo = async (e) => {
    e.preventDefault();
    setErrorModelo('');

    try {
      const res = await fetch(`${API_URL}/modelos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(nuevoModelo),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorModelo(data.error || 'Error al crear el modelo');
        return;
      }

      setNuevoModelo({ marca: '', modelo: '' });
      cargarModelos();
    } catch (error) {
      console.error(error);
      setErrorModelo('No se pudo conectar con el servidor');
    }
  };

  // CAMBIO: editar/eliminar modelos (solo admin, ya protegido también en el backend)
  const empezarEdicionModelo = (m) => {
    setModeloEditando(m.id);
    setDatosEdicionModelo({ marca: m.marca, modelo: m.modelo });
  };

  const cancelarEdicionModelo = () => {
    setModeloEditando(null);
    setDatosEdicionModelo({});
  };

  const guardarEdicionModelo = async (modeloId) => {
    try {
      const res = await fetch(`${API_URL}/modelos/${modeloId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(datosEdicionModelo),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Error al actualizar modelo');
        if (res.status === 401) handleLogout();
        return;
      }

      cancelarEdicionModelo();
      cargarModelos();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleEliminarModelo = async (m) => {
    const confirmar = window.confirm(`¿Eliminar el modelo "${m.marca} ${m.modelo}"?`);
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/modelos/${m.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      cargarModelos();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  // CAMBIO: funciones para la gestión de usuarios (solo las usa el admin)
  const cargarUsuarios = async () => {
    try {
      const res = await fetch(`${API_URL}/usuarios`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        console.error(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      setUsuarios(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleCrearUsuario = async (e) => {
    e.preventDefault();
    setErrorUsuario('');

    try {
      const res = await fetch(`${API_URL}/usuarios`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(nuevoUsuario),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorUsuario(data.error);
        return;
      }

      setNuevoUsuario({ nombre: '', email: '', password: '', rol: 'vendedor' });
      cargarUsuarios();
    } catch (error) {
      console.error(error);
      setErrorUsuario('No se pudo conectar con el servidor');
    }
  };

  const empezarEdicionUsuario = (u) => {
    setUsuarioEditando(u.id);
    setDatosEdicionUsuario({ nombre: u.nombre, email: u.email, rol: u.rol });
  };

  const cancelarEdicionUsuario = () => {
    setUsuarioEditando(null);
    setDatosEdicionUsuario({});
  };

  const guardarEdicionUsuario = async (id) => {
    try {
      const res = await fetch(`${API_URL}/usuarios/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(datosEdicionUsuario),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      cancelarEdicionUsuario();
      cargarUsuarios();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleToggleActivoUsuario = async (u) => {
    const accion = u.activo ? 'desactivar' : 'reactivar';
    const confirmar = window.confirm(`¿${accion === 'desactivar' ? 'Desactivar' : 'Reactivar'} a "${u.nombre}"?`);
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/usuarios/${u.id}/estado`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ activo: !u.activo }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      cargarUsuarios();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleResetPassword = async (id) => {
    const nuevaPassword = passwordsReset[id];

    if (!nuevaPassword || nuevaPassword.length < 4) {
      alert('Escribe una contraseña de al menos 4 caracteres');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/usuarios/${id}/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: nuevaPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      alert('Contraseña actualizada correctamente');
      setPasswordsReset({ ...passwordsReset, [id]: '' });
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const toggleReporte = (nombre, funcionCargar) => {
    if (reporteAbierto === nombre) {
      setReporteAbierto(null);
    } else {
      setReporteAbierto(nombre);
      funcionCargar();
    }
  };

  const exportarCSV = (nombreArchivo, filas) => {
    if (!filas || filas.length === 0) return;

    const encabezados = Object.keys(filas[0]);
    const lineas = [
      encabezados.join(','),
      ...filas.map((fila) => encabezados.map((campo) => `"${fila[campo]}"`).join(',')),
    ];
    const contenido = lineas.join('\n');

    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `${nombreArchivo}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
  };

  // CAMBIO: función central para manejar respuestas de fetch protegidas.
  // 401 = sesión inválida/vencida -> desloguear. 403 = sin permiso -> solo avisar, mantener sesión.
  const manejarErrorAuth = (res, data) => {
    console.error(data.error);
    if (res.status === 401) {
      handleLogout();
    }
  };

  const cargarVentasHoy = async () => {
    try {
      const res = await fetch(`${API_URL}/reportes/ventas-hoy`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, data);
        setReporteVentasHoy(null);
        return;
      }

      setReporteVentasHoy(data);
    } catch (error) {
      console.error(error);
    }
  };

  const cargarMasVendidos = async () => {
    try {
      const res = await fetch(`${API_URL}/reportes/productos-mas-vendidos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, data);
        setReporteMasVendidos(null);
        return;
      }

      setReporteMasVendidos(data);
    } catch (error) {
      console.error(error);
    }
  };

  const cargarStockBajo = async () => {
    try {
      const res = await fetch(`${API_URL}/reportes/stock-bajo`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, data);
        setReporteStockBajo(null);
        return;
      }

      setReporteStockBajo(data);
    } catch (error) {
      console.error(error);
    }
  };

  const cargarDetalleHoy = async () => {
    try {
      const res = await fetch(`${API_URL}/reportes/ventas-hoy-detalle`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, data);
        setReporteDetalleHoy(null);
        return;
      }

      setReporteDetalleHoy(data);
    } catch (error) {
      console.error(error);
    }
  };

  const cargarHistorialVentas = async () => {
    try {
      const res = await fetch(`${API_URL}/ventas`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const filas = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, filas);
        setHistorialVentas(null);
        return;
      }

      // Agrupamos las filas planas por pedido_id: cada venta junta todos sus productos en un array
      const agrupado = filas.reduce((acumulado, fila) => {
        if (!acumulado[fila.pedido_id]) {
          acumulado[fila.pedido_id] = {
            pedido_id: fila.pedido_id,
            creado_en: fila.creado_en,
            estado: fila.estado,
            metodo_pago: fila.metodo_pago,
            cliente_nombre: fila.cliente_nombre,
            cliente_telefono: fila.cliente_telefono,
            vendedor: fila.vendedor,
            items: [],
          };
        }
        acumulado[fila.pedido_id].items.push({
          producto: fila.producto,
          cantidad: fila.cantidad,
          precio_unitario: fila.precio_unitario,
        });
        return acumulado;
      }, {});

      // Object.values() convierte el objeto agrupado de vuelta en un array, para poder usar .map() en el JSX.
      // Ordenamos explícitamente por fecha: los objetos de JS reordenan solas las claves numéricas (como pedido_id)
      // de menor a mayor, sin importar el orden en que las insertamos - por eso no podemos confiar en ese orden.
      const ordenado = Object.values(agrupado).sort(
        (a, b) => new Date(b.creado_en) - new Date(a.creado_en)
      );
      setHistorialVentas(ordenado);
    } catch (error) {
      console.error(error);
    }
  };

  const handleCancelarVenta = async (pedidoId) => {
    const confirmar = window.confirm(`¿Cancelar la venta #${pedidoId}? El stock de sus productos se va a restaurar.`);
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/ventas/${pedidoId}/cancelar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      cargarHistorialVentas();
      cargarProductos();
      if (esAdmin) {
        cargarVentasHoy();
        cargarStockBajo();
      }
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const cargarVentasSemana = async () => {
    try {
      const res = await fetch(`${API_URL}/reportes/ventas-semana`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        manejarErrorAuth(res, data);
        return;
      }

      // Formateamos la fecha para que se lea "24 ago" en vez de "2026-08-24"
      const formateado = data.map((d) => ({
        fecha: new Date(d.fecha).toLocaleDateString('es-GT', { day: '2-digit', month: 'short' }),
        total: Number(d.total),
      }));
      setVentasSemana(formateado);
    } catch (error) {
      console.error(error);
    }
  };

  // CAMBIO: los reportes financieros (ventas-hoy, stock-bajo, ventas-semana) son solo de admin en el backend.
  // Si el usuario logueado es vendedor, ni siquiera los pedimos - evita el 403 innecesario en cada login.
  useEffect(() => {
    if (token && esAdmin) {
      cargarVentasHoy();
      cargarStockBajo();
      cargarVentasSemana();
    }
  }, [token, esAdmin]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorLogin('');

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorLogin(data.error || 'Error al iniciar sesión');
        return;
      }

      localStorage.setItem('token', data.token);
      // CAMBIO: guardamos también el objeto usuario (incluye el rol) en localStorage y en el estado
      localStorage.setItem('usuario', JSON.stringify(data.usuario));
      setToken(data.token);
      setUsuario(data.usuario);
    } catch (error) {
      console.error(error);
      setErrorLogin('No se pudo conectar con el servidor');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    // CAMBIO: limpiamos también el usuario guardado
    localStorage.removeItem('usuario');
    setToken(null);
    setUsuario(null);
  };

  const handleCantidadChange = (productoId, valor) => {
    setCantidades({ ...cantidades, [productoId]: valor });
  };

  const handleVender = async (productoId) => {
    setMensajeVenta('');
    const cantidad = Number(cantidades[productoId]) || 1;

    try {
      const res = await fetch(`${API_URL}/ventas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: [{ producto_id: productoId, cantidad }],
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMensajeVenta(`Error: ${data.error}`);
        return;
      }

      setMensajeVenta(`Venta registrada (pedido #${data.pedido_id})`);
      cargarProductos();
      if (esAdmin) {
        cargarVentasHoy();
        cargarStockBajo();
      }
    } catch (error) {
      console.error(error);
      setMensajeVenta('No se pudo conectar con el servidor');
    }
  };

  const agregarAlCarrito = (producto) => {
    const cantidad = Number(cantidades[producto.id]) || 1;

    if (cantidad > producto.stock) {
      alert(`Solo hay ${producto.stock} en stock`);
      return;
    }

    setCarrito((prev) => {
      const existente = prev.find((item) => item.producto_id === producto.id);
      if (existente) {
        // Si ya estaba en el carrito, sumamos la cantidad nueva a la que ya tenía
        return prev.map((item) =>
          item.producto_id === producto.id ? { ...item, cantidad: item.cantidad + cantidad } : item
        );
      }
      // CAMBIO: cada ítem nuevo arranca sin descuento ni precio especial (ambos vacíos = usa el precio normal)
      return [...prev, { producto_id: producto.id, nombre: producto.nombre, cantidad, precio: producto.precio, descuentoPct: '', precioEspecial: '' }];
    });

    setCantidades({ ...cantidades, [producto.id]: '' });
  };

  const quitarDelCarrito = (productoId) => {
    setCarrito((prev) => prev.filter((item) => item.producto_id !== productoId));
  };

  const cambiarCantidadCarrito = (productoId, nuevaCantidad) => {
    setCarrito((prev) =>
      prev.map((item) =>
        item.producto_id === productoId ? { ...item, cantidad: Number(nuevaCantidad) || 1 } : item
      )
    );
  };

  // CAMBIO: calcula el precio final de un ítem del carrito.
  // Precio especial gana si está lleno; si no, se aplica el % de descuento; si no hay ninguno, precio normal.
  const precioFinalItem = (item) => {
    if (item.precioEspecial !== '') {
      return Number(item.precioEspecial) || 0;
    }
    if (item.descuentoPct !== '') {
      return item.precio * (1 - Number(item.descuentoPct) / 100);
    }
    return item.precio;
  };

  // CAMBIO: al escribir un % de descuento, se limpia el precio especial (son mutuamente excluyentes)
  // y se limita el valor a un máximo de 20, para que la UI ya avise antes de mandarlo al backend.
  const handleDescuentoItem = (productoId, valor) => {
    const limitado = valor === '' ? '' : Math.min(20, Math.max(0, Number(valor)));
    setCarrito((prev) =>
      prev.map((item) =>
        item.producto_id === productoId ? { ...item, descuentoPct: limitado, precioEspecial: '' } : item
      )
    );
  };

  // CAMBIO: al escribir un precio especial, se limpia el % de descuento
  const handlePrecioEspecialItem = (productoId, valor) => {
    setCarrito((prev) =>
      prev.map((item) =>
        item.producto_id === productoId ? { ...item, precioEspecial: valor, descuentoPct: '' } : item
      )
    );
  };

  const confirmarVentaCarrito = async () => {
    if (carrito.length === 0) return;

    if (metodoPago === 'efectivo' && Number(efectivoRecibido) < totalCarrito) {
      alert('El efectivo recibido es menor al total de la venta');
      return;
    }

    setMensajeVenta('');

    try {
      const res = await fetch(`${API_URL}/ventas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          // CAMBIO: mandamos precio_unitario ya calculado (normal, con descuento, o especial) para cada ítem
          items: carrito.map((item) => ({
            producto_id: item.producto_id,
            cantidad: item.cantidad,
            precio_unitario: precioFinalItem(item),
          })),
          cliente_nombre: clienteVenta.nombre || null,
          cliente_telefono: clienteVenta.telefono || null,
          metodo_pago: metodoPago,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMensajeVenta(`Error: ${data.error}`);
        return;
      }

      setMensajeVenta(`Venta registrada (pedido #${data.pedido_id})`);
      setCarrito([]);
      setClienteVenta({ nombre: '', telefono: '' });
      setMetodoPago('efectivo');
      setEfectivoRecibido('');
      cargarProductos();
      if (esAdmin) {
        cargarVentasHoy();
        cargarStockBajo();
      }
    } catch (error) {
      console.error(error);
      setMensajeVenta('No se pudo conectar con el servidor');
    }
  };

  const handleEliminar = async (producto) => {
    const confirmar = window.confirm(`¿Seguro que querés eliminar "${producto.nombre}"?`);
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/productos/${producto.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      cargarProductos();
      if (esAdmin) cargarStockBajo();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const empezarEdicion = async (producto) => {
    setProductoEditando(producto.id);
    setDatosEdicion({
      precio: producto.precio,
      costo: producto.costo,
      stock: producto.stock,
      stock_minimo: producto.stock_minimo,
    });

    try {
      const res = await fetch(`${API_URL}/productos/${producto.id}/compatibilidad`);
      const data = await res.json();
      setModelosCompatiblesEdicion(data.map((m) => m.id));
    } catch (error) {
      console.error(error);
      setModelosCompatiblesEdicion([]);
    }

    // CAMBIO: genérico - si la categoría de este producto tiene medidas configuradas,
    // cargamos las que ya tenga guardadas para precargar el formulario de edición
    const config = buscarConfigMedidas(producto.categoria);
    if (config) {
      try {
        const res = await fetch(`${API_URL}/productos/${producto.id}/especificaciones`);
        const data = await res.json();
        const cargado = medidasVacias(config);
        data.forEach((spec) => { if (spec.atributo in cargado) cargado[spec.atributo] = spec.valor; });
        setMedidasEdicion(cargado);
      } catch (error) {
        console.error(error);
        setMedidasEdicion(medidasVacias(config));
      }
    }
  };

  const toggleModeloEdicion = (modeloId) => {
    setModelosCompatiblesEdicion((prev) =>
      prev.includes(modeloId) ? prev.filter((id) => id !== modeloId) : [...prev, modeloId]
    );
  };

  const cancelarEdicion = () => {
    setProductoEditando(null);
    setDatosEdicion({});
    setModelosCompatiblesEdicion([]);
  };

  const handleCampoEdicion = (campo, valor) => {
    setDatosEdicion({ ...datosEdicion, [campo]: valor });
  };

  const guardarEdicion = async (productoId) => {
    try {
      const res = await fetch(`${API_URL}/productos/${productoId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          precio: Number(datosEdicion.precio),
          costo: Number(datosEdicion.costo),
          stock: Number(datosEdicion.stock),
          stock_minimo: Number(datosEdicion.stock_minimo),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Error al actualizar');
        if (res.status === 401) handleLogout();
        return;
      }

      // Reemplazamos toda la compatibilidad: borramos lo viejo y creamos lo que quedó marcado
      await fetch(`${API_URL}/productos/${productoId}/compatibilidad`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      for (const modeloId of modelosCompatiblesEdicion) {
        await fetch(`${API_URL}/productos/${productoId}/compatibilidad`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ modelo_id: modeloId }),
        });
      }

      // CAMBIO: genérico - si la categoría del producto tiene medidas configuradas, las guardamos
      const productoOriginal = productos.find((p) => p.id === productoId);
      const configOriginal = productoOriginal && buscarConfigMedidas(productoOriginal.categoria);
      if (configOriginal) {
        await fetch(`${API_URL}/productos/${productoId}/especificaciones`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            especificaciones: configOriginal.campos.map((campo) => ({ atributo: campo, valor: medidasEdicion[campo] })),
          }),
        });
      }

      cancelarEdicion();
      cargarProductos();
      cargarTodasLasMedidas();
      if (esAdmin) cargarStockBajo();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleCampoProducto = (campo, valor) => {
    setNuevoProducto({ ...nuevoProducto, [campo]: valor });
    // CAMBIO: si cambia la categoría, reiniciamos las medidas - los campos de la
    // categoría anterior (ej. "ancho" de Rodamientos) no aplican a la nueva
    if (campo === 'categoria') setMedidasNuevo({});
  };

  const toggleModeloCompatible = (modeloId) => {
    setModelosCompatiblesNuevo((prev) =>
      prev.includes(modeloId) ? prev.filter((id) => id !== modeloId) : [...prev, modeloId]
    );
  };


  // CAMBIO: helper para detectar si un producto es un rodamiento, sin importar mayúsculas/espacios
  const handleCrearProducto = async (e) => {
    e.preventDefault();
    setErrorProducto('');

    try {
      const res = await fetch(`${API_URL}/productos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...nuevoProducto,
          precio: Number(nuevoProducto.precio),
          costo: Number(nuevoProducto.costo) || 0,
          stock: Number(nuevoProducto.stock),
          stock_minimo: Number(nuevoProducto.stock_minimo),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorProducto(data.error);
        return;
      }

      // El producto ya fue creado (data.id) — ahora registramos cada modelo compatible marcado
      for (const modeloId of modelosCompatiblesNuevo) {
        await fetch(`${API_URL}/productos/${data.id}/compatibilidad`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ modelo_id: modeloId }),
        });
      }

      // CAMBIO: genérico - si la categoría escrita tiene medidas configuradas, las guardamos
      const configNuevo = buscarConfigMedidas(nuevoProducto.categoria);
      if (configNuevo) {
        await fetch(`${API_URL}/productos/${data.id}/especificaciones`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            especificaciones: configNuevo.campos.map((campo) => ({ atributo: campo, valor: medidasNuevo[campo] })),
          }),
        });
      }

      setNuevoProducto({ nombre: '', sku: '', categoria: '', marca: '', precio: '', costo: '', stock: '', stock_minimo: '' });
      setModelosCompatiblesNuevo([]);
      setMedidasNuevo({});
      cargarProductos();
      cargarTodasLasMedidas();
      setVista('inventario');
    } catch (error) {
      console.error(error);
      setErrorProducto('No se pudo conectar con el servidor');
    }
  };

  if (cargando) {
    return <p style={{ padding: '2rem' }}>Cargando productos...</p>;
  }

  // Sin sesión: pantalla de login centrada, sin sidebar
  if (!token) {
    return (
      <div className="login-shell">
        <form className="form-card" onSubmit={handleLogin}>
          <h2>Iniciar sesión</h2>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="btn" type="submit">Entrar</button>
          {errorLogin && <p className="error-msg">{errorLogin}</p>}
        </form>
      </div>
    );
  }

  // Valores calculados para el dashboard, a partir de los datos que ya tenemos
  const totalProductos = productos.length;
  const valorInventario = productos.reduce((acumulado, p) => acumulado + p.precio * p.stock, 0);

  // Set() elimina duplicados: de "Frenos, Frenos, Motor" nos quedamos solo con "Frenos, Motor"
  const categorias = [...new Set(productos.map((p) => p.categoria))];

  // CAMBIO: antes ".includes(texto)" exigía la frase completa y en ese orden exacto
  // (por eso "aceite motul" no encontraba "Aceite de motor Motul7000"). Ahora partimos
  // la búsqueda en palabras sueltas, y cada palabra debe aparecer en alguna parte del
  // nombre o el SKU - sin importar el orden ni qué tan separadas estén entre sí.
  const productosFiltrados = productos.filter((p) => {
    const palabras = busquedaVenta.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const nombreYSku = `${p.nombre} ${p.sku}`.toLowerCase();
    const coincideTexto = palabras.every((palabra) => nombreYSku.includes(palabra));
    const coincideCategoria = !categoriaFiltro || p.categoria === categoriaFiltro;
    return coincideTexto && coincideCategoria;
  });

  const productosInventario = categoriaFiltro
    ? productos.filter((p) => p.categoria === categoriaFiltro)
    : productos;

  // CAMBIO: el total ahora usa precioFinalItem(item) en vez de item.precio fijo, para reflejar descuentos/precio especial
  const totalCarrito = carrito.reduce((acumulado, item) => acumulado + item.cantidad * precioFinalItem(item), 0);

  // CAMBIO: genérico - filtrado progresivo para CUALQUIER categoría con medidas.
  // Cada campo lleno en el filtro reduce la lista; los vacíos no filtran nada.
  const filtrarPorMedidas = (categoria, campos) => {
    const lista = listasPorCategoria[categoria] || [];
    const filtro = filtrosPorCategoria[categoria] || {};
    return lista.filter((item) =>
      campos.every((campo) => !filtro[campo] || String(item[campo]) === filtro[campo])
    );
  };

  return (
    <div className={`app-shell ${temaOscuro ? 'oscuro' : ''}`}>
      <aside className="sidebar">
        <h1>🏍️ Repuestos Motos</h1>
        <nav>
          <button className={vista === 'dashboard' ? 'activo' : ''} onClick={() => setVista('dashboard')}>
            📊 Dashboard
          </button>
          <button className={vista === 'ventas' ? 'activo' : ''} onClick={() => setVista('ventas')}>
            🛒 Ventas
          </button>
          <button className={vista === 'inventario' ? 'activo' : ''} onClick={() => setVista('inventario')}>
            📦 Inventario
          </button>
          {/* CAMBIO: "Nuevo producto" solo lo ve el admin */}
          {esAdmin && (
            <button className={vista === 'nuevoProducto' ? 'activo' : ''} onClick={() => setVista('nuevoProducto')}>
              ➕ Nuevo producto
            </button>
          )}
          <button className={vista === 'reportes' ? 'activo' : ''} onClick={() => setVista('reportes')}>
            📈 Reportes
          </button>
          <button className={vista === 'buscarModelo' ? 'activo' : ''} onClick={() => setVista('buscarModelo')}>
            🏍️ Buscar por modelo
          </button>
          <button className={vista === 'historial' ? 'activo' : ''} onClick={() => { setVista('historial'); cargarHistorialVentas(); }}>
            🧾 Ventas recientes
          </button>
          {/* CAMBIO: gestión de usuarios, solo admin */}
          {esAdmin && (
            <button className={vista === 'usuarios' ? 'activo' : ''} onClick={() => { setVista('usuarios'); cargarUsuarios(); }}>
              👤 Usuarios
            </button>
          )}
        </nav>
        <div style={{ marginTop: 'auto', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {/* CAMBIO: mostramos quién está logueado y con qué rol, útil para confirmar de un vistazo */}
          <p style={{ fontSize: '0.8rem', color: '#888', margin: 0 }}>
            {usuario?.nombre} ({usuario?.rol})
          </p>
          <button className="btn btn-secundario" onClick={() => setTemaOscuro(!temaOscuro)}>
            {temaOscuro ? '☀️ Modo claro' : '🌙 Modo oscuro (probar)'}
          </button>
          <button className="btn btn-secundario" onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </aside>

      <main className="main-content">
        {vista === 'dashboard' && (
          <>
            <div className="top-bar">
              <h2>Dashboard</h2>
            </div>
            <div className="cards-grid">
              <div className="card">
                <div className="valor">{totalProductos}</div>
                <div className="etiqueta">Productos</div>
              </div>
              <div className="card">
                <div className="valor">{formatQ(valorInventario)}</div>
                <div className="etiqueta">Valor del inventario</div>
              </div>
              {/* CAMBIO: estas dos tarjetas dependen de reportes solo-admin, así que se ocultan para vendedor */}
              {esAdmin && (
                <>
                  <div className="card">
                    <div className="valor">{reporteVentasHoy ? reporteVentasHoy.cantidad_ventas : '—'}</div>
                    <div className="etiqueta">Ventas de hoy</div>
                  </div>
                  <div className={`card ${reporteStockBajo && reporteStockBajo.length > 0 ? 'alerta' : ''}`}>
                    <div className="valor">{reporteStockBajo ? reporteStockBajo.length : '—'}</div>
                    <div className="etiqueta">Productos con stock bajo</div>
                  </div>
                </>
              )}
            </div>
            {mensajeVenta && <p>{mensajeVenta}</p>}

            {/* CAMBIO: el gráfico de ventas de 7 días también es info financiera, solo admin */}
            {esAdmin && (
              <div className="card" style={{ borderLeftColor: 'var(--verde-medio)' }}>
                <p className="etiqueta" style={{ marginBottom: '0.75rem' }}>Ventas de los últimos 7 días</p>
                {ventasSemana.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: '#777' }}>Todavía no hay ventas suficientes para graficar.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={ventasSemana}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="fecha" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(valor) => formatQ(valor)} />
                      <Line type="monotone" dataKey="total" stroke="#40916C" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </>
        )}

        {vista === 'ventas' && (
          <>
            <div className="top-bar">
              <h2>Ventas</h2>
            </div>

            <div className="form-card" style={{ marginBottom: '1.5rem', maxWidth: '520px' }}>
              <p style={{ marginTop: 0, marginBottom: '0.6rem', fontWeight: 600 }}>
                🛒 Carrito ({carrito.length} {carrito.length === 1 ? 'producto' : 'productos'})
              </p>
              {carrito.length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: '#777' }}>Todavía no agregaste ningún producto.</p>
              ) : (
                <>
                  {/* CAMBIO: cada ítem ahora es un bloque con cantidad, % descuento, precio especial y precio final */}
                  {carrito.map((item) => (
                    <div key={item.producto_id} style={{ marginBottom: '0.75rem', paddingBottom: '0.6rem', borderBottom: '1px solid #eee' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                        <span style={{ flex: 1, fontSize: '0.85rem' }}>{item.nombre}</span>
                        <input
                          type="number"
                          min="1"
                          className="cant-input"
                          value={item.cantidad}
                          onChange={(e) => cambiarCantidadCarrito(item.producto_id, e.target.value)}
                        />
                        <span style={{ fontSize: '0.85rem', width: '80px', textAlign: 'right' }}>
                          {formatQ(item.cantidad * precioFinalItem(item))}
                        </span>
                        <button className="btn btn-peligro" onClick={() => quitarDelCarrito(item.producto_id)}>✕</button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: '#666' }}>
                        <span>Precio normal: {formatQ(item.precio)}</span>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          placeholder="% desc."
                          value={item.descuentoPct}
                          onChange={(e) => handleDescuentoItem(item.producto_id, e.target.value)}
                          style={{ width: '70px', padding: '0.3rem', fontSize: '0.78rem' }}
                        />
                        <span>ó</span>
                        <input
                          type="number"
                          min="0"
                          placeholder="Precio especial"
                          value={item.precioEspecial}
                          onChange={(e) => handlePrecioEspecialItem(item.producto_id, e.target.value)}
                          style={{ width: '100px', padding: '0.3rem', fontSize: '0.78rem' }}
                        />
                      </div>
                    </div>
                  ))}
                  <p style={{ fontWeight: 700, marginTop: '0.75rem', marginBottom: '0.75rem' }}>
                    Total: {formatQ(totalCarrito)}
                  </p>

                  <p style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.4rem' }}>
                    Método de pago:
                  </p>
                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                      <input
                        type="radio"
                        name="metodoPago"
                        checked={metodoPago === 'efectivo'}
                        onChange={() => setMetodoPago('efectivo')}
                        style={{ width: 'auto' }}
                      />
                      Efectivo
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                      <input
                        type="radio"
                        name="metodoPago"
                        checked={metodoPago === 'tarjeta'}
                        onChange={() => setMetodoPago('tarjeta')}
                        style={{ width: 'auto' }}
                      />
                      Tarjeta
                    </label>
                  </div>

                  {metodoPago === 'efectivo' && (
                    <div style={{ marginBottom: '0.75rem' }}>
                      <input
                        type="number"
                        placeholder="Efectivo recibido"
                        value={efectivoRecibido}
                        onChange={(e) => setEfectivoRecibido(e.target.value)}
                        style={{ marginBottom: '0.4rem' }}
                      />
                      {efectivoRecibido !== '' && (
                        Number(efectivoRecibido) >= totalCarrito ? (
                          <p style={{ color: 'var(--verde-medio)', fontWeight: 600, fontSize: '0.9rem' }}>
                            Cambio a dar: {formatQ(Number(efectivoRecibido) - totalCarrito)}
                          </p>
                        ) : (
                          <p style={{ color: 'var(--alerta)', fontWeight: 600, fontSize: '0.9rem' }}>
                            Falta {formatQ(totalCarrito - Number(efectivoRecibido))}
                          </p>
                        )
                      )}
                    </div>
                  )}

                  <p style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.4rem' }}>
                    Datos del cliente (opcional):
                  </p>
                  <input
                    placeholder="Nombre del cliente"
                    value={clienteVenta.nombre}
                    onChange={(e) => setClienteVenta({ ...clienteVenta, nombre: e.target.value })}
                    style={{ marginBottom: '0.5rem' }}
                  />
                  <input
                    placeholder="Teléfono"
                    value={clienteVenta.telefono}
                    onChange={(e) => setClienteVenta({ ...clienteVenta, telefono: e.target.value })}
                    style={{ marginBottom: '0.75rem' }}
                  />

                  <button className="btn" onClick={confirmarVentaCarrito}>Confirmar venta</button>
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <input
                placeholder="Buscar por nombre o SKU..."
                value={busquedaVenta}
                onChange={(e) => setBusquedaVenta(e.target.value)}
                style={{ width: '100%', maxWidth: '400px', padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid #ddd' }}
              />
              <select
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
                style={{ padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid #ddd' }}
              >
                <option value="">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            {mensajeVenta && <p>{mensajeVenta}</p>}
            <table className="tabla-productos">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>Cantidad</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.map((p) => (
                  <tr key={p.id} className={p.stock <= p.stock_minimo ? 'stock-bajo' : ''}>
                    <td>{p.nombre}</td>
                    <td>{formatQ(p.precio)}</td>
                    <td>{p.stock}</td>
                    <td>
                      <input
                        type="number"
                        min="1"
                        placeholder="Cant."
                        className="cant-input"
                        value={cantidades[p.id] || ''}
                        onChange={(e) => handleCantidadChange(p.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <button className="btn" onClick={() => agregarAlCarrito(p)}>Agregar</button>
                    </td>
                  </tr>
                ))}
                {productosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan="5">No se encontraron productos con esa búsqueda.</td>
                  </tr>
                )}
              </tbody>
            </table>

          </>
        )}

        {vista === 'inventario' && (
          <>
            <div className="top-bar">
              <h2>Inventario</h2>
            </div>
            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
              style={{ padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid #ddd', marginBottom: '1rem' }}
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {mensajeVenta && <p>{mensajeVenta}</p>}
            <table className="tabla-productos">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Precio</th>
                  {/* CAMBIO: Costo y Margen son info financiera, solo admin las ve */}
                  {esAdmin && (
                    <>
                      <th>Costo</th>
                      <th>Margen</th>
                    </>
                  )}
                  <th>Stock</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productosInventario.map((p) => (
                  <Fragment key={p.id}>
                    <tr className={p.stock <= p.stock_minimo ? 'stock-bajo' : ''}>
                      {productoEditando === p.id ? (
                        <>
                          <td>{p.nombre}</td>
                          <td>
                            <input
                              type="number"
                              value={datosEdicion.precio}
                              onChange={(e) => handleCampoEdicion('precio', e.target.value)}
                              style={{ width: '80px' }}
                            />
                          </td>
                          {esAdmin && (
                            <>
                              <td>
                                <input
                                  type="number"
                                  value={datosEdicion.costo}
                                  onChange={(e) => handleCampoEdicion('costo', e.target.value)}
                                  style={{ width: '80px' }}
                                />
                              </td>
                              <td>—</td>
                            </>
                          )}
                          <td>
                            <input
                              type="number"
                              value={datosEdicion.stock}
                              onChange={(e) => handleCampoEdicion('stock', e.target.value)}
                              style={{ width: '60px' }}
                            />
                            {' / min: '}
                            <input
                              type="number"
                              value={datosEdicion.stock_minimo}
                              onChange={(e) => handleCampoEdicion('stock_minimo', e.target.value)}
                              style={{ width: '50px' }}
                            />
                          </td>
                          <td>
                            <div className="fila-acciones">
                              <button className="btn" onClick={() => guardarEdicion(p.id)}>Guardar</button>
                              <button className="btn btn-secundario" onClick={cancelarEdicion}>Cancelar</button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{p.nombre}</td>
                          <td>{formatQ(p.precio)}</td>
                          {esAdmin && (
                            <>
                              <td>{formatQ(p.costo)}</td>
                              <td>
                                {p.costo > 0
                                  ? `${formatQ(p.precio - p.costo)} (${(((p.precio - p.costo) / p.costo) * 100).toFixed(0)}%)`
                                  : '—'}
                              </td>
                            </>
                          )}
                          <td>{p.stock}</td>
                          <td>
                            <div className="fila-acciones">
                              <input
                                type="number"
                                min="1"
                                placeholder="Cant."
                                className="cant-input"
                                value={cantidades[p.id] || ''}
                                onChange={(e) => handleCantidadChange(p.id, e.target.value)}
                              />
                              <button className="btn" onClick={() => handleVender(p.id)}>Vender</button>
                              {/* CAMBIO: editar y eliminar producto, solo admin */}
                              {esAdmin && (
                                <>
                                  <button className="btn btn-secundario" onClick={() => empezarEdicion(p)}>Editar</button>
                                  <button className="btn btn-peligro" onClick={() => handleEliminar(p)}>Eliminar</button>
                                </>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                    {productoEditando === p.id && (
                      <tr>
                        <td colSpan="6" style={{ background: '#fafafa', padding: '0.75rem 0.9rem' }}>
                          {/* CAMBIO: genérico - medidas según la categoría de esta fila, si tiene config */}
                          {buscarConfigMedidas(p.categoria) && (
                            <div style={{ marginBottom: '0.75rem' }}>
                              <p style={{ margin: '0 0 0.3rem', fontSize: '0.8rem', color: '#555' }}>
                                Medidas (mm):
                              </p>
                              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {buscarConfigMedidas(p.categoria).campos.map((campo) => (
                                  <input
                                    key={campo}
                                    type="number"
                                    placeholder={buscarConfigMedidas(p.categoria).etiquetas[campo]}
                                    value={medidasEdicion[campo] || ''}
                                    onChange={(e) => setMedidasEdicion({ ...medidasEdicion, [campo]: e.target.value })}
                                    style={{ width: '110px' }}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                          <p style={{ margin: '0 0 0.2rem', fontSize: '0.8rem', color: '#555' }}>
                            Compatible con:
                          </p>
                          <div className="compat-checkboxes">
                            {modelos.map((m) => (
                              <label key={m.id}>
                                <input
                                  type="checkbox"
                                  checked={modelosCompatiblesEdicion.includes(m.id)}
                                  onChange={() => toggleModeloEdicion(m.id)}
                                  style={{ width: 'auto' }}
                                />
                                {m.marca} {m.modelo}
                              </label>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </>
        )}

        {vista === 'nuevoProducto' && esAdmin && (
          <>
            <div className="top-bar">
              <h2>Nuevo producto</h2>
            </div>
            <form className="form-card" onSubmit={handleCrearProducto}>
              <input
                placeholder="Nombre"
                value={nuevoProducto.nombre}
                onChange={(e) => handleCampoProducto('nombre', e.target.value)}
              />
              <input
                placeholder="SKU"
                value={nuevoProducto.sku}
                onChange={(e) => handleCampoProducto('sku', e.target.value)}
              />
              <input
                placeholder="Categoría"
                value={nuevoProducto.categoria}
                onChange={(e) => handleCampoProducto('categoria', e.target.value)}
              />
              <input
                placeholder="Marca"
                value={nuevoProducto.marca}
                onChange={(e) => handleCampoProducto('marca', e.target.value)}
              />
              <input
                type="number"
                placeholder="Precio (venta)"
                value={nuevoProducto.precio}
                onChange={(e) => handleCampoProducto('precio', e.target.value)}
              />
              <input
                type="number"
                placeholder="Costo (lo que te cuesta a vos)"
                value={nuevoProducto.costo}
                onChange={(e) => handleCampoProducto('costo', e.target.value)}
              />
              <input
                type="number"
                placeholder="Stock"
                value={nuevoProducto.stock}
                onChange={(e) => handleCampoProducto('stock', e.target.value)}
              />
              <input
                type="number"
                placeholder="Stock mínimo"
                value={nuevoProducto.stock_minimo}
                onChange={(e) => handleCampoProducto('stock_minimo', e.target.value)}
              />

              {/* CAMBIO: genérico - campos de medidas según la categoría escrita, si tiene config */}
              {buscarConfigMedidas(nuevoProducto.categoria) && (
                <>
                  <p style={{ marginBottom: '0.4rem', fontSize: '0.85rem', color: '#555' }}>
                    Medidas (mm):
                  </p>
                  {buscarConfigMedidas(nuevoProducto.categoria).campos.map((campo) => (
                    <input
                      key={campo}
                      type="number"
                      placeholder={buscarConfigMedidas(nuevoProducto.categoria).etiquetas[campo]}
                      value={medidasNuevo[campo] || ''}
                      onChange={(e) => setMedidasNuevo({ ...medidasNuevo, [campo]: e.target.value })}
                    />
                  ))}
                </>
              )}

              <p style={{ marginBottom: '0.4rem', fontSize: '0.85rem', color: '#555' }}>
                Compatible con (opcional):
              </p>
              <div className="compat-checkboxes">
                {modelos.map((m) => (
                  <label key={m.id}>
                    <input
                      type="checkbox"
                      checked={modelosCompatiblesNuevo.includes(m.id)}
                      onChange={() => toggleModeloCompatible(m.id)}
                      style={{ width: 'auto' }}
                    />
                    {m.marca} {m.modelo}
                  </label>
                ))}
              </div>

              <button className="btn" type="submit" style={{ marginTop: '0.5rem' }}>Crear producto</button>
              {errorProducto && <p className="error-msg">{errorProducto}</p>}
            </form>
          </>
        )}

        {vista === 'reportes' && (
          <>
            <div className="top-bar">
              <h2>Reportes</h2>
            </div>

            {/* CAMBIO: los reportes financieros solo se muestran (y se pueden abrir) si es admin */}
            {esAdmin && (
              <div className="reporte-bloque">
                <button className="btn" onClick={() => toggleReporte('ventasHoy', cargarVentasHoy)}>
                  {reporteAbierto === 'ventasHoy' ? '▾ Ventas de hoy' : '▸ Ventas de hoy'}
                </button>
                {reporteAbierto === 'ventasHoy' && reporteVentasHoy && (
                  <>
                    <p>
                      Ventas hoy: {reporteVentasHoy.cantidad_ventas} — Total: {formatQ(reporteVentasHoy.total_vendido)}
                    </p>
                    <button className="btn btn-secundario" onClick={() => exportarCSV('ventas_hoy', [reporteVentasHoy])}>
                      Exportar a CSV
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="reporte-bloque">
              <button className="btn" onClick={() => toggleReporte('masVendidos', cargarMasVendidos)}>
                {reporteAbierto === 'masVendidos' ? '▾ Productos más vendidos' : '▸ Productos más vendidos'}
              </button>
              {reporteAbierto === 'masVendidos' && reporteMasVendidos && (
                <>
                  <table className="tabla-productos">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Unidades</th>
                        <th>Total generado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteMasVendidos.map((p) => (
                        <tr key={p.id}>
                          <td>{p.nombre}</td>
                          <td>{p.unidades_vendidas}</td>
                          <td>{formatQ(p.total_generado)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button className="btn btn-secundario" onClick={() => exportarCSV('productos_mas_vendidos', reporteMasVendidos)} style={{ marginTop: '0.5rem' }}>
                    Exportar a CSV
                  </button>
                </>
              )}
            </div>

            {/* CAMBIO: stock bajo también es reporte de admin (ya lo protegimos en el backend) */}
            {esAdmin && (
              <div className="reporte-bloque">
                <button className="btn" onClick={() => toggleReporte('stockBajo', cargarStockBajo)}>
                  {reporteAbierto === 'stockBajo' ? '▾ Stock bajo' : '▸ Stock bajo'}
                </button>
                {reporteAbierto === 'stockBajo' && reporteStockBajo && (
                  reporteStockBajo.length === 0 ? (
                    <p>Todo el stock está en niveles normales ✅</p>
                  ) : (
                    <>
                      <table className="tabla-productos">
                        <thead>
                          <tr>
                            <th>Producto</th>
                            <th>Stock</th>
                            <th>Mínimo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reporteStockBajo.map((p) => (
                            <tr key={p.id} className="stock-bajo">
                              <td>{p.nombre}</td>
                              <td>{p.stock}</td>
                              <td>{p.stock_minimo}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button className="btn btn-secundario" onClick={() => exportarCSV('stock_bajo', reporteStockBajo)} style={{ marginTop: '0.5rem' }}>
                        Exportar a CSV
                      </button>
                    </>
                  )
                )}
              </div>
            )}

            {/* CAMBIO: detalle de ventas de hoy (con costos y ganancia por línea) también es solo admin */}
            {esAdmin && (
              <div className="reporte-bloque">
                <button className="btn" onClick={() => toggleReporte('detalleHoy', cargarDetalleHoy)}>
                  {reporteAbierto === 'detalleHoy' ? '▾ Detalle de ventas de hoy' : '▸ Detalle de ventas de hoy'}
                </button>
                {reporteAbierto === 'detalleHoy' && reporteDetalleHoy && (
                  reporteDetalleHoy.length === 0 ? (
                    <p>Todavía no hay ventas registradas hoy.</p>
                  ) : (
                    <>
                      <table className="tabla-productos">
                        <thead>
                          <tr>
                            <th>Hora</th>
                            <th>Vendedor</th>
                            <th>Producto</th>
                            <th>Cant.</th>
                            <th>Precio</th>
                            <th>Costo</th>
                            <th>Ganancia</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reporteDetalleHoy.map((linea, i) => (
                            <tr key={i}>
                              <td>{new Date(linea.creado_en).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}</td>
                              <td>{linea.vendedor || '—'}</td>
                              <td>{linea.producto}</td>
                              <td>{linea.cantidad}</td>
                              <td>{formatQ(linea.precio_unitario)}</td>
                              <td>{formatQ(linea.costo_unitario)}</td>
                              <td>{formatQ(linea.ganancia_linea)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button className="btn btn-secundario" onClick={() => exportarCSV('detalle_ventas_hoy', reporteDetalleHoy)} style={{ marginTop: '0.5rem' }}>
                        Exportar a CSV
                      </button>
                    </>
                  )
                )}
              </div>
            )}
          </>
        )}

        {vista === 'buscarModelo' && (
          <>
            <div className="top-bar">
              <h2>Buscar repuestos por modelo</h2>
            </div>

            <form className="form-card" onSubmit={handleCrearModelo} style={{ marginBottom: '1.5rem' }}>
              <p style={{ marginTop: 0, marginBottom: '0.6rem', fontSize: '0.9rem', fontWeight: 600 }}>
                Agregar modelo de moto
              </p>
              <input
                placeholder="Marca (ej: Suzuki)"
                value={nuevoModelo.marca}
                onChange={(e) => setNuevoModelo({ ...nuevoModelo, marca: e.target.value })}
              />
              <input
                placeholder="Modelo (ej: GN 125)"
                value={nuevoModelo.modelo}
                onChange={(e) => setNuevoModelo({ ...nuevoModelo, modelo: e.target.value })}
              />
              <button className="btn" type="submit">Agregar modelo</button>
              {errorModelo && <p className="error-msg">{errorModelo}</p>}
            </form>

            {/* CAMBIO: tabla de gestión de modelos (editar/eliminar), solo visible para admin */}
            {esAdmin && (
              <table className="tabla-productos" style={{ marginBottom: '1.5rem' }}>
                <thead>
                  <tr>
                    <th>Marca</th>
                    <th>Modelo</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {modelos.map((m) => (
                    <tr key={m.id}>
                      {modeloEditando === m.id ? (
                        <>
                          <td>
                            <input
                              value={datosEdicionModelo.marca}
                              onChange={(e) => setDatosEdicionModelo({ ...datosEdicionModelo, marca: e.target.value })}
                              style={{ width: '100px' }}
                            />
                          </td>
                          <td>
                            <input
                              value={datosEdicionModelo.modelo}
                              onChange={(e) => setDatosEdicionModelo({ ...datosEdicionModelo, modelo: e.target.value })}
                              style={{ width: '100px' }}
                            />
                          </td>
                          <td>
                            <div className="fila-acciones">
                              <button className="btn" onClick={() => guardarEdicionModelo(m.id)}>Guardar</button>
                              <button className="btn btn-secundario" onClick={cancelarEdicionModelo}>Cancelar</button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{m.marca}</td>
                          <td>{m.modelo}</td>
                          <td>
                            <div className="fila-acciones">
                              <button className="btn btn-secundario" onClick={() => empezarEdicionModelo(m)}>Editar</button>
                              <button className="btn btn-peligro" onClick={() => handleEliminarModelo(m)}>Eliminar</button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <select
              value={modeloSeleccionado}
              onChange={(e) => setModeloSeleccionado(e.target.value)}
              style={{ padding: '0.5rem', marginRight: '0.5rem' }}
            >
              <option value="">Seleccioná un modelo...</option>
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>{m.marca} {m.modelo}</option>
              ))}
            </select>
            <button className="btn" onClick={buscarPorModelo}>Buscar</button>

            {productosCompatibles && (
              productosCompatibles.length === 0 ? (
                <p style={{ marginTop: '1rem' }}>No hay repuestos cargados para ese modelo todavía.</p>
              ) : (
                // CAMBIO: contenedor con altura máxima y scroll interno, para no mostrar
                // decenas de filas de una vez cuando el modelo tiene muchos repuestos
                <div style={{ maxHeight: '360px', overflowY: 'auto', marginTop: '1rem', border: '1px solid #eee', borderRadius: '6px' }}>
                  <table className="tabla-productos">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Precio</th>
                        <th>Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productosCompatibles.map((p) => (
                        <tr key={p.id}>
                          <td>{p.nombre}</td>
                          <td>{formatQ(p.precio)}</td>
                          <td>{p.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {/* CAMBIO: genérico - un bloque de búsqueda progresiva POR CADA categoría configurada
                en CATEGORIAS_CON_MEDIDAS. Agregar una categoría nueva a esa config hace que su
                buscador aparezca aquí solo, sin tocar este JSX. */}
            {Object.entries(CATEGORIAS_CON_MEDIDAS).map(([categoria, config]) => {
              const filtro = filtrosPorCategoria[categoria] || medidasVacias(config);
              const filtrados = filtrarPorMedidas(categoria, config.campos);

              return (
                <div key={categoria} className="form-card" style={{ marginTop: '2rem', maxWidth: '650px' }}>
                  <p style={{ marginTop: 0, marginBottom: '0.6rem', fontSize: '0.9rem', fontWeight: 600 }}>
                    Buscar {categoria.toLowerCase()} por medida
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                    {config.campos.map((campo) => (
                      <input
                        key={campo}
                        type="number"
                        placeholder={`${config.etiquetas[campo]} (mm)`}
                        value={filtro[campo]}
                        onChange={(e) =>
                          setFiltrosPorCategoria({
                            ...filtrosPorCategoria,
                            [categoria]: { ...filtro, [campo]: e.target.value },
                          })
                        }
                        style={{ width: '160px' }}
                      />
                    ))}
                    <button
                      className="btn btn-secundario"
                      onClick={() => setFiltrosPorCategoria({ ...filtrosPorCategoria, [categoria]: medidasVacias(config) })}
                    >
                      Limpiar
                    </button>
                  </div>

                  {filtrados.length === 0 ? (
                    <p style={{ fontSize: '0.85rem', color: '#777' }}>No hay resultados que coincidan con esa medida.</p>
                  ) : (
                    // CAMBIO: mismo contenedor con scroll que en la búsqueda por modelo
                    <div style={{ maxHeight: '360px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '6px' }}>
                      <table className="tabla-productos">
                        <thead>
                          <tr>
                            <th>Producto</th>
                            {config.campos.map((campo) => (
                              <th key={campo}>{config.etiquetas[campo]}</th>
                            ))}
                            <th>Precio</th>
                            <th>Stock</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtrados.map((item) => (
                            <tr key={item.id}>
                              <td>{item.nombre}</td>
                              {config.campos.map((campo) => (
                                <td key={campo}>{item[campo] ?? '—'}</td>
                              ))}
                              <td>{formatQ(item.precio)}</td>
                              <td>{item.stock}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {vista === 'historial' && (
          <>
            <div className="top-bar">
              <h2>Ventas recientes</h2>
            </div>
            {historialVentas === null ? (
              <p>Cargando...</p>
            ) : historialVentas.length === 0 ? (
              <p>Todavía no hay ventas registradas.</p>
            ) : (
              historialVentas.map((venta) => (
                <div
                  key={venta.pedido_id}
                  className="card"
                  style={{ marginBottom: '0.9rem', opacity: venta.estado === 'cancelado' ? 0.6 : 1 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <div>
                      <strong>Pedido #{venta.pedido_id}</strong>
                      <span style={{ color: '#777', fontSize: '0.85rem', marginLeft: '0.6rem' }}>
                        {new Date(venta.creado_en).toLocaleString('es-GT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {venta.estado === 'cancelado' && (
                        <span style={{ color: 'var(--alerta)', fontWeight: 700, fontSize: '0.75rem', marginLeft: '0.6rem', textTransform: 'uppercase' }}>
                          Cancelada
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.8rem', color: '#666' }}>
                      Vendedor: {venta.vendedor || '—'} · Pago: {venta.metodo_pago}
                    </span>
                  </div>
                  {(venta.cliente_nombre || venta.cliente_telefono) && (
                    <p style={{ fontSize: '0.85rem', color: '#555', marginTop: 0 }}>
                      Cliente: {venta.cliente_nombre || '—'} {venta.cliente_telefono ? `· ${venta.cliente_telefono}` : ''}
                    </p>
                  )}
                  <ul style={{ margin: '0.4rem 0 0.5rem', paddingLeft: '1.2rem', fontSize: '0.85rem' }}>
                    {venta.items.map((item, i) => (
                      <li key={i}>
                        {item.cantidad}× {item.producto} — {formatQ(item.cantidad * item.precio_unitario)}
                      </li>
                    ))}
                  </ul>
                  {/* CAMBIO: cancelar venta, solo admin */}
                  {venta.estado !== 'cancelado' && esAdmin && (
                    <button className="btn btn-peligro" onClick={() => handleCancelarVenta(venta.pedido_id)}>
                      Cancelar venta
                    </button>
                  )}
                </div>
              ))
            )}
          </>
        )}

        {/* CAMBIO: vista de gestión de usuarios, solo accesible para admin (el botón del sidebar ya está oculto para vendedor, pero protegemos también el contenido) */}
        {vista === 'usuarios' && esAdmin && (
          <>
            <div className="top-bar">
              <h2>Usuarios</h2>
            </div>

            <form className="form-card" onSubmit={handleCrearUsuario} style={{ marginBottom: '1.5rem', maxWidth: '420px' }}>
              <p style={{ marginTop: 0, marginBottom: '0.6rem', fontSize: '0.9rem', fontWeight: 600 }}>
                Crear nuevo usuario
              </p>
              <input
                placeholder="Nombre"
                value={nuevoUsuario.nombre}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, nombre: e.target.value })}
              />
              <input
                type="email"
                placeholder="Email"
                value={nuevoUsuario.email}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, email: e.target.value })}
              />
              <input
                type="password"
                placeholder="Contraseña"
                value={nuevoUsuario.password}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, password: e.target.value })}
              />
              <select
                value={nuevoUsuario.rol}
                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, rol: e.target.value })}
                style={{ marginBottom: '0.6rem' }}
              >
                <option value="vendedor">Vendedor</option>
                <option value="admin">Admin</option>
              </select>
              <button className="btn" type="submit">Crear usuario</button>
              {errorUsuario && <p className="error-msg">{errorUsuario}</p>}
            </form>

            <table className="tabla-productos">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Resetear contraseña</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id} style={{ opacity: u.activo ? 1 : 0.55 }}>
                    {usuarioEditando === u.id ? (
                      <>
                        <td>
                          <input
                            value={datosEdicionUsuario.nombre}
                            onChange={(e) => setDatosEdicionUsuario({ ...datosEdicionUsuario, nombre: e.target.value })}
                            style={{ width: '120px' }}
                          />
                        </td>
                        <td>
                          <input
                            type="email"
                            value={datosEdicionUsuario.email}
                            onChange={(e) => setDatosEdicionUsuario({ ...datosEdicionUsuario, email: e.target.value })}
                            style={{ width: '160px' }}
                          />
                        </td>
                        <td>
                          <select
                            value={datosEdicionUsuario.rol}
                            onChange={(e) => setDatosEdicionUsuario({ ...datosEdicionUsuario, rol: e.target.value })}
                          >
                            <option value="vendedor">Vendedor</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td>{u.activo ? 'Activo' : 'Inactivo'}</td>
                        <td>—</td>
                        <td>
                          <div className="fila-acciones">
                            <button className="btn" onClick={() => guardarEdicionUsuario(u.id)}>Guardar</button>
                            <button className="btn btn-secundario" onClick={cancelarEdicionUsuario}>Cancelar</button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{u.nombre}</td>
                        <td>{u.email}</td>
                        <td>{u.rol}</td>
                        <td>{u.activo ? '✅ Activo' : '⛔ Inactivo'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <input
                              type="password"
                              placeholder="Nueva contraseña"
                              value={passwordsReset[u.id] || ''}
                              onChange={(e) => setPasswordsReset({ ...passwordsReset, [u.id]: e.target.value })}
                              style={{ width: '130px' }}
                            />
                            <button className="btn btn-secundario" onClick={() => handleResetPassword(u.id)}>
                              Resetear
                            </button>
                          </div>
                        </td>
                        <td>
                          <div className="fila-acciones">
                            <button className="btn btn-secundario" onClick={() => empezarEdicionUsuario(u)}>Editar</button>
                            {/* CAMBIO: un admin no puede desactivarse a sí mismo (el backend también lo bloquea) */}
                            {u.id !== usuario.id && (
                              <button
                                className={u.activo ? 'btn btn-peligro' : 'btn'}
                                onClick={() => handleToggleActivoUsuario(u)}
                              >
                                {u.activo ? 'Desactivar' : 'Reactivar'}
                              </button>
                            )}
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
