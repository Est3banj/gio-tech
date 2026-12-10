import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useProducts, reloadProducts } from "../hooks/useProducts";
import { useCart } from "../contexts/cart-context";
import { DEFAULT_WHATSAPP_NUMBER, useWhatsappNumber } from "../contexts/whatsapp-number-context";
import { recordProductView } from "../services/productStats.service";
import { getProductType } from "../data/financieras";
import { formatNumber } from "../utils/formatters";
import { buildWhatsAppUrl } from "../utils/whatsapp-messages";
import { extractProductSpecs } from "../utils/specs-parser";
import { mezclarPorVisita, seleccionarDestacados } from "../utils/featured-products";
import type { Product } from "../types";
import ProductCard from "./ProductCard";
import ProductImage from "./common/ProductImage";
import { ProductSkeleton } from "./common/StoreSkeleton";
import { useProductPricing } from "./product-card/useProductPricing";
import PriceDisplay from "./product-card/PriceDisplay";
import ProductPurchaseDialog, { type PurchaseEntry } from "./product-card/ProductPurchaseDialog";
import "./product-page.css";

export default function ProductPage({ productId: propProductId }: { productId?: string }) {
  const { productId: paramProductId } = useParams<{ productId?: string }>();
  const [searchParams] = useSearchParams();
  const { products, isLoading, error } = useProducts();
  const productId = (propProductId || paramProductId || searchParams.get("producto") || searchParams.get("id") || "").trim();
  const product = productId ? products.find((item) => String(item.id).trim() === productId) : undefined;

  useEffect(() => {
    if (product?.id) recordProductView(product.id);
  }, [product?.id]);

  return (
    <div className="product-page">
      <div className="product-container">
        <BackToCatalog />
        {product ? (
          <ProductDetail key={product.id} product={product} products={products} />
        ) : isLoading ? (
          <ProductSkeleton />
        ) : error || products.length === 0 ? (
          <div className="product-state" role="alert">
            <h1>No pudimos cargar el catálogo</h1>
            <p>{error ? "Revisa tu conexión e inténtalo de nuevo: el producto puede seguir disponible." : "El catálogo no respondió. Inténtalo de nuevo en unos segundos."}</p>
            <button type="button" className="product-button product-button-primary" onClick={reloadProducts}>Reintentar</button>
          </div>
        ) : (
          <div className="product-state">
            <h1>Producto no encontrado</h1>
            <p>El producto que buscas no existe o ha sido removido.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function BackToCatalog() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const from = state?.from;
  const origin = typeof from === "string" && /^\/(?:catalogo|tienda)(?:[?#]|$)/.test(from) ? from : null;

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (!origin || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigate(-1);
  }

  return (
    <nav aria-label="Navegación de producto">
      <Link to={origin ?? "/catalogo"} className="product-back-link" onClick={goBack}>
        <i className="bi bi-arrow-left" aria-hidden="true" /> Volver al catálogo
      </Link>
    </nav>
  );
}

function ProductDetail({ product, products }: { product: Product; products: Product[] }) {
  const pricing = useProductPricing(product);
  const { nombre, descripcion, tieneFinanciacion } = pricing;
  const phoneNumber = useWhatsappNumber() || DEFAULT_WHATSAPP_NUMBER;
  const { addToCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();
  const closingKey = useRef<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const hadPurchase = useRef(false);
  const [addedCount, setAddedCount] = useState(0);
  const session = (location.state as { productPurchase?: { id: string; entry: unknown } } | null)?.productPurchase;
  const entry: PurchaseEntry | null = session?.id === product.id && (session.entry === "buy" || session.entry === "credit")
    ? session.entry : null;

  const specs = extractProductSpecs(product);
  const capacity = [
    specs.almacenamiento && (specs.almacenamiento >= 1024
      ? `${formatNumber(specs.almacenamiento / 1024)} TB`
      : `${formatNumber(specs.almacenamiento)} GB`),
    specs.ram && `${formatNumber(specs.ram)} GB RAM`,
  ].filter(Boolean).join(" · ");
  const features = [
    { label: "Pantalla", value: specs.pantalla && `${formatNumber(specs.pantalla)} pulgadas` },
    { label: "Cámara", value: specs.camara && `${formatNumber(specs.camara)} MP` },
    { label: "Batería", value: specs.bateria && `${formatNumber(specs.bateria)} mAh` },
    { label: "Almacenamiento", value: specs.almacenamiento && `${formatNumber(specs.almacenamiento)} GB` },
    { label: "Memoria RAM", value: specs.ram && `${formatNumber(specs.ram)} GB` },
  ].filter(({ value }) => Boolean(value));
  const shippingUrl = buildWhatsAppUrl(phoneNumber, `Hola, quiero consultar la cobertura y el costo de envío de ${nombre}.`);

  useEffect(() => { closingKey.current = null; }, [location.key]);

  // restoreFocus de react-bootstrap puede perder el foco cuando el diálogo se
  // desmonta (dev con StrictMode): devolvemos el foco al botón que lo abrió,
  // igual que hace Header para su menú y su carrito.
  useEffect(() => {
    if (entry) {
      hadPurchase.current = true;
      return;
    }
    if (!hadPurchase.current) return;
    hadPurchase.current = false;
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener?.isConnected && (document.activeElement === document.body || document.activeElement === null)) {
      opener.focus({ preventScroll: true });
    }
  }, [entry]);

  function openPurchase(event: MouseEvent<HTMLButtonElement>, action: PurchaseEntry) {
    event.currentTarget.focus({ preventScroll: true });
    openerRef.current = event.currentTarget;
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, {
      state: { ...location.state, productPurchase: { id: product.id, entry: action } },
    });
  }

  function closePurchase() {
    if (!entry || closingKey.current === location.key) return;
    closingKey.current = location.key;
    navigate(-1);
  }

  return (
    <article aria-labelledby="product-title">
      <link rel="canonical" href={`https://giotechshop.online/producto/${encodeURIComponent(product.id)}`} />
      <div className="product-layout">
        <header className="product-identity">
          <h1 id="product-title">{nombre}</h1>
          {capacity && <p>{capacity}</p>}
        </header>
        <ProductGallery product={product} name={nombre} />
        <div className="product-commerce">
          <section className="product-buybox" aria-labelledby="product-options">
            <h2 id="product-options">Opciones de compra</h2>
            <div className="product-quote">
              <div>
                <h3>Contado · COP</h3>
                <PriceDisplay variant="catalog" der={pricing} />
                {pricing.priceRegularStr !== "—" && <p>Precio de referencia</p>}
              </div>
              <div>
                <h3>Crédito</h3>
                <strong>{tieneFinanciacion ? "Por consultar" : "No disponible"}</strong>
                {tieneFinanciacion && <p>Sujeto a aprobación</p>}
              </div>
            </div>
            <div className="product-actions">
              <button type="button" className="product-button product-button-primary" aria-haspopup="dialog" onClick={(event) => openPurchase(event, "buy")}>Comprar</button>
              {tieneFinanciacion && (
                <button type="button" className="product-button" aria-haspopup="dialog" onClick={(event) => openPurchase(event, "credit")}>Financiar</button>
              )}
            </div>
            <button type="button" className="product-text-button product-btn-addcart" onClick={() => {
              addToCart(product, "contado");
              setAddedCount((count) => count + 1);
            }}>
              Añadir al carrito
            </button>
            <p className="product-cart-confirmation" role="status">
              {addedCount > 0 && (addedCount === 1 ? "Añadido al carrito de cotización." : `${addedCount} unidades añadidas al carrito de cotización.`)}
            </p>
          </section>
          <section className="product-shipping" aria-labelledby="product-shipping">
            <h2 id="product-shipping">Envíos a todo el Putumayo</h2>
            <a href={shippingUrl} target="_blank" rel="noopener noreferrer">Consulta disponibilidad y costo por WhatsApp.</a>
            <Link to="/terminos#garantias">Garantía por escrito</Link>
          </section>
        </div>
      </div>
      {(features.length > 0 || descripcion) && (
        <section className="product-section" aria-labelledby="product-features">
          <h2 id="product-features">Características</h2>
          {features.length > 0 && (
            <dl className="product-features">
              {features.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          {descripcion && <p className="product-description">{descripcion}</p>}
        </section>
      )}
      <RecommendedProducts products={products} currentProduct={product} />
      {entry && (
        <ProductPurchaseDialog product={product} pricing={pricing} phoneNumber={phoneNumber} initialEntry={entry} onClose={closePurchase} />
      )}
    </article>
  );
}

function ProductGallery({ product, name }: { product: Product; name: string }) {
  const images = [...new Set([product.imagen, ...(Array.isArray(product.imagenes) ? product.imagenes : [])]
    .filter((image): image is string => typeof image === "string" && Boolean(image.trim())))];
  const [selected, setSelected] = useState("");
  const currentImage = images.includes(selected) ? selected : images[0];
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/producto/${encodeURIComponent(product.id)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name} | GIO TECH`, text: `Mira el ${name} en GIO TECH Putumayo:`, url });
        return;
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        return;
      }
    } catch { /* Si el portapapeles falla, muestra el enlace para copiarlo. */ }
    window.prompt("Copia este enlace:", url);
  }

  return (
    <figure className="product-gallery" aria-label="Galería de imágenes">
      <div className="product-image-frame store-skeleton-photo-frame">
        <ProductImage src={currentImage} alt={currentImage ? `${name} - Vista ${images.indexOf(currentImage) + 1}` : `Imagen de ${name} no disponible`} brand={product.marca} category={product.categoria} loading="eager" fetchPriority="high" />
      </div>
      {images.length > 1 && (
        <ul className="product-thumbnails" aria-label="Miniaturas">
          {images.map((image, index) => (
            <li key={image}>
              <button type="button" aria-label={`Ver imagen ${index + 1}`} aria-pressed={image === currentImage} onClick={() => setSelected(image)}>
                <ProductImage src={image} alt="" variant="thumb" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <figcaption>
        <span>{currentImage && `Imagen de referencia${product.marca ? ` · ${product.marca}` : ""}`}</span>
        <button type="button" className="product-text-button" onClick={share} aria-label="Compartir producto">Compartir</button>
        <span className="visually-hidden" role="status">{copied && "Enlace copiado"}</span>
      </figcaption>
    </figure>
  );
}

function RecommendedProducts({ products, currentProduct }: { products: Product[]; currentProduct: Product }) {
  const [seed] = useState(() => Math.random());
  const recommendations = useMemo(() => {
    const category = currentProduct.categoria?.trim().toLowerCase();
    const brand = currentProduct.marca?.trim().toLowerCase();
    const type = getProductType(currentProduct.marca, currentProduct.nombre, currentProduct.categoria);
    const candidates = products.filter(({ id }) => id !== currentProduct.id);
    const pool = seleccionarDestacados(candidates, undefined, candidates.length);
    return mezclarPorVisita(pool, seed)
      .map((product) => {
        const sameCategory = Boolean(category && product.categoria?.trim().toLowerCase() === category);
        const sameType = getProductType(product.marca, product.nombre, product.categoria) === type;
        const sameBrand = Boolean(brand && product.marca?.trim().toLowerCase() === brand);
        return { product, score: Number(sameCategory) * 4 + Number(sameType) * 2 + Number(sameBrand) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ product }) => product);
  }, [products, currentProduct, seed]);

  if (!recommendations.length) return null;
  return (
    <section className="product-section product-recommendations" aria-labelledby="recommended-title">
      <h2 id="recommended-title">También te puede interesar</h2>
      <ul>
        {recommendations.map((product) => <li key={product.id}><ProductCard producto={product} variant="catalog" /></li>)}
      </ul>
      <p>Precios de referencia · Confirma antes de comprar.</p>
    </section>
  );
}
