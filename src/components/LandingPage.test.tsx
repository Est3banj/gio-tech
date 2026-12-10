import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { WhatsappNumberContext } from "../contexts/whatsapp-number-context";
import { useConfig } from "../hooks/useConfig";
import { useOpinions } from "../hooks/useOpinions";
import { useProducts } from "../hooks/useProducts";
import type { Product } from "../types";
import LandingPage from "./LandingPage";

vi.mock("../hooks/useConfig", () => ({ useConfig: vi.fn() }));
vi.mock("../hooks/useOpinions", () => ({ useOpinions: vi.fn() }));
vi.mock("../hooks/useProducts", () => ({ useProducts: vi.fn() }));

const phones: Product[] = [
  {
    id: "apple",
    nombre: "iPhone 17 Pro Max 512 GB",
    marca: "Apple",
    categoria: "Celulares",
    contado: 4700000,
    imagen: "https://img.test/apple.webp",
  },
  {
    id: "samsung",
    nombre: "Samsung Galaxy S26 Ultra",
    marca: "Samsung",
    categoria: "Celulares",
    contado: 3900000,
    imagen: "https://img.test/samsung.webp",
  },
  {
    id: "redmi",
    nombre: "Redmi Note 15 Pro+ 256 GB",
    marca: "Xiaomi",
    categoria: "Celulares",
    contado: 1650000,
    promo: true,
    promoPrice: 1500000,
    descripcion: "Cámara de 200 MP y 8 GB de RAM",
    imagen: "https://img.test/redmi.webp",
  },
];

function Destination() {
  const { pathname, search } = useLocation();
  return <output>{pathname}{search}</output>;
}

function renderHome(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <WhatsappNumberContext.Provider value="573001112233">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/catalogo" element={<Destination />} />
          <Route path="/producto/:productId" element={<Destination />} />
        </Routes>
      </WhatsappNumberContext.Provider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.mocked(useProducts).mockReturnValue({ products: phones, isLoading: false, error: null });
  vi.mocked(useConfig).mockReturnValue({ config: {}, isLoading: false, error: null });
  vi.mocked(useOpinions).mockReturnValue({ opinions: [], isLoading: false, error: null });
});

describe("Inicio editorial", () => {
  it("muestra una apertura, un buscador y los dos destacados con datos del catálogo", () => {
    renderHome();
    const hero = screen.getByRole("region", { name: "Celulares y tecnología en Puerto Asís" });
    expect(within(hero).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver catálogo" })).toHaveAttribute("href", "/catalogo");
    expect(within(hero).getByRole("img", { name: phones[1].nombre })).toHaveAttribute("src", phones[1].imagen);
    expect(screen.getAllByRole("search")).toHaveLength(1);

    const [redmi, iphone] = screen.getAllByRole("article");
    expect(within(redmi).getByRole("link", { name: `Ver ficha de ${phones[2].nombre}` })).toHaveAttribute("href", "/producto/redmi");
    expect(within(redmi).getByText("Cámara de 200 MP")).toBeInTheDocument();
    expect(within(redmi).getByText(/\$[\s\u00a0]*1\.500\.000 COP/)).toBeInTheDocument();
    expect(within(iphone).getByRole("link", { name: `Ver ficha de ${phones[0].nombre}` })).toHaveAttribute("href", "/producto/apple");
  });

  it("envía una búsqueda al catálogo y mantiene los accesos por marca y a servicio", () => {
    renderHome();
    expect(screen.getByRole("link", { name: "Xiaomi" })).toHaveAttribute("href", "/catalogo?marca=Xiaomi");
    expect(screen.getByRole("link", { name: "Consultar servicio técnico" })).toHaveAttribute("href", "/servicio-tecnico");
    const input = screen.getByRole("textbox", { name: "Buscar productos, marcas, reparaciones" });
    fireEvent.change(input, { target: { value: "cable USB" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("/catalogo?buscar=cable%20USB")).toBeInTheDocument();
  });

  it("usa sede, WhatsApp y opiniones existentes", () => {
    vi.mocked(useConfig).mockReturnValue({
      config: { direccion: "Dirección configurada", horarios: "Horario configurado", mapsUrl: "https://maps.google.com/?q=GIO" },
      isLoading: false,
      error: null,
    });
    vi.mocked(useOpinions).mockReturnValue({
      opinions: [
        { id: "a", autor: "Cliente A", estrellas: 5, texto: "Opinión principal.", activo: true },
        { id: "b", autor: "Cliente B", estrellas: 4, texto: "Otra opinión.", activo: true },
      ],
      isLoading: false,
      error: null,
    });
    renderHome();
    expect(screen.getByText("Más de 4 años en Puerto Asís")).toBeInTheDocument();
    expect(screen.getByText("Dirección configurada")).toBeInTheDocument();
    expect(screen.getByText("Horario configurado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cómo llegar" })).toHaveAttribute("href", "https://maps.google.com/?q=GIO");
    expect(screen.getByText("“Opinión principal.”")).toBeVisible();
    const rating = screen.getByRole("group", { name: "Calificación de la reseña actual" });
    expect(rating).toHaveTextContent("5 de 5 estrellas");
    fireEvent.click(screen.getByRole("button", { name: "Siguiente opinión" }));
    expect(screen.getByText("“Otra opinión.”")).toBeVisible();
    expect(rating).toHaveTextContent("4 de 5 estrellas");
    fireEvent.click(screen.getByRole("button", { name: "Opinión anterior" }));
    expect(screen.getByText("“Opinión principal.”")).toBeVisible();
    expect(screen.getByRole("link", { name: "Califícanos en Google Maps" })).toHaveAttribute("href", "https://g.page/r/CUMXzI9Acx9nEAE/review");
    const partners = within(screen.getByRole("list", { name: "Opciones de financiación" }));
    expect(partners.getAllByRole("img").map((logo) => logo.getAttribute("alt"))).toEqual([
      "Sistecrédito", "Esmiopción", "PayJoy", "Krediya", "Celya",
    ]);
    const payments = within(screen.getByRole("list", { name: "Medios de pago" }));
    expect(payments.getAllByRole("listitem").map((item) => item.textContent?.trim())).toEqual([
      "Nequi", "Bancolombia", "Efectivo en tienda",
    ]);
    expect(screen.getByRole("link", { name: "Consultar financiación por WhatsApp" })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\/573001112233\?/));
    expect(screen.getByText(/solo referencias Android elegibles/)).toHaveTextContent("validación de documentos");
  });

  it("conserva una ficha real cuando faltan los modelos editoriales", () => {
    vi.mocked(useProducts).mockReturnValue({ products: [phones[1]], isLoading: false, error: null });
    renderHome();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("link", { name: `Ver ficha de ${phones[1].nombre}` })).toHaveAttribute("href", "/producto/samsung");
  });

  it("conserva contenido local y navegación cuando falla el catálogo", () => {
    vi.mocked(useProducts).mockReturnValue({ products: [], isLoading: false, error: new Error("offline") });
    renderHome();
    expect(screen.getByRole("status")).toHaveTextContent("No pudimos cargar los equipos destacados.");
    expect(screen.getByRole("link", { name: "Ver catálogo" })).toHaveAttribute("href", "/catalogo");
    expect(screen.getByText("GIO TECH, Cra. 32 #13 36, Puerto Asís, Putumayo")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("publica metadata y datos de sede solo mientras está montado Inicio", () => {
    vi.mocked(useConfig).mockReturnValue({
      config: { direccion: "GIO TECH, Cra. 32 #13-36, Puerto Asís, Putumayo" },
      isLoading: false,
      error: null,
    });
    const initialTitle = document.title;
    document.title = "Título compartido";
    const description = document.createElement("meta");
    description.name = "description";
    description.content = "Descripción compartida";
    document.head.append(description);

    try {
      renderHome();
      expect(document.title).toBe("Celulares y tecnología en Puerto Asís | GIO TECH");
      expect(description.content).toMatch(/envíos a Putumayo/);
      expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "https://giotechshop.online/");
      expect(screen.getByText("GIO TECH, Cra. 32 #13 36, Puerto Asís, Putumayo")).toBeInTheDocument();
      const schema = document.querySelector('script[type="application/ld+json"]');
      expect(JSON.parse(schema?.textContent ?? "{}")).toMatchObject({
        "@type": "ElectronicsStore",
        openingHours: "Mo-Sa 08:00-19:00",
        address: { streetAddress: "Cra. 32 #13 36", addressLocality: "Puerto Asís" },
      });

      fireEvent.click(screen.getByRole("link", { name: "Ver catálogo" }));
      expect(document.title).toBe("Título compartido");
      expect(description.content).toBe("Descripción compartida");
      expect(document.head.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
      expect(document.querySelector('script[type="application/ld+json"]')).not.toBeInTheDocument();
    } finally {
      description.remove();
      document.title = initialTitle;
    }
  });

  it.each(["producto", "id"])("redirige el deep link legado ?%s a la ficha", (param) => {
    renderHome(`/?${param}=redmi`);
    expect(screen.getByText("/producto/redmi")).toBeInTheDocument();
  });
});
