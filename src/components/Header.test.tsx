// src/components/Header.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import Header from './Header';
import { DEFAULT_STORE_ADDRESS } from '../data/store-location';
import { CartProvider } from '../contexts/CartContext';
import { WhatsappNumberContext } from '../contexts/whatsapp-number-context';
import type { UseConfigReturn } from '../hooks/useConfig';
import type { StoreConfig } from '../types';

const mockUseConfig = vi.fn<() => UseConfigReturn>();

vi.mock('../hooks/useConfig', () => ({
  useConfig: () => mockUseConfig(),
}));

function HistoryControls() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="location">{pathname}{search}</output>
      <button onClick={() => navigate(-1)}>Atrás</button>
      <button onClick={() => navigate(1)}>Adelante</button>
    </>
  );
}

const renderHeader = (initialEntries = ['/'], cartEnabled = false) => {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <WhatsappNumberContext.Provider value="573247349128">
        <CartProvider>
          <Header cartEnabled={cartEnabled} />
          <HistoryControls />
        </CartProvider>
      </WhatsappNumberContext.Provider>
    </MemoryRouter>
  );
};

describe('Header Component & Top Trust Bar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.className = '';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders default address fallback when config is empty', () => {
    mockUseConfig.mockReturnValue({
      config: {},
      isLoading: false,
      error: null,
    });

    renderHeader();

    // Verify default address is rendered in trust bar
    const addressElements = screen.getAllByText(DEFAULT_STORE_ADDRESS);
    expect(addressElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Envíos seguros a todo el/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Putumayo').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Garantía Directa/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders the configured address and logo without repeating the store name as text', () => {
    const customConfig: StoreConfig = {
      nombre: 'Gio Tech Premium Store',
      logo: 'https://example.com/logo.png',
      direccion: 'Carrera 10 # 15-20, Puerto Asís',
    };

    mockUseConfig.mockReturnValue({
      config: customConfig,
      isLoading: false,
      error: null,
    });

    renderHeader();

    const addressElements = screen.getAllByText('Carrera 10 # 15-20, Puerto Asís');
    expect(addressElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Gio Tech Premium Store')).not.toBeInTheDocument();
    const logoImg = screen.getByAltText('Gio Tech Premium Store');
    expect(logoImg).toHaveAttribute('src', 'https://example.com/logo.png');
    expect(screen.getByRole('link', { name: 'Gio Tech Premium Store' })).toHaveAttribute('href', '/');
  });

  it('contains proper accessibility attributes and trust bar structure', () => {
    mockUseConfig.mockReturnValue({
      config: {},
      isLoading: false,
      error: null,
    });

    renderHeader();

    const trustBar = screen.getByRole('region', { name: /Información de confianza/i });
    expect(trustBar).toBeInTheDocument();
    expect(trustBar).toHaveClass('gio-top-trust-bar');
    expect(screen.getByAltText('GIO TECH')).toHaveAttribute('src', expect.stringContaining('store-logo.webp'));
  });

  it('renders the continuous marquee track with trust pillars and separators', () => {
    mockUseConfig.mockReturnValue({
      config: { direccion: 'Cra. 32 #13 36, Puerto Asís, Putumayo' },
      isLoading: false,
      error: null,
    });

    const { container } = renderHeader();

    const marqueeTrack = container.querySelector('.trust-marquee-track');
    expect(marqueeTrack).toBeInTheDocument();

    const marqueeGroups = container.querySelectorAll('.trust-marquee-group');
    expect(marqueeGroups.length).toBeGreaterThanOrEqual(2);

    // Verify content inside marquee
    expect(marqueeTrack?.textContent).toContain('Tienda física: Cra. 32 #13 36, Puerto Asís, Putumayo');
    expect(marqueeTrack?.textContent).toContain('Envíos seguros a todo el Putumayo');
    expect(marqueeTrack?.textContent).toContain('Garantía Directa');

    // Verify icons
    expect(container.querySelector('.bi-geo-alt-fill.text-danger')).toBeInTheDocument();
    expect(container.querySelector('.bi-truck.text-primary')).toBeInTheDocument();
    expect(container.querySelector('.bi-shield-check.text-success')).toBeInTheDocument();
  });

  it('does not offer a dark mode toggle', () => {
    mockUseConfig.mockReturnValue({
      config: {},
      isLoading: false,
      error: null,
    });

    renderHeader();

    expect(screen.queryByRole('button', { name: /modo (claro|oscuro)/i })).not.toBeInTheDocument();
  });

  it('abre el menú móvil y cierra con Escape devolviendo el foco', async () => {
    mockUseConfig.mockReturnValue({
      config: {},
      isLoading: false,
      error: null,
    });

    renderHeader();

    const menuToggle = screen.getByRole('button', { name: 'Abrir menú' });
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuToggle);
    expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    expect(menu).toContainElement(document.activeElement as HTMLElement);
    expect(within(menu).getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');

    fireEvent.keyDown(menu, { key: 'Escape', keyCode: 27 });
    await waitFor(() => expect(menuToggle).toHaveAttribute('aria-expanded', 'false'));
    expect(screen.queryByRole('dialog', { name: 'Menú' })).not.toBeInTheDocument();
    expect(menuToggle).toHaveFocus();
  });

  it('cierra desde la X del panel y conserva la sección activa', () => {
    mockUseConfig.mockReturnValue({ config: {}, isLoading: false, error: null });
    renderHeader(['/catalogo']);

    const toggle = screen.getByRole('button', { name: 'Abrir menú' });
    fireEvent.click(toggle);
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    expect(within(menu).getByRole('link', { name: 'Catálogo' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(within(menu).getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.queryByRole('dialog', { name: 'Menú' })).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/catalogo');
    expect(toggle).toHaveFocus();
  });

  it('abre el carrito desde el encabezado con el conteo persistido y Atrás cierra el panel', async () => {
    mockUseConfig.mockReturnValue({ config: {}, isLoading: false, error: null });
    localStorage.setItem('gio-tech-cart', JSON.stringify([{
      itemId: 'p1-contado', productId: 'p1', nombre: 'Teléfono', imagen: '',
      cantidad: 2, cotizacionType: 'contado', contado: 900000, cuotas6: 0, cuotas8: 0,
    }]));
    renderHeader(['/catalogo?marca=Apple'], true);

    const menuToggle = screen.getByRole('button', { name: 'Abrir menú' });
    const cartToggle = screen.getByRole('button', { name: 'Carrito (2 productos)' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(menuToggle);
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    expect(within(menu).queryByRole('button', { name: /Carrito/ })).not.toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', { name: 'Cerrar menú' }));
    fireEvent.click(cartToggle);

    expect(screen.queryByRole('dialog', { name: 'Menú' })).not.toBeInTheDocument();
    const cart = screen.getByRole('dialog', { name: 'Tu carrito (2)' });
    expect(within(cart).getByText('Teléfono')).toBeInTheDocument();
    fireEvent.click(within(cart).getByRole('button', { name: 'Aumentar cantidad' }));
    expect(screen.getByRole('dialog', { name: 'Tu carrito (3)' })).toBeInTheDocument();
    expect(cartToggle).toHaveAccessibleName('Carrito (3 productos)');

    fireEvent.click(screen.getByText('Atrás', { selector: 'button' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent('/catalogo?marca=Apple');
    expect(cartToggle).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Adelante' }));
    expect(screen.getByRole('dialog', { name: 'Tu carrito (3)' })).toBeInTheDocument();
  });

  it('navega desde el menú en una ruta sin carrito y vuelve sin reabrir el menú', () => {
    mockUseConfig.mockReturnValue({ config: {}, isLoading: false, error: null });
    renderHeader(['/servicio-tecnico']);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const menu = screen.getByRole('dialog', { name: 'Menú' });
    expect(screen.queryByRole('button', { name: /Carrito/ })).not.toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('link', { name: 'Catálogo' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/catalogo');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/servicio-tecnico');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders seasonal trust message when theme is active (e.g. valentine)', () => {
    mockUseConfig.mockReturnValue({
      config: {
        theme: {
          enabled: true,
          vars: {
            '--theme-name': 'valentine',
          },
        },
      },
      isLoading: false,
      error: null,
    });

    renderHeader();

    expect(screen.getAllByText(/Mes de Amor y Amistad/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Celulares a cuotas sin inicial/i).length).toBeGreaterThanOrEqual(1);
  });
});
