import React, { useState, useLayoutEffect, useRef, useCallback } from "react";
import { BrandLogo } from "../BrandLogos";
import { probeVisuallyBlank, toDisplayUrl } from "./image-blank-detection";

export interface ProductImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string | null;
  alt: string;
  brand?: string | null;
  category?: string | null;
  fallbackClassName?: string;
  variant?: "card" | "thumb" | "preview" | "banner";
  showBrandLogoInFallback?: boolean;
}

export const getCategoryIcon = (category?: string | null, nameOrAlt?: string | null): string => {
  const cat = (category || "").toLowerCase();
  const nom = (nameOrAlt || "").toLowerCase();
  const text = `${cat} ${nom}`;

  if (
    text.includes("laptop") ||
    text.includes("portatil") ||
    text.includes("portátil") ||
    text.includes("computador") ||
    text.includes("macbook")
  ) {
    return "bi-laptop";
  }
  if (text.includes("tablet") || text.includes("ipad") || text.includes("tab")) {
    return "bi-tablet";
  }
  if (text.includes("smartwatch") || text.includes("reloj") || text.includes("band")) {
    return "bi-smartwatch";
  }
  if (
    text.includes("audio") ||
    text.includes("audifono") ||
    text.includes("audífono") ||
    text.includes("auricular") ||
    text.includes("airpod") ||
    text.includes("buds") ||
    text.includes("parlante") ||
    text.includes("sound")
  ) {
    return "bi-headphones";
  }
  if (
    text.includes("accesorio") ||
    text.includes("cargador") ||
    text.includes("cable") ||
    text.includes("funda") ||
    text.includes("estuche")
  ) {
    return "bi-box-seam";
  }
  if (
    text.includes("tecnico") ||
    text.includes("técnico") ||
    text.includes("reparacion") ||
    text.includes("reparación") ||
    text.includes("pantalla")
  ) {
    return "bi-tools";
  }
  return "bi-phone";
};

export const ProductImage: React.FC<ProductImageProps> = ({ src, ...props }) => {
  const displaySrc = toDisplayUrl(typeof src === "string" ? src.trim() : "");
  return <ProductImageContent key={displaySrc} {...props} src={displaySrc} />;
};

function ProductImageContent({
  src,
  alt,
  brand,
  category,
  className = "",
  fallbackClassName = "",
  variant = "card",
  showBrandLogoInFallback = true,
  loading = "lazy",
  decoding = "async",
  style,
  onLoad,
  onError,
  ...restProps
}: Omit<ProductImageProps, "src"> & { src: string }) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const mountedRef = useRef(false);
  const probedRef = useRef(false);

  const markLoaded = useCallback(() => {
    setIsLoaded(true);
    if (probedRef.current) return;
    probedRef.current = true;
    void probeVisuallyBlank(src).then((blank) => {
      if (blank && mountedRef.current) setHasError(true);
    });
  }, [src]);

  useLayoutEffect(() => {
    mountedRef.current = true;
    const image = imageRef.current;
    // Una foto ya disponible en caché puede estar lista al montar la ficha.
    if (image?.complete && image.naturalWidth > 0) {
      markLoaded();
    } else if (image && loading === "eager" && typeof image.decode === "function") {
      // En fotos prioritarias, la decodificación también puede cerrar la espera.
      void image.decode().then(() => {
        if (imageRef.current === image) markLoaded();
      }, () => {
        // El evento de error de la imagen decide si corresponde el respaldo.
      });
    }
    return () => {
      mountedRef.current = false;
    };
  }, [loading, markLoaded]);

  const categoryIcon = getCategoryIcon(category, alt);
  const normalizedBrand = (brand || "").trim();

  if (!src || hasError) {
    if (variant === "thumb") {
      return (
        <div
          className={`product-thumb-fallback ${fallbackClassName}`}
          data-testid="product-image-fallback-thumb"
          role="img"
          aria-label={alt || "Miniatura no disponible"}
          style={style}
        >
          <i className={`bi ${categoryIcon}`} aria-hidden="true" />
        </div>
      );
    }

    return (
      <div
        className={`product-image-fallback product-image-fallback-${variant} ${fallbackClassName}`}
        data-testid="product-image-fallback"
        role="img"
        aria-label={alt || "Imagen del producto no disponible"}
      >
        <div className="product-image-fallback-glass">
          {showBrandLogoInFallback && normalizedBrand && (
            <div className="product-image-fallback-brand" data-testid="fallback-brand-wrapper">
              <BrandLogo
                brand={normalizedBrand}
                className="product-image-fallback-brand-icon"
                data-testid="product-fallback-brand-logo"
              />
            </div>
          )}
          <i
            className={`bi ${categoryIcon} product-image-fallback-icon`}
            aria-hidden="true"
            data-testid="product-fallback-category-icon"
          />
          <span className="product-image-fallback-text">
            {normalizedBrand || "GIO TECH"}
          </span>
        </div>
      </div>
    );
  }

  const loadClass = isLoaded ? "product-image-loaded" : "product-image-loading";
  const variantClass = variant === "thumb" ? "product-thumb-img " : "";

  return (
    <img
      ref={imageRef}
      src={src}
      alt={alt}
      className={`${variantClass}${loadClass} ${className}`}
      loading={loading}
      decoding={decoding}
      onLoad={(event) => {
        markLoaded();
        onLoad?.(event);
      }}
      onError={(event) => {
        setHasError(true);
        onError?.(event);
      }}
      style={style}
      {...restProps}
    />
  );
}

export default ProductImage;
