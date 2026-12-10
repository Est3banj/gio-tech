import { FINANCIERAS } from "../../data/financieras";
import type { Financiera } from "../../types";

interface FinancieraGridProps {
  financierasDisponibles: Financiera[];
  onSelect: (financiera: Financiera) => void;
}

export default function FinancieraGrid({ financierasDisponibles, onSelect }: FinancieraGridProps) {
  return (
    <ul className="purchase-providers" aria-label="Financieras">
      {FINANCIERAS.map((provider) => {
        const available = financierasDisponibles.some(({ id }) => id === provider.id);
        return (
          <li key={provider.id}>
            <button
              type="button"
              className={`purchase-provider${available ? "" : " financiera-card-disabled"}`}
              disabled={!available}
              onClick={() => onSelect(provider)}
            >
              <strong>{provider.nombre}</strong>
              <span>{provider.tipo === "autovalidacion" ? "Autovalidación" : "Asesor"}</span>
              {!available && <span>No disponible para este equipo</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
