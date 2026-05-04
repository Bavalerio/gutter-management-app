export type { Empleado, AsistenciaRecord, CreateEmpleadoInput, UpdateEmpleadoInput, WeeklyAttendance } from "./types";

export {
  fetchEmpleados,
  fetchEmpleadoById,
  createEmpleado,
  updateEmpleado,
  deleteEmpleado,
  fetchWeekAttendance,
  upsertAsistencia,
} from "./queries";
