/* =============================================================================
   GENERADOR DE CARNETS DE FÚTBOL
   Todo el procesamiento ocurre en el navegador. No se usa servidor ni red.
   ============================================================================= */

/* -----------------------------------------------------------------------
   1. CONFIGURACIÓN DE POSICIONES SOBRE LA PLANTILLA
   -----------------------------------------------------------------------
   Estas posiciones están definidas como FRACCIONES del ancho/alto de
   plantilla.jpeg (valores entre 0 y 1), para que funcionen sin importar
   el tamaño real en píxeles de la imagen.

   Estos valores fueron MEDIDOS directamente sobre la plantilla real
   del carnet LINAFA (1536x1024): recuadro ovalado de foto a la
   izquierda, y las etiquetas NOMBRE / CÉDULA / FECHA DE NACIMIENTO /
   CATEGORÍA / EQUIPO con su línea debajo a la derecha. Si en algún
   momento cambias de plantilla, ajusta estas fracciones para que
   coincidan con el nuevo diseño.
   ------------------------------------------------------------------- */
const CONFIG = {
  rutaPlantilla: "plantilla.jpeg", // nombre exacto requerido

  // Espacio reservado para la fotografía del jugador: el óvalo celeste
  // que aparece como marcador de posición dentro del recuadro blanco
  foto: {
    x: 0.0371,
    y: 0.2393,
    width: 0.2546,
    height: 0.4785
  },

  // Color y fuente del texto dibujado sobre la plantilla
  // (azul navy, igual al usado en las etiquetas NOMBRE/CÉDULA/etc.)
  textoColor: "#0b2a5b",
  textoFuente: "Oswald, sans-serif",

  // Cada campo: posición del INICIO del texto (esquina superior izquierda),
  // apoyado justo encima de su línea correspondiente en la plantilla,
  // y tamaño de fuente, todo como fracción del alto/ancho de la plantilla.
  campos: {
    nombre:    { x: 0.404, y: 0.254, fontSizeFrac: 0.030 },
    cedula:    { x: 0.404, y: 0.395, fontSizeFrac: 0.030 },
    fecha:     { x: 0.404, y: 0.543, fontSizeFrac: 0.030 },
    categoria: { x: 0.404, y: 0.678, fontSizeFrac: 0.030 },
    equipo:    { x: 0.404, y: 0.787, fontSizeFrac: 0.030 }
  }
};

/* -----------------------------------------------------------------------
   2. REFERENCIAS AL DOM
   ------------------------------------------------------------------- */
const canvas = document.getElementById("carnetCanvas");
const ctx = canvas.getContext("2d");
const errorMensaje = document.getElementById("errorMensaje");

const fotoInput = document.getElementById("fotoInput");
const nombreInput = document.getElementById("nombreInput");
const cedulaInput = document.getElementById("cedulaInput");
const fechaInput = document.getElementById("fechaInput");
const categoriaInput = document.getElementById("categoriaInput");
const equipoInput = document.getElementById("equipoInput");

const btnGenerar = document.getElementById("btnGenerar");
const btnDescargar = document.getElementById("btnDescargar");
const btnImprimir = document.getElementById("btnImprimir");

/* -----------------------------------------------------------------------
   3. ESTADO EN MEMORIA
   ------------------------------------------------------------------- */
let imagenPlantilla = null; // objeto Image() de plantilla.jpeg, ya cargado
let imagenFoto = null;      // objeto Image() de la foto del jugador (si se eligió)
let plantillaLista = false; // true solo si la plantilla cargó sin errores

/* -----------------------------------------------------------------------
   4. CARGA DE LA PLANTILLA
   ------------------------------------------------------------------- */
function cargarPlantilla() {
  const img = new Image();

  img.onload = function () {
    imagenPlantilla = img;
    plantillaLista = true;

    // El canvas debe tener exactamente las mismas proporciones que la plantilla
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    ocultarError();
    dibujarCarnet();
  };

  img.onerror = function () {
    plantillaLista = false;
    mostrarError(
      "No se pudo cargar plantilla.jpeg. Verifique que la imagen esté en la misma carpeta que index.html."
    );
    // También se deja constancia clara en la consola del navegador
    console.error(
      "[generador-carnets] Error al cargar la plantilla en la ruta: " + CONFIG.rutaPlantilla
    );
  };

  img.src = CONFIG.rutaPlantilla;
}

function mostrarError(mensaje) {
  errorMensaje.textContent = mensaje;
  errorMensaje.hidden = false;
  canvas.style.display = "none";
}

function ocultarError() {
  errorMensaje.hidden = true;
  canvas.style.display = "block";
}

/* -----------------------------------------------------------------------
   5. MANEJO DE LA FOTOGRAFÍA DEL JUGADOR
   ------------------------------------------------------------------- */
fotoInput.addEventListener("change", function (evento) {
  const archivo = evento.target.files && evento.target.files[0];
  if (!archivo) return;

  const lector = new FileReader();

  lector.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      imagenFoto = img;
      dibujarCarnet();
    };
    img.onerror = function () {
      console.error("[generador-carnets] No se pudo leer la imagen seleccionada.");
    };
    img.src = e.target.result;
  };

  lector.onerror = function () {
    console.error("[generador-carnets] Error al leer el archivo de la fotografía.");
  };

  lector.readAsDataURL(archivo);
});

/* -----------------------------------------------------------------------
   6. DIBUJO DEL CARNET EN EL CANVAS
   Orden de dibujo requerido:
   1) plantilla  2) foto  3) nombre  4) cédula  5) fecha  6) categoría  7) equipo
   ------------------------------------------------------------------- */
function dibujarCarnet() {
  if (!plantillaLista) return;

  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // 1) Plantilla de fondo (nunca se modifica ni se redibuja su diseño)
  ctx.drawImage(imagenPlantilla, 0, 0, W, H);

  // 2) Fotografía del jugador, recortada dentro de su espacio sin deformarse
  if (imagenFoto) {
    dibujarFotoAjustada(
      imagenFoto,
      CONFIG.foto.x * W,
      CONFIG.foto.y * H,
      CONFIG.foto.width * W,
      CONFIG.foto.height * H
    );
  }

  // 3-7) Datos del jugador
  dibujarCampo(nombreInput.value.trim().toUpperCase(), CONFIG.campos.nombre, W, H);
  dibujarCampo(cedulaInput.value.trim(), CONFIG.campos.cedula, W, H);
  dibujarCampo(formatearFecha(fechaInput.value), CONFIG.campos.fecha, W, H);
  dibujarCampo(categoriaInput.value.trim().toUpperCase(), CONFIG.campos.categoria, W, H);
  dibujarCampo(equipoInput.value.trim(), CONFIG.campos.equipo, W, H);
}

/*
 * Dibuja una imagen dentro de un rectángulo (destX, destY, destW, destH)
 * usando un comportamiento tipo "cover": conserva la proporción original
 * de la foto, la recorta para llenar el espacio y nunca la deforma.
 */
function dibujarFotoAjustada(img, destX, destY, destW, destH) {
  const proporcionDestino = destW / destH;
  const proporcionOrigen = img.naturalWidth / img.naturalHeight;

  let sx, sy, sWidth, sHeight;

  if (proporcionOrigen > proporcionDestino) {
    // La foto original es más ancha de lo necesario: recortar los lados
    sHeight = img.naturalHeight;
    sWidth = sHeight * proporcionDestino;
    sx = (img.naturalWidth - sWidth) / 2;
    sy = 0;
  } else {
    // La foto original es más alta de lo necesario: recortar arriba/abajo
    sWidth = img.naturalWidth;
    sHeight = sWidth / proporcionDestino;
    sx = 0;
    sy = (img.naturalHeight - sHeight) / 2;
  }

  ctx.save();
  // Recorte en forma de óvalo, igual al marcador de posición de la plantilla
  ctx.beginPath();
  ctx.ellipse(
    destX + destW / 2,
    destY + destH / 2,
    destW / 2,
    destH / 2,
    0,
    0,
    Math.PI * 2
  );
  ctx.clip();
  ctx.drawImage(img, sx, sy, sWidth, sHeight, destX, destY, destW, destH);
  ctx.restore();
}

/*
 * Dibuja un campo de texto (ya formateado) en la posición configurada.
 */
function dibujarCampo(texto, campoConfig, W, H) {
  if (!texto) return;

  const fontSize = Math.round(campoConfig.fontSizeFrac * H);
  ctx.font = `600 ${fontSize}px ${CONFIG.textoFuente}`;
  ctx.fillStyle = CONFIG.textoColor;
  ctx.textBaseline = "top";
  ctx.fillText(texto, campoConfig.x * W, campoConfig.y * H);
}

/*
 * Convierte una fecha en formato YYYY-MM-DD (valor nativo de <input type="date">)
 * al formato solicitado DD/MM/AAAA.
 */
function formatearFecha(valorISO) {
  if (!valorISO) return "";
  const partes = valorISO.split("-");
  if (partes.length !== 3) return valorISO;
  const [anio, mes, dia] = partes;
  return `${dia}/${mes}/${anio}`;
}

/* -----------------------------------------------------------------------
   7. EVENTOS DE ACTUALIZACIÓN EN VIVO
   La vista previa (el propio canvas) se redibuja ante cualquier cambio.
   ------------------------------------------------------------------- */
[nombreInput, cedulaInput, fechaInput, categoriaInput, equipoInput].forEach((input) => {
  input.addEventListener("input", dibujarCarnet);
  input.addEventListener("change", dibujarCarnet);
});

/* -----------------------------------------------------------------------
   8. BOTÓN: GENERAR CARNET
   ------------------------------------------------------------------- */
btnGenerar.addEventListener("click", function () {
  if (!plantillaLista) {
    mostrarError(
      "No se pudo cargar plantilla.jpeg. Verifique que la imagen esté en la misma carpeta que index.html."
    );
    return;
  }
  dibujarCarnet();
});

/* -----------------------------------------------------------------------
   9. BOTÓN: DESCARGAR CARNET (PNG)
   ------------------------------------------------------------------- */
btnDescargar.addEventListener("click", function () {
  if (!plantillaLista) {
    alert("No se puede descargar: la plantilla no se cargó correctamente.");
    return;
  }

  dibujarCarnet(); // asegura que la descarga refleje los datos actuales

  canvas.toBlob(function (blob) {
    if (!blob) {
      console.error("[generador-carnets] No se pudo generar el archivo PNG.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "carnet-futbol.png";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }, "image/png", 1.0);
});

/* -----------------------------------------------------------------------
   10. BOTÓN: IMPRIMIR CARNET
   Se imprime únicamente el carnet (el CSS de impresión oculta el resto
   de la página; ver la regla @media print en style.css).
   ------------------------------------------------------------------- */
btnImprimir.addEventListener("click", function () {
  if (!plantillaLista) {
    alert("No se puede imprimir: la plantilla no se cargó correctamente.");
    return;
  }
  dibujarCarnet();
  window.print();
});

/* -----------------------------------------------------------------------
   11. INICIO: cargar la plantilla en cuanto la página abre
   ------------------------------------------------------------------- */
cargarPlantilla();
