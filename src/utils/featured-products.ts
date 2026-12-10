import { getProductType } from '../data/financieras';
import type { Product } from '../types';

export const FEATURED_COUNT = 4;

/**
 * Pool de candidatos para el carrusel de la ficha: candidatos del día
 * (rotación diaria) ANTES del shuffle por visita. Chico pero con variedad
 * suficiente para que dos visitas seguidas muestren subconjuntos distintos.
 */
export const RECOMENDADOS_POOL = 12;

/** Cards que muestra la ficha en "También te puede interesar". */
export const RECOMENDADOS_COUNT = 6;

/**
 * Seed numérica por día (YYYYMMDD): la rotación es estable durante todo el día
 * y cambia al día siguiente — el usuario ve variedad sin confusión de "se me
 * movieron los productos a mitad de sesión".
 */
function daySeed(fecha: Date): number {
  return (
    fecha.getFullYear() * 10000 +
    (fecha.getMonth() + 1) * 100 +
    fecha.getDate()
  );
}

/**
 * Hash determinístico FNV-1a: mismo id + mismo día → mismo orden, y el seed
 * diario se mezcla por TODO el string (los ids de Firestore tienen 20 chars,
 * así que dos días distintos producen permutaciones prácticamente distintas).
 */
function hashProductId(id: string, seed: number): number {
  let h = (seed ^ 2166136261) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = (h ^ id.charCodeAt(i)) >>> 0;
    h = (h * 16777619) >>> 0;
  }
  return h;
}

/** Deduplica por id conservando la primera aparición. */
function deduplicar(products: Product[]): Product[] {
  const vistos = new Set<string>();
  return products.filter((p) => {
    const id = String(p.id);
    if (vistos.has(id)) return false;
    vistos.add(id);
    return true;
  });
}

/** Ordena el pool con la rotación diaria determinística (FNV-1a + seed del día). */
function ordenarPorDia(pool: Product[], fecha: Date): Product[] {
  const seed = daySeed(fecha);
  return [...pool].sort(
    (a, b) =>
      hashProductId(String(a.id), seed) - hashProductId(String(b.id), seed),
  );
}

/**
 * Selecciona los productos destacados de la página de inicio:
 * 1. Rotación diaria determinística sobre TODO el catálogo elegible — mismo
 *    día → la misma lista para todos (consistencia compartida), día nuevo →
 *    lista nueva.
 * 2. El pool es el catálogo completo (deduplicado por id): antes el ranking
 *    de vistas (4 ids fijos) congelaba la sección para siempre y la rotación
 *    solo corría como fallback sin datos de vistas.
 * 3. Nunca duplica y nunca devuelve más de `count` (ni más de los existentes).
 */
export function seleccionarDestacados(
  products: Product[],
  fecha: Date = new Date(),
  count: number = FEATURED_COUNT,
): Product[] {
  return ordenarPorDia(deduplicar(products), fecha).slice(0, count);
}

/**
 * Pool del home en modo manual: si el admin marcó productos con
 * `esDestacado`, solo ellos rotan por día (si hay más de `count` marcados,
 * rotan `count` por día) y, si marcados < `count`, se completan con productos
 * NO marcados (rotación diaria, sin duplicados y sin volver a incluir
 * marcados).
 *
 * Devuelve `null` cuando NINGÚN producto está marcado → el caller cae en el
 * comportamiento legacy (rotación sobre todo el catálogo).
 */
export function seleccionarDestacadosMarcados(
  products: Product[],
  fecha: Date = new Date(),
  count: number = FEATURED_COUNT,
): Product[] | null {
  const unicos = deduplicar(products);
  const marcados = unicos.filter((p) => p.esDestacado);
  if (marcados.length === 0) return null;

  const elegidos = ordenarPorDia(marcados, fecha).slice(0, count);
  if (elegidos.length < count) {
    const resto = ordenarPorDia(
      unicos.filter((p) => !p.esDestacado),
      fecha,
    );
    elegidos.push(...resto.slice(0, count - elegidos.length));
  }
  return elegidos;
}

/**
 * PRNG mulberry32: convierte la semilla en una secuencia reproducible.
 * (seed >>> 0 no sirve porque la sembra es una fracción de Math.random().)
 */
function mulberry32(seed: number): () => number {
  let a = Math.floor(seed * 4294967295) >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates con PRNG sembrado: misma semilla → mismo orden (estable
 * durante la visita y determinista en tests), semilla distinta → mezcla
 * distinta (cada recarga de la ficha muestra otra cara). No muta la entrada.
 */
export function mezclarPorVisita<T>(items: readonly T[], seed: number): T[] {
  const resultado = [...items];
  const rnd = mulberry32(seed);
  for (let i = resultado.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = resultado[i];
    resultado[i] = resultado[j];
    resultado[j] = tmp;
  }
  return resultado;
}

/** Modelos forzados en modo legacy: si el catálogo los tiene, mandan en la sección. */
const featureModels = [/\bredmi note 15 pro\s*(?:\+|plus\b)/i, /\biphone 17 pro max\b/i];

/**
 * Selecciona los productos de la página de inicio: apertura (hero), tarjetas
 * de "Equipos destacados" y foto de la sección de financiación.
 *
 * - Modo manual (≥1 producto con `esDestacado`): manda la selección del
 *   admin — el pool son solo los marcados (rotación diaria, completados con
 *   no marcados si faltan) y NO se aplican los regex hardcodeados.
 * - Modo legacy (0 marcados): idéntico al comportamiento anterior — rotación
 *   diaria sobre todo el catálogo + los dos modelos forzados por regex.
 */
export function seleccionarProductosHome(
  products: Product[],
  fecha: Date = new Date(),
) {
  const marcados = seleccionarDestacadosMarcados(products, fecha, FEATURED_COUNT);

  if (marcados) {
    const photos = marcados.filter((product) => product.imagen?.trim());
    const hero = photos.find((product) => /\bgalaxy s26 ultra\b/i.test(product.nombre))
      ?? photos[0];
    const rows = marcados.filter((product) => product !== hero);
    if (rows.length < 2 && hero) rows.push(hero);
    // La foto de financiación no es parte de "Equipos destacados": se calcula
    // sobre el catálogo completo para no perderla si el admin marca solo
    // equipos que no califican.
    const ranked = seleccionarDestacados(products, fecha, products.length);
    const photosTotal = ranked.filter((product) => product.imagen?.trim());
    const financeImage = photosTotal.find((product) => /\bpoco f8 pro\b/i.test(product.nombre))
      ?? photosTotal.find((product) => product !== hero
        && product.imagen?.trim()
        && getProductType(product.marca, product.nombre, product.categoria) === "android");

    return { hero: hero ?? photos[0], featured: rows, financeImage };
  }

  const ranked = seleccionarDestacados(products, fecha, products.length);
  const phones = ranked.filter((product) => /^(celulares?|tel[eé]fonos?|smartphones?)$/i.test(product.categoria?.trim() ?? ""));
  const pool = phones.length ? phones : ranked;
  const preferred = featureModels.map((model) => pool.find((product) => model.test(product.nombre)));
  const photos = pool.filter((product) => product.imagen?.trim());
  const hero = photos.find((product) => /\bgalaxy s26 ultra\b/i.test(product.nombre))
    ?? photos.find((product) => !preferred.includes(product));
  const remaining = pool.filter((product) => product !== hero && !preferred.includes(product));
  const featured = preferred.map((product) => product ?? remaining.shift());
  // Un catálogo chico conserva sus fichas visibles, aunque la apertura reutilice una foto.
  const rows = featured.filter((product): product is Product => Boolean(product));
  if (rows.length < 2 && hero) rows.push(hero);
  const financeImage = photos.find((product) => /\bpoco f8 pro\b/i.test(product.nombre))
    ?? remaining.find((product) => product.imagen?.trim()
      && getProductType(product.marca, product.nombre, product.categoria) === "android");

  return { hero: hero ?? photos[0], featured: rows, financeImage };
}
