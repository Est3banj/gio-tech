import { useLayoutEffect, useRef, useState } from "react";
import Modal from "react-bootstrap/Modal";
import type { Financiera, Product } from "../../types";
import { recordLegalConsent } from "../../services/legal-consent.service";
import { trackLead } from "../../utils/metaPixel";
import { appendConsentEvidence, buildCreditoWhatsAppMessage, buildProductWhatsAppMessage, buildWhatsAppUrl } from "../../utils/whatsapp-messages";
import CreditForm, { type CreditFormStatus } from "./CreditForm";
import FinancieraGrid from "./FinancieraGrid";
import PlanCuotas from "./PlanCuotas";
import PriceDisplay from "./PriceDisplay";
import type { ValidacionStatus } from "./SistecreditoValidation";
import type { DerivadosPricing } from "./useProductPricing";

export type PurchaseEntry = "buy" | "credit";

interface ProductPurchaseDialogProps {
  product: Product;
  pricing: DerivadosPricing;
  phoneNumber: string;
  initialEntry: PurchaseEntry;
  onClose: () => void;
}

export default function ProductPurchaseDialog({ product, pricing, phoneNumber, initialEntry, onClose }: ProductPurchaseDialogProps) {
  const [entry, setEntry] = useState(initialEntry);
  const [selectedId, setSelectedId] = useState<string>();
  const [status, setStatus] = useState<CreditFormStatus>();
  const [validation, setValidation] = useState<ValidacionStatus>();
  const title = useRef<HTMLHeadingElement>(null);
  const {
    nombre, contado, productType, financierasDisponibles, tieneFinanciacion, mostrarPlanCuotas,
    showPromoPrice, priceRegularStr, pricePromoStr, cuotaInicial, cuotaInicialStr, solo12Meses,
    cuotas12, cuotas12Str, cuotas6Str, cuotas8Str,
  } = pricing;
  const selected = entry === "credit" ? financierasDisponibles.find(({ id }) => id === selectedId) : undefined;
  const formValid = status?.isValid && (selected?.tipo !== "autovalidacion" || status.autovalidacionStatus === "aprobado");
  const running = validation?.validPhase === "running";

  useLayoutEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [entry, selected?.id]);

  function selectProvider(financiera?: Financiera) {
    setSelectedId(financiera?.id);
    setStatus(undefined);
    setValidation(undefined);
  }

  function buyForCash() {
    trackLead({ content_type: "product", content_ids: [product.id], content_name: product.nombre, value: contado || 0, currency: "COP" });
    window.open(buildWhatsAppUrl(phoneNumber, buildProductWhatsAppMessage({ nombre })), "_blank", "noopener,noreferrer");
  }

  function requestCredit() {
    if (!selected || !status || !formValid) return;
    const message = appendConsentEvidence(buildCreditoWhatsAppMessage({
      financiera: selected,
      nombre,
      precioStr: showPromoPrice ? pricePromoStr : priceRegularStr,
      cuotaInicialStr,
      solo12Meses,
      cuotas12Str,
      cuotas6Str,
      cuotas8Str,
      formData: status.formData,
    }));
    trackLead({
      content_type: "product",
      content_ids: [product.id],
      content_name: product.nombre,
      value: product.cuotas6 || product.cuotas8 || 0,
      currency: "COP",
    });
    recordLegalConsent("credit");
    window.open(buildWhatsAppUrl(phoneNumber, message), "_blank", "noopener,noreferrer");
  }

  return (
    <Modal show onHide={onClose} animation={false} centered scrollable dialogClassName="product-purchase-dialog" aria-labelledby="purchase-title" restoreFocusOptions={{ preventScroll: true }}>
      <Modal.Body>
        <div className="purchase-close">
          <button type="button" className="product-text-button" onClick={onClose}>Cerrar</button>
        </div>
        <h2 id="purchase-title" ref={title} tabIndex={-1}>
          {entry === "buy" ? "Cómo quieres comprar" : selected?.nombre ?? "Selecciona una financiera"}
        </h2>
        <p className="purchase-product-name">{nombre}</p>
        {entry === "buy" ? (
          <>
            <div className="purchase-option">
              <h3>Contado</h3>
              <PriceDisplay variant="catalog" der={pricing} />
              {priceRegularStr !== "—" && <p>Precio de referencia · COP</p>}
              <button type="button" className="product-button product-button-primary" onClick={buyForCash}>Comprar por WhatsApp</button>
            </div>
            {tieneFinanciacion && (
              <div className="purchase-option">
                <p>Crédito sujeto a aprobación</p>
                <button type="button" className="product-button" onClick={() => setEntry("credit")}>Ver opciones de financiación</button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="purchase-credit-note">Crédito sujeto a aprobación</p>
            {selected ? (
              <>
                <CreditForm
                  key={selected.id}
                  financiera={selected}
                  contado={contado}
                  productType={productType}
                  productName={nombre}
                  onValidSubmit={requestCredit}
                  onStatusChange={setStatus}
                  onValidacionStatusChange={setValidation}
                  onSwitchFinanciera={(id) => selectProvider(financierasDisponibles.find((option) => option.id === id))}
                />
                <div className="purchase-form-actions">
                  <button type="button" className="product-button" onClick={() => selectProvider()}>Cambiar financiera</button>
                  <button type="button" className="product-button product-button-primary" onClick={requestCredit} disabled={!formValid || running} aria-busy={running}>
                    {running ? "Validando…" : "Enviar por WhatsApp"}
                  </button>
                </div>
              </>
            ) : tieneFinanciacion ? (
              <>
                <FinancieraGrid financierasDisponibles={financierasDisponibles} onSelect={selectProvider} />
                <p className="purchase-credit-note">Opciones según el equipo. Confirma las condiciones con la financiera.</p>
                {mostrarPlanCuotas && (
                  <details className="purchase-installments">
                    <summary>Ver cuotas informadas para este equipo</summary>
                    <PlanCuotas {...{ cuotaInicial, cuotaInicialStr, solo12Meses, cuotas12, cuotas12Str, cuotas6Str, cuotas8Str }} />
                    <p>Cuotas estimadas sujetas a validación crediticia.</p>
                  </details>
                )}
                {initialEntry === "buy" && (
                  <button type="button" className="product-text-button" onClick={() => setEntry("buy")}>Volver a opciones de compra</button>
                )}
              </>
            ) : <p>No hay financiación disponible para este equipo.</p>}
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
