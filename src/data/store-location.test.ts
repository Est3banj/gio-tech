import { describe, expect, it } from "vitest";
import { DEFAULT_MAPS_URL, resolveStoreLocation } from "./store-location";

describe("sede de GIO TECH", () => {
  it("usa la búsqueda oficial con el texto exacto, sin meter el nombre en la dirección postal", () => {
    const query = "GIO TECH, Cra. 32 #13 36, Puerto Asís, Putumayo";
    const location = resolveStoreLocation();
    const url = new URL(location.mapsUrl);
    expect(`${url.origin}${url.pathname}`).toBe("https://www.google.com/maps/search/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("query")).toBe(query);
    expect(location.label).toBe(query);
    expect(location.streetAddress).toBe("Cra. 32 #13 36");
  });

  it.each([
    "https://maps.google.com/?q=Cra.+32+%2313-36,+Puerto+As%C3%ADs,+Putumayo",
    "https://maps.google.com/?q=GIO+TECH,+Cra.+32+%2313+36,+Puerto+As%C3%ADs,+Putumayo",
    "https://www.google.com/maps/search/?api=1&query=Carrera%2032%20%2313-36%2C%20Puerto%20Asis",
  ])("corrige un enlace heredado de la misma sede: %s", (mapsUrl) => {
    expect(resolveStoreLocation({ direccion: "Cra. 32 #13-36", mapsUrl })).toMatchObject({
      mapsUrl: DEFAULT_MAPS_URL,
      address: "Cra. 32 #13 36, Puerto Asís, Putumayo",
    });
  });

  it.each([
    "https://maps.google.com/?q=Av.+Siempre+Viva+742,+Bogotá",
    "https://maps.app.goo.gl/example",
    "https://www.google.com/maps/search/?api=1&query=Cra.+32+%2313+36&query_place_id=custom",
  ])("conserva un enlace personalizado o un lugar fijado: %s", (mapsUrl) => {
    const location = resolveStoreLocation({ direccion: "GIO TECH, Av. Siempre Viva 742, Bogotá", mapsUrl });
    expect(location.mapsUrl).toBe(mapsUrl);
    expect(location.streetAddress).toBe("Av. Siempre Viva 742, Bogotá");
  });

  it("busca una dirección distinta si no tiene un enlace propio", () => {
    const location = resolveStoreLocation({ direccion: "Cra. 32 #13 36, Mocoa, Putumayo" });
    expect(new URL(location.mapsUrl).searchParams.get("query")).toBe("Cra. 32 #13 36, Mocoa, Putumayo");
  });
});
