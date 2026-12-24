// Server-side public interface. Client components must NOT import this barrel
// (it pulls in the DB driver); they import "@/modules/personal/calculos",
// "@/modules/personal/adelantos-validation" and types directly.
export type {
  Empleado, AsistenciaRecord, CreateEmpleadoInput, UpdateEmpleadoInput, WeeklyAttendance,
  Adelanto, CreateAdelantoInput, UpdateAdelantoInput, Moneda, Pais,
} from "./types";

export {
  fetchEmpleados,
  fetchEmpleadoById,
  createEmpleado,
  updateEmpleado,
  deleteEmpleado,
  fetchWeekAttendance,
  upsertAsistencia,
} from "./queries";

export {
  fetchAdelantosSemana,
  createAdelanto,
  updateAdelanto,
  deleteAdelanto,
  AdelantoNoEncontradoError,
  EmpleadoNoEncontradoError,
  MonedaNoCoincideError,
  CATEGORIA_ADELANTO,
} from "./adelantos-queries";

export {
  createAdelantoSchema,
  updateAdelantoSchema,
  deleteAdelantoSchema,
  adelantosQuerySchema,
} from "./adelantos-validation";

export {
  DIAS_LABORALES_SEMANA,
  MONEDAS,
  MonedaNoSoportadaError,
  calcularSalarioBruto,
  calcularSalarioSemana,
  calcularNominaSemana,
  totalAdelantosPorEmpleado,
  totalesNetosPorMoneda,
  sumarPorMoneda,
} from "./calculos";
export type { NominaSemana, SalarioSemana, SalarioSemanaParams, TotalMoneda, TotalesNomina, TotalesPorMoneda } from "./calculos";
