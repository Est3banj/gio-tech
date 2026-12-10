import { describe, it, expect } from 'vitest'
import {
  seleccionarDestacados,
  seleccionarDestacadosMarcados,
  seleccionarProductosHome,
  mezclarPorVisita,
  RECOMENDADOS_POOL,
} from './featured-products'
import type { Product } from '../types'

function prod(id: string): Product {
  return { id, nombre: `Producto ${id}` } as unknown as Product
}

const productos = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map(prod)

const d1 = new Date('2026-08-15T12:00:00')
const d2 = new Date('2026-08-16T12:00:00')

const firestoreIds = [
  '07M5ugBdQ600YTxeufce',
  '1INLnbyqToxw8OC7qR68',
  '4AGNJuD7YMb5wz3FG0fg',
  '4AUiZMTVyyNTr0Bx1grV',
  '9NxNUgHiKzkNWheuhFml',
  'BPtWSYCAir1bmC1k4aa9',
  '7fLdojxmlatExf7ZjgsS',
  'KWS4CNiWisJP71yVzYsy',
  'FqtTcaF6QK8OE2d2Bw05',
  'AjMwU8obJqlmi7DaHXDO',
]

const ids = (r: Product[]) => r.map((p) => p.id)

/** Producto con imagen y categoría por defecto, para los tests del home. */
function prodHome(id: string, extra: Partial<Product> = {}): Product {
  return {
    id,
    nombre: `Producto ${id}`,
    categoria: 'Celulares',
    imagen: `https://img.test/${id}.webp`,
    ...extra,
  } as unknown as Product
}

/** hero + tarjetas tal como los ve la sección "Equipos destacados". */
function salenDelHome(r: { hero?: Product; featured: Product[] }): Product[] {
  return [r.hero, ...r.featured].filter((p): p is Product => Boolean(p))
}

describe('seleccionarDestacados', () => {
  it('devuelve [] cuando no hay productos', () => {
    expect(seleccionarDestacados([], d1)).toEqual([])
  })

  it('mismo día → misma lista (consistencia compartida)', () => {
    const r1 = seleccionarDestacados(productos, d1)
    const r1b = seleccionarDestacados(productos, d1)
    expect(ids(r1)).toEqual(ids(r1b))
  })

  it('rota al cambiar el día (con ids reales de Firestore)', () => {
    const productosFirestore = firestoreIds.map(prod)
    const r1 = seleccionarDestacados(productosFirestore, d1)
    const r2 = seleccionarDestacados(productosFirestore, d2)
    expect(ids(r1)).not.toEqual(ids(r2))
  })

  it('días consecutivos → listas distintas (4 días seguidos, catálogo completo)', () => {
    const vistas = new Set<string>()
    for (let dia = 0; dia < 4; dia++) {
      const fecha = new Date(2026, 7, 15 + dia, 12)
      vistas.add(ids(seleccionarDestacados(productos, fecha)).join('|'))
    }
    expect(vistas.size).toBe(4)
  })

  it('alcanza todo el pool: más de 4 productos distintos en 10 días', () => {
    const vistos = new Set<string>()
    for (let dia = 0; dia < 10; dia++) {
      const fecha = new Date(2026, 7, 15 + dia, 12)
      ids(seleccionarDestacados(productos, fecha)).forEach((id) => vistos.add(id))
    }
    expect(vistos.size).toBeGreaterThan(4)
  })

  it('devuelve exactamente `count` cuando hay inventario', () => {
    const r = seleccionarDestacados(productos, d1)
    expect(r).toHaveLength(4)
    expect(new Set(ids(r)).size).toBe(4)
  })

  it('nunca devuelve más productos de los que existen', () => {
    const pocos = productos.slice(0, 3)
    const r = seleccionarDestacados(pocos, d1)
    expect(r).toHaveLength(3)
  })

  it('nunca duplica ids aunque el catálogo tenga repetidos', () => {
    const repetidos = [prod('x'), prod('x'), prod('y'), prod('z')]
    const r = seleccionarDestacados(repetidos, d1)
    expect(new Set(ids(r)).size).toBe(r.length)
  })
})

describe('mezclarPorVisita', () => {
  it('misma semilla → mismo orden (estable durante la visita)', () => {
    const a = ids(mezclarPorVisita(productos, 0.42))
    const b = ids(mezclarPorVisita(productos, 0.42))
    expect(a).toEqual(b)
  })

  it('semilla distinta → orden distinto (cada visita muestra otra cara)', () => {
    const a = ids(mezclarPorVisita(productos, 0.11))
    const b = ids(mezclarPorVisita(productos, 0.93))
    expect(a).not.toEqual(b)
  })

  it('es una permutación: conserva todos los elementos, sin duplicar ni perder', () => {
    const r = ids(mezclarPorVisita(productos, 0.7))
    expect(r).toHaveLength(productos.length)
    expect(new Set(r).size).toBe(productos.length)
    expect([...r].sort()).toEqual([...ids(productos)].sort())
  })

  it('no muta el array de entrada', () => {
    const entrada = ids(productos)
    mezclarPorVisita(productos, 0.33)
    expect(ids(productos)).toEqual(entrada)
  })

  it('con el pool de la ficha: subconjuntos distintos por semilla', () => {
    const pool = [...productos]
    const visitas = new Set<string>()
    for (let v = 0; v < 5; v++) {
      const seis = mezclarPorVisita(pool, (v + 1) * 0.17).slice(0, 6)
      visitas.add(ids(seis).join('|'))
    }
    expect(visitas.size).toBe(5)
    expect(RECOMENDADOS_POOL).toBeGreaterThan(6)
  })
})

describe('seleccionarDestacadosMarcados', () => {
  const seisMarcados = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((id) =>
    prodHome(id, { esDestacado: true }),
  )
  const cincoSinMarcar = ['u1', 'u2', 'u3', 'u4', 'u5'].map((id) => prodHome(id))

  it('0 marcados → null (el caller cae en el comportamiento legacy)', () => {
    expect(seleccionarDestacadosMarcados(productos, d1)).toBeNull()
    expect(seleccionarDestacadosMarcados(cincoSinMarcar, d1)).toBeNull()
  })

  it('con marcados: solo salen marcados, aunque el resto del catálogo exista', () => {
    const r = seleccionarDestacadosMarcados([...seisMarcados, ...cincoSinMarcar], d1)
    expect(r).toHaveLength(4)
    expect(r!.every((p) => p.esDestacado)).toBe(true)
  })

  it('marcados < 4: se completan hasta FEATURED_COUNT sin duplicados ni re-incluir marcados', () => {
    const dosMarcados = ['m1', 'm2'].map((id) => prodHome(id, { esDestacado: true }))
    const r = seleccionarDestacadosMarcados([...dosMarcados, ...cincoSinMarcar], d1)
    expect(r).toHaveLength(4)
    expect(new Set(ids(r!)).size).toBe(4)
    expect(ids(r!)).toContain('m1')
    expect(ids(r!)).toContain('m2')
    expect(r!.filter((p) => p.esDestacado)).toHaveLength(2)
    expect(r!.filter((p) => !p.esDestacado)).toHaveLength(2)
  })

  it('más de 4 marcados → rotan 4 por día (día distinto, subconjunto distinto)', () => {
    // ids estilo Firestore (20 chars): el hash FNV-1a solo permuta bien con
    // ids largos, igual que en los tests de rotación legacy de arriba.
    const largos = firestoreIds.slice(0, 6).map((id) => prodHome(id, { esDestacado: true }))
    const vistos = new Set<string>()
    for (let dia = 0; dia < 4; dia++) {
      const fecha = new Date(2026, 7, 15 + dia, 12)
      const r = seleccionarDestacadosMarcados(largos, fecha)
      expect(r).toHaveLength(4)
      vistos.add(ids(r!).join('|'))
    }
    expect(vistos.size).toBeGreaterThan(1)
  })

  it('determinismo: mismo día → exactamente la misma lista', () => {
    const catalogo = [...seisMarcados, ...cincoSinMarcar]
    expect(ids(seleccionarDestacadosMarcados(catalogo, d1)!)).toEqual(
      ids(seleccionarDestacadosMarcados(catalogo, d1)!),
    )
  })

  it('nunca duplica ids aunque el catálogo tenga repetidos', () => {
    const repetidos = [prodHome('x', { esDestacado: true }), prodHome('x', { esDestacado: true }), prodHome('y', { esDestacado: true }), prodHome('z')]
    const r = seleccionarDestacadosMarcados(repetidos, d1)
    expect(new Set(ids(r!)).size).toBe(r!.length)
  })
})

describe('seleccionarProductosHome', () => {
  it('modo manual: manda la selección del admin, sin los regex forzados', () => {
    const catalogo = [
      prodHome('iphone', { nombre: 'iPhone 17 Pro Max 512 GB' }),
      prodHome('redmi', { nombre: 'Redmi Note 15 Pro+ 256 GB' }),
      ...['m1', 'm2', 'm3', 'm4'].map((id) => prodHome(id, { esDestacado: true })),
    ]
    const { hero, featured } = seleccionarProductosHome(catalogo, d1)
    const salen = salenDelHome({ hero, featured })
    expect(salen).toHaveLength(4)
    expect(salen.every((p) => p.esDestacado)).toBe(true)
    expect(ids(featured)).not.toContain('iphone')
    expect(ids(featured)).not.toContain('redmi')
  })

  it('modo manual: hero y destacados salen de los marcados (mismo día → misma lista)', () => {
    const catalogo = [
      ...['m1', 'm2', 'm3', 'm4'].map((id) => prodHome(id, { esDestacado: true })),
      ...['u1', 'u2'].map((id) => prodHome(id)),
    ]
    const a = seleccionarProductosHome(catalogo, d1)
    const b = seleccionarProductosHome(catalogo, d1)
    expect(ids(salenDelHome(a))).toEqual(ids(salenDelHome(b)))
    expect(salenDelHome(a).every((p) => p.esDestacado)).toBe(true)
  })

  it('modo manual con marcados < 4: se completan hasta 4, sin duplicar', () => {
    const catalogo = [
      prodHome('m1', { esDestacado: true }),
      prodHome('m2', { esDestacado: true }),
      ...['u1', 'u2', 'u3', 'u4', 'u5'].map((id) => prodHome(id)),
    ]
    const salen = salenDelHome(seleccionarProductosHome(catalogo, d1))
    expect(salen).toHaveLength(4)
    expect(new Set(ids(salen)).size).toBe(4)
    expect(ids(salen)).toContain('m1')
    expect(ids(salen)).toContain('m2')
  })

  it('modo manual: la foto de financiación sigue disponible desde el catálogo completo', () => {
    // 4 marcados (todos iPhone) → el pool manual no incluye android alguno,
    // pero la sección de financiación no debe quedarse sin foto.
    const catalogo = [
      ...['m1', 'm2', 'm3', 'm4'].map((id) =>
        prodHome(id, { esDestacado: true, marca: 'Apple', nombre: `iPhone 17 ${id}` }),
      ),
      prodHome('android', { marca: 'Xiaomi', nombre: 'Redmi Note 14' }),
    ]
    const { hero, financeImage } = seleccionarProductosHome(catalogo, d1)
    expect(hero?.esDestacado).toBe(true)
    expect(financeImage?.id).toBe('android')
  })

  it('modo legacy (0 marcados): conserva hero y los dos modelos forzados por regex', () => {
    const catalogo = [
      prodHome('iphone', { nombre: 'iPhone 17 Pro Max 512 GB' }),
      prodHome('samsung', { nombre: 'Samsung Galaxy S26 Ultra' }),
      prodHome('redmi', { nombre: 'Redmi Note 15 Pro+ 256 GB' }),
      prodHome('otro', { nombre: 'Moto G2026' }),
    ]
    const { hero, featured } = seleccionarProductosHome(catalogo, d1)
    expect(hero?.id).toBe('samsung')
    expect(ids(featured)).toEqual(['redmi', 'iphone'])
  })

  it('modo manual: rota entre días distintos (más de 4 marcados)', () => {
    // ids estilo Firestore: el hash FNV-1a necesita ids largos para permutar.
    const catalogo = firestoreIds.slice(0, 6).map((id) =>
      prodHome(id, { esDestacado: true }),
    )
    const vistos = new Set<string>()
    for (let dia = 0; dia < 4; dia++) {
      const fecha = new Date(2026, 7, 15 + dia, 12)
      vistos.add(ids(salenDelHome(seleccionarProductosHome(catalogo, fecha))).join('|'))
    }
    expect(vistos.size).toBeGreaterThan(1)
  })
})
