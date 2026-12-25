import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PersonalClient } from "@/app/(dashboard)/personal/PersonalClient";
import { formatCurrency } from "@/lib/utils";

// Mirrors PersonalClient's own Monday/week-dates helpers so the fixtures line
// up with whatever week the component computes for "today" at test time,
// without needing to fake the system clock (which hangs userEvent + fake
// timers in this repo's jsdom setup).
function getMondayOf(d: Date): Date {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}
function toYMD(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const monday = getMondayOf(new Date());
const weekDates = Array.from({ length: 6 }, (_, i) => {
  const d = new Date(monday);
  d.setDate(monday.getDate() + i);
  return d;
});
const WEEK_START = toYMD(weekDates[0]);
const WEEK_END = toYMD(weekDates[5]);
const MID_WEEK = toYMD(weekDates[1]); // Tuesday of the displayed week
const OUTSIDE_WEEK = (() => {
  const d = new Date(monday);
  d.setDate(monday.getDate() + 30);
  return toYMD(d);
})();

const EMP = {
  id: "e1",
  nombre: "Juan Pérez",
  puesto: "Instalador",
  salario: 60000,
  pais: "CR",
  moneda: "CRC",
  activo: true,
  created_by: null,
  created_at: "",
  updated_at: "",
};

function fullAttendanceRecords(personalId: string) {
  // One full day (valor 1) for each of the 6 displayed days → valorTotal = 6.
  return weekDates.map((d, i) => ({
    id: `r${i}`,
    personal_id: personalId,
    fecha: toYMD(d),
    presente: true,
    valor: 1,
    notas: null,
    created_by: null,
    created_at: "",
  }));
}

// `swr`'s useSWR is mocked so the component renders with canned data per key,
// instead of hitting a real network layer. Tests mutate `swrState` before
// rendering to control what each hook call returns.
const { swrState, mockMutateAsistencia, mockMutateAdelantos } = vi.hoisted(() => ({
  swrState: { asistencia: undefined as unknown, adelantos: undefined as unknown, adelantosError: undefined as unknown, adelantosLoading: false },
  mockMutateAsistencia: vi.fn(),
  mockMutateAdelantos: vi.fn(),
}));

vi.mock("swr", () => ({
  default: (key: string) => {
    if (typeof key === "string" && key.startsWith("/api/asistencia")) {
      return { data: swrState.asistencia, isLoading: false, mutate: mockMutateAsistencia };
    }
    if (typeof key === "string" && key.startsWith("/api/adelantos")) {
      return { data: swrState.adelantos, error: swrState.adelantosError, isLoading: swrState.adelantosLoading, mutate: mockMutateAdelantos };
    }
    return { data: undefined, isLoading: false, mutate: vi.fn() };
  },
}));

const { mockToastSuccess, mockToastError } = vi.hoisted(() => ({
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: mockToastSuccess, error: mockToastError },
}));

function setWeekData(adelantos: unknown[] = [], records = fullAttendanceRecords(EMP.id)) {
  swrState.asistencia = { empleados: [EMP], records, weekStart: WEEK_START };
  swrState.adelantos = { adelantos, week_start: WEEK_START, week_end: WEEK_END };
  swrState.adelantosError = undefined;
  swrState.adelantosLoading = false;
}

/** Simulates the /api/adelantos fetch failing (SWR's `error` state populated, no data). */
function setWeekDataWithAdelantosError(records = fullAttendanceRecords(EMP.id)) {
  swrState.asistencia = { empleados: [EMP], records, weekStart: WEEK_START };
  swrState.adelantos = undefined;
  swrState.adelantosError = new Error("No se pudieron cargar los adelantos (status 500)");
  swrState.adelantosLoading = false;
}

/** Simulates the /api/adelantos request never having resolved yet (no data, no error, isLoading). */
function setWeekDataWithAdelantosPending(records = fullAttendanceRecords(EMP.id)) {
  swrState.asistencia = { empleados: [EMP], records, weekStart: WEEK_START };
  swrState.adelantos = undefined;
  swrState.adelantosError = undefined;
  swrState.adelantosLoading = true;
}

// Testing Library's getByText normalizes whitespace (including the
// formatCurrency uses as a thousands separator) in the DOM text it compares
// against, but NOT in the string you pass in — so the matcher must be
// pre-normalized the same way, or an exact match never happens.
function currencyText(amount: number, moneda: "CRC" | "USD"): string {
  return formatCurrency(amount, moneda).replace(/ /g, " ");
}

describe("PersonalClient — adelantos (salary advances)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  it("net pay column reflects attendance only when there are no advances", () => {
    setWeekData([]);
    const { container } = render(<PersonalClient />);
    // salario 60000 * (6/6) - 0 = 60000
    const tbody = container.querySelector("tbody")!;
    expect(within(tbody).getByText(currencyText(60000, "CRC"))).toBeInTheDocument();
  });

  it("net pay column subtracts a registered advance for the week", () => {
    setWeekData([
      { id: "a1", personal_id: EMP.id, monto: 20000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null },
    ]);
    const { container } = render(<PersonalClient />);
    // 60000 - 20000 = 40000
    const tbody = container.querySelector("tbody")!;
    expect(within(tbody).getByText(currencyText(40000, "CRC"))).toBeInTheDocument();
  });

  it("shows negative net pay in red when advances exceed gross pay", () => {
    setWeekData([
      { id: "a1", personal_id: EMP.id, monto: 90000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null },
    ]);
    const { container } = render(<PersonalClient />);
    // 60000 - 90000 = -30000
    const tbody = container.querySelector("tbody")!;
    const cell = within(tbody).getByText(currencyText(-30000, "CRC"));
    const td = cell.closest("td");
    expect(td).toHaveClass("text-red-600");
  });

  it("opening the advance modal and submitting creates the right POST payload", async () => {
    const user = userEvent.setup();
    setWeekData([]);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: "new", personal_id: EMP.id, monto: 15000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: "Adelanto de prueba", created_by: null, created_at: "", finanzas_id: null }),
    });

    render(<PersonalClient />);

    await user.click(screen.getByRole("button", { name: "verAdelantos" }));
    await user.click(screen.getByText("nuevoAdelanto"));

    const montoInput = screen.getByPlaceholderText("0.00");
    await user.type(montoInput, "15000");

    const fechaInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(fechaInput, { target: { value: MID_WEEK } });

    const notaInput = screen.getByPlaceholderText("notaOpcional");
    await user.type(notaInput, "Adelanto de prueba");

    await user.click(screen.getByText("guardar"));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/adelantos",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ personal_id: EMP.id, monto: 15000, fecha: MID_WEEK, nota: "Adelanto de prueba" }),
        }),
      );
    });
    // The save button holds a minimum "Guardando…" duration before closing,
    // so the success toast/callback land slightly after the fetch resolves.
    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("adelantoRegistrado");
    });
    expect(mockMutateAdelantos).toHaveBeenCalled();
  });

  it("rejects a date outside the displayed week before calling the API", async () => {
    const user = userEvent.setup();
    setWeekData([]);
    render(<PersonalClient />);

    await user.click(screen.getByRole("button", { name: "verAdelantos" }));
    await user.click(screen.getByText("nuevoAdelanto"));

    await user.type(screen.getByPlaceholderText("0.00"), "1000");
    const fechaInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(fechaInput, { target: { value: OUTSIDE_WEEK } });

    // Dispatch the submit event directly on the form: clicking the submit
    // button would first run the native min/max constraint validation (the
    // date input also declares min/max for UX) and silently cancel the
    // submission before our own handler — and thus our dedicated
    // out-of-week check — ever runs. Submitting the form itself exercises
    // that handler directly, the way a browser without full constraint
    // validation support (or a tampered DOM) would.
    fireEvent.submit(fechaInput.closest("form")!);

    expect(mockToastError).toHaveBeenCalledWith("fechaFueraDeSemana");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("edit updates an existing advance via PUT", async () => {
    const user = userEvent.setup();
    const existing = { id: "a1", personal_id: EMP.id, monto: 10000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: "nota vieja", created_by: null, created_at: "", finanzas_id: null };
    setWeekData([existing]);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ ...existing, monto: 12000 }),
    });

    render(<PersonalClient />);
    await user.click(screen.getByRole("button", { name: "verAdelantos" }));

    // Edit button (Pencil icon) inside the advances list item.
    const listItem = screen.getByText("nota vieja", { exact: false }).closest("li")!;
    const editBtn = within(listItem).getAllByRole("button")[0];
    await user.click(editBtn);

    const montoInput = screen.getByPlaceholderText("0.00") as HTMLInputElement;
    await user.clear(montoInput);
    await user.type(montoInput, "12000");
    await user.click(screen.getByText("guardar"));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/adelantos",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ id: "a1", data: { monto: 12000, fecha: MID_WEEK, nota: "nota vieja" } }),
        }),
      );
    });
    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("adelantoActualizado");
    });
  });

  it("delete asks for confirmation before calling DELETE", async () => {
    const user = userEvent.setup();
    const existing = { id: "a1", personal_id: EMP.id, monto: 10000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null };
    setWeekData([existing]);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    render(<PersonalClient />);
    await user.click(screen.getByRole("button", { name: "verAdelantos" }));

    const listItem = screen.getByText(MID_WEEK, { exact: false }).closest("li")!;
    const deleteBtn = within(listItem).getAllByRole("button")[1];
    await user.click(deleteBtn);

    const dialog = screen.getByRole("alertdialog");
    expect(global.fetch).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();

    await user.click(deleteBtn);
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "eliminar" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/adelantos",
        expect.objectContaining({ method: "DELETE", body: JSON.stringify({ id: "a1" }) }),
      );
    });
    expect(mockToastSuccess).toHaveBeenCalledWith("adelantoEliminado");
  });

  it("surfaces a validation error from the API as a toast instead of crashing", async () => {
    const user = userEvent.setup();
    setWeekData([]);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      json: async () => ({ error: "El monto debe ser mayor a 0" }),
    });

    render(<PersonalClient />);
    await user.click(screen.getByRole("button", { name: "verAdelantos" }));
    await user.click(screen.getByText("nuevoAdelanto"));

    await user.type(screen.getByPlaceholderText("0.00"), "500");
    await user.click(screen.getByText("guardar"));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("El monto debe ser mayor a 0");
    });
    // No crash: the form stays usable (the dialog is still in the document).
    expect(screen.getByText("guardar")).toBeInTheDocument();
  });

  it("shows a count badge next to the advances trigger when the employee has advances this week", () => {
    setWeekData([
      { id: "a1", personal_id: EMP.id, monto: 1000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null },
      { id: "a2", personal_id: EMP.id, monto: 2000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null },
    ]);
    render(<PersonalClient />);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("displays an advance in its own currency, not the employee's current one", async () => {
    const user = userEvent.setup();
    // Employee is now paid in USD, but an older advance was recorded back
    // when they were paid in CRC. The advance's own `moneda` is immutable
    // (enforced server-side) and must drive its display, not the employee's
    // current currency.
    const empUSD = { ...EMP, id: "e-usd", moneda: "USD", pais: "PA" };
    swrState.asistencia = { empleados: [empUSD], records: fullAttendanceRecords(empUSD.id), weekStart: WEEK_START };
    swrState.adelantos = {
      adelantos: [
        { id: "a1", personal_id: empUSD.id, monto: 15000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: "adelanto viejo en colones", created_by: null, created_at: "", finanzas_id: null },
      ],
      week_start: WEEK_START,
      week_end: WEEK_END,
    };
    swrState.adelantosError = undefined;

    render(<PersonalClient />);
    // This employee has a cross-currency advance, so the trigger's title
    // reflects that instead of the plain "view advances" one (see the
    // "flags a cross-currency advance" test below for that in isolation).
    await user.click(screen.getByRole("button", { name: "adelantoOtraMonedaTooltip" }));

    // Scope to the modal: the footer also shows this same ₡15,000 (as the
    // "advances from employees who switched currency" note), so an
    // unscoped lookup would match twice.
    const modal = screen.getByRole("heading").closest(".card") as HTMLElement;
    expect(within(modal).getByText(currencyText(15000, "CRC"))).toBeInTheDocument();
    expect(within(modal).queryByText(currencyText(15000, "USD"))).not.toBeInTheDocument();
  });

  it("flags a cross-currency advance on the employee's row and in the correct footer bucket", () => {
    // Employee is paid in USD; the advance was recorded back when they were
    // paid in CRC. It must not be deducted from their USD pay, must show up
    // as a visible marker on their row, and must land in the CRC footer
    // bucket (which has zero *employees* in it, only this stray advance).
    const empUSD = { ...EMP, id: "e-usd", moneda: "USD", pais: "PA" };
    swrState.asistencia = { empleados: [empUSD], records: fullAttendanceRecords(empUSD.id), weekStart: WEEK_START };
    swrState.adelantos = {
      adelantos: [
        { id: "a1", personal_id: empUSD.id, monto: 15000, moneda: "CRC", pais: "CR", fecha: MID_WEEK, nota: null, created_by: null, created_at: "", finanzas_id: null },
      ],
      week_start: WEEK_START,
      week_end: WEEK_END,
    };
    swrState.adelantosError = undefined;

    const { container } = render(<PersonalClient />);

    // Row: net pay is untouched by the CRC advance (still full USD gross).
    const tbody = container.querySelector("tbody")!;
    expect(within(tbody).getByText(currencyText(60000, "USD"))).toBeInTheDocument();
    // Row: visible marker that this employee has an advance in another currency.
    expect(screen.getByRole("button", { name: "adelantoOtraMonedaTooltip" })).toBeInTheDocument();

    // Footer: a CRC bucket appears even though no employee is currently paid
    // in CRC, because of the stray advance. It's not subtracted from anyone's
    // pay in that bucket (no FX rate), so `neto` stays 0 — the note calls out
    // the ₡15,000 that's otherwise unaccounted for.
    expect(screen.getByText("totalCR")).toBeInTheDocument();
    const tfoot = container.querySelector("tfoot")!;
    expect(within(tfoot).getByText(currencyText(0, "CRC"))).toBeInTheDocument();
    expect(within(tfoot).getByText("adelantosOtraMonedaNota")).toBeInTheDocument();
    expect(within(tfoot).getByText(currencyText(15000, "CRC"))).toBeInTheDocument();
  });

  it("shows a persistent warning and withholds net pay figures when the advances fetch fails", () => {
    setWeekDataWithAdelantosError();
    const { container } = render(<PersonalClient />);

    // Persistent banner, not a toast that disappears.
    expect(screen.getByText("errorCargarAdelantos")).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();

    // The net-pay cell must NOT silently present gross pay (60000) as net:
    // the employee's gross pay figure is withheld entirely in this state.
    const tbody = container.querySelector("tbody")!;
    expect(within(tbody).queryByText(currencyText(60000, "CRC"))).not.toBeInTheDocument();
    expect(within(tbody).getByText("—")).toBeInTheDocument();

    // The footer total is withheld too, not silently shown as a (wrong) sum.
    const tfoot = container.querySelector("tfoot")!;
    expect(within(tfoot).queryByText(currencyText(60000, "CRC"))).not.toBeInTheDocument();
    expect(within(tfoot).getByText("—")).toBeInTheDocument();
  });

  it("lets the admin retry the advances fetch from the warning banner", async () => {
    const user = userEvent.setup();
    setWeekDataWithAdelantosError();
    render(<PersonalClient />);

    await user.click(screen.getByText("reintentar"));
    expect(mockMutateAdelantos).toHaveBeenCalled();
  });

  it("flags the advances list as unconfirmed (not 'no advances') when the fetch failed", async () => {
    const user = userEvent.setup();
    setWeekDataWithAdelantosError();
    render(<PersonalClient />);

    await user.click(screen.getByRole("button", { name: "verAdelantos" }));
    expect(screen.getByText("adelantosNoConfirmados")).toBeInTheDocument();
    expect(screen.queryByText("sinAdelantos")).not.toBeInTheDocument();
  });

  it("withholds net pay (does not flash gross pay) while the advances request is still pending", () => {
    // The /api/adelantos request never resolves within this test — simulates
    // first page load and every week-navigation window before the response
    // lands. Net pay must be withheld here exactly as it is on an outright
    // fetch error, not silently shown as gross pay with zero advances.
    setWeekDataWithAdelantosPending();
    const { container } = render(<PersonalClient />);

    expect(screen.getByText("cargandoAdelantos")).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();

    const tbody = container.querySelector("tbody")!;
    expect(within(tbody).queryByText(currencyText(60000, "CRC"))).not.toBeInTheDocument();
    expect(within(tbody).getByText("—")).toBeInTheDocument();

    const tfoot = container.querySelector("tfoot")!;
    expect(within(tfoot).queryByText(currencyText(60000, "CRC"))).not.toBeInTheDocument();
    expect(within(tfoot).getByText("—")).toBeInTheDocument();
  });

  it("does not show the amber error banner while merely loading (neutral state, no retry button)", () => {
    setWeekDataWithAdelantosPending();
    render(<PersonalClient />);

    expect(screen.getByText("cargandoAdelantos")).toBeInTheDocument();
    expect(screen.queryByText("errorCargarAdelantos")).not.toBeInTheDocument();
    expect(screen.queryByText("reintentar")).not.toBeInTheDocument();
  });
});
