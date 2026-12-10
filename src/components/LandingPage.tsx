import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useConfig } from "../hooks/useConfig";
import { useOpinions } from "../hooks/useOpinions";
import { useProducts } from "../hooks/useProducts";
import { useWhatsappNumber } from "../contexts/whatsapp-number-context";
import { getProductType } from "../data/financieras";
import { seleccionarDestacados } from "../utils/featured-products";
import { extractProductSpecs } from "../utils/specs-parser";
import { formatNumber } from "../utils/formatters";
import { buildWhatsAppUrl } from "../utils/whatsapp-messages";
import { getProductIdFromSearchParams } from "../utils/deep-link";
import type { Product } from "../types";
import { DEFAULT_FOOTER_ADDRESS, DEFAULT_MAPS_URL, DEFAULT_STORE_HOURS } from "./Footer";
import { BrandLogo } from "./BrandLogos";
import { HalloweenHeroDecor } from "./HalloweenDecor";
import HomeSeo from "./HomeSeo";
import ProductImage from "./common/ProductImage";
import { useProductPricing } from "./product-card/useProductPricing";
import SearchAutocomplete from "./SearchAutocomplete";
import ReviewsFeed from "./ReviewsFeed";
import "./landing-page.css";

const brands = ["Apple", "Samsung", "Xiaomi", "Motorola", "Tecno", "Infinix"];
const featureModels = [/\bredmi note 15 pro\s*(?:\+|plus\b)/i, /\biphone 17 pro max\b/i];

function selectHomeProducts(products: Product[]) {
  const ranked = seleccionarDestacados(products, undefined, products.length);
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

function FeaturedProduct({ product }: { product: Product }) {
  const { contado, showPromoPrice, priceRegularStr, pricePromoStr } = useProductPricing(product);
  const { camara, almacenamiento, ram, pantalla, bateria } = extractProductSpecs(product);
  const specs = [
    camara && `Cámara de ${formatNumber(camara)} MP`,
    almacenamiento && `${formatNumber(almacenamiento)} GB de almacenamiento`,
    ram && `${formatNumber(ram)} GB de RAM`,
    pantalla && `Pantalla de ${formatNumber(pantalla)} pulgadas`,
    bateria && `Batería de ${formatNumber(bateria)} mAh`,
  ].filter(Boolean).slice(0, 3);

  return (
    <article className="home-feature">
      <div className="home-photo home-feature-photo">
        <ProductImage src={product.imagen} alt={product.nombre} brand={product.marca} category={product.categoria} />
      </div>
      <div className="home-feature-copy">
        <h3>{product.nombre}</h3>
        {specs.length > 0 ? (
          <ul className="home-specs">
            {specs.map((spec) => <li key={spec}>{spec}</li>)}
          </ul>
        ) : product.descripcion && <p>{product.descripcion}</p>}
        {Number(contado) > 0 && (
          <p className="home-price">
            {showPromoPrice && <del aria-label={`Precio anterior: ${priceRegularStr} COP`}>{priceRegularStr}</del>}
            <strong>{showPromoPrice ? pricePromoStr : priceRegularStr} COP</strong>
          </p>
        )}
        <Link to={`/producto/${product.id}`} className="home-text-link home-product-link">
          Ver ficha de {product.nombre}
        </Link>
      </div>
    </article>
  );
}

export default function LandingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { products, isLoading, error } = useProducts();
  const { config } = useConfig();
  const { opinions } = useOpinions();
  const phoneNumber = useWhatsappNumber();
  const targetProductId = getProductIdFromSearchParams(searchParams);

  if (targetProductId) {
    return <Navigate to={`/producto/${targetProductId}`} replace />;
  }

  const { hero, featured, financeImage } = selectHomeProducts(products);
  const address = config.direccion?.trim() || DEFAULT_FOOTER_ADDRESS;
  const hours = config.horarios?.trim() || DEFAULT_STORE_HOURS;
  const mapsUrl = config.mapsUrl?.trim() || DEFAULT_MAPS_URL;
  const financingUrl = buildWhatsAppUrl(
    phoneNumber,
    "Hola GIO TECH, quiero consultar las opciones de financiación para un equipo."
  );

  return (
    <div className="landing-wrapper home-page">
      <HomeSeo name={config.nombre} address={address} hours={hours} telephone={config.telefono} />
      <section className="editorial-hero" aria-labelledby="home-title">
        <HalloweenHeroDecor />
        <div className="landing-container home-container home-hero-layout">
          <div className="home-hero-copy">
            <h1 id="home-title">Celulares y tecnología en Puerto Asís</h1>
            <p>Compra de contado o consulta crédito sujeto a aprobación.</p>
            <Link to="/catalogo" className="home-button">Ver catálogo</Link>
          </div>
          {(hero || isLoading) && (
            <div className="home-photo home-hero-photo">
              {hero && <ProductImage src={hero.imagen} alt={hero.nombre} brand={hero.marca} loading="eager" fetchPriority="high" />}
            </div>
          )}
        </div>
      </section>

      <section className="home-container home-featured" aria-labelledby="home-featured-title">
        <div className="home-featured-header">
          <h2 id="home-featured-title">Equipos destacados</h2>
          <div role="search" aria-label="Buscar en la tienda" className="home-search">
            <SearchAutocomplete
              onSearch={(query) => navigate(`/catalogo?buscar=${encodeURIComponent(query)}`)}
              onSelect={({ href }) => { if (href) navigate(href); }}
              placeholder="¿Qué equipo estás buscando hoy?"
              maxProducts={6}
              maxCategories={5}
              showRecent
              ariaLabel="Buscar productos, marcas, reparaciones"
            />
          </div>
          <p>Precios de contado de referencia (COP).</p>
        </div>
        {featured.map((product) => <FeaturedProduct key={product.id} product={product} />)}
        {featured.length === 0 && (
          <p className="home-featured-status" role="status">
            {isLoading ? "Cargando equipos destacados…"
              : error ? "No pudimos cargar los equipos destacados. Puedes consultar disponibilidad por WhatsApp."
              : "Por ahora no hay equipos destacados."}
          </p>
        )}
        <nav className="home-brands" aria-labelledby="home-brands-title">
          <h3 id="home-brands-title">Explora por marca</h3>
          <ul>
            {brands.map((brand) => (
              <li key={brand}>
                <Link to={`/catalogo?marca=${encodeURIComponent(brand)}`}>
                  <BrandLogo brand={brand} aria-hidden="true" />
                  {brand}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <div className="home-container home-local">
        <section className="home-trust" aria-labelledby="home-trust-title">
          <h2 id="home-trust-title">Compra con respaldo en Puerto Asís</h2>
          <div className="home-trust-layout">
            <div className="home-location">
              <h3>Más de 4 años en Puerto Asís</h3>
              <address>{address}</address>
              <p>{hours}</p>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="home-text-link">
                Cómo llegar
              </a>
            </div>
            <div className="home-reviews">
              <h3>Opiniones reales</h3>
              <ReviewsFeed reviews={opinions} />
              <a href="https://g.page/r/CUMXzI9Acx9nEAE/review" target="_blank" rel="noopener noreferrer" className="home-text-link">
                Califícanos en Google Maps
              </a>
            </div>
            <div className="home-guarantee">
              <h3>Garantía de la tienda</h3>
              <p>Tu compra cuenta con garantía por escrito. Hacemos envíos a todo Putumayo.</p>
              <div className="home-service-links">
                <Link to="/terminos" className="home-text-link">Ver términos y garantías</Link>
                <Link to="/servicio-tecnico" className="home-text-link">Consultar servicio técnico</Link>
              </div>
            </div>
          </div>
        </section>

        <section className={`home-financing${financeImage ? " home-financing-with-photo" : ""}`} aria-labelledby="home-financing-title">
          {financeImage && (
            <div className="home-photo home-financing-photo">
              <ProductImage src={financeImage.imagen} alt={financeImage.nombre} brand={financeImage.marca} />
            </div>
          )}
          <div className="home-financing-copy">
            <h2 id="home-financing-title">¿Quieres comprar tu celular a crédito?</h2>
            <p>Consulta opciones para la referencia que te interesa, incluso si estás iniciando tu vida crediticia. Crédito sujeto a aprobación.</p>
            <p>Para personas reportadas, solo referencias Android elegibles. Con cédula de extranjería o Permiso por Protección Temporal (PPT), consulta condiciones y validación de documentos con la financiera.</p>
            <a href={financingUrl} target="_blank" rel="noopener noreferrer" className="home-button">
              Consultar financiación por WhatsApp
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
