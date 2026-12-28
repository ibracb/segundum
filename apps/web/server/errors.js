// Translates API error messages into Spanish. The UI must never show English text,
// even though the backend services answer in English.
//
// Every message is written for the end user: it says what is wrong and, whenever
// possible, how to fix it. Validation errors also report the form field they refer to
// (see errorField) so the forms can mark the right input.

/** Generic message for each HTTP status (used when no specific rule matches). */
const BY_STATUS = {
  400: 'Algún dato no es válido. Revísalo e inténtalo de nuevo.',
  401: 'Tu sesión ha caducado o no es válida. Inicia sesión de nuevo.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No se ha encontrado lo que buscas. Puede que ya no exista.',
  405: 'Esta operación no está disponible.',
  409: 'No se ha podido completar la acción porque el estado actual no lo permite. Actualiza la página e inténtalo de nuevo.',
  422: 'Algún dato no es válido. Revísalo e inténtalo de nuevo.',
  503: 'No se pudo conectar con el servidor de SegundUM. Inténtalo de nuevo en unos instantes.',
};
const SERVER_ERROR = 'Ha ocurrido un error en el servidor. Inténtalo de nuevo más tarde.';
const REFRESH = 'No se ha podido identificar el elemento. Actualiza la página e inténtalo de nuevo.';

const ENTITIES = {
  seller: 'al vendedor', purchaser: 'al comprador', product: 'el producto', sale: 'la venta',
  user: 'al usuario', rating: 'la valoración', category: 'la categoría',
};

/**
 * Ordered rules: the first one whose pattern matches wins.
 * [pattern, Spanish message, form field the error refers to (optional)]
 */
const RULES = [
  // ---- Authentication and permissions
  [/invalid (email or password|credentials)|could not authenticate/i, 'Correo o contraseña incorrectos.'],
  [/missing or invalid (access )?token/i, BY_STATUS[401]],
  [/access (is )?denied|not the author of the rating/i, BY_STATUS[403]],

  // ---- Registration and profile
  [/email .*already in use|email is already registered/i, 'Ya existe una cuenta con ese correo electrónico. Prueba a iniciar sesión.', 'email'],
  [/phone .*already in use/i, 'Ya existe una cuenta con ese teléfono.', 'phone'],
  [/email (cannot be (blank|null)|is required)/i, 'El correo electrónico es obligatorio.', 'email'],
  [/email is not valid/i, 'El correo electrónico no es válido. Debe tener el formato nombre@dominio.es.', 'email'],
  [/password must be at least 8|password is too short/i, 'La contraseña es demasiado corta: debe tener al menos 8 caracteres.', 'password'],
  [/password cannot be longer/i, 'La contraseña es demasiado larga: máximo 64 caracteres.', 'password'],
  [/password (cannot be (blank|null)|is required)/i, 'La contraseña es obligatoria.', 'password'],
  [/^surname (cannot be (blank|null))/i, 'Los apellidos son obligatorios.', 'surname'],
  [/^surname .*(letters|alphabetic)/i, 'Los apellidos solo pueden contener letras y espacios.', 'surname'],
  [/^name (cannot be (blank|null))/i, 'El nombre es obligatorio.', 'name'],
  [/^name .*(letters|alphabetic)/i, 'El nombre solo puede contener letras y espacios.', 'name'],
  [/phone number must be in e\.164/i, 'El teléfono debe empezar por «+» seguido del prefijo del país y el número, sin espacios. Por ejemplo: +34600000000.', 'phone'],
  [/phone number cannot be/i, 'El teléfono es obligatorio.', 'phone'],
  [/birthdate cannot be in the future/i, 'La fecha de nacimiento no puede ser posterior a hoy.', 'birthdate'],
  [/birthdate cannot be null/i, 'La fecha de nacimiento es obligatoria.', 'birthdate'],
  [/new .* cannot be the same as the current one/i, 'El nuevo valor es igual al actual. Introduce uno distinto.'],
  [/(user|seller|purchaser) with id .* is not active/i, 'La cuenta de este usuario está desactivada.'],

  // ---- Products
  [/pickup location description (cannot be|must)/i, 'La descripción del punto de recogida es obligatoria.', 'pickupDescription'],
  [/pickup location description cannot exceed/i, 'La descripción del punto de recogida es demasiado larga: máximo 500 caracteres.', 'pickupDescription'],
  [/title cannot be (blank|null)/i, 'El título es obligatorio.', 'title'],
  [/title (must not|cannot) exceed/i, 'El título es demasiado largo: máximo 200 caracteres.', 'title'],
  [/(product )?description cannot be (blank|null)/i, 'La descripción es obligatoria.', 'description'],
  [/(product )?description (must not|cannot) exceed/i, 'La descripción es demasiado larga: máximo 2000 caracteres.', 'description'],
  [/price cannot be negative/i, 'El precio no puede ser negativo.', 'price'],
  [/latitude/i, 'La latitud debe ser un número entre -90 y 90.', 'latitude'],
  [/longitude/i, 'La longitud debe ser un número entre -180 y 180.', 'longitude'],
  [/category id/i, 'Selecciona una categoría válida.', 'categoryId'],
  [/product is not for sale/i, 'Este producto ya no está a la venta.'],
  [/product must be in draft/i, 'Esta acción solo se puede hacer con un producto en borrador.'],
  [/product must be on sale/i, 'Esta acción solo se puede hacer con un producto en venta.'],
  [/product must be in reserved/i, 'Esta acción solo se puede hacer con un producto reservado.'],
  [/shipping is already/i, 'La opción de envío ya tiene ese valor.'],

  // ---- Sales
  [/already has an open proposal|sale already proposed|already been proposed|already exists/i, 'Ya has enviado una propuesta para este producto. Espera a que el vendedor responda.'],
  [/purchaser cannot be the seller|cannot be (his|her|their) own/i, 'No puedes comprar tu propio producto.'],
  [/sale is not owned by this (seller|purchaser)/i, 'No eres parte de esta venta, por lo que no puedes modificarla.'],
  [/sale must be in pending/i, 'Esta acción solo se puede hacer con una propuesta pendiente. Actualiza la página para ver su estado actual.'],
  [/sale must be in reserved/i, 'Esta acción solo se puede hacer con una venta reservada. Actualiza la página para ver su estado actual.'],
  [/invalid sale status/i, 'El estado de venta indicado no es válido.'],

  // ---- Ratings
  [/already rated this sale/i, 'Ya has valorado esta venta.'],
  [/only completed sales can be rated/i, 'Solo se pueden valorar las ventas que ya están completadas.'],
  [/not the (seller|purchaser) of the sale/i, 'Solo la otra parte de esta venta puede realizar esta valoración.'],
  [/score must be between/i, 'La puntuación debe estar entre 1 y 5 estrellas.'],

  // ---- Internal identifiers and data the user cannot influence
  [/\b(product|seller|purchaser|category|sale|user|rating) id\b|not a valid uuid|identifier .* must not be empty/i, REFRESH],
  [/category (path|name|description)|registration date|^(seller|purchaser) (name|surname|email)/i, SERVER_ERROR],

  // ---- Generic
  [/malformed or unreadable request/i, BY_STATUS[400]],
  [/validation failed/i, BY_STATUS[400]],
  [/method is not supported/i, BY_STATUS[405]],
  [/unexpected error|internal (server )?error/i, SERVER_ERROR],
  [/did not answer in time|cannot be reached/i, 'El servicio no responde. Inténtalo de nuevo en unos instantes.'],
];

/**
 * Returns a Spanish message for an API error.
 * @param {number} status    HTTP status code
 * @param {string} [message] original message sent by the backend (any language)
 */
export function translateError(status, message = '') {
  const text = String(message || '');
  for (const [pattern, spanish] of RULES) if (pattern.test(text)) return spanish;

  // "<Entity> with ID x not found", "Product not found: x", "The sale does not exist."
  const notFound = text.match(/\b(seller|purchaser|product|sale|user|rating|category)\b.*(not found|does not exist)|(not found).*\b(seller|purchaser|product|sale|user|rating|category)\b/i);
  if (notFound) {
    const entity = (notFound[1] || notFound[4] || '').toLowerCase();
    return `No se ha encontrado ${ENTITIES[entity] || 'el elemento solicitado'}. Puede que ya no exista.`;
  }
  // Text already in Spanish (e.g. produced by this server) is kept as is
  if (/[áéíóúñ¿¡]/i.test(text) && status < 500) return text;
  if (status >= 500) return SERVER_ERROR;
  return BY_STATUS[status] || 'No se ha podido completar la operación. Inténtalo de nuevo.';
}

/**
 * Returns the form field an error message refers to (e.g. "phone"), or null when
 * the error is not tied to a single input.
 */
export function errorField(message = '') {
  const text = String(message || '');
  for (const [pattern, , field] of RULES) if (field && pattern.test(text)) return field;
  return null;
}
