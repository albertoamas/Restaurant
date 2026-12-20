export interface ChartPalette {
  /**
   * 8 colores de identidad (sucursales, categorías), en el orden validado: bermellón, azul,
   * mostaza, verde, violeta, turquesa, canela, rosa. Se asignan en orden fijo, nunca por ranking.
   */
  series:   string[];
  /** Colores por significado: los mismos en todas las pestañas. */
  sales:    string;
  expenses: string;
  profit:   string;
  orders:   string;
  /** Rojo de pérdida (polaridad negativa), distinto del bermellón de ventas. */
  loss:     string;
  /** Reservado para relleno u "Otros": nunca una serie con nombre. */
  gray:     string;
  /** Línea de grilla (`CartesianGrid`), tenue sobre la superficie de cada tema. */
  grid:     string;
  /** Texto de ejes: el gris cálido de la marca (`--text-muted`). */
  tick:     string;
  /**
   * Superficie de la tarjeta del gráfico (`--surface-card`). Anillo alrededor de marcas que se
   * superponen (el punto activo de dos líneas que se cruzan), para que no se fundan.
   */
  surface:  string;
}

/**
 * Los colores viven en `styles/index.css` (`--chart-1` a `--chart-8`, con su versión oscura y
 * la nota de validación): aquí solo se nombran por su papel. Recharts acepta `var(...)` en
 * relleno y trazo, así que el tema se sigue sin leer el DOM.
 */
const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--chart-${n})`);

const PALETTE: ChartPalette = {
  series:   SERIES,
  sales:    SERIES[0],
  // Gastos en rojo: nunca comparten gráfico con ventas (bermellón), solo con el verde de ganancia.
  expenses: 'var(--chart-expense)',
  profit:   SERIES[3],
  orders:   SERIES[4],
  loss:     'var(--chart-loss)',
  gray:     'var(--chart-other)',
  grid:     'var(--chart-grid)',
  tick:     'var(--text-muted)',
  surface:  'var(--surface-card)',
};

export const TICK_SIZE    = 11;

/** Paleta de gráficos por papel. Es la misma en los dos temas: las variables cambian solas. */
export function useChartColors(): ChartPalette {
  return PALETTE;
}

/** Los 8 colores de identidad para gráficos categóricos, en el orden validado. */
export function useBarColors(): string[] {
  return useChartColors().series;
}
