import type { StoreConfig } from "../types";

export const DEFAULT_STORE_STREET = "Cra. 32 #13 36";
export const DEFAULT_STORE_ADDRESS = `${DEFAULT_STORE_STREET}, Puerto Asís, Putumayo`;
export const DEFAULT_STORE_QUERY = `GIO TECH, ${DEFAULT_STORE_ADDRESS}`;

function mapsSearch(query: string) {
  const params = new URLSearchParams({ api: "1", query });
  return `https://www.google.com/maps/search/?${params}`;
}

export const DEFAULT_MAPS_URL = mapsSearch(DEFAULT_STORE_QUERY);

function isDefaultAddress(value: string) {
  const text = value.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[,\s]+/g, " ").toLowerCase().trim();
  return /^(?:gio tech )?(?:cra\.?|carrera) 32 *#? *13[ -]+36(?: puerto asis(?: putumayo)?)?(?: colombia)?$/.test(text);
}

function isDefaultMapsSearch(value: string) {
  try {
    const url = new URL(value);
    const knownHost = ["maps.google.com", "www.google.com", "google.com"].includes(url.hostname);
    const path = url.pathname.replace(/\/$/, "");
    const isSearch = path === "/maps" || path === "/maps/search" || (url.hostname === "maps.google.com" && path === "");
    const query = url.searchParams.get("query") ?? url.searchParams.get("q");
    return knownHost && isSearch && Boolean(query && isDefaultAddress(query))
      && !url.searchParams.has("query_place_id") && !url.searchParams.has("cid");
  } catch {
    return false;
  }
}

export function resolveStoreLocation(config?: Pick<StoreConfig, "direccion" | "mapsUrl">) {
  const configuredAddress = config?.direccion?.trim();
  const defaultAddress = !configuredAddress || isDefaultAddress(configuredAddress);
  const label = defaultAddress ? DEFAULT_STORE_QUERY : configuredAddress;
  const address = defaultAddress ? DEFAULT_STORE_ADDRESS : label.replace(/^gio tech,\s*/i, "");
  const configuredUrl = config?.mapsUrl?.trim();
  const fallbackUrl = defaultAddress ? DEFAULT_MAPS_URL : mapsSearch(label);
  const mapsUrl = configuredUrl && !isDefaultMapsSearch(configuredUrl) ? configuredUrl : fallbackUrl;

  return { label, address, mapsUrl, streetAddress: defaultAddress ? DEFAULT_STORE_STREET : address };
}
