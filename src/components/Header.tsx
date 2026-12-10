// src/components/Header.tsx
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Modal from "react-bootstrap/Modal";
import { useConfig, useThemeMode } from "../hooks";
import { useCart } from "../contexts/cart-context";
import { toDisplayUrl } from "./common/image-blank-detection";
import { HalloweenHeaderDecor } from "./HalloweenDecor";
import CartDrawer, { CART_DRAWER_ID } from "./CartDrawer";

export const DEFAULT_HEADER_ADDRESS = "Cra. 32 #13 36, Puerto Asís, Putumayo";
const MOBILE_MENU_ID = "store-mobile-menu";
const DESKTOP_MEDIA = "(min-width: 992px)";
const navLinks = [
  { to: "/", label: "Inicio" },
  { to: "/catalogo", label: "Catálogo" },
  { to: "/servicio-tecnico", label: "Servicio técnico" },
];

export default function Header({ cartEnabled = false }: { cartEnabled?: boolean }) {
  const { config } = useConfig();
  const { isDarkMode, toggleTheme } = useThemeMode();
  const { cartCount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();
  const menuToggle = useRef<HTMLButtonElement>(null);
  const desktopCart = useRef<HTMLButtonElement>(null);
  const closingKey = useRef<string | null>(null);
  const isMobileMenuOpen = location.state?.headerOverlay === "menu";
  const isCartOpen = cartEnabled && location.state?.headerOverlay === "cart";

  // El diálogo usa una entrada de historial en la misma URL. Así Atrás
  // cierra el diálogo primero sin tocar la búsqueda ni los filtros.
  const openOverlay = (headerOverlay: "menu" | "cart") => {
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, {
      state: { ...location.state, headerOverlay },
      replace: isMobileMenuOpen,
    });
  };

  const closeOverlay = useCallback(() => {
    if (closingKey.current === location.key) return;
    closingKey.current = location.key;
    navigate(-1);
  }, [location.key, navigate]);

  useEffect(() => {
    closingKey.current = null;
  }, [location.key]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const media = window.matchMedia(DESKTOP_MEDIA);
    const closeOnDesktop = () => {
      if (media.matches) closeOverlay();
    };
    closeOnDesktop();
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, [isMobileMenuOpen, closeOverlay]);

  const closeCurrentPageMenu = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (location.pathname === event.currentTarget.pathname && !location.search && !location.hash) {
      event.preventDefault();
      closeOverlay();
    }
  };

  const restoreCartFocus = () => {
    if (isMobileMenuOpen) return;
    const trigger = window.matchMedia(DESKTOP_MEDIA).matches ? desktopCart : menuToggle;
    trigger.current?.focus({ preventScroll: true });
  };

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isHeroPage = location.pathname === "/" || location.pathname === "/servicio-tecnico";
  const isSolid = scrolled || !isHeroPage;

  const address = config?.direccion?.trim() || DEFAULT_HEADER_ADDRESS;

  const isThemeActive = Boolean(config?.theme?.enabled);
  const themeVars = config?.theme?.vars || {};
  const currentThemeName = (themeVars['--theme-name'] || (config?.theme as { name?: string })?.name || '').toLowerCase();
  const isValentine = isThemeActive && currentThemeName === 'valentine';
  const isChristmas = isThemeActive && currentThemeName === 'christmas';
  const isHalloween = isThemeActive && currentThemeName === 'halloween';
  const isBlackFriday = isThemeActive && currentThemeName === 'blackfriday';
  const cartLabel = `Carrito (${cartCount} ${cartCount === 1 ? "producto" : "productos"})`;
  const cartButtonContent = (
    <>
      <i className="bi bi-cart3" aria-hidden="true" />
      <span>Carrito</span>
      <span className="header-cart-count">{cartCount}</span>
    </>
  );

  const renderTrustContent = () => (
    <>
      {isValentine && (
        <>
          <span className="trust-item trust-item-seasonal">
            <span className="seasonal-ticker-pill">
              <i className="bi bi-heart-fill me-1" aria-hidden="true" />
              Amor y Amistad
            </span>
            <strong>Mes de Amor y Amistad</strong>: Celulares a cuotas sin inicial
          </span>
          <span className="trust-divider" aria-hidden="true">•</span>
        </>
      )}
      {isChristmas && (
        <>
          <span className="trust-item trust-item-seasonal">
            <span className="seasonal-ticker-pill seasonal-ticker-pill-christmas">
              <i className="bi bi-tree-fill me-1" aria-hidden="true" />
              Navidad GIO
            </span>
            <strong>Temporada Navideña</strong>: Estrena hoy con las mejores cuotas
          </span>
          <span className="trust-divider" aria-hidden="true">•</span>
        </>
      )}
      {isHalloween && (
        <>
          <span className="trust-item trust-item-seasonal">
            <span className="seasonal-ticker-pill seasonal-ticker-pill-halloween">
              <i className="bi bi-moon-stars-fill me-1" aria-hidden="true" />
              Halloween Tech
            </span>
            <strong>Especial Halloween</strong>: Ofertas de miedo en tecnología
          </span>
          <span className="trust-divider" aria-hidden="true">•</span>
        </>
      )}
      {isBlackFriday && (
        <>
          <span className="trust-item trust-item-seasonal">
            <span className="seasonal-ticker-pill seasonal-ticker-pill-blackfriday">
              <i className="bi bi-tag-fill me-1" aria-hidden="true" />
              Black Friday GIO
            </span>
            <strong>Black Friday</strong>: Precios insuperables y crédito inmediato
          </span>
          <span className="trust-divider" aria-hidden="true">•</span>
        </>
      )}
      <span className="trust-item">
        <i className="bi bi-geo-alt-fill text-danger me-1" aria-hidden="true"></i>
        Tienda física: <strong>{address}</strong>
      </span>
      <span className="trust-divider" aria-hidden="true">•</span>
      <span className="trust-item">
        <i className="bi bi-truck text-primary me-1" aria-hidden="true"></i>
        Envíos seguros a todo el <strong>Putumayo</strong>
      </span>
      <span className="trust-divider" aria-hidden="true">•</span>
      <span className="trust-item">
        <i className="bi bi-shield-check text-success me-1" aria-hidden="true"></i>
        <strong>Garantía Directa</strong>
      </span>
      <span className="trust-divider" aria-hidden="true">•</span>
    </>
  );

  return (
    <header className={`gio-header ${isSolid || isMobileMenuOpen ? "scrolled" : ""}`}>
      {/* Decor Halloween: wrapper propio recortado (NO overflow en el header) */}
      <HalloweenHeaderDecor />

      {/* ─── Micro-Trust Bar Unificada (Infinite Marquee) ─── */}
      <div className="gio-top-trust-bar" role="region" aria-label="Información de confianza">
        <div className="trust-marquee-track">
          <div className="trust-marquee-group">
            {renderTrustContent()}
            {renderTrustContent()}
          </div>
          <div className="trust-marquee-group" aria-hidden="true">
            {renderTrustContent()}
            {renderTrustContent()}
          </div>
        </div>
      </div>

      {/* ─── Main Navigation Row ─── */}
      <div className="gio-header-main">
        <div className="section-inner d-flex justify-content-between align-items-center">
          <div className="header-brand d-flex align-items-center gap-2 gap-md-3">
            {config?.logo && (
              <Link to="/" className="d-flex align-items-center text-decoration-none">
                <img
                  src={toDisplayUrl(config.logo)}
                  alt={config.nombre || "Logo"}
                  className="gio-logo"
                />
              </Link>
            )}
            {config?.nombre && (
              <Link to="/" className="text-decoration-none">
                <span className="fw-bold header-title">
                  {config.nombre}
                </span>
              </Link>
            )}
          </div>

          <nav className="header-nav-desktop d-none d-lg-flex mb-0 ms-auto me-3" aria-label="Navegación principal">
            <ul className="nav align-items-center mb-0">
              {navLinks.map(({ to, label }) => (
                <li className="nav-item" key={to}>
                  <Link to={to} className={`nav-link-gio ${location.pathname === to ? "active" : ""}`} aria-current={location.pathname === to ? "page" : undefined}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="header-actions d-flex align-items-center gap-2 gap-md-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle-btn"
              title={isDarkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              aria-label={isDarkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            >
              <i className={`bi ${isDarkMode ? "bi-sun-fill" : "bi-moon-fill"}`} aria-hidden="true"></i>
            </button>

            {cartEnabled && (
              <button
                ref={desktopCart}
                type="button"
                className="header-cart-button d-none d-lg-inline-flex"
                onClick={() => openOverlay("cart")}
                aria-label={cartLabel}
                aria-haspopup="dialog"
                aria-expanded={isCartOpen}
                aria-controls={CART_DRAWER_ID}
              >
                {cartButtonContent}
              </button>
            )}
            <button
              ref={menuToggle}
              type="button"
              className="mobile-menu-toggle d-lg-none"
              onClick={() => {
                menuToggle.current?.focus({ preventScroll: true });
                openOverlay("menu");
              }}
              aria-label="Abrir menú"
              aria-haspopup="dialog"
              aria-controls={MOBILE_MENU_ID}
              aria-expanded={isMobileMenuOpen}
            >
              <i className="bi bi-list" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>

      <Modal
        id={MOBILE_MENU_ID}
        aria-labelledby={`${MOBILE_MENU_ID}-title`}
        dialogClassName="header-mobile-menu"
        animation={false}
        show={isMobileMenuOpen}
        onHide={closeOverlay}
        restoreFocus={!isCartOpen}
        restoreFocusOptions={{ preventScroll: true }}
      >
        <Modal.Header closeButton closeLabel="Cerrar menú">
          <Modal.Title id={`${MOBILE_MENU_ID}-title`}>Menú</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <nav aria-label="Navegación móvil">
            <ul className="mobile-nav-list">
              {navLinks.map(({ to, label }) => (
                <li key={to}>
                  <Link to={to} replace className="mobile-nav-link" aria-current={location.pathname === to ? "page" : undefined} onClick={closeCurrentPageMenu}>
                    {label}
                  </Link>
                </li>
              ))}
              {cartEnabled && (
                <li>
                  <button
                    type="button"
                    className="mobile-nav-link header-cart-button"
                    onClick={() => openOverlay("cart")}
                    aria-label={cartLabel}
                    aria-haspopup="dialog"
                    aria-controls={CART_DRAWER_ID}
                  >
                    {cartButtonContent}
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </Modal.Body>
      </Modal>
      {cartEnabled && <CartDrawer show={isCartOpen} onHide={closeOverlay} onExited={restoreCartFocus} />}
    </header>
  );
}
