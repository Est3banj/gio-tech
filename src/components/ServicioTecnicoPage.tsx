import { useContext, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_WHATSAPP_NUMBER, WhatsappNumberContext } from '../contexts/whatsapp-number-context';
import { PUTUMAYO_MUNICIPALITIES, type PutumayoMunicipality } from '../data/repair-prices';
import { useConfig } from '../hooks/useConfig';
import { recordLegalConsent } from '../services/legal-consent.service';
import { appendConsentEvidence, buildWhatsAppUrl } from '../utils/whatsapp-messages';
import ConsentCheckbox from './ConsentCheckbox';
import { DEFAULT_FOOTER_ADDRESS, DEFAULT_MAPS_URL, DEFAULT_STORE_HOURS } from './Footer';
import './servicio-tecnico-page.css';

export const FACEBOOK_REPAIR_VIDEO_URL = 'https://www.facebook.com/share/v/1EeYRgs6MY/?mibextid=wwXIfr';

interface ServicioTecnicoPageProps {
  videoSrc?: string;
  posterSrc?: string;
  facebookUrl?: string;
}

const REPAIR_BRANDS = [
  { id: 'apple', name: 'Apple', defaultModel: 'iPhone 13' },
  { id: 'samsung', name: 'Samsung', defaultModel: 'Galaxy A54' },
  { id: 'xiaomi', name: 'Xiaomi', defaultModel: 'Redmi Note 13 Pro' },
  { id: 'motorola', name: 'Motorola', defaultModel: 'Moto G54' },
  { id: 'tecno', name: 'Tecno', defaultModel: 'Spark 20' },
  { id: 'infinix', name: 'Infinix', defaultModel: 'Hot 40 Pro' },
  { id: 'huawei', name: 'Huawei', defaultModel: 'Nova Y70' },
  { id: 'vivo', name: 'Vivo', defaultModel: 'Vivo Y35' },
  { id: 'oppo', name: 'Oppo', defaultModel: 'Reno 11' },
  { id: 'realme', name: 'Realme', defaultModel: 'Realme C55' },
  { id: 'zte', name: 'ZTE', defaultModel: 'Blade V40' },
  { id: 'otra', name: 'Otra', defaultModel: '' },
];

const REPAIR_FAILURES = [
  { id: 'pantalla', label: 'Pantalla o Visor roto' },
  { id: 'bateria', label: 'Batería o no retiene carga' },
  { id: 'pin_carga', label: 'Pin de carga o no conecta' },
  { id: 'placa_no_prende', label: 'No prende o falla en placa' },
  { id: 'mojado', label: 'Equipo mojado o daño por líquido' },
  { id: 'camara_audio', label: 'Cámaras o micrófonos' },
  { id: 'mantenimiento', label: 'Mantenimiento preventivo' },
  { id: 'otra', label: 'Otra falla técnica' },
];

export default function ServicioTecnicoPage({
  videoSrc,
  posterSrc,
  facebookUrl = FACEBOOK_REPAIR_VIDEO_URL,
}: ServicioTecnicoPageProps) {
  const phoneNumber = useContext(WhatsappNumberContext) || DEFAULT_WHATSAPP_NUMBER;
  const { config } = useConfig();
  const address = config.direccion?.trim() || DEFAULT_FOOTER_ADDRESS;
  const hours = config.horarios?.trim() || DEFAULT_STORE_HOURS;
  const mapsUrl = config.mapsUrl?.trim() || DEFAULT_MAPS_URL;
  const [brandId, setBrandId] = useState(REPAIR_BRANDS[0].id);
  const [model, setModel] = useState(REPAIR_BRANDS[0].defaultModel);
  const [failureId, setFailureId] = useState(REPAIR_FAILURES[0].id);
  const [name, setName] = useState('');
  const [municipality, setMunicipality] = useState<PutumayoMunicipality>('Puerto Asís');
  const [symptoms, setSymptoms] = useState('');
  const [hasConsent, setHasConsent] = useState(false);

  function selectBrand(id: string) {
    setBrandId(id);
    if (!model || REPAIR_BRANDS.some((brand) => brand.defaultModel === model)) {
      setModel(REPAIR_BRANDS.find((brand) => brand.id === id)?.defaultModel ?? '');
    }
  }

  function quoteUrl() {
    const brandName = REPAIR_BRANDS.find((brand) => brand.id === brandId)?.name ?? 'Otra Marca';
    const failureLabel = REPAIR_FAILURES.find((failure) => failure.id === failureId)?.label ?? 'Falla técnica';

    let message = `🛠️ *SOLICITUD DE COTIZACIÓN - SERVICIO TÉCNICO GIO TECH*\n\n`;
    if (name.trim() || municipality.trim()) {
      message += `👤 *Datos del Cliente:*\n`;
      if (name.trim()) message += `▸ Nombre: ${name.trim()}\n`;
      if (municipality.trim()) message += `▸ Municipio: ${municipality.trim()}\n`;
      message += `\n`;
    }
    message += `📱 *Dispositivo:*\n`;
    message += `▸ Marca: ${brandName}\n`;
    message += `▸ Modelo: ${model.trim() || 'No especificado'}\n\n`;
    message += `🔧 *Falla o Síntoma:*\n`;
    message += `▸ Diagnóstico inicial: ${failureLabel}\n`;
    if (symptoms.trim()) message += `▸ Detalle del síntoma: ${symptoms.trim()}\n`;
    message += `\n`;
    message += `📍 *Sede Física:* ${address}\n`;
    message += `Hola, deseo consultar disponibilidad de repuestos en bodega y cotización para mi equipo.`;

    return buildWhatsAppUrl(phoneNumber, appendConsentEvidence(message));
  }

  function handleQuote(event: MouseEvent<HTMLAnchorElement>) {
    if (!hasConsent) {
      event.preventDefault();
      return;
    }
    recordLegalConsent('service');
  }

  return (
    <div className="repair-page">
      <div className="repair-container">
        <div className="repair-layout">
          <div className="repair-intro">
            <h1>Servicio técnico en Puerto Asís</h1>
            <p>Cuéntanos qué le pasa a tu equipo. Consulta la disponibilidad de repuestos y la cotización con el técnico por WhatsApp.</p>

            <section className="repair-store" aria-labelledby="repair-store-title">
              <h2 id="repair-store-title">Laboratorio GIO TECH</h2>
              <address>{address}</address>
              <p>{hours}</p>
              <div className="repair-links">
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a>
                <Link to="/terminos#garantias">Garantía por escrito</Link>
              </div>
            </section>
          </div>

          <section className="repair-quote" aria-labelledby="repair-quote-title">
            <h2 id="repair-quote-title">Solicita una cotización</h2>
            <p>Indica el modelo y la falla para que el técnico pueda revisar tu solicitud.</p>

            <div className="repair-fields">
              <div className="repair-field">
                <label htmlFor="repair-brand">Marca del dispositivo</label>
                <select id="repair-brand" value={brandId} onChange={(event) => selectBrand(event.target.value)}>
                  {REPAIR_BRANDS.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                </select>
              </div>
              <div className="repair-field">
                <label htmlFor="repair-model">Modelo exacto</label>
                <input id="repair-model" type="text" value={model} placeholder="Ej.: Galaxy A54" onChange={(event) => setModel(event.target.value)} />
              </div>
              <div className="repair-field repair-field-wide">
                <label htmlFor="repair-failure">Falla o síntoma principal</label>
                <select id="repair-failure" value={failureId} onChange={(event) => setFailureId(event.target.value)}>
                  {REPAIR_FAILURES.map((failure) => <option key={failure.id} value={failure.id}>{failure.label}</option>)}
                </select>
              </div>
              <div className="repair-field">
                <label htmlFor="repair-name">Nombre completo</label>
                <input id="repair-name" type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <div className="repair-field">
                <label htmlFor="repair-municipality">Municipio</label>
                <select id="repair-municipality" value={municipality} onChange={(event) => setMunicipality(event.target.value as PutumayoMunicipality)}>
                  {PUTUMAYO_MUNICIPALITIES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <div className="repair-field repair-field-wide">
                <label htmlFor="repair-symptoms">Detalle de la falla <span>(opcional)</span></label>
                <textarea id="repair-symptoms" rows={2} placeholder="Ej.: el táctil no responde después de una caída." value={symptoms} onChange={(event) => setSymptoms(event.target.value)} />
              </div>
            </div>

            <div className="repair-submit">
              <ConsentCheckbox id="repair-consent" checked={hasConsent} onChange={setHasConsent} />
              <a
                className="repair-cta"
                href={hasConsent ? quoteUrl() : undefined}
                role={hasConsent ? undefined : 'link'}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!hasConsent}
                aria-describedby="repair-quote-help"
                onClick={handleQuote}
              >
                <i className="bi bi-whatsapp" aria-hidden="true" /> Cotizar por WhatsApp
              </a>
              <p id="repair-quote-help">
                {hasConsent ? 'Podrás revisar el mensaje en WhatsApp antes de enviarlo.' : 'Autoriza el tratamiento de datos para habilitar el enlace.'}
              </p>
            </div>
          </section>
        </div>

        {(videoSrc || facebookUrl) && (
          <section className="repair-lab" aria-labelledby="repair-lab-title">
            <h2 id="repair-lab-title">El laboratorio en acción</h2>
            {videoSrc && (
              <video controls playsInline preload="none" poster={posterSrc} aria-label="Video del laboratorio GIO TECH">
                <source src={videoSrc} type="video/mp4" />
                Tu navegador no soporta la reproducción de este video.
              </video>
            )}
            {facebookUrl && (
              <a href={facebookUrl} target="_blank" rel="noopener noreferrer">Ver video del laboratorio en Facebook</a>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
