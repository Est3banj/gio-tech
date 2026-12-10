import "./store-skeleton.css";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`store-skeleton-block ${className}`} aria-hidden="true" />;
}

function SkeletonCopy({ action = true }: { action?: boolean }) {
  return (
    <div className="store-skeleton-copy" aria-hidden="true">
      <SkeletonBlock className="store-skeleton-title" />
      <SkeletonBlock className="store-skeleton-line" />
      <SkeletonBlock className="store-skeleton-line store-skeleton-short" />
      {action && <SkeletonBlock className="store-skeleton-action" />}
    </div>
  );
}

export function CatalogSkeleton() {
  return (
    <div role="status">
      <span className="visually-hidden">Cargando catálogo…</span>
      <div className="store-skeleton-grid" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="store-skeleton-card" key={index}>
            <SkeletonBlock className="store-skeleton-card-photo" />
            <SkeletonBlock className="store-skeleton-line" />
            <SkeletonBlock className="store-skeleton-line store-skeleton-short" />
            <SkeletonBlock className="store-skeleton-action" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div role="status">
      <span className="visually-hidden">Cargando producto…</span>
      <div className="store-skeleton-product-layout" aria-hidden="true">
        <SkeletonBlock className="store-skeleton-product-photo" />
        <SkeletonCopy action={false} />
        <SkeletonBlock className="store-skeleton-action" />
      </div>
    </div>
  );
}

export function FeaturedSkeleton() {
  return (
    <div role="status">
      <span className="visually-hidden">Cargando equipos destacados…</span>
      <div className="home-feature" aria-hidden="true">
        <SkeletonBlock className="home-feature-photo" />
        <SkeletonCopy />
      </div>
    </div>
  );
}

export function StorePageSkeleton({ layout, label }: {
  layout?: "home" | "catalog" | "product";
  label?: string;
}) {
  return (
    <div className={`store-skeleton-page${layout ? ` store-skeleton-page-${layout}` : ""}`}>
      {layout === "product" ? (
        <>
          <SkeletonBlock className="store-skeleton-back" />
          <ProductSkeleton />
        </>
      ) : layout === "catalog" ? (
        <>
          <div className="store-skeleton-catalog-heading"><SkeletonCopy action={false} /></div>
          <CatalogSkeleton />
        </>
      ) : (
        <div role="status">
          <span className="visually-hidden">{label ?? "Cargando página…"}</span>
          <div className={layout === "home" ? "store-skeleton-home-layout" : undefined} aria-hidden="true">
            <SkeletonCopy action={layout === "home"} />
            {layout === "home" && <SkeletonBlock className="store-skeleton-home-photo" />}
          </div>
        </div>
      )}
    </div>
  );
}
