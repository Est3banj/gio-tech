import { useLayoutEffect, useMemo, useRef, type MouseEvent } from "react";
import { Navigate, useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import Fuse from "fuse.js";
import { reloadProducts, useProducts } from "../hooks/useProducts";
import { formatNumber, normalizeText } from "../utils/formatters";
import { getProductIdFromSearchParams } from "../utils/deep-link";
import { getProductCashPricing } from "../utils/promo";
import ProductCard from "./ProductCard";
import type { Product } from "../types";
import "./catalogo.css";

const rangosPrecio = [
  { value: "", label: "Precio" },
  { value: "0-500000", label: "Hasta $500.000" },
  { value: "500000-1000000", label: "$500.000 - $1.000.000" },
  { value: "1000000-2000000", label: "$1.000.000 - $2.000.000" },
  { value: "2000000-4000000", label: "$2.000.000 - $4.000.000" },
  { value: "4000000-999999999", label: "Más de $4.000.000" },
];

const ordenes = [
  { value: "default", label: "Destacados" },
  { value: "price_asc", label: "Menor precio" },
  { value: "price_desc", label: "Mayor precio" },
  { value: "name_asc", label: "Nombre: A - Z" },
  { value: "name_desc", label: "Nombre: Z - A" },
];

const KNOWN_BRAND_MAP = new Map(Object.entries({
  apple: { canonical: "Apple", aliases: ["apple", "iphone", "ipad", "macbook", "airpods"] },
  samsung: { canonical: "Samsung", aliases: ["samsung", "galaxy"] },
  xiaomi: { canonical: "Xiaomi", aliases: ["xiaomi", "redmi", "poco", "mi"] },
  redmi: { canonical: "Redmi", aliases: ["redmi"] },
  poco: { canonical: "Poco", aliases: ["poco"] },
  motorola: { canonical: "Motorola", aliases: ["motorola", "moto"] },
  tecno: { canonical: "Tecno", aliases: ["tecno", "spark", "camon", "pova"] },
  infinix: { canonical: "Infinix", aliases: ["infinix", "hot", "note"] },
  honor: { canonical: "Honor", aliases: ["honor"] },
  huawei: { canonical: "Huawei", aliases: ["huawei"] },
  realme: { canonical: "Realme", aliases: ["realme"] },
  oppo: { canonical: "Oppo", aliases: ["oppo"] },
  vivo: { canonical: "Vivo", aliases: ["vivo"] },
  zte: { canonical: "ZTE", aliases: ["zte", "blade"] },
  google: { canonical: "Google", aliases: ["google", "pixel"] },
}));

const containsBrand = (text: string, brand: string) => ` ${text.replace(/\s+/g, " ")} `.includes(` ${brand} `);

export function getProductBrand(product: Product): string {
  const brand = product.marca?.trim();
  if (brand) {
    return KNOWN_BRAND_MAP.get(brand.toLowerCase())?.canonical ?? `${brand.charAt(0).toUpperCase()}${brand.slice(1)}`;
  }

  const name = normalizeText(product.nombre);
  for (const { canonical, aliases } of KNOWN_BRAND_MAP.values()) {
    if (aliases.some((alias) => containsBrand(name, alias))) return canonical;
  }
  return "";
}

function matchesBrand(product: Product, brand: string) {
  if (!brand) return true;
  const name = normalizeText(product.nombre);
  return normalizeText(getProductBrand(product)) === brand
    || normalizeText(product.marca ?? "") === brand
    || containsBrand(name, brand)
    || containsBrand(normalizeText(product.descripcion ?? ""), brand)
    || Boolean(KNOWN_BRAND_MAP.get(brand)?.aliases.some((alias) => name === alias || name.startsWith(`${alias} `)));
}

type CatalogParam = "buscar" | "marca" | "precio" | "orden";

// Solo se guarda la entrada que abrió la ficha; el resto usa la restauración nativa.
let detailOrigin: { key: string; top: number } | undefined;

export default function Catalogo() {
  const { products, isLoading, error } = useProducts();
  const { key } = useLocation();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const busqueda = searchParams.get("buscar") ?? "";
  const filtroMarca = searchParams.get("marca")?.trim() ?? "";
  const rawRange = searchParams.get("precio") ?? "";
  const [min, max] = rawRange.split("-").map(Number);
  const filtroPrecio = /^\d+-\d+$/.test(rawRange) && Number.isFinite(max) && min <= max ? rawRange : "";
  const rawOrder = searchParams.get("orden");
  const orden = ordenes.find(({ value }) => value === rawOrder)?.value ?? "default";
  const hasActiveFilters = Boolean(busqueda || filtroMarca || filtroPrecio || orden !== "default");

  useLayoutEffect(() => {
    if (navigationType !== "POP" || detailOrigin?.key !== key || isLoading || (error && !products.length)) return;
    window.scrollTo(0, detailOrigin.top);
    detailOrigin = undefined;
  }, [key, navigationType, isLoading, error, products.length]);

  const marcas = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      const brand = getProductBrand(product);
      if (brand) counts.set(brand, (counts.get(brand) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b, "es", { sensitivity: "base" }));
  }, [products]);

  const brandKey = normalizeText(filtroMarca);
  const selectedBrand = marcas.find(([brand]) => normalizeText(brand) === brandKey)?.[0] ?? filtroMarca;
  const fuse = useMemo(() => new Fuse(products, {
    keys: [
      { name: "nombre", weight: 0.4 },
      { name: "marca", weight: 0.3 },
      { name: "categoria", weight: 0.2 },
      { name: "descripcion", weight: 0.1 },
    ],
    threshold: 0.4,
    ignoreLocation: true,
    minMatchCharLength: 1,
  }), [products]);

  const results = useMemo(() => {
    const term = busqueda.trim();
    const matches = term ? fuse.search(term).map(({ item }) => item) : products;
    const now = Date.now();
    const items = matches.filter((product) => matchesBrand(product, brandKey)).map((product) => {
      const { regular, promo } = getProductCashPricing(product, now);
      return { product, price: promo ?? regular };
    }).filter(({ price }) => !filtroPrecio || (price !== null && price >= min && price <= max));

    if (orden === "price_asc" || orden === "price_desc") {
      items.sort((a, b) => {
        if (a.price === null) return b.price === null ? 0 : 1;
        if (b.price === null) return -1;
        return orden === "price_asc" ? a.price - b.price : b.price - a.price;
      });
    } else if (orden === "name_asc" || orden === "name_desc") {
      const direction = orden === "name_asc" ? 1 : -1;
      items.sort((a, b) => direction * (a.product.nombre || "").localeCompare(b.product.nombre || ""));
    }
    return items;
  }, [brandKey, busqueda, filtroPrecio, fuse, max, min, orden, products]);

  function changeFilters(changes: Partial<Record<CatalogParam, string>>) {
    setSearchParams((current) => {
      // Conserva parámetros ajenos al catálogo, por ejemplo el asesor.
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (!value || (key === "orden" && value === "default")) next.delete(key);
        else next.set(key, value);
      }
      return next;
    }, { replace: true });
  }

  const resetFilters = () => {
    changeFilters({ buscar: "", marca: "", precio: "", orden: "" });
    searchInput.current?.focus({ preventScroll: true });
  };

  function rememberDetailOrigin(event: MouseEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest(".catalog-card-link")) {
      detailOrigin = { key, top: window.scrollY };
    }
  }

  const targetProductId = getProductIdFromSearchParams(searchParams);
  if (targetProductId) return <Navigate to={`/producto/${targetProductId}`} replace />;

  return (
    <section className="catalog-page" aria-labelledby="catalog-title">
      <link rel="canonical" href="https://giotechshop.online/catalogo" />
      <div className="catalog-container">
        <div className="catalog-heading">
          <h1 id="catalog-title">Catálogo de dispositivos</h1>
          <div className="catalog-search" role="search" aria-label="Buscar en catálogo">
            <i className="bi bi-search" aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              enterKeyHint="search"
              placeholder="Buscar por nombre o descripción..."
              aria-label="Buscar dispositivos"
              value={busqueda}
              onChange={(event) => changeFilters({ buscar: event.target.value })}
            />
            {busqueda && (
              <button
                className="catalog-clear-search"
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  changeFilters({ buscar: "" });
                  searchInput.current?.focus();
                }}
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="catalog-refine" role="group" aria-label="Filtros del catálogo">
          <div className="catalog-selects">
            <select aria-label="Filtrar por marca" value={selectedBrand} onChange={(e) => changeFilters({ marca: e.target.value })}>
              <option value="">Marca</option>
              {selectedBrand && !marcas.some(([brand]) => brand === selectedBrand) && (
                <option value={selectedBrand}>{selectedBrand}</option>
              )}
              {marcas.map(([brand, count]) => <option key={brand} value={brand}>{brand} ({count})</option>)}
            </select>
            <select aria-label="Filtrar por rango de precio" value={filtroPrecio} onChange={(e) => changeFilters({ precio: e.target.value })}>
              {rangosPrecio.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              {filtroPrecio && !rangosPrecio.some(({ value }) => value === filtroPrecio) && (
                <option value={filtroPrecio}>${formatNumber(min)} - ${formatNumber(max)}</option>
              )}
            </select>
            <div className="catalog-order">
              {orden === "default" && <span aria-hidden="true" className="catalog-order-mobile">Ordenar</span>}
              <select aria-label="Ordenar productos" value={orden} onChange={(e) => changeFilters({ orden: e.target.value })}>
                {ordenes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          </div>
          {hasActiveFilters && (
            <button type="button" className="catalog-text-button" onClick={resetFilters}>Limpiar filtros</button>
          )}
        </div>

        <div className="catalog-results" aria-busy={isLoading}>
          <p className="catalog-count" role="status">
            {!isLoading && (!error || products.length > 0) && `${results.length} ${results.length === 1 ? "equipo" : "equipos"}`}
          </p>
          {!isLoading && results.length > 0 && (
            <p className="catalog-price-note">Precios de contado de referencia (COP).</p>
          )}
          <div className="catalog-items">
            {error && (
              <div className="catalog-state" role="alert">
                <h2>{products.length ? "No pudimos actualizar el catálogo" : "No pudimos cargar el catálogo"}</h2>
                <p>{products.length ? "Estos son los últimos equipos que pudimos cargar." : "Revisa tu conexión e inténtalo de nuevo."}</p>
                <button type="button" className="catalog-text-button" onClick={reloadProducts}>Reintentar</button>
              </div>
            )}
            {isLoading ? (
              <p className="catalog-state" role="status">Cargando catálogo de tecnología…</p>
            ) : results.length > 0 ? (
              <ul className="catalog-grid" aria-label="Equipos del catálogo" onClickCapture={rememberDetailOrigin}>
                {results.map(({ product }) => (
                  <li key={product.id}><ProductCard producto={product} variant="catalog" /></li>
                ))}
              </ul>
            ) : (!error || products.length > 0) && (
              <div className="catalog-state">
                <h2>{hasActiveFilters ? "No se encontraron productos" : "Aún no hay equipos en el catálogo"}</h2>
                {hasActiveFilters && (
                  <>
                    <p>Prueba con otro término o cambia los filtros de búsqueda.</p>
                    <button type="button" className="catalog-text-button" onClick={resetFilters}>Ver todos los productos</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
