import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ServicioTecnicoPage, { FACEBOOK_REPAIR_VIDEO_URL } from './ServicioTecnicoPage';
import { WhatsappNumberContext } from '../contexts/whatsapp-number-context';
import { AUTHORIZE_DATA_LABEL } from '../data/legal-copy';
import { PUTUMAYO_MUNICIPALITIES } from '../data/repair-prices';
import { useConfig } from '../hooks/useConfig';
import { getLegalConsentRecords } from '../services/legal-consent.service';
import { DEFAULT_STORE_HOURS } from './Footer';
import { DEFAULT_MAPS_URL, DEFAULT_STORE_ADDRESS } from '../data/store-location';

vi.mock('../hooks/useConfig', () => ({ useConfig: vi.fn() }));

const whatsappNumber = '573001112233';

function renderService(props: React.ComponentProps<typeof ServicioTecnicoPage> = {}) {
  return render(
    <MemoryRouter>
      <WhatsappNumberContext.Provider value={whatsappNumber}>
        <ServicioTecnicoPage {...props} />
      </WhatsappNumberContext.Provider>
    </MemoryRouter>,
  );
}

const quote = () => screen.getByRole('link', { name: 'Cotizar por WhatsApp' });
const consent = () => screen.getByRole('checkbox', { name: AUTHORIZE_DATA_LABEL });

describe('Servicio técnico', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(useConfig).mockReturnValue({ config: {}, isLoading: false, error: null });
  });

  it('muestra un formulario de cotización sin precios ni una promesa de respuesta', () => {
    const { container } = renderService();
    expect(screen.getByRole('heading', { level: 1, name: 'Servicio técnico en Puerto Asís' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Solicita una cotización' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$\s*\d+|\d{2,3}\.000\s*COP|5 minutos/i);
  });

  it('mantiene las 12 marcas y sugiere el modelo sin pisar el modelo editado', () => {
    renderService();
    const select = screen.getByLabelText('Marca del dispositivo');
    const model = screen.getByLabelText('Modelo exacto');
    expect(within(select).getAllByRole('option').map((option) => option.getAttribute('value')))
      .toEqual(['apple', 'samsung', 'xiaomi', 'motorola', 'tecno', 'infinix', 'huawei', 'vivo', 'oppo', 'realme', 'zte', 'otra']);
    expect(select).toHaveValue('apple');
    fireEvent.change(select, { target: { value: 'xiaomi' } });
    expect(model).toHaveValue('Redmi Note 13 Pro');
    fireEvent.change(model, { target: { value: 'Mi modelo exacto' } });
    fireEvent.change(select, { target: { value: 'otra' } });
    expect(model).toHaveValue('Mi modelo exacto');
  });

  it('mantiene las ocho fallas y todos los municipios disponibles', () => {
    renderService();
    const failure = screen.getByLabelText('Falla o síntoma principal');
    const municipality = screen.getByLabelText('Municipio');
    expect(within(failure).getAllByRole('option').map((option) => option.getAttribute('value')))
      .toEqual(['pantalla', 'bateria', 'pin_carga', 'placa_no_prende', 'mojado', 'camara_audio', 'mantenimiento', 'otra']);
    expect(within(municipality).getAllByRole('option')).toHaveLength(PUTUMAYO_MUNICIPALITIES.length);
    expect(municipality).toHaveValue('Puerto Asís');
  });

  it('arma el enlace con todos los datos, el número del contexto y la evidencia', () => {
    renderService();
    fireEvent.change(screen.getByLabelText('Marca del dispositivo'), { target: { value: 'samsung' } });
    fireEvent.change(screen.getByLabelText('Modelo exacto'), { target: { value: 'Galaxy S24' } });
    fireEvent.change(screen.getByLabelText('Falla o síntoma principal'), { target: { value: 'mojado' } });
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Laura Restrepo' } });
    fireEvent.change(screen.getByLabelText('Municipio'), { target: { value: 'Orito' } });
    fireEvent.change(screen.getByLabelText(/Detalle de la falla/), { target: { value: 'Se cayó y parpadea en verde' } });
    fireEvent.click(consent());

    const url = new URL(quote().getAttribute('href')!);
    expect(url.origin + url.pathname).toBe(`https://wa.me/${whatsappNumber}`);
    const message = url.searchParams.get('text');
    expect(message).toContain(`▸ Nombre: Laura Restrepo\n▸ Municipio: Orito`);
    expect(message).toContain(`▸ Marca: Samsung\n▸ Modelo: Galaxy S24`);
    expect(message).toContain(`▸ Diagnóstico inicial: Equipo mojado o daño por líquido\n▸ Detalle del síntoma: Se cayó y parpadea en verde`);
    expect(message).toContain(`*Sede Física:* ${DEFAULT_STORE_ADDRESS}`);
    expect(message).toContain('Autorizacion de datos aceptada');
    expect(getLegalConsentRecords()).toHaveLength(0);
  });

  it('habilita y revoca el enlace al cambiar el consentimiento; registra solo al activarlo', () => {
    renderService();
    expect(quote()).toHaveAttribute('aria-disabled', 'true');
    expect(quote()).not.toHaveAttribute('href');
    fireEvent.click(quote());
    expect(getLegalConsentRecords()).toHaveLength(0);

    fireEvent.click(consent());
    expect(quote()).toHaveAttribute('href');
    expect(new URL(quote().getAttribute('href')!).searchParams.get('text')).not.toContain('Detalle del síntoma');
    fireEvent.click(consent());
    expect(quote()).not.toHaveAttribute('href');
    expect(getLegalConsentRecords()).toHaveLength(0);

    fireEvent.click(consent());
    document.addEventListener('click', (event) => event.preventDefault(), { once: true });
    fireEvent.click(quote());
    expect(getLegalConsentRecords()).toEqual([expect.objectContaining({ form: 'service' })]);
  });

  it('muestra la sede, el horario, Maps y el enlace a la garantía escrita', () => {
    renderService();
    expect(screen.getByText(DEFAULT_STORE_ADDRESS)).toBeInTheDocument();
    expect(screen.getByText(DEFAULT_STORE_HOURS)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver en Google Maps' })).toHaveAttribute('href', DEFAULT_MAPS_URL);
    expect(screen.getByRole('link', { name: 'Garantía por escrito' })).toHaveAttribute('href', '/terminos#garantias');
  });

  it('usa los datos de sede configurados tanto en la vista como en la cotización', () => {
    const mapsUrl = 'https://maps.google.com/?q=GIO';
    vi.mocked(useConfig).mockReturnValue({
      config: { direccion: 'Dirección configurada', horarios: 'Horario configurado', mapsUrl },
      isLoading: false,
      error: null,
    });
    renderService();
    expect(screen.getByText('Dirección configurada')).toBeInTheDocument();
    expect(screen.getByText('Horario configurado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver en Google Maps' })).toHaveAttribute('href', mapsUrl);
    fireEvent.click(consent());
    expect(new URL(quote().getAttribute('href')!).searchParams.get('text')).toContain('*Sede Física:* Dirección configurada');
  });

  it('conserva un enlace nativo al video existente sin iframe ni reproducción automática', () => {
    const { container } = renderService();
    expect(screen.getByRole('heading', { name: 'El laboratorio en acción' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Ver video del laboratorio en Facebook' });
    expect(link).toHaveAttribute('href', FACEBOOK_REPAIR_VIDEO_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelector('iframe, video')).toBeNull();
  });

  it('usa el reproductor nativo solo cuando se provee una fuente', () => {
    const { container } = renderService({
      videoSrc: '/videos/reparacion-iphone.mp4',
      posterSrc: '/images/poster-iphone.webp',
    });
    const video = container.querySelector('video');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('poster', '/images/poster-iphone.webp');
    expect(video?.querySelector('source')).toHaveAttribute('src', '/videos/reparacion-iphone.mp4');
  });
});
