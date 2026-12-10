import { useState, useEffect, useLayoutEffect, useRef, lazy, Suspense } from "react";
import { Routes, Route, Navigate, matchPath, useNavigate, useLocation, useNavigationType } from "react-router-dom";

import Catalogo from "./components/Catalogo";
import Header from "./components/Header";
import Footer from "./components/Footer";
import SnowfallEffect from "./components/SnowfallEffect";
import WhatsappFloatingButton from "./components/WhatsappFloatingButton";
import ProtectedRoute from "./components/ProtectedRoute";
import CookieConsentBanner from "./components/CookieConsentBanner";

import { AuthProvider } from "./contexts/AuthContext";
import { CartProvider } from "./contexts/CartContext";
import { WhatsappNumberProvider } from "./contexts/WhatsappNumberContext";
import { subscribeToConfig } from "./services/config.service";
import { useAuth } from "./hooks/useAuth";
import { getProductIdFromSearchParams } from "./utils/deep-link";

import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

import type { StoreConfig } from "./types";

const Login = lazy(() => import("./components/Login"));
const AdminPanel = lazy(() => import("./components/AdminPanel"));
const AsesorPanel = lazy(() => import("./components/AsesorPanel"));
const LandingPage = lazy(() => import("./components/LandingPage"));
const ServicioTecnicoPage = lazy(() => import("./components/ServicioTecnicoPage"));
const TerminosPage = lazy(() => import("./components/TerminosPage"));
const CookiesPage = lazy(() => import("./components/CookiesPage"));
const ProductPage = lazy(() => import("./components/ProductPage"));
const ShopPage = lazy(() => import("./components/ShopPage"));

const RootRoute = () => {
  const location = useLocation();
  // Deep links legacy (/?producto=ID o /?id=ID) → directo al detalle.
  // El helper devuelve null si el param está vacío/ausente (sin redirect, igual que antes).
  const targetProductId = getProductIdFromSearchParams(new URLSearchParams(location.search));

  if (targetProductId) {
    return <Navigate to={`/producto/${targetProductId}`} replace />;
  }

  return (
    <Suspense fallback={
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
        <p className="lead mb-0">Cargando…</p>
      </div>
    }>
      <LandingPage />
    </Suspense>
  );
};

const PanelDispatcher = () => {
  const { role } = useAuth();
  if (role === "admin") {
    return <AdminPanel />;
  }
  if (role === "asesor") {
    return <AsesorPanel />;
  }
  return <Navigate to="/" replace />;
};

function AppContent() {
  const { user, role, logout } = useAuth();
  const [, setConfiguracion] = useState<StoreConfig>({});
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousLocation = useRef(location);

  // En PUSH el catálogo abre la ficha arriba aunque su
  // scroll en origen sea y=1200 (chunk cálido no clampa el documento).
  // POP queda intacto para que el browser restaure la posición de
  // origen (patrón estándar de scroll restoration en SPAs).
  // REPLACE conserva el scroll de filtros y deep links. Un enlace del menú
  // reemplaza la entrada del diálogo, pero sí inicia la nueva página arriba.
  useLayoutEffect(() => {
    const fromMenu = previousLocation.current.state?.headerOverlay === "menu";
    previousLocation.current = location;
    if ((navigationType === "PUSH" || (fromMenu && navigationType === "REPLACE"))
      && !location.hash && !location.state?.headerOverlay && !location.state?.productPurchase) {
      window.scrollTo(0, 0);
    }
  }, [location, navigationType]);

  useEffect(() => {
    const unsubConfig = subscribeToConfig(
      (data) => {
        setConfiguracion(data);
      },
      (error) => {
        console.error("Error fetching config:", error);
      }
    );

    return () => {
      unsubConfig();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
    }
  };

  // Páginas legales en "documento limpio" (sin header/footer/WhatsApp): mismo patrón que /terminos.
  const showHeaderAndFooter =
    location.pathname !== "/login" &&
    !location.pathname.startsWith("/panel") &&
    !location.pathname.startsWith("/admin") &&
    location.pathname !== "/terminos" &&
    location.pathname !== "/cookies";
  const cartEnabled = location.pathname === "/" || location.pathname === "/catalogo" || location.pathname.startsWith("/producto/");

  // Chrome de sesión (email + "Cerrar sesión") SOLO en superficies de app/auth
  // (/login, /panel). Nunca en la web pública —con o sin tema de temporada—:
  // el admin navegando su propia tienda no debe ver UI de sesión de cara al
  // cliente. En /panel, el admin ya tiene logout en el topbar de AdminLayout.
  const isPublicSurface =
    showHeaderAndFooter ||
    location.pathname === "/terminos" ||
    location.pathname === "/cookies";
  const showSessionInfo = Boolean(user) && !isPublicSurface && role !== "admin";

  return (
    <div className="d-flex flex-column min-vh-100">
      {showHeaderAndFooter && <Header cartEnabled={cartEnabled} />}

      {showSessionInfo && (
        <div className="section-inner session-bar d-flex justify-content-between align-items-center my-3 p-3 rounded shadow-sm">
          <div>
            <strong>{user.email}</strong> ({user.rol})
          </div>
          <button onClick={handleLogout} className="btn btn-outline-danger">
            Cerrar sesión
          </button>
        </div>
      )}

      <main className="flex-grow-1">
        <Routes>
          <Route path="/" element={<RootRoute />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/tienda" element={
            <Suspense fallback={
              <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                <p className="lead mb-0">Cargando tienda…</p>
              </div>
            }>
              <ShopPage />
            </Suspense>
          } />
          <Route
            path="/producto/:productId"
            element={
              <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                  <p className="lead mb-0">Cargando producto…</p>
                </div>
              }>
                <ProductPage />
              </Suspense>
            }
          />
          <Route
            path="/servicio-tecnico"
            element={
              <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                  <p className="lead mb-0">Cargando…</p>
                </div>
              }>
                <ServicioTecnicoPage />
              </Suspense>
            }
          />
          <Route
            path="/terminos"
            element={
              <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                  <p className="lead mb-0">Cargando…</p>
                </div>
              }>
                <TerminosPage />
              </Suspense>
            }
          />
          <Route
            path="/cookies"
            element={
              <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                  <p className="lead mb-0">Cargando…</p>
                </div>
              }>
                <CookiesPage />
              </Suspense>
            }
          />
          <Route
            path="/login"
            element={
              <Suspense fallback={
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                  <p className="lead mb-0">Cargando módulo…</p>
                </div>
              }>
                <Login />
              </Suspense>
            }
          />
          <Route
            path="/panel"
            element={
              <ProtectedRoute allowedRoles={["admin", "asesor"]}>
                <Suspense fallback={
                  <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                    <p className="lead mb-0">Cargando panel…</p>
                  </div>
                }>
                  <PanelDispatcher />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route path="/admin" element={<Navigate to="/panel" replace />} />
        </Routes>
      </main>

      {showHeaderAndFooter && <Footer />}

      {showHeaderAndFooter && !matchPath("/servicio-tecnico", location.pathname) && <WhatsappFloatingButton />}

      <CookieConsentBanner />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <WhatsappNumberProvider>
        <CartProvider>
          <AppContent />
          <SnowfallEffect enabled={true} />
        </CartProvider>
      </WhatsappNumberProvider>
    </AuthProvider>
  );
}

export default App;
