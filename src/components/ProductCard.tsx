// src/components/ProductCard.tsx
// Card PRESENTACIONAL: navega siempre a /producto/:id (el wizard vive en ProductPage).
import type { FC } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useProductPricing } from "./product-card/useProductPricing";
import ProductCardView from "./product-card/ProductCardView";
import "./product-card/product-card.css";
import type { Product } from "../types";

interface ProductCardProps {
  producto: Product;
  isPopular?: boolean;
  variant?: "catalog";
}

const ProductCard: FC<ProductCardProps> = ({ producto, isPopular = false, variant }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const to = `/producto/${producto.id}`;
  const state = { from: `${location.pathname}${location.search}` };

  // La card solo navega al detalle (sin recordProductView: la vista la registra
  // el mount de ProductPage — 1 write por vista, D7).
  // state.from deja el origen real (p.ej. /catalogo?marca=samsung) para que
  // "Volver al catálogo" del detalle use navigate(-1) y el browser restaure
  // scroll + filtros en vez de empujar /catalogo limpio.
  const abrir = () => navigate(to, { state });

  const der = useProductPricing(producto);

  return (
    <ProductCardView
      producto={producto}
      isPopular={isPopular}
      der={der}
      onVerDetalles={abrir}
      catalogLink={variant === "catalog" ? { to, state } : undefined}
    />
  );
};

export default ProductCard;
