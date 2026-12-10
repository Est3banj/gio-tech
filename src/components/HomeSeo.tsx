import { useEffect } from "react";
import { DEFAULT_WHATSAPP_NUMBER } from "../contexts/whatsapp-number-context";
import { DEFAULT_FOOTER_ADDRESS, DEFAULT_STORE_HOURS } from "./Footer";

const HOME_URL = "https://giotechshop.online/";
const TITLE = "Celulares y tecnología en Puerto Asís | GIO TECH";
const DESCRIPTION = "Celulares, computadores y electrodomésticos en GIO TECH, Puerto Asís. Consulta precios de contado, crédito sujeto a aprobación y envíos a Putumayo.";

interface HomeSeoProps {
  name?: string;
  address: string;
  hours: string;
  telephone?: string;
}

export default function HomeSeo({ name, address, hours, telephone }: HomeSeoProps) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = TITLE;
    const tags = [
      ['meta[name="description"]', DESCRIPTION],
      ['meta[property="og:title"]', TITLE],
      ['meta[property="og:description"]', DESCRIPTION],
      ['meta[name="twitter:title"]', TITLE],
      ['meta[name="twitter:description"]', DESCRIPTION],
    ];
    const restoreTags = tags.map(([selector, content]) => {
      const tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) return;
      const previousContent = tag.content;
      tag.content = content;
      return () => { tag.content = previousContent; };
    });

    return () => {
      document.title = previousTitle;
      restoreTags.forEach((restore) => restore?.());
    };
  }, []);

  const store = {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    name: name || "GIO TECH",
    url: HOME_URL,
    telephone: telephone || `+${DEFAULT_WHATSAPP_NUMBER}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: address === DEFAULT_FOOTER_ADDRESS ? "Cra. 32 #13 36" : address,
      addressLocality: "Puerto Asís",
      addressRegion: "Putumayo",
      addressCountry: "CO",
    },
    // El horario editable es texto libre: solo estructuramos el horario confirmado.
    openingHours: hours === DEFAULT_STORE_HOURS ? "Mo-Sa 08:00-19:00" : undefined,
  };

  return (
    <>
      <link rel="canonical" href={HOME_URL} />
      <meta property="og:url" content={HOME_URL} />
      <meta name="twitter:url" content={HOME_URL} />
      <script type="application/ld+json">{JSON.stringify(store).replace(/</g, "\\u003c")}</script>
    </>
  );
}
