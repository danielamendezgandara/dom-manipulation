// --- Estado global ---
let tareas = JSON.parse(localStorage.getItem('tareas_avanzadas')) || [];
let filtroActual = 'todas';
let terminoBusqueda = '';
let temaActual = localStorage.getItem('tema_tareas') || 'claro';
let tareaArrastradaId = null;

// --- Referencias DOM (solo elementos "fijos") ---
const body = document.body;
const listaTareas = document.getElementById('lista-tareas');
const emptyState = document.querySelector('.empty-state');
const filtroBtns = document.querySelectorAll('.filtro-btn');
const formAgregar = document.getElementById('form-agregar');
const inputTarea = document.getElementById('input-tarea');
const inputCategoria = document.getElementById('input-categoria');
const inputBusqueda = document.getElementById('input-busqueda');
const btnTema = document.getElementById('btn-tema');
const btnLimpiar = document.getElementById('btn-limpiar-completadas');
const btnExportarJSON = document.getElementById('btn-exportar-json');
const btnExportarCSV = document.getElementById('btn-exportar-csv');

const stats = {
  total: document.getElementById('total-tareas'),
  completadas: document.getElementById('tareas-completadas'),
  pendientes: document.getElementById('tareas-pendientes')
};

// --- Inicialización de tema ---
aplicarTema(temaActual);

// --- Utilidades de persistencia ---
function guardarTareas() {
  localStorage.setItem('tareas_avanzadas', JSON.stringify(tareas));
}

function aplicarTema(tema) {
  if (tema === 'oscuro') {
    body.classList.add('tema-oscuro');
    btnTema.textContent = 'Modo claro';
  } else {
    body.classList.remove('tema-oscuro');
    btnTema.textContent = 'Modo oscuro';
  }
  localStorage.setItem('tema_tareas', tema);
  temaActual = tema;
}

// --- Estadísticas ---
function actualizarEstadisticas() {
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = total - completadas;

  stats.total.textContent = total;
  stats.completadas.textContent = completadas;
  stats.pendientes.textContent = pendientes;

  btnLimpiar.style.display = completadas > 0 ? 'block' : 'none';
}

// --- Creación de nodo tarea (sin event listeners directos) ---
function crearElementoTarea(tarea) {
  const div = document.createElement('div');
  div.className = `tarea ${tarea.completada ? 'completed' : ''}`;
  div.dataset.id = tarea.id;
  div.draggable = true;

  const fecha = new Date(tarea.fechaCreacion);
  const fechaTexto = fecha.toLocaleString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  const categoria = tarea.categoria ? `
    <span class="badge-categoria">${tarea.categoria}</span>
  ` : '';

  div.innerHTML = `
    <input type="checkbox" class="checkbox" ${tarea.completada ? 'checked' : ''}>
    <div class="tarea-contenido">
      <span class="texto-tarea">${tarea.texto}</span>
      <input type="text" class="editor" value="${tarea.texto}" maxlength="100">
      <div class="tarea-meta">
        ${categoria}
        <span>Creada: ${fechaTexto}</span>
      </div>
    </div>
    <div class="acciones">
      <button class="btn btn-small btn-primary btn-editar">Editar</button>
      <button class="btn btn-small btn-danger btn-eliminar">Eliminar</button>
    </div>
  `;

  return div;
}

// --- Render optimizado de la lista ---
function obtenerTareasFiltradas() {
  let resultado = [...tareas];

  // Filtro por estado
  if (filtroActual === 'pendientes') {
    resultado = resultado.filter(t => !t.completada);
  } else if (filtroActual === 'completadas') {
    resultado = resultado.filter(t => t.completada);
  }

  // Búsqueda por texto y categoría
  if (terminoBusqueda.trim() !== '') {
    const query = terminoBusqueda.toLowerCase();
    resultado = resultado.filter(t =>
      t.texto.toLowerCase().includes(query) ||
      (t.categoria && t.categoria.toLowerCase().includes(query))
    );
  }

  return resultado;
}

function mostrarTareas() {
  const tareasFiltradas = obtenerTareasFiltradas();

  listaTareas.innerHTML = '';

  if (tareasFiltradas.length === 0) {
    listaTareas.appendChild(emptyState);
    return;
  }

  const fragment = document.createDocumentFragment();
  tareasFiltradas.forEach(t => {
    fragment.appendChild(crearElementoTarea(t));
  });

  listaTareas.appendChild(fragment);
}

// --- Crear nueva tarea ---
function agregarTarea(texto, categoria) {
  const nuevaTarea = {
    id: Date.now(),
    texto: texto,
    completada: false,
    categoria: categoria || '',
    fechaCreacion: new Date().toISOString()
  };

  tareas.push(nuevaTarea);
  guardarTareas();
  actualizarEstadisticas();
  mostrarTareas();
}

// --- Editar / Eliminar / Toggle completada ---
function obtenerTareaPorElemento(elemento) {
  const item = elemento.closest('.tarea');
  if (!item) return null;
  const id = Number(item.dataset.id);
  const tarea = tareas.find(t => t.id === id);
  return { tarea, item };
}

function alternarCompletada(elementoCheckbox) {
  const info = obtenerTareaPorElemento(elementoCheckbox);
  if (!info) return;
  const { tarea } = info;
  tarea.completada = elementoCheckbox.checked;
  guardarTareas();
  actualizarEstadisticas();
  mostrarTareas();
}

function iniciarEdicion(botonEditar) {
  const info = obtenerTareaPorElemento(botonEditar);
  if (!info) return;
  const { item } = info;

  const editor = item.querySelector('.editor');
  item.classList.add('editando');
  editor.focus();
  editor.select();
  botonEditar.textContent = 'Guardar';
}

function guardarEdicion(botonEditar) {
  const info = obtenerTareaPorElemento(botonEditar);
  if (!info) return;
  const { tarea, item } = info;

  const editor = item.querySelector('.editor');
  const nuevoTexto = editor.value.trim();
  if (!nuevoTexto) return;

  tarea.texto = nuevoTexto;
  guardarTareas();
  item.classList.remove('editando');
  botonEditar.textContent = 'Editar';
  mostrarTareas();
}

function eliminarTarea(botonEliminar) {
  const info = obtenerTareaPorElemento(botonEliminar);
  if (!info) return;
  const { tarea, item } = info;

  if (!confirm('¿Estás seguro de que quieres eliminar esta tarea?')) return;

  item.classList.add('removing');
  setTimeout(() => {
    tareas = tareas.filter(t => t.id !== tarea.id);
    guardarTareas();
    actualizarEstadisticas();
    mostrarTareas();
  }, 300);
}

// --- Limpiar completadas ---
function limpiarCompletadas() {
  if (!confirm('¿Eliminar todas las tareas completadas?')) return;
  tareas = tareas.filter(t => !t.completada);
  guardarTareas();
  actualizarEstadisticas();
  mostrarTareas();
}

// --- Exportar JSON / CSV ---
function descargarArchivo(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportarJSON() {
  const data = JSON.stringify(tareas, null, 2);
  descargarArchivo('tareas.json', data, 'application/json');
}

function exportarCSV() {
  if (tareas.length === 0) {
    alert('No hay tareas para exportar.');
    return;
  }

  const encabezados = ['id', 'texto', 'completada', 'categoria', 'fechaCreacion'];
  const filas = tareas.map(t => [
    t.id,
    `"${(t.texto || '').replace(/"/g, '""')}"`,
    t.completada,
    `"${(t.categoria || '').replace(/"/g, '""')}"`,
    t.fechaCreacion
  ].join(','));

  const csv = [encabezados.join(','), ...filas].join('\n');
  descargarArchivo('tareas.csv', csv, 'text/csv');
}

// --- Drag & Drop (reordenar) ---
function reordenarTareas(idOrigen, idDestino) {
  if (!idDestino || idOrigen === idDestino) return;

  const fromIndex = tareas.findIndex(t => t.id === idOrigen);
  const toIndex = tareas.findIndex(t => t.id === idDestino);
  if (fromIndex === -1 || toIndex === -1) return;

  const [movida] = tareas.splice(fromIndex, 1);
  tareas.splice(toIndex, 0, movida);

  guardarTareas();
  mostrarTareas();
}

// --- Event delegation: CLICK / INPUT / KEYDOWN / DRAG --- */

// Clicks (botones, checkbox)
document.addEventListener('click', (e) => {
  const target = e.target;

  // Botón tema
  if (target.id === 'btn-tema') {
    const nuevoTema = temaActual === 'claro' ? 'oscuro' : 'claro';
    aplicarTema(nuevoTema);
    return;
  }

  // Botón limpiar completadas
  if (target.id === 'btn-limpiar-completadas') {
    limpiarCompletadas();
    return;
  }

  // Botones filtros
  if (target.classList.contains('filtro-btn')) {
    filtroBtns.forEach(b => b.classList.remove('active'));
    target.classList.add('active');
    filtroActual = target.dataset.filtro;
    mostrarTareas();
    return;
  }

  // Exportar
  if (target.id === 'btn-exportar-json') {
    exportarJSON();
    return;
  }
  if (target.id === 'btn-exportar-csv') {
    exportarCSV();
    return;
  }

  // Checkbox completar
  if (target.classList.contains('checkbox')) {
    alternarCompletada(target);
    return;
  }

  // Botón editar
  if (target.classList.contains('btn-editar')) {
    const item = target.closest('.tarea');
    if (item && item.classList.contains('editando')) {
      guardarEdicion(target);
    } else {
      iniciarEdicion(target);
    }
    return;
  }

  // Botón eliminar
  if (target.classList.contains('btn-eliminar')) {
    eliminarTarea(target);
    return;
  }
});

// Submit del formulario (agregar tarea)
formAgregar.addEventListener('submit', (e) => {
  e.preventDefault();
  const texto = inputTarea.value.trim();
  const categoria = inputCategoria.value.trim();

  if (!texto) return;

  agregarTarea(texto, categoria);
  inputTarea.value = '';
  inputCategoria.value = '';
});

// Búsqueda en tiempo real
document.addEventListener('input', (e) => {
  if (e.target.id === 'input-busqueda') {
    terminoBusqueda = e.target.value;
    mostrarTareas();
  }
});

// Guardar edición con Enter / cancelar con Escape
document.addEventListener('keydown', (e) => {
  if (!e.target.classList.contains('editor')) return;

  const editor = e.target;
  const tareaElem = editor.closest('.tarea');
  const btnEditar = tareaElem?.querySelector('.btn-editar');

  if (!btnEditar) return;

  if (e.key === 'Enter') {
    e.preventDefault();
    guardarEdicion(btnEditar);
  } else if (e.key === 'Escape') {
    tareaElem.classList.remove('editando');
    editor.value = tareas.find(t => t.id === Number(tareaElem.dataset.id)).texto;
    btnEditar.textContent = 'Editar';
  }
});

// Drag & Drop delegados
listaTareas.addEventListener('dragstart', (e) => {
  const tareaElem = e.target.closest('.tarea');
  if (!tareaElem) return;
  tareaArrastradaId = Number(tareaElem.dataset.id);
  e.dataTransfer.effectAllowed = 'move';
});

listaTareas.addEventListener('dragover', (e) => {
  e.preventDefault();
  const tareaElem = e.target.closest('.tarea');
  if (!tareaElem) return;
  tareaElem.classList.add('drag-over');
  e.dataTransfer.dropEffect = 'move';
});

listaTareas.addEventListener('dragleave', (e) => {
  const tareaElem = e.target.closest('.tarea');
  if (!tareaElem) return;
  tareaElem.classList.remove('drag-over');
});

listaTareas.addEventListener('drop', (e) => {
  e.preventDefault();
  const tareaElem = e.target.closest('.tarea');
  if (!tareaElem) return;
  tareaElem.classList.remove('drag-over');

  const destinoId = Number(tareaElem.dataset.id);
  reordenarTareas(tareaArrastradaId, destinoId);
  tareaArrastradaId = null;
});

// --- Primera carga ---
actualizarEstadisticas();
mostrarTareas();
