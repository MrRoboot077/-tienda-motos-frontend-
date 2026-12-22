import { useState, useEffect, useRef, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';
import {
  LayoutDashboard, ShoppingCart, FileText, Package, PackagePlus, Truck, ChartColumn, CalendarRange, Search,
  Receipt, Users, Moon, Sun, LogOut, Printer, CircleCheck, Ban, RefreshCw, Download, ArrowLeft, ChevronDown,
  ChevronRight, ChevronLeft, X, TrendingUp, TrendingDown, Plus, Wallet, Wrench, CreditCard, Banknote, Hourglass,
  Minus, Boxes, Trophy, TriangleAlert,
} from 'lucide-react';
import './App.css';

// Cambiá esta IP por la de tu PC cuando quieras probar desde el celular en la misma red WiFi
const API_URL = import.meta.env.VITE_API_URL || 'http://192.168.0.18:3000';

// Formato de dinero con siempre 2 decimales: Q20.50, Q1,250.00
const formatQ = (monto) =>
  `Q${Number(monto || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Fecha de hoy según la hora de la PC (no la del servidor), en formato YYYY-MM-DD
const hoyLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ---- Búsqueda y presentación de productos ----
// Quita tildes y mayúsculas: "Batería" y "bateria" son lo mismo al buscar
const normalizarTexto = (t) =>
  String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

// Cada palabra buscada debe aparecer en el nombre, SKU, marca o código(s) del fabricante, en cualquier orden.
// También se compara sin guiones ni espacios: "ytx5lbs" encuentra "YTX5L-BS".
const coincideBusqueda = (p, texto) => {
  const palabras = normalizarTexto(texto).split(' ').filter(Boolean);
  if (palabras.length === 0) return true;
  const paja = normalizarTexto(`${p.nombre} ${p.sku} ${p.marca || ''} ${p.codigo_fabricante || ''}`);
  const pajaCompacta = paja.replace(/[^a-z0-9]/g, '');
  return palabras.every((palabra) => {
    if (paja.includes(palabra)) return true;
    const compacta = palabra.replace(/[^a-z0-9]/g, '');
    return compacta.length >= 3 && pajaCompacta.includes(compacta);
  });
};

// "Nombre · Marca": la marca distingue productos que se llaman igual
const nombreConMarca = (p) => (p.marca ? `${p.nombre} · ${p.marca}` : p.nombre);

// Nombre del producto con una segunda línea pequeña: marca · SKU · código
const NombreProducto = ({ p }) => (
  <>
    <div>{p.nombre}</div>
    <div style={{ fontSize: '0.72rem', color: '#777' }}>
      {[p.marca, p.sku, p.codigo_fabricante].filter(Boolean).join(' · ')}
    </div>
  </>
);

const DatoDetalle = ({ titulo, children }) => (
  <div style={{ minWidth: '140px' }}>
    <div style={{ fontSize: '0.72rem', color: '#777' }}>{titulo}</div>
    <div style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>{children || '—'}</div>
  </div>
);

// ==================== ESTILOS GENERALES, ANIMACIONES Y DASHBOARD ====================
// Todo el aspecto nuevo vive aquí, en un solo lugar, para ajustarlo fácil (colores, tamaños, velocidad de animaciones).
// Los colores usan variables: se cambian en las dos primeras reglas (modo claro y modo oscuro).
const ESTILOS_APP = `
  .app-shell {
    --d-card: #ffffff; --d-borde: #e3e9e5; --d-texto: #1b2a22; --d-suave: #6b7b72;
    --d-verde: #2d6a4f; --d-verde2: #40916c; --d-verde-claro: #d8f3dc; --d-rojo: #c0392b; --d-ambar: #d98a00;
    --d-sombra: 0 1px 2px rgba(16, 40, 28, 0.06), 0 6px 18px rgba(16, 40, 28, 0.07);
  }
  .app-shell.oscuro {
    --d-card: #1d2823; --d-borde: #2b3a33; --d-texto: #e8efe9; --d-suave: #9fb2a7; --d-verde-claro: rgba(64, 145, 108, 0.22);
    --d-sombra: 0 1px 2px rgba(0, 0, 0, 0.35), 0 8px 22px rgba(0, 0, 0, 0.28);
  }

  /* Botones con ícono */
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; }
  .btn svg { flex: 0 0 auto; }

  /* Menú lateral */
  .sidebar h1.marca { display: flex; align-items: center; gap: 0.65rem; }
  .marca-icono { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 10px; background: color-mix(in srgb, currentColor 16%, transparent); }
  .sidebar .nav-seccion { margin: 1.1rem 1.25rem 0.3rem; font-size: 0.68rem; letter-spacing: 0.09em; text-transform: uppercase; opacity: 0.55; }
  .sidebar nav button { display: flex; align-items: center; gap: 0.65rem; transition: background 0.18s ease, box-shadow 0.18s ease; }
  .sidebar nav button svg { flex: 0 0 auto; opacity: 0.92; transition: transform 0.18s ease; }
  .sidebar nav button:hover svg { transform: translateX(2px) scale(1.08); }
  .sidebar nav button.activo { box-shadow: inset 3px 0 0 currentColor; }
  .usuario-chip { display: flex; align-items: center; gap: 0.65rem; }
  .usuario-avatar { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 34px; height: 34px; border-radius: 50%; font-weight: 700; font-size: 0.85rem; background: color-mix(in srgb, currentColor 18%, transparent); }
  .usuario-datos { min-width: 0; line-height: 1.25; }
  .usuario-datos strong { display: block; font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .usuario-datos span { font-size: 0.72rem; opacity: 0.65; text-transform: capitalize; }

  /* Etiquetas de estado */
  .badge { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.18rem 0.6rem; border-radius: 999px; font-size: 0.74rem; font-weight: 600; line-height: 1.35; white-space: nowrap; }
  .badge-verde { background: #dff3e6; color: #1b6b3f; }
  .badge-naranja { background: #fdebd3; color: #a35a00; }
  .badge-azul { background: #dcebfb; color: #1d5a9e; }
  .badge-rojo { background: #fde2e5; color: #a3162b; }
  .badge-gris { background: #e9ecea; color: #55625b; }
  .app-shell.oscuro .badge-verde { background: rgba(64, 145, 108, 0.26); color: #8fe0b5; }
  .app-shell.oscuro .badge-naranja { background: rgba(217, 138, 0, 0.26); color: #ffc873; }
  .app-shell.oscuro .badge-azul { background: rgba(60, 130, 210, 0.26); color: #9cc8f5; }
  .app-shell.oscuro .badge-rojo { background: rgba(192, 57, 43, 0.3); color: #ffb3ba; }
  .app-shell.oscuro .badge-gris { background: rgba(255, 255, 255, 0.1); color: #c4d0c9; }

  /* Dashboard */
  .dash { color: var(--d-texto); }
  .dash h2, .dash h3, .dash-panel strong { color: var(--d-texto); }
  .dash-cabecera { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; animation: dashEntrada 0.45s ease both; }
  .dash-cabecera h2 { margin: 0; font-size: 1.55rem; letter-spacing: -0.01em; }
  .dash-fecha { margin: 0.2rem 0 0; color: var(--d-suave); font-size: 0.88rem; }
  .dash-acciones { display: flex; gap: 0.55rem; flex-wrap: wrap; margin-bottom: 1.1rem; }
  .dash-accion { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.55rem 0.95rem; border-radius: 10px; border: 1px solid var(--d-borde); background: var(--d-card); color: var(--d-texto); cursor: pointer; font: inherit; font-size: 0.88rem; font-weight: 600; transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease; animation: dashEntrada 0.45s ease both; animation-delay: calc(var(--i, 0) * 60ms); }
  .dash-accion:hover { transform: translateY(-2px); box-shadow: var(--d-sombra); border-color: var(--d-verde2); }
  .dash-accion svg { color: var(--d-verde2); }
  .dash-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
  .dash-kpi { position: relative; overflow: hidden; background: var(--d-card); border: 1px solid var(--d-borde); border-radius: 14px; padding: 1rem 1.1rem; box-shadow: var(--d-sombra); transition: transform 0.2s ease; animation: dashEntrada 0.5s ease both; animation-delay: calc(var(--i, 0) * 70ms); }
  .dash-kpi:hover { transform: translateY(-3px); }
  .dash-kpi::after { content: ''; position: absolute; right: -30px; top: -30px; width: 100px; height: 100px; border-radius: 50%; background: var(--d-verde-claro); opacity: 0.75; }
  .dash-kpi-icono { position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 11px; background: var(--d-verde-claro); color: var(--d-verde2); margin-bottom: 0.65rem; }
  .dash-kpi-etiqueta { position: relative; z-index: 1; margin: 0; color: var(--d-suave); font-size: 0.8rem; }
  .dash-kpi-valor { position: relative; z-index: 1; color: var(--d-texto); margin: 0.1rem 0 0.3rem; font-size: 1.65rem; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .dash-kpi-pie { position: relative; z-index: 1; display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; font-size: 0.78rem; color: var(--d-suave); }
  .dash-variacion { display: inline-flex; align-items: center; gap: 0.2rem; padding: 0.1rem 0.45rem; border-radius: 999px; font-size: 0.74rem; font-weight: 700; }
  .dash-variacion.sube { background: #dff3e6; color: #1b6b3f; }
  .dash-variacion.baja { background: #fde2e5; color: #a3162b; }
  .dash-variacion.igual { background: var(--d-borde); color: var(--d-suave); }
  .app-shell.oscuro .dash-variacion.sube { background: rgba(64, 145, 108, 0.26); color: #8fe0b5; }
  .app-shell.oscuro .dash-variacion.baja { background: rgba(192, 57, 43, 0.3); color: #ffb3ba; }
  .dash-rejilla { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1rem; margin-bottom: 1rem; }
  .dash-rejilla-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
  .dash-panel { min-width: 0; background: var(--d-card); border: 1px solid var(--d-borde); border-radius: 14px; padding: 1rem 1.1rem; box-shadow: var(--d-sombra); animation: dashEntrada 0.5s ease both; animation-delay: calc(var(--i, 0) * 80ms); }
  .dash-panel h3 { display: flex; align-items: center; gap: 0.5rem; margin: 0 0 0.75rem; font-size: 0.98rem; }
  .dash-panel h3 svg { color: var(--d-verde2); }
  .dash-panel-cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
  .dash-leyenda { display: flex; gap: 0.9rem; font-size: 0.76rem; color: var(--d-suave); }
  .dash-leyenda i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 0.35rem; }
  .dash-lista { list-style: none; margin: 0; padding: 0; }
  .dash-item { display: flex; align-items: center; gap: 0.7rem; width: 100%; padding: 0.55rem 0.4rem; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: background 0.15s ease; }
  .dash-item:hover { background: var(--d-verde-claro); }
  .dash-item.sin-clic { cursor: default; }
  .dash-item.sin-clic:hover { background: transparent; }
  .dash-item-texto { flex: 1; min-width: 0; }
  .dash-item-titulo { color: var(--d-texto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.88rem; font-weight: 600; }
  .dash-item-sub { font-size: 0.74rem; color: var(--d-suave); }
  .dash-item-valor { color: var(--d-texto); font-size: 0.88rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dash-barra { height: 6px; margin-top: 0.4rem; border-radius: 99px; background: var(--d-borde); overflow: hidden; }
  .dash-barra > span { display: block; height: 100%; width: var(--ancho, 0%); border-radius: 99px; background: var(--d-verde2); transform-origin: left; animation: dashBarra 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both; animation-delay: 0.25s; }
  .dash-barra.aviso > span { background: var(--d-ambar); }
  .dash-barra.alerta > span { background: var(--d-rojo); }
  .dash-puesto { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 26px; height: 26px; border-radius: 8px; background: var(--d-verde-claro); color: var(--d-verde2); font-size: 0.8rem; font-weight: 800; }
  .dash-icono-venta { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 32px; height: 32px; border-radius: 10px; background: var(--d-verde-claro); color: var(--d-verde2); }
  .dash-vacio { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; padding: 1.2rem 0.5rem; color: var(--d-suave); font-size: 0.85rem; text-align: center; }
  .dash-vacio svg { color: var(--d-verde2); }
  .dash-mas { margin-top: 0.5rem; border: 0; background: transparent; color: var(--d-verde2); font: inherit; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
  .dash-mas:hover { text-decoration: underline; }
  .dash-esqueleto { height: 112px; border-radius: 14px; background: linear-gradient(90deg, var(--d-borde) 25%, transparent 50%, var(--d-borde) 75%); background-size: 200% 100%; animation: dashBrillo 1.2s linear infinite; }
  .dash-mini-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.75rem; margin: 0.25rem 0 0.85rem; }
  .dash-mini { padding: 0.65rem 0.8rem; border-radius: 12px; background: var(--d-verde-claro); color: var(--d-texto); }
  .dash-mini > span { display: block; font-size: 0.74rem; opacity: 0.8; }
  .dash-mini > strong { display: block; margin: 0.15rem 0; font-size: 1.2rem; font-variant-numeric: tabular-nums; color: inherit; }
  .dash-mini > small { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; font-size: 0.72rem; opacity: 0.9; }
  .dash-mini.destacado { background: var(--d-verde); color: #ffffff; }
  .dash-aviso { display: flex; align-items: flex-start; gap: 0.5rem; margin-top: 0.75rem; padding: 0.6rem 0.7rem; border-radius: 10px; background: #fdebd3; color: #8a4b00; font-size: 0.8rem; line-height: 1.35; }
  .dash-aviso svg { flex: 0 0 auto; margin-top: 0.1rem; }
  .app-shell.oscuro .dash-aviso { background: rgba(217, 138, 0, 0.22); color: #ffc873; }
  .dash-nota { margin: 0.6rem 0 0; font-size: 0.76rem; color: var(--d-suave); }
  .dash-tip { padding: 0.6rem 0.75rem; border-radius: 10px; border: 1px solid var(--d-borde); background: var(--d-card); color: var(--d-texto); box-shadow: var(--d-sombra); font-size: 0.82rem; line-height: 1.5; }
  .dash-tip strong { color: var(--d-texto); }
  .girando { animation: dashGirar 0.9s linear infinite; }
  @keyframes dashEntrada { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @keyframes dashBarra { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes dashBrillo { to { background-position: -200% 0; } }
  @keyframes dashGirar { to { transform: rotate(360deg); } }
  @media (max-width: 900px) { .dash-rejilla { grid-template-columns: minmax(0, 1fr); } }
  /* Si la persona pidió menos movimiento en su sistema, se quitan las animaciones */
  @media (prefers-reduced-motion: reduce) {
    .dash, .dash *, .sidebar nav button, .sidebar nav button svg { animation: none !important; transition: none !important; }
  }
`;

// Número que "sube" contando hasta su valor (y se acomoda suave cuando cambia al actualizar)
const Contador = ({ valor, formato = (v) => String(Math.round(v)), duracion = 900 }) => {
  const destino = Number(valor) || 0;
  const [mostrado, setMostrado] = useState(0);
  const ultimo = useRef(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ultimo.current = destino;
      setMostrado(destino);
      return undefined;
    }
    const origen = ultimo.current;
    let inicio = null;
    let cuadro;
    const paso = (t) => {
      const ahora = typeof t === 'number' ? t : performance.now();
      if (inicio === null) inicio = ahora;
      const avance = Math.min((ahora - inicio) / duracion, 1);
      const actual = origen + (destino - origen) * (1 - Math.pow(1 - avance, 3));
      ultimo.current = actual;
      setMostrado(actual);
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [destino, duracion]);

  return <>{formato(mostrado)}</>;
};

// Cambio porcentual con flecha: verde si sube, rojo si baja
const Variacion = ({ pct }) => {
  if (pct === null || pct === undefined) {
    return <span className="dash-variacion igual"><Minus size={12} aria-hidden="true" /> Sin comparación</span>;
  }
  const clase = pct > 0 ? 'sube' : pct < 0 ? 'baja' : 'igual';
  const Icono = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  return (
    <span className={`dash-variacion ${clase}`}>
      <Icono size={12} aria-hidden="true" />
      {`${pct > 0 ? '+' : ''}${pct}%`}
    </span>
  );
};

const TarjetaKpi = ({ Icono, etiqueta, valor, formato, pie, indice }) => (
  <div className="dash-kpi" style={{ '--i': indice }}>
    <span className="dash-kpi-icono"><Icono size={20} aria-hidden="true" /></span>
    <p className="dash-kpi-etiqueta">{etiqueta}</p>
    <p className="dash-kpi-valor"><Contador valor={valor} formato={formato} /></p>
    <div className="dash-kpi-pie">{pie}</div>
  </div>
);

const VacioDash = ({ Icono, texto }) => (
  <div className="dash-vacio">
    <Icono size={26} aria-hidden="true" />
    <span>{texto}</span>
  </div>
);

// "vence hoy", "vence mañana", "vence en 3 días"
const textoVence = (vigencia, hoy) => {
  const dias = Math.round((new Date(`${vigencia}T00:00:00`) - new Date(`${hoy}T00:00:00`)) / 86400000);
  if (dias <= 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  return `vence en ${dias} días`;
};

// Montos cortos para los ejes de las gráficas: 850 -> Q850, 12500 -> Q13k
const formatQCorto = (v) => (Math.abs(v) >= 1000 ? `Q${(v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k` : `Q${Math.round(v)}`);

// Globo que aparece al pasar el mouse por una barra del inventario
const TooltipInventario = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const c = payload[0].payload;
  return (
    <div className="dash-tip">
      <strong>{c.categoria}</strong>
      <div>Valor de venta: {formatQ(c.valor_venta)}</div>
      <div>Costo real: {formatQ(c.costo)}</div>
      <div>Ganancia potencial: {formatQ(c.ganancia_potencial)}</div>
      <div>{c.unidades} {c.unidades === 1 ? 'unidad' : 'unidades'}</div>
    </div>
  );
};

const PanelDashboard = ({ datos, cargando, error, usuario, esAdmin, actualizado, onActualizar, onIr }) => {
  const ahora = new Date();
  const hora = ahora.getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const fechaLarga = ahora.toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const primerNombre = (usuario?.nombre || '').split(' ')[0];

  const acciones = [
    { Icono: ShoppingCart, texto: 'Nueva venta', destino: 'ventas' },
    { Icono: FileText, texto: 'Nueva cotización', destino: 'nuevaCotizacion' },
    ...(esAdmin
      ? [
          { Icono: Truck, texto: 'Registrar compra', destino: 'compras' },
          { Icono: PackagePlus, texto: 'Nuevo producto', destino: 'nuevoProducto' },
        ]
      : []),
  ];

  // Serie de la semana para el gráfico
  const serie = datos?.serie_7dias || [];
  const datosGrafico = serie.map((d) => ({
    etiqueta: new Date(`${d.fecha}T00:00:00`).toLocaleDateString('es-GT', { weekday: 'short', day: '2-digit' }),
    actual: d.total,
    anterior: d.total_anterior,
  }));
  const sumaSemana = serie.reduce((suma, d) => suma + d.total, 0);
  const sumaAnterior = serie.reduce((suma, d) => suma + d.total_anterior, 0);
  const variacionSemana = sumaAnterior > 0 ? Math.round(((sumaSemana - sumaAnterior) / sumaAnterior) * 1000) / 10 : null;

  const maxUnidades = Math.max(1, ...((datos?.top_semana || []).map((t) => t.unidades)));

  return (
    <div className="dash">
      <div className="dash-cabecera">
        <div>
          <h2>{saludo}{primerNombre ? `, ${primerNombre}` : ''}</h2>
          <p className="dash-fecha">
            {fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)}
            {actualizado ? ` · actualizado a las ${actualizado.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </p>
        </div>
        <button className="dash-accion" onClick={onActualizar}>
          <RefreshCw size={16} className={cargando ? 'girando' : ''} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      <div className="dash-acciones">
        {acciones.map((a, i) => (
          <button key={a.destino} className="dash-accion" style={{ '--i': i }} onClick={() => onIr(a.destino)}>
            <a.Icono size={16} aria-hidden="true" />
            {a.texto}
          </button>
        ))}
      </div>

      {error && <p className="error-msg">{error}</p>}

      {!datos ? (
        <div className="dash-kpis" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dash-esqueleto" />
          ))}
        </div>
      ) : (
        <>
          {esAdmin ? (
            <div className="dash-kpis">
              <TarjetaKpi
                indice={0}
                Icono={ShoppingCart}
                etiqueta="Ventas de hoy"
                valor={datos.hoy.total}
                formato={formatQ}
                pie={
                  <>
                    <Variacion pct={datos.hoy.variacion_vs_ayer_pct} />
                    <span>{datos.hoy.ventas} {datos.hoy.ventas === 1 ? 'venta' : 'ventas'} · ticket {formatQ(datos.hoy.ticket)}</span>
                  </>
                }
              />
              <TarjetaKpi
                indice={1}
                Icono={Wallet}
                etiqueta="Ganancia de hoy"
                valor={datos.hoy.ganancia}
                formato={formatQ}
                pie={<span>Margen {datos.hoy.margen_pct}% sobre lo vendido</span>}
              />
              <TarjetaKpi
                indice={2}
                Icono={ChartColumn}
                etiqueta="Ventas del mes"
                valor={datos.mes.total}
                formato={formatQ}
                pie={
                  <>
                    <Variacion pct={datos.mes.variacion_pct} />
                    <span>vs mismo tramo del mes pasado</span>
                  </>
                }
              />
              <TarjetaKpi
                indice={3}
                Icono={Truck}
                etiqueta="Compras del mes"
                valor={datos.compras_mes.total}
                formato={formatQ}
                pie={<span>{datos.compras_mes.cantidad} {datos.compras_mes.cantidad === 1 ? 'factura registrada' : 'facturas registradas'}</span>}
              />
            </div>
          ) : (
            <div className="dash-kpis">
              <TarjetaKpi
                indice={0}
                Icono={FileText}
                etiqueta="Mis cotizaciones vigentes"
                valor={datos.cotizaciones.vigentes}
                pie={<span>Pendientes de convertir en venta</span>}
              />
              <TarjetaKpi
                indice={1}
                Icono={Hourglass}
                etiqueta="Por vencer (3 días)"
                valor={datos.cotizaciones.por_vencer.length}
                pie={<span>Conviene darles seguimiento</span>}
              />
              <TarjetaKpi
                indice={2}
                Icono={Boxes}
                etiqueta="Productos con stock bajo"
                valor={datos.stock_bajo.cantidad}
                pie={<span>En o por debajo del mínimo</span>}
              />
            </div>
          )}

          <div className={esAdmin ? 'dash-rejilla' : 'dash-rejilla-2'}>
            {esAdmin && (
              <div className="dash-panel" style={{ '--i': 4 }}>
                <div className="dash-panel-cabecera">
                  <div>
                    <h3><ChartColumn size={18} aria-hidden="true" /> Ventas de los últimos 7 días</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.15rem' }}><Contador valor={sumaSemana} formato={formatQ} /></strong>
                      <Variacion pct={variacionSemana} />
                      <span style={{ fontSize: '0.78rem', color: 'var(--d-suave)' }}>vs semana anterior</span>
                    </div>
                  </div>
                  <div className="dash-leyenda">
                    <span><i style={{ background: '#40916c' }} />Esta semana</span>
                    <span><i style={{ background: '#9fb2a7' }} />Semana anterior</span>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={datosGrafico} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="relleno-semana" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#40916c" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#40916c" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#9fb2a7" strokeOpacity={0.25} vertical={false} />
                    <XAxis dataKey="etiqueta" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(valor) => formatQ(valor)} />
                    <Area type="monotone" dataKey="anterior" name="Semana anterior" stroke="#9fb2a7" strokeWidth={2} strokeDasharray="5 5" fill="none" dot={false} animationDuration={1100} />
                    <Area type="monotone" dataKey="actual" name="Esta semana" stroke="#40916c" strokeWidth={3} fill="url(#relleno-semana)" dot={{ r: 3 }} activeDot={{ r: 6 }} animationDuration={1100} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="dash-panel" style={{ '--i': 5 }}>
              <h3><Boxes size={18} aria-hidden="true" /> Stock bajo</h3>
              {datos.stock_bajo.lista.length === 0 ? (
                <VacioDash Icono={CircleCheck} texto="Todo el inventario está en niveles normales" />
              ) : (
                <ul className="dash-lista">
                  {datos.stock_bajo.lista.map((p) => {
                    const proporcion = p.stock_minimo > 0 ? Math.min(100, Math.round((p.stock / p.stock_minimo) * 100)) : 0;
                    return (
                      <li key={p.id}>
                        <button className="dash-item" onClick={() => onIr('inventario', p.sku)}>
                          <span className="dash-item-texto">
                            <div className="dash-item-titulo">{p.nombre}{p.marca ? ` · ${p.marca}` : ''}</div>
                            <div className="dash-item-sub">SKU {p.sku} · stock {p.stock} de mínimo {p.stock_minimo}</div>
                            <div className={`dash-barra ${p.stock === 0 ? 'alerta' : 'aviso'}`}>
                              <span style={{ '--ancho': `${Math.max(proporcion, 4)}%` }} />
                            </div>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {datos.stock_bajo.cantidad > datos.stock_bajo.lista.length && (
                <button className="dash-mas" onClick={() => onIr('inventario', '')}>
                  Ver los {datos.stock_bajo.cantidad - datos.stock_bajo.lista.length} restantes en el inventario
                </button>
              )}
            </div>

            {!esAdmin && (
              <div className="dash-panel" style={{ '--i': 6 }}>
                <h3><Hourglass size={18} aria-hidden="true" /> Cotizaciones por vencer</h3>
                {datos.cotizaciones.por_vencer.length === 0 ? (
                  <VacioDash Icono={CircleCheck} texto="No tienes cotizaciones por vencer" />
                ) : (
                  <ul className="dash-lista">
                    {datos.cotizaciones.por_vencer.map((c) => (
                      <li key={c.id}>
                        <button className="dash-item" onClick={() => onIr('cotizacion', c.id)}>
                          <span className="dash-item-texto">
                            <div className="dash-item-titulo">{c.numero} · {c.cliente_nombre || 'Sin nombre'}</div>
                            <div className="dash-item-sub">{textoVence(c.vigencia_hasta, datos.fecha)}</div>
                          </span>
                          <span className="dash-item-valor">{formatQ(c.total)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button className="dash-mas" onClick={() => onIr('cotizaciones')}>Ver todas mis cotizaciones</button>
              </div>
            )}
          </div>

          {esAdmin && datos.proyeccion && datos.inventario && (
            <>
              <div className="dash-rejilla">
                <div className="dash-panel" style={{ '--i': 9 }}>
                  <h3><TrendingUp size={18} aria-hidden="true" /> Proyección de ganancias del mes</h3>
                  <div className="dash-mini-kpis">
                    <div className="dash-mini">
                      <span>Ganancia acumulada</span>
                      <strong><Contador valor={datos.proyeccion.ganancia_acumulada} formato={formatQ} /></strong>
                      <small>Día {datos.proyeccion.dia_actual} de {datos.proyeccion.dias_mes}</small>
                    </div>
                    <div className="dash-mini destacado">
                      <span>Proyección al cierre</span>
                      <strong><Contador valor={datos.proyeccion.ganancia_proyectada} formato={formatQ} /></strong>
                      <small><Variacion pct={datos.proyeccion.variacion_vs_mes_anterior_pct} /> vs mes pasado</small>
                    </div>
                    <div className="dash-mini">
                      <span>Ritmo diario</span>
                      <strong><Contador valor={datos.proyeccion.ritmo_diario} formato={formatQ} /></strong>
                      <small>Ventas proyectadas: {formatQ(datos.proyeccion.ventas_proyectadas)}</small>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={datos.proyeccion.serie} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                      <defs>
                        <linearGradient id="relleno-proyeccion" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#40916c" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="#40916c" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#9fb2a7" strokeOpacity={0.25} vertical={false} />
                      <XAxis dataKey="dia" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={formatQCorto} />
                      <Tooltip formatter={(valor, nombre) => [formatQ(valor), nombre]} labelFormatter={(dia) => `Día ${dia}`} />
                      <ReferenceLine x={datos.proyeccion.dia_actual} stroke="#9fb2a7" strokeDasharray="3 3" label={{ value: 'Hoy', position: 'insideTopLeft', fontSize: 11, fill: '#9fb2a7' }} />
                      <Area type="monotone" dataKey="proyeccion" name="Proyección" stroke="#9fb2a7" strokeWidth={2} strokeDasharray="5 5" fill="none" dot={false} animationDuration={1100} />
                      <Area type="monotone" dataKey="acumulada" name="Acumulada" stroke="#40916c" strokeWidth={3} fill="url(#relleno-proyeccion)" dot={false} animationDuration={1100} />
                    </AreaChart>
                  </ResponsiveContainer>
                  <p className="dash-nota">
                    Es una estimación: supone que el resto del mes se vende al ritmo promedio diario de lo que va.
                    El mes pasado cerró con {formatQ(datos.proyeccion.ganancia_mes_anterior)} de ganancia.
                  </p>
                  {!datos.proyeccion.confiable && (
                    <div className="dash-aviso">
                      <TriangleAlert size={16} aria-hidden="true" />
                      <span>Todavía es pronto en el mes (día {datos.proyeccion.dia_actual} de {datos.proyeccion.dias_mes}): la proyección se afina con más días de ventas.</span>
                    </div>
                  )}
                </div>

                <div className="dash-panel" style={{ '--i': 10 }}>
                  <h3><Boxes size={18} aria-hidden="true" /> Inventario</h3>
                  <ul className="dash-lista">
                    <li>
                      <div className="dash-item sin-clic">
                        <span className="dash-icono-venta"><Package size={17} aria-hidden="true" /></span>
                        <span className="dash-item-texto">
                          <div className="dash-item-titulo">Valor de venta</div>
                          <div className="dash-item-sub">{datos.inventario.unidades} unidades · {datos.inventario.productos} productos</div>
                        </span>
                        <span className="dash-item-valor"><Contador valor={datos.inventario.valor_venta} formato={formatQ} /></span>
                      </div>
                    </li>
                    <li>
                      <div className="dash-item sin-clic">
                        <span className="dash-icono-venta"><Banknote size={17} aria-hidden="true" /></span>
                        <span className="dash-item-texto">
                          <div className="dash-item-titulo">Costo real</div>
                          <div className="dash-item-sub">Lo que costó lo que hay en bodega</div>
                        </span>
                        <span className="dash-item-valor"><Contador valor={datos.inventario.costo} formato={formatQ} /></span>
                      </div>
                    </li>
                    <li>
                      <div className="dash-item sin-clic">
                        <span className="dash-icono-venta"><Wallet size={17} aria-hidden="true" /></span>
                        <span className="dash-item-texto">
                          <div className="dash-item-titulo">Ganancia potencial</div>
                          <div className="dash-item-sub">Margen {datos.inventario.margen_pct}% si se vende todo</div>
                        </span>
                        <span className="dash-item-valor"><Contador valor={datos.inventario.ganancia_potencial} formato={formatQ} /></span>
                      </div>
                    </li>
                  </ul>
                  {datos.inventario.sin_costo.productos > 0 && (
                    <div className="dash-aviso">
                      <TriangleAlert size={16} aria-hidden="true" />
                      <span>
                        {datos.inventario.sin_costo.productos} {datos.inventario.sin_costo.productos === 1 ? 'producto' : 'productos'} ({datos.inventario.sin_costo.unidades} unidades) sin costo registrado.
                        El costo real es mayor y la ganancia potencial real es menor. Completa su costo en Inventario, con Editar.
                      </span>
                    </div>
                  )}
                  <button className="dash-mas" onClick={() => onIr('inventario', '')}>Ver el inventario completo</button>
                </div>
              </div>

              <div className="dash-panel" style={{ '--i': 11, marginBottom: '1rem' }}>
                <div className="dash-panel-cabecera">
                  <h3 style={{ margin: 0 }}><ChartColumn size={18} aria-hidden="true" /> Inventario por categoría</h3>
                  <div className="dash-leyenda">
                    <span><i style={{ background: '#d98a00' }} />Costo real</span>
                    <span><i style={{ background: '#40916c' }} />Ganancia potencial</span>
                    <span>La barra completa es el valor de venta</span>
                  </div>
                </div>
                {datos.inventario.categorias.length === 0 ? (
                  <VacioDash Icono={Package} texto="No hay productos con stock para mostrar" />
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(220, 60 + datos.inventario.categorias.length * 40)}>
                    <BarChart data={datos.inventario.categorias} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#9fb2a7" strokeOpacity={0.25} horizontal={false} />
                      <XAxis type="number" fontSize={12} tickLine={false} axisLine={false} tickFormatter={formatQCorto} />
                      <YAxis type="category" dataKey="categoria" width={120} fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip content={<TooltipInventario />} cursor={{ fill: 'rgba(64, 145, 108, 0.08)' }} />
                      <Bar dataKey="costo" name="Costo real" stackId="inventario" fill="#d98a00" animationDuration={1000} />
                      <Bar dataKey="ganancia_potencial" name="Ganancia potencial" stackId="inventario" fill="#40916c" radius={[0, 6, 6, 0]} animationDuration={1000} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </>
          )}

          <div className="dash-rejilla-2">
            {esAdmin && (
              <div className="dash-panel" style={{ '--i': 6 }}>
                <h3><Hourglass size={18} aria-hidden="true" /> Cotizaciones por vencer</h3>
                {datos.cotizaciones.por_vencer.length === 0 ? (
                  <VacioDash Icono={CircleCheck} texto="No hay cotizaciones por vencer en los próximos 3 días" />
                ) : (
                  <ul className="dash-lista">
                    {datos.cotizaciones.por_vencer.map((c) => (
                      <li key={c.id}>
                        <button className="dash-item" onClick={() => onIr('cotizacion', c.id)}>
                          <span className="dash-item-texto">
                            <div className="dash-item-titulo">{c.numero} · {c.cliente_nombre || 'Sin nombre'}</div>
                            <div className="dash-item-sub">{textoVence(c.vigencia_hasta, datos.fecha)}</div>
                          </span>
                          <span className="dash-item-valor">{formatQ(c.total)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button className="dash-mas" onClick={() => onIr('cotizaciones')}>
                  {datos.cotizaciones.vigentes} {datos.cotizaciones.vigentes === 1 ? 'cotización vigente' : 'cotizaciones vigentes'} · ver todas
                </button>
              </div>
            )}

            <div className="dash-panel" style={{ '--i': 7 }}>
              <h3><Trophy size={18} aria-hidden="true" /> Más vendidos de la semana</h3>
              {datos.top_semana.length === 0 ? (
                <VacioDash Icono={Package} texto="Todavía no hay ventas en los últimos 7 días" />
              ) : (
                <ul className="dash-lista">
                  {datos.top_semana.map((t, i) => (
                    <li key={`${t.producto}-${t.marca}-${i}`}>
                      <div className="dash-item sin-clic">
                        <span className="dash-puesto">{i + 1}</span>
                        <span className="dash-item-texto">
                          <div className="dash-item-titulo">{t.producto}{t.marca ? ` · ${t.marca}` : ''}</div>
                          <div className="dash-barra">
                            <span style={{ '--ancho': `${Math.round((t.unidades / maxUnidades) * 100)}%` }} />
                          </div>
                        </span>
                        <span className="dash-item-valor">
                          {t.unidades} {t.unidades === 1 ? 'unidad' : 'unidades'}
                          {esAdmin && <div className="dash-item-sub" style={{ textAlign: 'right' }}>{formatQ(t.total)}</div>}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {esAdmin && (
              <div className="dash-panel" style={{ '--i': 8 }}>
                <h3><Receipt size={18} aria-hidden="true" /> Últimas ventas</h3>
                {datos.ultimas_ventas.length === 0 ? (
                  <VacioDash Icono={ShoppingCart} texto="Todavía no hay ventas registradas" />
                ) : (
                  <ul className="dash-lista">
                    {datos.ultimas_ventas.map((v) => (
                      <li key={v.pedido_id}>
                        <div className="dash-item sin-clic" style={{ opacity: v.estado === 'cancelado' ? 0.55 : 1 }}>
                          <span className="dash-icono-venta">
                            {v.metodo_pago === 'tarjeta' ? <CreditCard size={17} aria-hidden="true" /> : <Banknote size={17} aria-hidden="true" />}
                          </span>
                          <span className="dash-item-texto">
                            <div className="dash-item-titulo">Pedido #{v.pedido_id}{v.cliente ? ` · ${v.cliente}` : ''}</div>
                            <div className="dash-item-sub">{v.fecha_hora} · {v.vendedor}</div>
                          </span>
                          {v.estado === 'cancelado' ? (
                            <span className="badge badge-gris">Cancelada</span>
                          ) : (
                            <span className="dash-item-valor">{formatQ(v.total)}</span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

// Datos que salen en el encabezado de las cotizaciones impresas: cámbialos por los de tu tienda
const DATOS_TIENDA = { nombre: 'Repuestos Motos', telefono: '', direccion: '' };

// Estados que se muestran como etiquetas de color con ícono (cotizaciones, compras y usuarios)
const ESTADOS = {
  vigente: { texto: 'Vigente', clase: 'badge-verde', Icono: CircleCheck },
  vencida: { texto: 'Vencida', clase: 'badge-naranja', Icono: Hourglass },
  convertida: { texto: 'Convertida en venta', clase: 'badge-azul', Icono: ShoppingCart },
  anulada: { texto: 'Anulada', clase: 'badge-rojo', Icono: Ban },
  registrada: { texto: 'Registrada', clase: 'badge-verde', Icono: CircleCheck },
  activo: { texto: 'Activo', clase: 'badge-verde', Icono: CircleCheck },
  inactivo: { texto: 'Inactivo', clase: 'badge-gris', Icono: Ban },
};

const EstadoBadge = ({ tipo }) => {
  const e = ESTADOS[tipo];
  if (!e) return <>{tipo}</>;
  const { Icono } = e;
  return (
    <span className={`badge ${e.clase}`}>
      <Icono size={13} aria-hidden="true" />
      {e.texto}
    </span>
  );
};

const VISTAS_COTIZACION = ['cotizaciones', 'nuevaCotizacion', 'detalleCotizacion'];

// Misma regla que el servidor: máximo 20% de descuento, con medio centavo de margen por el redondeo a centavos
const descuentoExcedido = (precioLista, precioFinal) => Number(precioFinal) + 0.005 + 1e-9 < Number(precioLista) * 0.8;

// '2026-10-31' -> '31/10/2026'
const fechaCorta = (texto) => (texto ? texto.split('-').reverse().join('/') : '');

// ---- Periodos para los reportes semanal y mensual ----
// Fecha local (la de la PC, no la del servidor) como texto AAAA-MM-DD
const aTexto = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

// Devuelve [desde, hasta], ambos incluidos. Semana: de lunes a domingo. Mes: del 1 al último día.
const rangoPeriodo = (tipo, referencia) => {
  const [a, m, d] = referencia.split('-').map(Number);
  if (tipo === 'mensual') {
    return [aTexto(new Date(a, m - 1, 1)), aTexto(new Date(a, m, 0))];
  }
  const diasDesdeLunes = (new Date(a, m - 1, d).getDay() + 6) % 7; // lunes = 0 ... domingo = 6
  return [
    aTexto(new Date(a, m - 1, d - diasDesdeLunes)),
    aTexto(new Date(a, m - 1, d - diasDesdeLunes + 6)),
  ];
};

// Mueve la fecha de referencia una semana o un mes: pasos = -1 (atrás) o 1 (adelante)
const moverPeriodo = (tipo, referencia, pasos) => {
  const [a, m, d] = referencia.split('-').map(Number);
  return tipo === 'mensual'
    ? aTexto(new Date(a, m - 1 + pasos, 1))
    : aTexto(new Date(a, m - 1, d + 7 * pasos));
};

const etiquetaPeriodo = (tipo, desde, hasta) => {
  const fecha = (texto) => new Date(`${texto}T00:00:00`);
  if (tipo === 'mensual') {
    return fecha(desde).toLocaleDateString('es-GT', { month: 'long', year: 'numeric' });
  }
  const corta = { day: 'numeric', month: 'long' };
  return `${fecha(desde).toLocaleDateString('es-GT', corta)} al ${fecha(hasta).toLocaleDateString('es-GT', { ...corta, year: 'numeric' })}`;
};

const etiquetaDia = (texto) =>
  new Date(`${texto}T00:00:00`).toLocaleDateString('es-GT', { weekday: 'short', day: '2-digit', month: 'short' });
// ---- fin periodos ----

// Tabla sencilla para los reportes: columnas = [{ titulo, valor: (fila) => ... }]
const TablaReporte = ({ columnas, filas }) =>
  filas.length === 0 ? (
    <p style={{ fontSize: '0.85rem', color: '#777' }}>Sin datos en este periodo.</p>
  ) : (
    <table className="tabla-productos">
      <thead>
        <tr>
          {columnas.map((c) => (
            <th key={c.titulo}>{c.titulo}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((fila, i) => (
          <tr key={i}>
            {columnas.map((c) => (
              <td key={c.titulo}>{c.valor(fila)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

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

// Limpia el nombre de una categoría: sin espacios al inicio/final ni espacios dobles
const limpiarCategoria = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ');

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
    codigo_fabricante: '',
    detalle: '',
  });
  const [errorProducto, setErrorProducto] = useState('');
  // CAMBIO: especificaciones técnicas (por ahora solo rodamientos: diámetro interior, exterior, ancho)
  // CAMBIO: genérico para cualquier categoría con medidas (antes era solo rodamientos)
  const [medidasNuevo, setMedidasNuevo] = useState({});
  const [medidasEdicion, setMedidasEdicion] = useState({});
  const [productoEditando, setProductoEditando] = useState(null);

  // Ventas (carrito lateral), buscador del Inventario y detalle de producto
  const buscadorVentaRef = useRef(null);
  const [carritoAbierto, setCarritoAbierto] = useState(false); // celular: hoja del carrito abierta
  const [carritoMinimizado, setCarritoMinimizado] = useState(false); // computadora: carrito reducido a una barra
  const [busquedaInventario, setBusquedaInventario] = useState('');
  const [detalleAbierto, setDetalleAbierto] = useState(null);
  const [detalleExtra, setDetalleExtra] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({});
  const [vista, setVista] = useState('dashboard');
  const [reporteVentasHoy, setReporteVentasHoy] = useState(null);
  const [reporteMasVendidos, setReporteMasVendidos] = useState(null);
  const [reporteStockBajo, setReporteStockBajo] = useState(null);
  const [reporteAbierto, setReporteAbierto] = useState(null);
  // Dashboard
  const [dashboard, setDashboard] = useState(null);
  const [cargandoDash, setCargandoDash] = useState(false);
  const [errorDash, setErrorDash] = useState('');
  const [dashActualizado, setDashActualizado] = useState(null);
  const [dashTick, setDashTick] = useState(0); // sube cada vez que se pulsa "Actualizar"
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

  // Compras (facturas de proveedores)
  const [proveedores, setProveedores] = useState([]);
  const [nuevoProveedor, setNuevoProveedor] = useState('');
  const [compraForm, setCompraForm] = useState({ proveedor_id: '', numero_factura: '', fecha: hoyLocal(), notas: '' });
  const [itemsCompra, setItemsCompra] = useState([]); // [{ producto_id, nombre, cantidad, costo_unitario }]
  const [busquedaCompra, setBusquedaCompra] = useState('');
  const [mensajeCompra, setMensajeCompra] = useState('');
  const [historialCompras, setHistorialCompras] = useState(null);

  // Reporte semanal / mensual
  const [periodoTipo, setPeriodoTipo] = useState('semanal');
  const [periodoRef, setPeriodoRef] = useState(hoyLocal()); // cualquier día del periodo que se está viendo
  const [reportePeriodo, setReportePeriodo] = useState(null);
  const [cargandoPeriodo, setCargandoPeriodo] = useState(false);
  const [errorPeriodo, setErrorPeriodo] = useState('');
  const [descargandoExcel, setDescargandoExcel] = useState(false);

  // Cotizaciones
  const [cotizaciones, setCotizaciones] = useState(null);
  const [cotizacionActual, setCotizacionActual] = useState(null);
  const [filtroEstadoCot, setFiltroEstadoCot] = useState('');
  const [busquedaCot, setBusquedaCot] = useState('');
  const [formCot, setFormCot] = useState({ cliente_nombre: '', cliente_telefono: '', vigencia_dias: '8', notas: '' });
  const [itemsCot, setItemsCot] = useState([]); // [{ producto_id, nombre, sku, cantidad, precio, precio_lista }]
  const [busquedaProdCot, setBusquedaProdCot] = useState('');
  const [mensajeCot, setMensajeCot] = useState('');
  const [metodoPagoCot, setMetodoPagoCot] = useState('efectivo');

  // CAMBIO: atajo para no repetir "usuario?.rol === 'admin'" en todo el archivo
  const esAdmin = usuario?.rol === 'admin';

  // Si ya existe una categoría igual (sin importar mayúsculas), usa exactamente esa escritura;
  // si no, usa el texto limpio. Evita crear "rodamientos" o "Rodamientos " como categorías nuevas.
  const normalizarCategoria = (texto) => {
    const limpia = limpiarCategoria(texto);
    const existente = productos.find((p) => (p.categoria || '').toLowerCase() === limpia.toLowerCase());
    return existente ? existente.categoria : limpia;
  };

  // Accesos del dashboard: llevan a la pantalla correspondiente
  const irDesdeDashboard = (destino, extra) => {
    if (destino === 'ventas') setVista('ventas');
    else if (destino === 'nuevaCotizacion') { setMensajeCot(''); setVista('nuevaCotizacion'); }
    else if (destino === 'cotizaciones') { setVista('cotizaciones'); cargarCotizaciones(); }
    else if (destino === 'cotizacion') abrirCotizacion(extra);
    else if (destino === 'compras') { setVista('compras'); cargarProveedores(); cargarHistorialCompras(); }
    else if (destino === 'nuevoProducto') setVista('nuevoProducto');
    else if (destino === 'inventario') { setBusquedaInventario(extra || ''); setCategoriaFiltro(''); setVista('inventario'); }
  };

  // Otros productos que se llaman igual (normalmente de otra marca)
  const hermanosDe = (p) =>
    productos.filter((o) => o.id !== p.id && normalizarTexto(o.nombre) === normalizarTexto(p.nombre));

  const avisoHermanos = (p) => {
    const otros = hermanosDe(p);
    if (otros.length === 0) return '';
    const lineas = otros.map((o) => `• ${o.marca || 'Sin marca'} · SKU ${o.sku} · ${formatQ(o.precio)}`);
    return `\n\nOjo: hay otros productos con el mismo nombre:\n${lineas.join('\n')}`;
  };

  const textoProducto = (p) =>
    `${nombreConMarca(p)}\nSKU: ${p.sku}${p.codigo_fabricante ? `\nCódigo: ${p.codigo_fabricante}` : ''}`;

  // Abre o cierra el detalle de un producto en el Inventario (carga sus modelos compatibles y medidas)
  const abrirDetalle = async (p) => {
    if (detalleAbierto === p.id) {
      setDetalleAbierto(null);
      return;
    }
    setDetalleAbierto(p.id);
    setDetalleExtra({ id: p.id, cargando: true, compat: [], medidas: [] });
    try {
      const [rc, rm] = await Promise.all([
        fetch(`${API_URL}/productos/${p.id}/compatibilidad`),
        fetch(`${API_URL}/productos/${p.id}/especificaciones`),
      ]);
      const compat = await rc.json();
      const medidas = await rm.json();
      setDetalleExtra({
        id: p.id,
        cargando: false,
        compat: Array.isArray(compat) ? compat : [],
        medidas: Array.isArray(medidas) ? medidas : [],
      });
    } catch (error) {
      console.error(error);
      setDetalleExtra({ id: p.id, cargando: false, compat: [], medidas: [] });
    }
  };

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
          marca: fila.marca,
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

  // ==================== COMPRAS (facturas de proveedores) ====================

  const cargarProveedores = async () => {
    try {
      const res = await fetch(`${API_URL}/proveedores`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        manejarErrorAuth(res, data);
        return;
      }
      setProveedores(data);
    } catch (error) {
      console.error(error);
    }
  };

  const cargarHistorialCompras = async () => {
    try {
      const res = await fetch(`${API_URL}/compras`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        manejarErrorAuth(res, data);
        setHistorialCompras(null);
        return;
      }
      setHistorialCompras(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleCrearProveedor = async () => {
    if (!nuevoProveedor.trim()) return;

    try {
      const res = await fetch(`${API_URL}/proveedores`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ nombre: nuevoProveedor.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      setNuevoProveedor('');
      await cargarProveedores();
      // Dejamos seleccionado el proveedor recién creado
      setCompraForm((prev) => ({ ...prev, proveedor_id: String(data.id) }));
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  // Agrega un producto a la factura, con su costo actual ya precargado
  const agregarItemCompra = (producto) => {
    setItemsCompra((prev) => {
      if (prev.some((it) => it.producto_id === producto.id)) return prev;
      return [
        ...prev,
        { producto_id: producto.id, nombre: producto.nombre, marca: producto.marca, cantidad: 1, costo_unitario: producto.costo || '' },
      ];
    });
    setBusquedaCompra('');
  };

  const cambiarItemCompra = (productoId, campo, valor) => {
    setItemsCompra((prev) =>
      prev.map((it) => (it.producto_id === productoId ? { ...it, [campo]: valor } : it))
    );
  };

  const quitarItemCompra = (productoId) => {
    setItemsCompra((prev) => prev.filter((it) => it.producto_id !== productoId));
  };

  const handleGuardarCompra = async () => {
    setMensajeCompra('');

    if (itemsCompra.length === 0) {
      setMensajeCompra('Error: agregá al menos un producto');
      return;
    }

    for (const it of itemsCompra) {
      const cantidad = Number(it.cantidad);
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        setMensajeCompra(`Error: la cantidad de "${it.nombre}" debe ser un número entero mayor a 0`);
        return;
      }
      // El costo de 0 o vacío no se acepta: pisaría el costo real del producto y dañaría los reportes de ganancia
      if (it.costo_unitario === '' || !(Number(it.costo_unitario) > 0)) {
        setMensajeCompra(`Error: escribí el costo de "${it.nombre}" (debe ser mayor a 0)`);
        return;
      }
    }

    try {
      const res = await fetch(`${API_URL}/compras`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          proveedor_id: compraForm.proveedor_id ? Number(compraForm.proveedor_id) : null,
          numero_factura: compraForm.numero_factura || null,
          fecha: compraForm.fecha || null,
          notas: compraForm.notas || null,
          items: itemsCompra.map((it) => ({
            producto_id: it.producto_id,
            cantidad: Number(it.cantidad),
            costo_unitario: Number(it.costo_unitario),
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMensajeCompra(`Error: ${data.error}`);
        if (res.status === 401) handleLogout();
        return;
      }

      setMensajeCompra(`Compra registrada (#${data.compra_id}) por ${formatQ(data.total)}`);
      setItemsCompra([]);
      setCompraForm({ proveedor_id: '', numero_factura: '', fecha: hoyLocal(), notas: '' });
      cargarProductos();
      cargarHistorialCompras();
      cargarStockBajo();
    } catch (error) {
      console.error(error);
      setMensajeCompra('No se pudo conectar con el servidor');
    }
  };

  const descargarExcelPeriodo = async () => {
    const [desde, hasta] = rangoPeriodo(periodoTipo, periodoRef);
    setDescargandoExcel(true);

    try {
      const res = await fetch(`${API_URL}/reportes/periodo/excel?desde=${desde}&hasta=${hasta}&tipo=${periodoTipo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'No se pudo generar el Excel');
        if (res.status === 401) handleLogout();
        return;
      }

      // El archivo llega como datos binarios: lo convertimos en un enlace temporal y lo "clicamos" para descargarlo
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = `reporte_${periodoTipo}_${desde}_a_${hasta}.xlsx`;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    } finally {
      setDescargandoExcel(false);
    }
  };

  // ==================== COTIZACIONES ====================

  const cargarCotizaciones = async () => {
    try {
      const res = await fetch(`${API_URL}/cotizaciones`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        manejarErrorAuth(res, data);
        setCotizaciones([]);
        return;
      }
      setCotizaciones(data);
    } catch (error) {
      console.error(error);
    }
  };

  // Abre una cotización (para verla, imprimirla o convertirla). "mensaje" es un aviso opcional para mostrar arriba.
  const abrirCotizacion = async (id, mensaje = '') => {
    try {
      const res = await fetch(`${API_URL}/cotizaciones/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }
      setCotizacionActual(data);
      setMetodoPagoCot('efectivo');
      setMensajeCot(mensaje);
      setVista('detalleCotizacion');
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const agregarItemCot = (producto) => {
    setItemsCot((prev) => {
      if (prev.some((it) => it.producto_id === producto.id)) return prev;
      return [
        ...prev,
        { producto_id: producto.id, nombre: producto.nombre, marca: producto.marca, sku: producto.sku, cantidad: 1, precio: producto.precio, precio_lista: producto.precio },
      ];
    });
    setBusquedaProdCot('');
  };

  const cambiarItemCot = (productoId, campo, valor) => {
    setItemsCot((prev) => prev.map((it) => (it.producto_id === productoId ? { ...it, [campo]: valor } : it)));
  };

  const quitarItemCot = (productoId) => {
    setItemsCot((prev) => prev.filter((it) => it.producto_id !== productoId));
  };

  const handleGuardarCotizacion = async () => {
    setMensajeCot('');

    if (itemsCot.length === 0) {
      setMensajeCot('Error: agregá al menos un producto');
      return;
    }

    for (const it of itemsCot) {
      if (!Number.isInteger(Number(it.cantidad)) || Number(it.cantidad) <= 0) {
        setMensajeCot(`Error: la cantidad de "${it.nombre}" debe ser un número entero mayor a 0`);
        return;
      }
      if (it.precio === '' || !(Number(it.precio) >= 0)) {
        setMensajeCot(`Error: escribí el precio de "${it.nombre}"`);
        return;
      }
      if (descuentoExcedido(it.precio_lista, it.precio)) {
        setMensajeCot(`Error: el descuento de "${it.nombre}" supera el 20% permitido`);
        return;
      }
    }

    const vigencia = Number(formCot.vigencia_dias);
    if (!Number.isInteger(vigencia) || vigencia < 1 || vigencia > 90) {
      setMensajeCot('Error: la vigencia debe ser un número entero de días entre 1 y 90');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/cotizaciones`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          cliente_nombre: formCot.cliente_nombre,
          cliente_telefono: formCot.cliente_telefono,
          notas: formCot.notas,
          vigencia_dias: vigencia,
          items: itemsCot.map((it) => ({
            producto_id: it.producto_id,
            cantidad: Number(it.cantidad),
            precio_unitario: Number(it.precio),
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMensajeCot(`Error: ${data.error}`);
        if (res.status === 401) handleLogout();
        return;
      }

      setItemsCot([]);
      setFormCot({ cliente_nombre: '', cliente_telefono: '', vigencia_dias: '8', notas: '' });
      await cargarCotizaciones();
      await abrirCotizacion(data.id, `Cotización ${data.numero} guardada por ${formatQ(data.total)}`);
    } catch (error) {
      console.error(error);
      setMensajeCot('No se pudo conectar con el servidor');
    }
  };

  // Llama a /cotizaciones/:id/convertir | anular | renovar
  const postCotizacion = async (id, accion, cuerpo = {}) => {
    const res = await fetch(`${API_URL}/cotizaciones/${id}/${accion}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(cuerpo),
    });
    return { res, data: await res.json() };
  };

  const handleConvertirCotizacion = async (c) => {
    const confirmar = window.confirm(
      `¿Convertir ${c.numero} en venta por ${formatQ(c.total)}? Se descuenta el stock y se registra la venta.`
    );
    if (!confirmar) return;

    try {
      const { res, data } = await postCotizacion(c.id, 'convertir', { metodo_pago: metodoPagoCot });
      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }
      await abrirCotizacion(c.id, `Venta registrada (pedido #${data.pedido_id}) a partir de ${c.numero}`);
      cargarCotizaciones();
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

  const handleAnularCotizacion = async (c) => {
    const confirmar = window.confirm(`¿Anular la cotización ${c.numero}?`);
    if (!confirmar) return;

    try {
      const { res, data } = await postCotizacion(c.id, 'anular');
      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }
      await abrirCotizacion(c.id, `${c.numero} anulada`);
      cargarCotizaciones();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleRenovarCotizacion = async (c) => {
    try {
      const { res, data } = await postCotizacion(c.id, 'renovar', { vigencia_dias: 8 });
      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }
      await abrirCotizacion(c.id, `${c.numero} renovada: ahora es válida hasta el ${fechaCorta(data.vigencia_hasta)}`);
      cargarCotizaciones();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  const handleAnularCompra = async (c) => {
    const factura = c.numero_factura ? ` (factura ${c.numero_factura})` : '';
    const confirmar = window.confirm(`¿Anular la compra #${c.id}${factura}? Se va a restar del inventario lo que sumó.`);
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/compras/${c.id}/anular`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        if (res.status === 401) handleLogout();
        return;
      }

      setMensajeCompra(
        data.costos_sin_restaurar > 0
          ? `Compra #${c.id} anulada, stock devuelto. El costo de ${data.costos_sin_restaurar} producto(s) no se modificó (otra compra o edición ya lo cambió, o la compra es anterior a esta función): revisalo en Inventario.`
          : `Compra #${c.id} anulada, stock y costos devueltos`
      );
      cargarHistorialCompras();
      cargarProductos();
      cargarStockBajo();
    } catch (error) {
      console.error(error);
      alert('No se pudo conectar con el servidor');
    }
  };

  // CAMBIO: los reportes financieros (ventas-hoy, stock-bajo, ventas-semana) son solo de admin en el backend.
  // Si el usuario logueado es vendedor, ni siquiera los pedimos - evita el 403 innecesario en cada login.
  useEffect(() => {
    if (token && esAdmin) {
      cargarVentasHoy();
      cargarStockBajo();
    }
  }, [token, esAdmin]);

  // Carga el dashboard al abrirlo, al pulsar "Actualizar" y cada minuto mientras está abierto.
  // "cancelado" evita que una respuesta lenta pise a una más nueva si la persona cambia de pantalla.
  useEffect(() => {
    if (vista !== 'dashboard' || !token) return undefined;

    let cancelado = false;
    const cargar = async () => {
      setCargandoDash(true);
      try {
        const res = await fetch(`${API_URL}/dashboard/resumen`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 404) {
          // El servidor respondió, pero no conoce /dashboard/resumen: el backend es una versión anterior
          if (!cancelado) setErrorDash('El servidor no tiene todavía el dashboard nuevo. Actualiza el backend (index.js) con el server.js nuevo y reinícialo.');
          return;
        }
        const data = await res.json();
        if (cancelado) return;
        if (!res.ok) {
          setErrorDash(data.error || 'No se pudo cargar el dashboard');
          if (res.status === 401) handleLogout();
          return;
        }
        setErrorDash('');
        setDashboard(data);
        setDashActualizado(new Date());
      } catch (error) {
        console.error(error);
        if (!cancelado) setErrorDash('No se pudo conectar con el servidor');
      } finally {
        if (!cancelado) setCargandoDash(false);
      }
    };

    cargar();
    const reloj = setInterval(cargar, 60000);
    return () => {
      cancelado = true;
      clearInterval(reloj);
    };
  }, [vista, token, dashTick]);

  // Carga el reporte semanal/mensual al abrir la pantalla y cada vez que cambia el periodo.
  // "cancelado" evita que una respuesta lenta del periodo anterior pise a la del periodo actual.
  useEffect(() => {
    if (vista !== 'periodo' || !token || !esAdmin) return;

    let cancelado = false;
    const [desde, hasta] = rangoPeriodo(periodoTipo, periodoRef);
    setCargandoPeriodo(true);
    setErrorPeriodo('');

    fetch(`${API_URL}/reportes/periodo?desde=${desde}&hasta=${hasta}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelado) return;
        if (!res.ok) {
          setErrorPeriodo(data.error || 'No se pudo generar el reporte');
          setReportePeriodo(null);
          if (res.status === 401) handleLogout();
          return;
        }
        setReportePeriodo(data);
      })
      .catch((error) => {
        console.error(error);
        if (!cancelado) setErrorPeriodo('No se pudo conectar con el servidor');
      })
      .finally(() => {
        if (!cancelado) setCargandoPeriodo(false);
      });

    return () => {
      cancelado = true;
    };
  }, [vista, periodoTipo, periodoRef, token, esAdmin]);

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

  // Venta rápida desde el Inventario: pide confirmación para que un clic por error no registre una venta
  const handleVender = async (producto) => {
    setMensajeVenta('');
    const cantidad = Number(cantidades[producto.id]) || 1;

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      alert('La cantidad debe ser un número entero mayor a 0');
      return;
    }
    if (cantidad > producto.stock) {
      alert(`Solo hay ${producto.stock} en stock de "${producto.nombre}"`);
      return;
    }

    const confirmar = window.confirm(
      `¿Confirmar venta rápida?\n\n${cantidad} × ${textoProducto(producto)}\nPrecio: ${formatQ(producto.precio)} c/u\nTotal: ${formatQ(cantidad * producto.precio)} (efectivo)${avisoHermanos(producto)}`
    );
    if (!confirmar) return;

    try {
      const res = await fetch(`${API_URL}/ventas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: [{ producto_id: producto.id, cantidad }],
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMensajeVenta(`Error: ${data.error}`);
        return;
      }

      setMensajeVenta(`Venta registrada (pedido #${data.pedido_id}): ${cantidad} × ${nombreConMarca(producto)}`);
      setCantidades({ ...cantidades, [producto.id]: '' });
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
    const yaEnCarrito = carrito.find((item) => item.producto_id === producto.id)?.cantidad || 0;

    if (cantidad + yaEnCarrito > producto.stock) {
      alert(
        yaEnCarrito > 0
          ? `Solo hay ${producto.stock} en stock (ya llevas ${yaEnCarrito} en el carrito)`
          : `Solo hay ${producto.stock} en stock`
      );
      return;
    }

    // Si hay otros productos con el mismo nombre (otra marca), se confirma cuál se está agregando
    if (hermanosDe(producto).length > 0) {
      const seguir = window.confirm(
        `Vas a agregar al carrito:\n\n${textoProducto(producto)}\nPrecio: ${formatQ(producto.precio)}${avisoHermanos(producto)}\n\n¿Agregar este?`
      );
      if (!seguir) return;
    }

    setCarrito((prev) => {
      const existente = prev.find((item) => item.producto_id === producto.id);
      if (existente) {
        // Si ya estaba en el carrito, sumamos la cantidad nueva a la que ya tenía
        return prev.map((item) =>
          item.producto_id === producto.id ? { ...item, cantidad: item.cantidad + cantidad } : item
        );
      }
      // Cada ítem nuevo arranca sin descuento ni precio especial (ambos vacíos = usa el precio normal)
      return [
        ...prev,
        {
          producto_id: producto.id,
          nombre: producto.nombre,
          marca: producto.marca,
          sku: producto.sku,
          cantidad,
          precio: producto.precio,
          descuentoPct: '',
          precioEspecial: '',
        },
      ];
    });

    setCantidades({ ...cantidades, [producto.id]: '' });
    // Listo para buscar el siguiente producto sin tocar el mouse
    setBusquedaVenta('');
    buscadorVentaRef.current?.focus();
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
  // El descuento se redondea a centavos para que lo que se ve en pantalla sea lo mismo que se guarda.
  const precioFinalItem = (item) => {
    if (item.precioEspecial !== '') {
      return Number(item.precioEspecial) || 0;
    }
    if (item.descuentoPct !== '') {
      return Math.round(item.precio * (1 - Number(item.descuentoPct) / 100) * 100) / 100;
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
      setCarritoAbierto(false);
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
    setMedidasEdicion({});
    setDatosEdicion({
      nombre: producto.nombre || '',
      sku: producto.sku || '',
      categoria: producto.categoria || '',
      marca: producto.marca || '',
      codigo_fabricante: producto.codigo_fabricante || '',
      detalle: producto.detalle || '',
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
    if (!String(datosEdicion.nombre || '').trim() || !String(datosEdicion.sku || '').trim() || !limpiarCategoria(datosEdicion.categoria)) {
      alert('El nombre, el SKU y la categoría no pueden quedar vacíos');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/productos/${productoId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombre: datosEdicion.nombre,
          sku: datosEdicion.sku,
          categoria: normalizarCategoria(datosEdicion.categoria),
          marca: datosEdicion.marca,
          codigo_fabricante: datosEdicion.codigo_fabricante,
          detalle: datosEdicion.detalle,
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
      const configOriginal = buscarConfigMedidas(datosEdicion.categoria);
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
          categoria: normalizarCategoria(nuevoProducto.categoria),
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

      setNuevoProducto({ nombre: '', sku: '', categoria: '', marca: '', precio: '', costo: '', stock: '', stock_minimo: '', codigo_fabricante: '', detalle: '' });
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


  // Set() elimina duplicados: de "Frenos, Frenos, Motor" nos quedamos solo con "Frenos, Motor"
  const categorias = [...new Set(productos.map((p) => p.categoria))];

  // CAMBIO: antes ".includes(texto)" exigía la frase completa y en ese orden exacto
  // (por eso "aceite motul" no encontraba "Aceite de motor Motul7000"). Ahora partimos
  // la búsqueda en palabras sueltas, y cada palabra debe aparecer en alguna parte del
  // nombre o el SKU - sin importar el orden ni qué tan separadas estén entre sí.
  const productosFiltrados = productos.filter(
    (p) => coincideBusqueda(p, busquedaVenta) && (!categoriaFiltro || p.categoria === categoriaFiltro)
  );

  const productosInventario = productos.filter(
    (p) => coincideBusqueda(p, busquedaInventario) && (!categoriaFiltro || p.categoria === categoriaFiltro)
  );

  // CAMBIO: el total ahora usa precioFinalItem(item) en vez de item.precio fijo, para reflejar descuentos/precio especial
  const totalCarrito = carrito.reduce((acumulado, item) => acumulado + item.cantidad * precioFinalItem(item), 0);

  // Resultados del buscador de la pantalla de compras (máximo 8)
  const productosParaCompra = busquedaCompra.trim()
    ? productos.filter((p) => coincideBusqueda(p, busquedaCompra)).slice(0, 8)
    : [];

  const totalCompra = itemsCompra.reduce(
    (suma, it) => suma + (Number(it.cantidad) || 0) * (Number(it.costo_unitario) || 0),
    0
  );

  // Reporte semanal / mensual
  const [periodoDesde, periodoHasta] = rangoPeriodo(periodoTipo, periodoRef);
  const rp = reportePeriodo;
  const datosGraficoPeriodo = rp
    ? rp.por_dia.map((d) => ({
        etiqueta: new Date(`${d.fecha}T00:00:00`).toLocaleDateString(
          'es-GT',
          periodoTipo === 'mensual' ? { day: '2-digit' } : { weekday: 'short', day: '2-digit' }
        ),
        total: Number(d.total_vendido),
      }))
    : [];

  // Cotizaciones
  const productosParaCot = busquedaProdCot.trim()
    ? productos.filter((p) => coincideBusqueda(p, busquedaProdCot)).slice(0, 8)
    : [];

  const totalCot = itemsCot.reduce((suma, it) => suma + (Number(it.cantidad) || 0) * (Number(it.precio) || 0), 0);

  const cotizacionesFiltradas = (cotizaciones || []).filter((c) => {
    const texto = `${c.numero} ${c.cliente_nombre || ''}`.toLowerCase();
    const palabras = busquedaCot.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return (!filtroEstadoCot || c.estado === filtroEstadoCot) && palabras.every((p) => texto.includes(p));
  });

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
      <style>{ESTILOS_APP}</style>
      <aside className="sidebar">
        <h1 className="marca">
          <span className="marca-icono"><Wrench size={18} aria-hidden="true" /></span>
          <span>Repuestos Motos</span>
        </h1>
        <nav>
          <button className={vista === 'dashboard' ? 'activo' : ''} onClick={() => setVista('dashboard')}>
            <LayoutDashboard size={18} aria-hidden="true" /> Dashboard
          </button>

          <p className="nav-seccion">Operación</p>
          <button className={vista === 'ventas' ? 'activo' : ''} onClick={() => setVista('ventas')}>
            <ShoppingCart size={18} aria-hidden="true" /> Ventas
          </button>
          <button
            className={VISTAS_COTIZACION.includes(vista) ? 'activo' : ''}
            onClick={() => { setVista('cotizaciones'); cargarCotizaciones(); }}
          >
            <FileText size={18} aria-hidden="true" /> Cotizaciones
          </button>
          <button className={vista === 'inventario' ? 'activo' : ''} onClick={() => setVista('inventario')}>
            <Package size={18} aria-hidden="true" /> Inventario
          </button>
          {/* "Nuevo producto" solo lo ve el admin */}
          {esAdmin && (
            <button className={vista === 'nuevoProducto' ? 'activo' : ''} onClick={() => setVista('nuevoProducto')}>
              <PackagePlus size={18} aria-hidden="true" /> Nuevo producto
            </button>
          )}
          {/* Compras (facturas de proveedores): solo admin */}
          {esAdmin && (
            <button
              className={vista === 'compras' ? 'activo' : ''}
              onClick={() => { setVista('compras'); cargarProveedores(); cargarHistorialCompras(); }}
            >
              <Truck size={18} aria-hidden="true" /> Compras
            </button>
          )}
          <button className={vista === 'buscarModelo' ? 'activo' : ''} onClick={() => setVista('buscarModelo')}>
            <Search size={18} aria-hidden="true" /> Buscar por modelo
          </button>
          <button className={vista === 'historial' ? 'activo' : ''} onClick={() => { setVista('historial'); cargarHistorialVentas(); }}>
            <Receipt size={18} aria-hidden="true" /> Ventas recientes
          </button>

          <p className="nav-seccion">Análisis</p>
          <button className={vista === 'reportes' ? 'activo' : ''} onClick={() => setVista('reportes')}>
            <ChartColumn size={18} aria-hidden="true" /> Reportes
          </button>
          {/* Reporte semanal y mensual con Excel: solo admin */}
          {esAdmin && (
            <button className={vista === 'periodo' ? 'activo' : ''} onClick={() => setVista('periodo')}>
              <CalendarRange size={18} aria-hidden="true" /> Semanal y mensual
            </button>
          )}

          {/* Gestión de usuarios: solo admin */}
          {esAdmin && (
            <>
              <p className="nav-seccion">Administración</p>
              <button className={vista === 'usuarios' ? 'activo' : ''} onClick={() => { setVista('usuarios'); cargarUsuarios(); }}>
                <Users size={18} aria-hidden="true" /> Usuarios
              </button>
            </>
          )}
        </nav>
        <div style={{ marginTop: 'auto', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div className="usuario-chip">
            <span className="usuario-avatar">{(usuario?.nombre || '?').trim().charAt(0).toUpperCase()}</span>
            <span className="usuario-datos">
              <strong>{usuario?.nombre}</strong>
              <span>{usuario?.rol}</span>
            </span>
          </div>
          <button className="btn btn-secundario" onClick={() => setTemaOscuro(!temaOscuro)}>
            {temaOscuro ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            {temaOscuro ? 'Modo claro' : 'Modo oscuro'}
          </button>
          <button className="btn btn-secundario" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" /> Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="main-content">
        {vista === 'dashboard' && (
          <PanelDashboard
            datos={dashboard}
            cargando={cargandoDash}
            error={errorDash}
            usuario={usuario}
            esAdmin={esAdmin}
            actualizado={dashActualizado}
            onActualizar={() => setDashTick((n) => n + 1)}
            onIr={irDesdeDashboard}
          />
        )}

        {vista === 'ventas' && (
          <>
            {/* El carrito es un panel FLOTANTE fijo a la pantalla (position: fixed) y se dibuja fuera del resto de la
                página (createPortal a document.body), así que ningún estilo del diseño lo mueve ni lo tapa.
                La lista de productos deja libre el lado derecho. En celular se vuelve una hoja que sube desde abajo. */}
            <style>{`
              .ventas-productos { margin-right: 400px; min-width: 0; }
              .ventas-layout.sin-carrito .ventas-productos { margin-right: 0; }

              .carrito-flotante {
                position: fixed; top: 1rem; right: 1rem; bottom: 1rem; width: 372px; z-index: 40;
                display: flex; flex-direction: column; box-sizing: border-box; padding: 1rem;
                background: #fff; border: 1px solid #d5d5d5; border-radius: 12px;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.22);
              }
              .carrito-flotante.minimizado { display: none; }
              .carrito-flotante, .carrito-flotante *:not(.btn) { color: #1b1b1b; }
              .carrito-flotante input { background: #fff; }
              .carrito-flotante input[type="text"], .carrito-flotante input:not([type]),
              .carrito-flotante input[type="number"]:not(.cant-input) {
                box-sizing: border-box; padding: 0.4rem 0.5rem; border: 1px solid #ccc; border-radius: 6px;
              }
              .carrito-flotante .campo-ancho { width: 100%; }
              .carrito-flotante .carrito-lista { flex: 1 1 auto; min-height: 0; overflow-y: auto; margin: 0 -0.25rem; padding: 0 0.25rem; }
              .carrito-flotante .carrito-item { margin-bottom: 0.7rem; padding-bottom: 0.6rem; border-bottom: 1px solid #eee; }
              .carrito-flotante .carrito-pie { flex: 0 0 auto; padding-top: 0.6rem; border-top: 1px solid #ddd; }
              .carrito-flotante .solo-movil, .carrito-barra-movil { display: none; }
              .carrito-flotante .solo-escritorio { display: inline-block; }
              .carrito-barra-movil.visible-escritorio { display: block; position: fixed; right: 1rem; bottom: 1rem; width: 300px; z-index: 50; }

              @media (max-width: 900px) {
                .ventas-productos { margin-right: 0; padding-bottom: 4.5rem; }
                .carrito-flotante {
                  top: auto; left: 0; right: 0; bottom: 0; width: auto; max-height: 85vh; z-index: 60;
                  border-radius: 14px 14px 0 0; transform: translateY(105%); transition: transform 0.2s;
                }
                .carrito-flotante.minimizado { display: flex; }
                .carrito-flotante.abierto { transform: translateY(0); }
                .carrito-flotante .solo-movil { display: inline-block; }
                .carrito-flotante .solo-escritorio { display: none; }
                .carrito-barra-movil, .carrito-barra-movil.visible-escritorio {
                  display: block; position: fixed; left: 0.75rem; right: 0.75rem; bottom: 0.75rem; width: auto; z-index: 50;
                }
              }
            `}</style>

            <div className="top-bar">
              <h2>Ventas</h2>
            </div>

            <div className={`ventas-layout${carritoMinimizado ? ' sin-carrito' : ''}`}>
              <div className="ventas-productos">
                <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  <input
                    ref={buscadorVentaRef}
                    placeholder="Buscar por nombre, SKU, marca o código..."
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
                        <td><NombreProducto p={p} /></td>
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
              </div>
            </div>

            {createPortal(
              <aside className={`carrito-flotante${carritoAbierto ? ' abierto' : ''}${carritoMinimizado ? ' minimizado' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', gap: '0.5rem' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <ShoppingCart size={17} aria-hidden="true" /> Carrito ({carrito.length} {carrito.length === 1 ? 'producto' : 'productos'})
                  </strong>
                  <button className="btn btn-secundario solo-escritorio" onClick={() => { setCarritoAbierto(false); setCarritoMinimizado(true); }}>
                    <ChevronDown size={15} aria-hidden="true" /> Minimizar
                  </button>
                  <button className="btn btn-secundario solo-movil" onClick={() => setCarritoAbierto(false)}>
                    <X size={15} aria-hidden="true" /> Cerrar
                  </button>
                </div>

                {carrito.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: '#777' }}>Todavía no agregaste ningún producto.</p>
                ) : (
                  <>
                    <div className="carrito-lista">
                      {carrito.map((item) => (
                        <div key={item.producto_id} className="carrito-item">
                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                            <div style={{ flex: 1, fontSize: '0.85rem' }}>
                              <div>{item.nombre}</div>
                              <div style={{ fontSize: '0.72rem', color: '#777' }}>
                                {[item.marca, item.sku].filter(Boolean).join(' · ')}
                              </div>
                            </div>
                            <button className="btn btn-peligro" aria-label="Quitar del carrito" onClick={() => quitarDelCarrito(item.producto_id)}>
                              <X size={14} aria-hidden="true" />
                            </button>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.3rem 0' }}>
                            <input
                              type="number"
                              min="1"
                              className="cant-input"
                              value={item.cantidad}
                              onChange={(e) => cambiarCantidadCarrito(item.producto_id, e.target.value)}
                            />
                            <span style={{ fontSize: '0.78rem', color: '#666' }}>× {formatQ(precioFinalItem(item))}</span>
                            <span style={{ marginLeft: 'auto', fontWeight: 600, fontSize: '0.9rem' }}>
                              {formatQ(item.cantidad * precioFinalItem(item))}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.75rem', color: '#666' }}>
                            <span>Normal: {formatQ(item.precio)}</span>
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
                              step="0.01"
                              placeholder="Precio especial"
                              value={item.precioEspecial}
                              onChange={(e) => handlePrecioEspecialItem(item.producto_id, e.target.value)}
                              style={{ width: '100px', padding: '0.3rem', fontSize: '0.78rem' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="carrito-pie">
                      <p style={{ fontWeight: 700, fontSize: '1.1rem', margin: '0 0 0.5rem' }}>Total: {formatQ(totalCarrito)}</p>

                      <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.5rem' }}>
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
                        <div style={{ marginBottom: '0.5rem' }}>
                          <input
                            type="number"
                            step="0.01"
                            className="campo-ancho"
                            placeholder="Efectivo recibido"
                            value={efectivoRecibido}
                            onChange={(e) => setEfectivoRecibido(e.target.value)}
                            style={{ marginBottom: '0.3rem' }}
                          />
                          {efectivoRecibido !== '' && (
                            Number(efectivoRecibido) >= totalCarrito ? (
                              <p style={{ color: 'var(--verde-medio)', fontWeight: 600, fontSize: '0.9rem', margin: 0 }}>
                                Cambio a dar: {formatQ(Number(efectivoRecibido) - totalCarrito)}
                              </p>
                            ) : (
                              <p style={{ color: 'var(--alerta)', fontWeight: 600, fontSize: '0.9rem', margin: 0 }}>
                                Falta {formatQ(totalCarrito - Number(efectivoRecibido))}
                              </p>
                            )
                          )}
                        </div>
                      )}

                      <details style={{ marginBottom: '0.6rem' }}>
                        <summary style={{ fontSize: '0.8rem', color: '#666', cursor: 'pointer' }}>Datos del cliente (opcional)</summary>
                        <input
                          className="campo-ancho"
                          placeholder="Nombre del cliente"
                          value={clienteVenta.nombre}
                          onChange={(e) => setClienteVenta({ ...clienteVenta, nombre: e.target.value })}
                          style={{ margin: '0.4rem 0' }}
                        />
                        <input
                          className="campo-ancho"
                          placeholder="Teléfono"
                          value={clienteVenta.telefono}
                          onChange={(e) => setClienteVenta({ ...clienteVenta, telefono: e.target.value })}
                        />
                      </details>

                      <button className="btn" style={{ width: '100%' }} onClick={confirmarVentaCarrito}>Confirmar venta</button>
                    </div>
                  </>
                )}
              </aside>,
              document.body
            )}

            {/* Si está minimizado, la barra SIEMPRE se muestra (así el carrito nunca desaparece). Si no, solo cuando hay productos y la hoja del celular está cerrada. */}
            {(carritoMinimizado || (!carritoAbierto && carrito.length > 0)) && (
              <button
                className={`btn carrito-barra-movil${carritoMinimizado ? ' visible-escritorio' : ''}`}
                onClick={() => { setCarritoMinimizado(false); setCarritoAbierto(true); }}
              >
                <ShoppingCart size={16} aria-hidden="true" /> {carrito.length} · {formatQ(totalCarrito)} — Ver carrito
              </button>
            )}
          </>
        )}

        {vista === 'inventario' && (
          <>
            <div className="top-bar">
              <h2>Inventario</h2>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
              <input
                placeholder="Buscar por nombre, SKU, marca o código..."
                value={busquedaInventario}
                onChange={(e) => setBusquedaInventario(e.target.value)}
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
            <p style={{ fontSize: '0.8rem', color: '#777', margin: '0 0 0.6rem' }}>
              Mostrando {productosInventario.length} de {productos.length} productos
            </p>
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
                          <td><NombreProducto p={p} /></td>
                          <td>
                            <input
                              type="number"
                              step="0.01"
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
                                  step="0.01"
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
                          <td><NombreProducto p={p} /></td>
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
                              <button className="btn" onClick={() => handleVender(p)}>Vender</button>
                              <button className="btn btn-secundario" onClick={() => abrirDetalle(p)}>
                                {detalleAbierto === p.id ? 'Ocultar' : 'Detalle'}
                              </button>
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

                    {/* Detalle del producto (botón Detalle) */}
                    {detalleAbierto === p.id && productoEditando !== p.id && (
                      <tr>
                        <td colSpan="6" style={{ background: '#fafafa', padding: '0.75rem 0.9rem', color: '#1b1b1b' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem 1.5rem' }}>
                            <DatoDetalle titulo="SKU">{p.sku}</DatoDetalle>
                            <DatoDetalle titulo="Marca">{p.marca}</DatoDetalle>
                            <DatoDetalle titulo="Categoría">{p.categoria}</DatoDetalle>
                            <DatoDetalle titulo="Código(s) del fabricante">{p.codigo_fabricante}</DatoDetalle>
                            <DatoDetalle titulo="Precio">{formatQ(p.precio)}</DatoDetalle>
                            <DatoDetalle titulo="Stock (mínimo)">{`${p.stock} (${p.stock_minimo})`}</DatoDetalle>
                            {esAdmin && (
                              <DatoDetalle titulo="Costo">
                                {p.costo > 0
                                  ? `${formatQ(p.costo)} · margen ${formatQ(p.precio - p.costo)} (${(((p.precio - p.costo) / p.costo) * 100).toFixed(0)}%)`
                                  : formatQ(p.costo)}
                              </DatoDetalle>
                            )}
                          </div>
                          <div style={{ marginTop: '0.75rem' }}>
                            <DatoDetalle titulo="Información adicional">{p.detalle}</DatoDetalle>
                          </div>
                          {detalleExtra && detalleExtra.id === p.id && (
                            <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '1rem 1.5rem' }}>
                              {detalleExtra.cargando ? (
                                <span style={{ fontSize: '0.85rem', color: '#777' }}>Cargando medidas y modelos...</span>
                              ) : (
                                <>
                                  {detalleExtra.medidas.length > 0 && (
                                    <DatoDetalle titulo="Medidas (mm)">
                                      {detalleExtra.medidas
                                        .map((m) => `${buscarConfigMedidas(p.categoria)?.etiquetas[m.atributo] || m.atributo}: ${m.valor}`)
                                        .join(' · ')}
                                    </DatoDetalle>
                                  )}
                                  <DatoDetalle titulo="Compatible con">
                                    {detalleExtra.compat.map((m) => `${m.marca} ${m.modelo}`).join(', ')}
                                  </DatoDetalle>
                                </>
                              )}
                            </div>
                          )}
                          {hermanosDe(p).length > 0 && (
                            <div style={{ marginTop: '0.75rem' }}>
                              <DatoDetalle titulo="Otros productos con este nombre">
                                {hermanosDe(p)
                                  .map((o) => `${o.marca || 'Sin marca'} · SKU ${o.sku} · ${formatQ(o.precio)} · stock ${o.stock}`)
                                  .join('\n')}
                              </DatoDetalle>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}

                    {/* Edición completa del producto */}
                    {productoEditando === p.id && (
                      <tr>
                        <td colSpan="6" style={{ background: '#fafafa', padding: '0.75rem 0.9rem', color: '#1b1b1b' }}>
                          {esAdmin && (
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                              <input
                                placeholder="Nombre"
                                value={datosEdicion.nombre ?? ''}
                                onChange={(e) => handleCampoEdicion('nombre', e.target.value)}
                                style={{ width: '230px' }}
                              />
                              <input
                                placeholder="SKU"
                                value={datosEdicion.sku ?? ''}
                                onChange={(e) => handleCampoEdicion('sku', e.target.value)}
                                style={{ width: '140px' }}
                              />
                              <input
                                placeholder="Marca"
                                value={datosEdicion.marca ?? ''}
                                onChange={(e) => handleCampoEdicion('marca', e.target.value)}
                                style={{ width: '140px' }}
                              />
                              <input
                                list="lista-categorias-edicion"
                                placeholder="Categoría"
                                value={datosEdicion.categoria ?? ''}
                                onChange={(e) => handleCampoEdicion('categoria', e.target.value)}
                                onBlur={() => {
                                  const limpia = normalizarCategoria(datosEdicion.categoria);
                                  if (limpia !== datosEdicion.categoria) handleCampoEdicion('categoria', limpia);
                                }}
                                style={{ width: '160px' }}
                              />
                              <datalist id="lista-categorias-edicion">
                                {categorias.map((c) => (
                                  <option key={c} value={c} />
                                ))}
                              </datalist>
                              <input
                                placeholder="Código(s) del fabricante"
                                value={datosEdicion.codigo_fabricante ?? ''}
                                onChange={(e) => handleCampoEdicion('codigo_fabricante', e.target.value)}
                                style={{ width: '230px' }}
                              />
                              <textarea
                                placeholder="Información adicional"
                                value={datosEdicion.detalle ?? ''}
                                onChange={(e) => handleCampoEdicion('detalle', e.target.value)}
                                rows={2}
                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', color: '#1b1b1b', background: '#fff', border: '1px solid #ddd', borderRadius: '6px', fontFamily: 'inherit' }}
                              />
                            </div>
                          )}
                          {/* CAMBIO: genérico - medidas según la categoría (la nueva, si se está cambiando), si tiene config */}
                          {buscarConfigMedidas(datosEdicion.categoria) && (
                            <div style={{ marginBottom: '0.75rem' }}>
                              <p style={{ margin: '0 0 0.3rem', fontSize: '0.8rem', color: '#555' }}>
                                Medidas (mm):
                              </p>
                              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {buscarConfigMedidas(datosEdicion.categoria).campos.map((campo) => (
                                  <input
                                    key={campo}
                                    type="number"
                                    placeholder={buscarConfigMedidas(datosEdicion.categoria).etiquetas[campo]}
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
                {productosInventario.length === 0 && (
                  <tr>
                    <td colSpan="6">No se encontraron productos con esa búsqueda.</td>
                  </tr>
                )}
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
                list="lista-categorias"
                placeholder="Categoría (elegí una existente o escribí una nueva)"
                value={nuevoProducto.categoria}
                onChange={(e) => handleCampoProducto('categoria', e.target.value)}
                onBlur={() => {
                  const limpia = normalizarCategoria(nuevoProducto.categoria);
                  if (limpia !== nuevoProducto.categoria) setNuevoProducto({ ...nuevoProducto, categoria: limpia });
                }}
              />
              <datalist id="lista-categorias">
                {categorias.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <input
                placeholder="Marca"
                value={nuevoProducto.marca}
                onChange={(e) => handleCampoProducto('marca', e.target.value)}
              />
              <input
                placeholder="Código(s) del fabricante (opcional, separados por coma)"
                value={nuevoProducto.codigo_fabricante}
                onChange={(e) => handleCampoProducto('codigo_fabricante', e.target.value)}
              />
              <input
                type="number"
                step="0.01"
                placeholder="Precio (venta)"
                value={nuevoProducto.precio}
                onChange={(e) => handleCampoProducto('precio', e.target.value)}
              />
              <input
                type="number"
                step="0.01"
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
              <textarea
                placeholder="Información adicional (opcional)"
                value={nuevoProducto.detalle}
                onChange={(e) => handleCampoProducto('detalle', e.target.value)}
                rows={3}
                style={{ width: '100%', boxSizing: 'border-box', marginBottom: '0.6rem', padding: '0.5rem', color: '#1b1b1b', background: '#fff', border: '1px solid #ddd', borderRadius: '6px', fontFamily: 'inherit' }}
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
                  {reporteAbierto === 'ventasHoy' ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />} Ventas de hoy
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
                {reporteAbierto === 'masVendidos' ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />} Productos más vendidos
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
                          <td>{nombreConMarca(p)}</td>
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
                  {reporteAbierto === 'stockBajo' ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />} Stock bajo
                </button>
                {reporteAbierto === 'stockBajo' && reporteStockBajo && (
                  reporteStockBajo.length === 0 ? (
                    <p style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><CircleCheck size={16} aria-hidden="true" /> Todo el stock está en niveles normales</p>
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
                  {reporteAbierto === 'detalleHoy' ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />} Detalle de ventas de hoy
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
                              <td>{linea.producto}{linea.marca ? ` · ${linea.marca}` : ''}</td>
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

        {/* ==================== COTIZACIONES ==================== */}

        {vista === 'cotizaciones' && (
          <>
            <div className="top-bar">
              <h2>Cotizaciones</h2>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
              <button className="btn" onClick={() => { setMensajeCot(''); setVista('nuevaCotizacion'); }}>
                <Plus size={16} aria-hidden="true" /> Nueva cotización
              </button>
              <input
                placeholder="Buscar por cliente o número (COT-0001)..."
                value={busquedaCot}
                onChange={(e) => setBusquedaCot(e.target.value)}
                style={{ width: '100%', maxWidth: '340px', padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid #ddd' }}
              />
              <select
                value={filtroEstadoCot}
                onChange={(e) => setFiltroEstadoCot(e.target.value)}
                style={{ padding: '0.55rem 0.8rem', borderRadius: '6px', border: '1px solid #ddd' }}
              >
                <option value="">Todos los estados</option>
                <option value="vigente">Vigentes</option>
                <option value="vencida">Vencidas</option>
                <option value="convertida">Convertidas en venta</option>
                <option value="anulada">Anuladas</option>
              </select>
            </div>

            {mensajeCot && <p>{mensajeCot}</p>}

            {cotizaciones === null ? (
              <p>Cargando...</p>
            ) : cotizacionesFiltradas.length === 0 ? (
              <p>No hay cotizaciones para mostrar.</p>
            ) : (
              <table className="tabla-productos">
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Válida hasta</th>
                    <th>Total</th>
                    {esAdmin && <th>Vendedor</th>}
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cotizacionesFiltradas.map((c) => (
                    <tr key={c.id} style={{ opacity: c.estado === 'anulada' ? 0.55 : 1 }}>
                      <td>{c.numero}</td>
                      <td>{c.cliente_nombre || '—'}</td>
                      <td>{fechaCorta(c.fecha)}</td>
                      <td>{fechaCorta(c.vigencia_hasta)}</td>
                      <td>{formatQ(c.total)}</td>
                      {esAdmin && <td>{c.vendedor}</td>}
                      <td><EstadoBadge tipo={c.estado} /></td>
                      <td>
                        <button className="btn btn-secundario" onClick={() => abrirCotizacion(c.id)}>Ver</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {vista === 'nuevaCotizacion' && (
          <>
            <div className="top-bar">
              <h2>Nueva cotización</h2>
            </div>

            <div className="form-card" style={{ maxWidth: '760px' }}>
              <input
                placeholder="Nombre del cliente (opcional)"
                value={formCot.cliente_nombre}
                onChange={(e) => setFormCot({ ...formCot, cliente_nombre: e.target.value })}
              />
              <input
                placeholder="Teléfono (opcional)"
                value={formCot.cliente_telefono}
                onChange={(e) => setFormCot({ ...formCot, cliente_telefono: e.target.value })}
              />
              <p style={{ margin: '0 0 0.2rem', fontSize: '0.8rem', color: '#555' }}>Vigencia (días):</p>
              <input
                type="number"
                min="1"
                max="90"
                value={formCot.vigencia_dias}
                onChange={(e) => setFormCot({ ...formCot, vigencia_dias: e.target.value })}
              />
              <input
                placeholder="Notas (opcional)"
                value={formCot.notas}
                onChange={(e) => setFormCot({ ...formCot, notas: e.target.value })}
              />

              <p style={{ marginBottom: '0.4rem', fontSize: '0.85rem', color: '#555' }}>Agregar productos:</p>
              <input
                placeholder="Buscar por nombre, SKU, marca o código..."
                value={busquedaProdCot}
                onChange={(e) => setBusquedaProdCot(e.target.value)}
              />
              {productosParaCot.map((p) => (
                <div
                  key={p.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0', borderBottom: '1px solid #eee', fontSize: '0.85rem' }}
                >
                  <span>{nombreConMarca(p)} · {p.sku} · {formatQ(p.precio)} · stock {p.stock}</span>
                  <button className="btn" onClick={() => agregarItemCot(p)}>Agregar</button>
                </div>
              ))}
              {busquedaProdCot.trim() && productosParaCot.length === 0 && (
                <p style={{ fontSize: '0.85rem', color: '#777' }}>No hay productos con esa búsqueda.</p>
              )}

              {itemsCot.length > 0 && (
                <table className="tabla-productos" style={{ marginTop: '0.75rem' }}>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cantidad</th>
                      <th>Precio unit.</th>
                      <th>Subtotal</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsCot.map((it) => (
                      <tr key={it.producto_id}>
                        <td>
                          <div>{it.nombre}</div>
                          {it.marca && <div style={{ fontSize: '0.72rem', color: '#777' }}>{it.marca}</div>}
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            className="cant-input"
                            value={it.cantidad}
                            onChange={(e) => cambiarItemCot(it.producto_id, 'cantidad', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={it.precio}
                            onChange={(e) => cambiarItemCot(it.producto_id, 'precio', e.target.value)}
                            style={{ width: '90px', color: '#1b1b1b', background: '#fff' }}
                          />
                          <div style={{ fontSize: '0.72rem', color: descuentoExcedido(it.precio_lista, it.precio) ? 'var(--alerta)' : '#777' }}>
                            {descuentoExcedido(it.precio_lista, it.precio) ? 'Máximo 20% de descuento' : `Lista: ${formatQ(it.precio_lista)}`}
                          </div>
                        </td>
                        <td>{formatQ((Number(it.cantidad) || 0) * (Number(it.precio) || 0))}</td>
                        <td>
                          <button className="btn btn-peligro" aria-label="Quitar" onClick={() => quitarItemCot(it.producto_id)}>
                            <X size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <p style={{ fontWeight: 700, marginTop: '0.75rem' }}>Total: {formatQ(totalCot)}</p>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn" onClick={handleGuardarCotizacion}>Guardar cotización</button>
                <button
                  className="btn btn-secundario"
                  onClick={() => { setMensajeCot(''); setVista('cotizaciones'); cargarCotizaciones(); }}
                >
                  Cancelar
                </button>
              </div>
              {mensajeCot && <p style={{ marginTop: '0.6rem' }}>{mensajeCot}</p>}
            </div>
          </>
        )}

        {vista === 'detalleCotizacion' && cotizacionActual && (
          <>
            {/* Al imprimir se oculta el menú y los botones: solo sale la hoja de la cotización */}
            <style>{`
              .hoja-cotizacion, .hoja-cotizacion * { color: #1b1b1b; }
              .hoja-cotizacion th, .hoja-cotizacion td { background: transparent !important; }
              @media print {
                .sidebar, .no-imprimir { display: none !important; }
                .app-shell { display: block !important; background: #fff !important; }
                .main-content { margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: none !important; background: #fff !important; }
                .hoja-cotizacion { border: none !important; box-shadow: none !important; max-width: none !important; }
              }
            `}</style>

            <div className="top-bar no-imprimir">
              <h2>Cotización {cotizacionActual.numero}</h2>
            </div>

            <div className="no-imprimir" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.75rem' }}>
              <button className="btn btn-secundario" onClick={() => { setVista('cotizaciones'); cargarCotizaciones(); }}>
                <ArrowLeft size={16} aria-hidden="true" /> Volver
              </button>
              <button className="btn" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> Imprimir / guardar PDF
              </button>
              {cotizacionActual.estado === 'vigente' && (
                <>
                  <select
                    value={metodoPagoCot}
                    onChange={(e) => setMetodoPagoCot(e.target.value)}
                    style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid #ddd' }}
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="tarjeta">Tarjeta</option>
                  </select>
                  <button className="btn" onClick={() => handleConvertirCotizacion(cotizacionActual)}>
                    <CircleCheck size={16} aria-hidden="true" /> Convertir en venta
                  </button>
                </>
              )}
              {cotizacionActual.estado === 'vencida' && (
                <button className="btn" onClick={() => handleRenovarCotizacion(cotizacionActual)}><RefreshCw size={16} aria-hidden="true" /> Renovar 8 días</button>
              )}
              {(cotizacionActual.estado === 'vigente' || cotizacionActual.estado === 'vencida') && (
                <button className="btn btn-peligro" onClick={() => handleAnularCotizacion(cotizacionActual)}><Ban size={16} aria-hidden="true" /> Anular</button>
              )}
            </div>

            {mensajeCot && <p className="no-imprimir">{mensajeCot}</p>}
            {cotizacionActual.estado === 'convertida' && (
              <p className="no-imprimir">Esta cotización se convirtió en la venta #{cotizacionActual.pedido_id}.</p>
            )}

            <div
              className="hoja-cotizacion"
              style={{ background: '#fff', maxWidth: '800px', padding: '1.5rem', border: '1px solid #ddd', borderRadius: '8px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', borderBottom: '2px solid #2D6A4F', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{DATOS_TIENDA.nombre}</div>
                  {DATOS_TIENDA.telefono && <div style={{ fontSize: '0.85rem' }}>Tel. {DATOS_TIENDA.telefono}</div>}
                  {DATOS_TIENDA.direccion && <div style={{ fontSize: '0.85rem' }}>{DATOS_TIENDA.direccion}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>COTIZACIÓN</div>
                  <div style={{ fontWeight: 600 }}>{cotizacionActual.numero}</div>
                  <div style={{ fontSize: '0.85rem' }}>Fecha: {fechaCorta(cotizacionActual.fecha)}</div>
                  <div style={{ fontSize: '0.85rem' }}>Válida hasta: {fechaCorta(cotizacionActual.vigencia_hasta)}</div>
                  {cotizacionActual.estado === 'anulada' && (
                    <div style={{ color: '#B00020', fontWeight: 700 }}>ANULADA</div>
                  )}
                  {cotizacionActual.estado === 'vencida' && (
                    <div style={{ color: '#B35900', fontWeight: 700 }}>VENCIDA</div>
                  )}
                </div>
              </div>

              <div style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                <div><strong>Cliente:</strong> {cotizacionActual.cliente_nombre || '—'}</div>
                {cotizacionActual.cliente_telefono && <div><strong>Teléfono:</strong> {cotizacionActual.cliente_telefono}</div>}
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr>
                    {['Producto', 'SKU', 'Cant.', 'Precio', 'Subtotal'].map((titulo, i) => (
                      <th
                        key={titulo}
                        style={{ textAlign: i >= 2 ? 'right' : 'left', borderBottom: '1px solid #999', padding: '0.4rem 0.3rem' }}
                      >
                        {titulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cotizacionActual.items.map((it) => (
                    <tr key={it.id}>
                      <td style={{ padding: '0.4rem 0.3rem', borderBottom: '1px solid #eee' }}>{it.producto}{it.marca ? ` · ${it.marca}` : ''}</td>
                      <td style={{ padding: '0.4rem 0.3rem', borderBottom: '1px solid #eee' }}>{it.sku}</td>
                      <td style={{ padding: '0.4rem 0.3rem', borderBottom: '1px solid #eee', textAlign: 'right' }}>{it.cantidad}</td>
                      <td style={{ padding: '0.4rem 0.3rem', borderBottom: '1px solid #eee', textAlign: 'right' }}>{formatQ(it.precio_unitario)}</td>
                      <td style={{ padding: '0.4rem 0.3rem', borderBottom: '1px solid #eee', textAlign: 'right' }}>{formatQ(it.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ textAlign: 'right', fontSize: '1.15rem', fontWeight: 700, marginTop: '0.75rem' }}>
                Total: {formatQ(cotizacionActual.total)}
              </div>

              {cotizacionActual.notas && (
                <div style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
                  <strong>Notas:</strong> {cotizacionActual.notas}
                </div>
              )}

              <div style={{ marginTop: '1.5rem', fontSize: '0.78rem', color: '#555', borderTop: '1px solid #ddd', paddingTop: '0.6rem' }}>
                Precios en quetzales (Q). Sujetos a disponibilidad de existencias. Atendió: {cotizacionActual.vendedor}.
              </div>
            </div>
          </>
        )}

        {/* Reporte semanal / mensual (solo admin), con descarga a Excel */}
        {vista === 'periodo' && esAdmin && (
          <>
            <div className="top-bar">
              <h2>Reporte {periodoTipo === 'mensual' ? 'mensual' : 'semanal'}</h2>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.75rem' }}>
              <button className={periodoTipo === 'semanal' ? 'btn' : 'btn btn-secundario'} onClick={() => setPeriodoTipo('semanal')}>
                Semanal
              </button>
              <button className={periodoTipo === 'mensual' ? 'btn' : 'btn btn-secundario'} onClick={() => setPeriodoTipo('mensual')}>
                Mensual
              </button>
              <button className="btn btn-secundario" onClick={() => setPeriodoRef(moverPeriodo(periodoTipo, periodoRef, -1))}>
                <ChevronLeft size={16} aria-hidden="true" /> Anterior
              </button>
              <strong>{etiquetaPeriodo(periodoTipo, periodoDesde, periodoHasta)}</strong>
              <button className="btn btn-secundario" onClick={() => setPeriodoRef(moverPeriodo(periodoTipo, periodoRef, 1))}>
                Siguiente <ChevronRight size={16} aria-hidden="true" />
              </button>
              <input
                type="date"
                value={periodoRef}
                onChange={(e) => {
                  if (e.target.value) setPeriodoRef(e.target.value);
                }}
                style={{ width: 'auto', color: '#1b1b1b', background: '#fff' }}
              />
              <button className="btn btn-secundario" onClick={() => setPeriodoRef(hoyLocal())}>Hoy</button>
              <button className="btn" onClick={descargarExcelPeriodo} disabled={descargandoExcel}>
                {descargandoExcel ? 'Generando...' : (<><Download size={16} aria-hidden="true" /> Descargar Excel</>)}
              </button>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#777', marginTop: 0 }}>
              Del {periodoDesde} al {periodoHasta}. No se cuentan las ventas canceladas ni las compras anuladas.
            </p>

            {errorPeriodo && <p className="error-msg">{errorPeriodo}</p>}
            {cargandoPeriodo && !rp && <p>Cargando...</p>}

            {rp && (
              <div style={{ opacity: cargandoPeriodo ? 0.5 : 1 }}>
                <div className="cards-grid">
                  <div className="card">
                    <div className="valor">{formatQ(rp.resumen.total_vendido)}</div>
                    <div className="etiqueta">Total vendido</div>
                  </div>
                  <div className="card">
                    <div className="valor">{formatQ(rp.resumen.ganancia)}</div>
                    <div className="etiqueta">Ganancia ({rp.resumen.margen_pct}% de lo vendido)</div>
                  </div>
                  <div className="card">
                    <div className="valor">{rp.resumen.cantidad_ventas}</div>
                    <div className="etiqueta">Ventas ({rp.resumen.unidades} unidades)</div>
                  </div>
                  <div className="card">
                    <div className="valor">{formatQ(rp.resumen.ticket_promedio)}</div>
                    <div className="etiqueta">Ticket promedio por venta</div>
                  </div>
                  <div className="card">
                    <div className="valor">{formatQ(rp.compras.total)}</div>
                    <div className="etiqueta">Compras del periodo ({rp.compras.cantidad})</div>
                  </div>
                  <div className="card">
                    <div className="valor">{rp.resumen.canceladas}</div>
                    <div className="etiqueta">Ventas canceladas</div>
                  </div>
                </div>

                <div className="card" style={{ borderLeftColor: 'var(--verde-medio)', margin: '1.25rem 0' }}>
                  <p className="etiqueta" style={{ marginBottom: '0.75rem' }}>Ventas por día</p>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={datosGraficoPeriodo}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="etiqueta" fontSize={12} interval={periodoTipo === 'mensual' ? 1 : 0} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(valor) => formatQ(valor)} />
                      <Bar dataKey="total" fill="#40916C" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Por día</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'Día', valor: (f) => etiquetaDia(f.fecha) },
                    { titulo: 'Ventas', valor: (f) => f.cantidad_ventas },
                    { titulo: 'Total vendido', valor: (f) => formatQ(f.total_vendido) },
                    { titulo: 'Ganancia', valor: (f) => formatQ(f.ganancia) },
                  ]}
                  filas={rp.por_dia}
                />

                <p style={{ fontWeight: 600, margin: '1.25rem 0 0.4rem' }}>Por vendedor</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'Vendedor', valor: (f) => f.vendedor },
                    { titulo: 'Ventas', valor: (f) => f.cantidad_ventas },
                    { titulo: 'Total vendido', valor: (f) => formatQ(f.total_vendido) },
                    { titulo: 'Ganancia', valor: (f) => formatQ(f.ganancia) },
                  ]}
                  filas={rp.por_vendedor}
                />

                <p style={{ fontWeight: 600, margin: '1.25rem 0 0.4rem' }}>Por método de pago</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'Método', valor: (f) => f.metodo_pago },
                    { titulo: 'Ventas', valor: (f) => f.cantidad_ventas },
                    { titulo: 'Total vendido', valor: (f) => formatQ(f.total_vendido) },
                    { titulo: 'Ganancia', valor: (f) => formatQ(f.ganancia) },
                  ]}
                  filas={rp.por_metodo}
                />

                <p style={{ fontWeight: 600, margin: '1.25rem 0 0.4rem' }}>Por categoría</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'Categoría', valor: (f) => f.categoria },
                    { titulo: 'Unidades', valor: (f) => f.unidades },
                    { titulo: 'Total vendido', valor: (f) => formatQ(f.total_vendido) },
                    { titulo: 'Ganancia', valor: (f) => formatQ(f.ganancia) },
                  ]}
                  filas={rp.por_categoria}
                />

                <p style={{ fontWeight: 600, margin: '1.25rem 0 0.4rem' }}>Productos más vendidos (los 10 primeros)</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'Producto', valor: (f) => (f.marca ? `${f.producto} · ${f.marca}` : f.producto) },
                    { titulo: 'Unidades', valor: (f) => f.unidades },
                    { titulo: 'Total vendido', valor: (f) => formatQ(f.total_vendido) },
                    { titulo: 'Ganancia', valor: (f) => formatQ(f.ganancia) },
                  ]}
                  filas={rp.productos.slice(0, 10)}
                />

                <p style={{ fontWeight: 600, margin: '1.25rem 0 0.4rem' }}>Compras del periodo</p>
                <TablaReporte
                  columnas={[
                    { titulo: 'N°', valor: (f) => f.id },
                    { titulo: 'Fecha', valor: (f) => f.fecha },
                    { titulo: 'Factura', valor: (f) => f.numero_factura || '—' },
                    { titulo: 'Proveedor', valor: (f) => f.proveedor },
                    { titulo: 'Total', valor: (f) => formatQ(f.total) },
                  ]}
                  filas={rp.compras.lista}
                />

                <p style={{ fontSize: '0.8rem', color: '#777', marginTop: '1rem' }}>
                  El Excel trae además el detalle de cada venta y todos los productos vendidos.
                </p>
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
                        {item.cantidad}× {item.producto}{item.marca ? ` (${item.marca})` : ''} — {formatQ(item.cantidad * item.precio_unitario)}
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

        {/* Compras: registrar facturas de proveedores (suman al inventario). Solo admin. */}
        {vista === 'compras' && esAdmin && (
          <>
            <div className="top-bar">
              <h2>Compras</h2>
            </div>

            <div className="form-card" style={{ maxWidth: '720px', marginBottom: '1.5rem' }}>
              <p style={{ marginTop: 0, marginBottom: '0.6rem', fontWeight: 600 }}>
                Registrar factura de compra
              </p>

              <select
                value={compraForm.proveedor_id}
                onChange={(e) => setCompraForm({ ...compraForm, proveedor_id: e.target.value })}
                style={{ marginBottom: '0.5rem' }}
              >
                <option value="">Proveedor (opcional)...</option>
                {proveedores.map((pr) => (
                  <option key={pr.id} value={pr.id}>{pr.nombre}</option>
                ))}
              </select>

              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <input
                  placeholder="¿Proveedor nuevo? Escribí el nombre"
                  value={nuevoProveedor}
                  onChange={(e) => setNuevoProveedor(e.target.value)}
                />
                <button className="btn btn-secundario" onClick={handleCrearProveedor}>Agregar</button>
              </div>

              <input
                placeholder="Número de factura"
                value={compraForm.numero_factura}
                onChange={(e) => setCompraForm({ ...compraForm, numero_factura: e.target.value })}
              />
              <input
                type="date"
                value={compraForm.fecha}
                onChange={(e) => setCompraForm({ ...compraForm, fecha: e.target.value })}
              />
              <input
                placeholder="Notas (opcional)"
                value={compraForm.notas}
                onChange={(e) => setCompraForm({ ...compraForm, notas: e.target.value })}
              />

              <p style={{ marginBottom: '0.4rem', fontSize: '0.85rem', color: '#555' }}>
                Agregar productos a la factura:
              </p>
              <input
                placeholder="Buscar por nombre, SKU, marca o código..."
                value={busquedaCompra}
                onChange={(e) => setBusquedaCompra(e.target.value)}
              />
              {productosParaCompra.map((p) => (
                <div
                  key={p.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0', borderBottom: '1px solid #eee', fontSize: '0.85rem' }}
                >
                  <span>{nombreConMarca(p)} · {p.sku} · stock {p.stock}</span>
                  <button className="btn" onClick={() => agregarItemCompra(p)}>Agregar</button>
                </div>
              ))}
              {busquedaCompra.trim() && productosParaCompra.length === 0 && (
                <p style={{ fontSize: '0.85rem', color: '#777' }}>
                  No hay productos con esa búsqueda. Si es nuevo, créalo primero en "Nuevo producto".
                </p>
              )}

              {itemsCompra.length > 0 && (
                <table className="tabla-productos" style={{ marginTop: '0.75rem' }}>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cantidad</th>
                      <th>Costo unit.</th>
                      <th>Subtotal</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsCompra.map((it) => (
                      <tr key={it.producto_id}>
                        <td>
                          <div>{it.nombre}</div>
                          {it.marca && <div style={{ fontSize: '0.72rem', color: '#777' }}>{it.marca}</div>}
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            className="cant-input"
                            value={it.cantidad}
                            onChange={(e) => cambiarItemCompra(it.producto_id, 'cantidad', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={it.costo_unitario}
                            onChange={(e) => cambiarItemCompra(it.producto_id, 'costo_unitario', e.target.value)}
                            style={{ width: '90px', color: '#1b1b1b', background: '#fff' }}
                          />
                        </td>
                        <td>{formatQ((Number(it.cantidad) || 0) * (Number(it.costo_unitario) || 0))}</td>
                        <td>
                          <button className="btn btn-peligro" aria-label="Quitar" onClick={() => quitarItemCompra(it.producto_id)}>
                            <X size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <p style={{ fontWeight: 700, marginTop: '0.75rem' }}>Total: {formatQ(totalCompra)}</p>
              <button className="btn" onClick={handleGuardarCompra}>Guardar compra</button>
              {mensajeCompra && <p style={{ marginTop: '0.6rem' }}>{mensajeCompra}</p>}
            </div>

            <p style={{ fontWeight: 600 }}>Compras recientes</p>
            {historialCompras === null ? (
              <p>Cargando...</p>
            ) : historialCompras.length === 0 ? (
              <p>Todavía no hay compras registradas.</p>
            ) : (
              <table className="tabla-productos">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Factura</th>
                    <th>Proveedor</th>
                    <th>Total</th>
                    <th>Registrada por</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {historialCompras.map((c) => (
                    <tr key={c.id} style={{ opacity: c.estado === 'anulada' ? 0.55 : 1 }}>
                      {/* slice(0, 10) toma solo YYYY-MM-DD y evita que la zona horaria corra la fecha un día */}
                      <td>{String(c.fecha).slice(0, 10)}</td>
                      <td>{c.numero_factura || '—'}</td>
                      <td>{c.proveedor || '—'}</td>
                      <td>{formatQ(c.total)}</td>
                      <td>{c.registrado_por || '—'}</td>
                      <td><EstadoBadge tipo={c.estado === 'anulada' ? 'anulada' : 'registrada'} /></td>
                      <td>
                        {c.estado !== 'anulada' && (
                          <button className="btn btn-peligro" onClick={() => handleAnularCompra(c)}>Anular</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                        <td><EstadoBadge tipo={u.activo ? 'activo' : 'inactivo'} /></td>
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
