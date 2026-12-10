import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate, useParams } from 'react-router-dom';
import Catalogo from './Catalogo';
import { reloadProducts } from '../hooks/useProducts';
import type { Product } from '../types';
import type { UseProductsReturn } from '../hooks/useProducts';

const mockUseProducts = vi.fn<() => UseProductsReturn>();

vi.mock('../hooks/useProducts', () => ({
  useProducts: () => mockUseProducts(),
  reloadProducts: vi.fn(),
}));

vi.mock('./BannerSlider', () => ({
  default: () => <div data-testid="banner-slider">Banner Slider</div>,
}));

const mockProductsList: Product[] = [
  {
    id: '1',
    nombre: 'Samsung Galaxy S24 Ultra',
    marca: 'Samsung',
    categoria: 'Celulares',
    descripcion: 'Smartphone de alta gama con cámara de 200MP y 256GB',
    contado: 4500000,
    imagen: 'https://img.test/s24.jpg',
  },
  {
    id: '2',
    nombre: 'Xiaomi Redmi Note 13 Pro',
    marca: 'Redmi',
    categoria: 'Celulares',
    descripcion: 'Excelente relación calidad precio con 128GB',
    contado: 1200000,
    imagen: 'https://img.test/redmi13.jpg',
  },
  {
    id: '3',
    nombre: 'Apple iPhone 15 Pro',
    marca: 'Apple',
    categoria: 'Celulares',
    descripcion: 'Titanio con chip A17 Pro y 256GB',
    contado: 4800000,
    imagen: 'https://img.test/iphone15.jpg',
  },
  {
    id: '4',
    nombre: 'Tecno Spark 20 Pro',
    marca: 'Tecno',
    categoria: 'Celulares',
    descripcion: 'Dispositivo accesible con 256GB y 8GB RAM',
    contado: 750000,
    imagen: 'https://img.test/tecno.jpg',
  },
];

// Stub de la ruta de detalle: permite assertear el redirect a /producto/:id
const ProductoPageStub = () => {
  const { productId } = useParams();
  const { state } = useLocation();
  return <div data-testid="producto-page" data-from={state?.from}>Producto {productId}</div>;
};

function HistoryControls() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <>
      <button onClick={() => navigate(-1)}>Atrás</button>
      <button onClick={() => navigate(1)}>Adelante</button>
      <output data-testid="catalog-query">{search}</output>
    </>
  );
}

function renderCatalogo(initialEntries = ['/catalogo']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <HistoryControls />
      <Routes>
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/producto/:productId" element={<ProductoPageStub />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Catálogo de dispositivos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseProducts.mockReturnValue({
      products: mockProductsList,
      isLoading: false,
      error: null,
    });
  });

  it('renders brand dropdown with all brands and counts', () => {
    renderCatalogo();

    const brandSelect = screen.getByLabelText('Filtrar por marca');
    expect(brandSelect).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Marca' })).toHaveAttribute('value', '');
    expect(screen.getByRole('option', { name: /Apple \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Redmi \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Samsung \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Tecno \(1\)/i })).toBeInTheDocument();
  });

  it('filters products correctly when selecting from Brand Dropdown', () => {
    renderCatalogo();

    const brandSelect = screen.getByLabelText('Filtrar por marca') as HTMLSelectElement;
    fireEvent.change(brandSelect, { target: { value: 'Apple' } });

    expect(brandSelect.value).toBe('Apple');
    expect(screen.getByText('Apple iPhone 15 Pro')).toBeInTheDocument();
    expect(screen.queryByText('Samsung Galaxy S24 Ultra')).not.toBeInTheDocument();
    expect(screen.queryByText('Xiaomi Redmi Note 13 Pro')).not.toBeInTheDocument();
    expect(screen.queryByText('Tecno Spark 20 Pro')).not.toBeInTheDocument();

    // Reset to all brands
    fireEvent.change(brandSelect, { target: { value: '' } });
    expect(screen.getByText('Samsung Galaxy S24 Ultra')).toBeInTheDocument();
    expect(screen.getByText('Apple iPhone 15 Pro')).toBeInTheDocument();
  });

  it('infers brand when product marca field is missing or empty', () => {
    mockUseProducts.mockReturnValue({
      products: [
        {
          id: '10',
          nombre: 'iPhone 13 128GB Medianoche',
          categoria: 'Celulares',
          contado: 2900000,
          imagen: 'https://img.test/ip13.jpg',
        },
        {
          id: '11',
          nombre: 'Galaxy A34 5G 128GB',
          categoria: 'Celulares',
          contado: 1100000,
          imagen: 'https://img.test/a34.jpg',
        },
      ],
      isLoading: false,
      error: null,
    });

    renderCatalogo();

    expect(screen.getByRole('option', { name: /Apple \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Samsung \(1\)/i })).toBeInTheDocument();

    const brandSelect = screen.getByLabelText('Filtrar por marca') as HTMLSelectElement;
    fireEvent.change(brandSelect, { target: { value: 'Apple' } });

    expect(screen.getByText('iPhone 13 128GB Medianoche')).toBeInTheDocument();
    expect(screen.queryByText('Galaxy A34 5G 128GB')).not.toBeInTheDocument();
  });

  it('displays accurate count badge in header', () => {
    renderCatalogo();

    expect(screen.getByText('4 equipos')).toBeInTheDocument();
    expect(screen.getAllByRole('searchbox')).toHaveLength(1);
    expect(screen.queryByTestId('banner-slider')).not.toBeInTheDocument();
  });

  it('performs fuzzy search with Fuse.js matching with typo tolerance', () => {
    renderCatalogo();

    const searchInput = screen.getByPlaceholderText('Buscar por nombre o descripción...');

    // Typos: "sansung" instead of "samsung"
    fireEvent.change(searchInput, { target: { value: 'sansung' } });

    expect(screen.getByText('Samsung Galaxy S24 Ultra')).toBeInTheDocument();
    expect(screen.queryByText('Apple iPhone 15 Pro')).not.toBeInTheDocument();
    expect(screen.queryByText('Tecno Spark 20 Pro')).not.toBeInTheDocument();

    // Search by category / description keyword "titanio"
    fireEvent.change(searchInput, { target: { value: 'titanio' } });
    expect(screen.getByText('Apple iPhone 15 Pro')).toBeInTheDocument();
    expect(screen.queryByText('Samsung Galaxy S24 Ultra')).not.toBeInTheDocument();

    // Search with typo "radmi"
    fireEvent.change(searchInput, { target: { value: 'radmi' } });
    expect(screen.getByText('Xiaomi Redmi Note 13 Pro')).toBeInTheDocument();
  });

  it('filters cleanly by price range and combines with brand', () => {
    renderCatalogo();

    const priceSelect = screen.getByLabelText('Filtrar por rango de precio');
    // "$1.000.000 - $2.000.000"
    fireEvent.change(priceSelect, { target: { value: '1000000-2000000' } });

    expect(screen.getByText('Xiaomi Redmi Note 13 Pro')).toBeInTheDocument();
    expect(screen.queryByText('Tecno Spark 20 Pro')).not.toBeInTheDocument();
    expect(screen.queryByText('Apple iPhone 15 Pro')).not.toBeInTheDocument();
  });

  it('sorts products correctly by price ascending and descending', () => {
    const { container } = renderCatalogo();

    const sortSelect = screen.getByLabelText('Ordenar productos');

    // Price Ascending: Tecno (750k) -> Redmi (1.2M) -> Samsung (4.5M) -> iPhone (4.8M)
    fireEvent.change(sortSelect, { target: { value: 'price_asc' } });
    const titlesAsc = Array.from(container.querySelectorAll('.product-card-title')).map((el) => el.textContent?.trim());
    expect(titlesAsc[0]).toContain('Tecno Spark 20 Pro');
    expect(titlesAsc[titlesAsc.length - 1]).toContain('Apple iPhone 15 Pro');

    // Price Descending: iPhone (4.8M) -> Samsung (4.5M) -> Redmi (1.2M) -> Tecno (750k)
    fireEvent.change(sortSelect, { target: { value: 'price_desc' } });
    const titlesDesc = Array.from(container.querySelectorAll('.product-card-title')).map((el) => el.textContent?.trim());
    expect(titlesDesc[0]).toContain('Apple iPhone 15 Pro');
    expect(titlesDesc[titlesDesc.length - 1]).toContain('Tecno Spark 20 Pro');
  });

  it('shows empty state and allows resetting all filters', () => {
    renderCatalogo();

    const searchInput = screen.getByPlaceholderText('Buscar por nombre o descripción...');
    fireEvent.change(searchInput, { target: { value: 'xyznonexistentterm' } });

    expect(screen.getByRole('heading', { name: 'No se encontraron productos' })).toBeInTheDocument();

    const resetButton = screen.getByRole('button', { name: 'Ver todos los productos' });
    fireEvent.click(resetButton);

    expect((searchInput as HTMLInputElement).value).toBe('');
    expect(screen.getByText('Samsung Galaxy S24 Ultra')).toBeInTheDocument();
    expect(screen.getByText('Apple iPhone 15 Pro')).toBeInTheDocument();
  });

  it('resets all active filters when clicking the compact reset button in the control hub', () => {
    renderCatalogo();

    const brandSelect = screen.getByLabelText('Filtrar por marca') as HTMLSelectElement;
    fireEvent.change(brandSelect, { target: { value: 'Apple' } });

    const priceSelect = screen.getByLabelText('Filtrar por rango de precio');
    fireEvent.change(priceSelect, { target: { value: '4000000-999999999' } });

    expect(screen.getByText('Apple iPhone 15 Pro')).toBeInTheDocument();
    expect(screen.queryByText('Samsung Galaxy S24 Ultra')).not.toBeInTheDocument();

    const clearButton = screen.getByRole('button', { name: 'Limpiar filtros' });
    fireEvent.click(clearButton);

    expect(brandSelect.value).toBe('');
    expect((priceSelect as HTMLSelectElement).value).toBe('');
    expect(screen.getByText('Samsung Galaxy S24 Ultra')).toBeInTheDocument();
    expect(screen.getByText('Tecno Spark 20 Pro')).toBeInTheDocument();
    expect(screen.getByText('Xiaomi Redmi Note 13 Pro')).toBeInTheDocument();
  });

  it('lee todos los filtros de la URL, incluidos los enlaces de Inicio', () => {
    renderCatalogo(['/catalogo?marca=Xiaomi&buscar=redmi&precio=1000000-2000000&orden=price_desc&asesor=asesor-publico']);

    expect(screen.getByRole('searchbox')).toHaveValue('redmi');
    expect(screen.getByLabelText('Filtrar por marca')).toHaveValue('Xiaomi');
    expect(screen.getByLabelText('Filtrar por rango de precio')).toHaveValue('1000000-2000000');
    expect(screen.getByLabelText('Ordenar productos')).toHaveValue('price_desc');
    expect(screen.getByText('1 equipo')).toBeInTheDocument();
    expect(screen.getByText('Xiaomi Redmi Note 13 Pro')).toBeInTheDocument();
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://giotechshop.online/catalogo');

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(screen.getByTestId('catalog-query')).toHaveTextContent(/^\?asesor=asesor-publico$/);
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('restaura filtros también al volver a una URL sin parámetros', () => {
    renderCatalogo(['/catalogo', '/catalogo?marca=Apple&orden=name_desc&buscar=iphone']);

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByLabelText('Filtrar por marca')).toHaveValue('');
    expect(screen.getByLabelText('Ordenar productos')).toHaveValue('default');
    expect(screen.getByText('4 equipos')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Adelante' }));
    expect(screen.getByRole('searchbox')).toHaveValue('iphone');
    expect(screen.getByLabelText('Filtrar por marca')).toHaveValue('Apple');
    expect(screen.getByLabelText('Ordenar productos')).toHaveValue('name_desc');
  });

  it('abre una ficha con su origen y recupera filtros y posición al volver', () => {
    const url = '/catalogo?marca=Apple&orden=price_asc';
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.stubGlobal('scrollY', 820);
    try {
      renderCatalogo([url]);
      const card = screen.getByRole('link', { name: 'Ver producto: Apple iPhone 15 Pro' });
      expect(card).toHaveAttribute('href', '/producto/3');

      fireEvent.click(card);
      expect(screen.getByTestId('producto-page')).toHaveAttribute('data-from', url);
      fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));

      expect(screen.getByLabelText('Filtrar por marca')).toHaveValue('Apple');
      expect(screen.getByLabelText('Ordenar productos')).toHaveValue('price_asc');
      expect(scrollTo).toHaveBeenCalledWith(0, 820);
    } finally {
      scrollTo.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('filtra y muestra el precio promocional vigente y admite el precio legado', () => {
    mockUseProducts.mockReturnValue({
      products: [
        { ...mockProductsList[0], promo: true, promoPrice: 350000 },
        { ...mockProductsList[1], contado: undefined, precio: 450000 },
        { ...mockProductsList[2], contado: undefined },
      ],
      isLoading: false,
      error: null,
    });

    renderCatalogo(['/catalogo?precio=0-500000&orden=price_asc']);
    expect(screen.getByText('2 equipos')).toBeInTheDocument();
    expect(screen.getByText(/\$[\s\u00a0]*350\.000/)).toBeInTheDocument();
    expect(screen.getByText(/\$[\s\u00a0]*450\.000/)).toBeInTheDocument();
    expect(screen.queryByText('Apple iPhone 15 Pro')).not.toBeInTheDocument();
  });

  it('distingue un error de una búsqueda vacía y puede reintentar', () => {
    mockUseProducts.mockReturnValue({ products: [], isLoading: false, error: new Error('Sin conexión') });
    renderCatalogo();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cargar el catálogo');
    expect(screen.queryByText('No se encontraron productos')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(reloadProducts).toHaveBeenCalledOnce();
  });

  it('deep link ?producto=ID redirige a /producto/ID sin renderizar catálogo ni prompt', () => {
    renderCatalogo(['/catalogo?producto=3']);

    // Redirect directo al detalle (Apple iPhone 15 Pro = id 3)
    expect(screen.getByTestId('producto-page')).toHaveTextContent('Producto 3');
    expect(screen.getByTestId('producto-page')).not.toHaveAttribute('data-from');
    // Sin catálogo ni prompt "¿Qué quieres hacer?"
    expect(screen.queryByLabelText('Buscar dispositivos')).not.toBeInTheDocument();
    expect(screen.queryByText('¿Qué quieres hacer?')).not.toBeInTheDocument();
  });

  it('deep link ?id=ID (variante legacy) redirige a /producto/ID', () => {
    renderCatalogo(['/catalogo?id=1']);

    expect(screen.getByTestId('producto-page')).toHaveTextContent('Producto 1');
    expect(screen.queryByLabelText('Buscar dispositivos')).not.toBeInTheDocument();
    expect(screen.queryByText('¿Qué quieres hacer?')).not.toBeInTheDocument();
  });

  it('redirige aunque los productos aún estén cargando (isLoading true)', () => {
    mockUseProducts.mockReturnValue({
      products: [],
      isLoading: true,
      error: null,
    });

    renderCatalogo(['/catalogo?producto=2']);

    // El redirect es en render: no espera a los datos ni muestra el spinner
    expect(screen.getByTestId('producto-page')).toHaveTextContent('Producto 2');
    expect(screen.queryByText(/Cargando catálogo de tecnología/i)).not.toBeInTheDocument();
    expect(screen.queryByText('¿Qué quieres hacer?')).not.toBeInTheDocument();
  });

  it('redirige aunque el producto esté fuera del filtro activo (fallback ya no hace falta)', () => {
    // Marca que excluye al producto target (Samsung excluye al iPhone id 3)
    renderCatalogo(['/catalogo?producto=3&marca=Samsung']);

    expect(screen.getByTestId('producto-page')).toHaveTextContent('Producto 3');
    expect(screen.queryByText('Titanio con chip A17 Pro y 256GB')).not.toBeInTheDocument();
  });

  it('edge: redirige a /producto/ID aunque el producto no exista', () => {
    renderCatalogo(['/catalogo?producto=99999']);

    expect(screen.getByTestId('producto-page')).toHaveTextContent('Producto 99999');
    expect(screen.queryByText(/No se encontraron productos/i)).not.toBeInTheDocument();
    expect(screen.queryByText('¿Qué quieres hacer?')).not.toBeInTheDocument();
  });
});

