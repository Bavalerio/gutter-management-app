/** Typed domain errors for salary advances (DB-free so API code can `instanceof` them). */

export class AdelantoNoEncontradoError extends Error {
  constructor(readonly id: string) {
    super(`Adelanto no encontrado: ${id}`);
    this.name = "AdelantoNoEncontradoError";
  }
}

export class EmpleadoNoEncontradoError extends Error {
  constructor(readonly personalId: string) {
    super(`Empleado no encontrado: ${personalId}`);
    this.name = "EmpleadoNoEncontradoError";
  }
}

/** The request tried to record an advance in a currency/country other than the employee's. */
export class MonedaNoCoincideError extends Error {
  constructor(
    readonly campo: "moneda" | "pais",
    readonly recibido: string,
    readonly delEmpleado: string,
  ) {
    super(`El ${campo} del adelanto (${recibido}) debe coincidir con el del empleado (${delEmpleado})`);
    this.name = "MonedaNoCoincideError";
  }
}
