// PUBLIC INTERFACE — only import from this file, never from queries/*
export type {
  Lamina, Tornillo, Duretane, Herramienta,
  Canoa, Bajante, Cumbrera, Cono, OtroMaterial,
  InventoryItemType, ServiceItemType, VentaItemType,
  InventorySummary, LowStockAlert,
  CreateLaminaInput, CreateTornilloInput, CreateDuretaneInput, CreateHerramientaInput,
  CreateCanoaInput, CreateBajanteInput, CreateCumbreraInput, CreateConoInput, CreateOtroMaterialInput,
  SaleLineItemRef,
} from "./types";

import { fetchLaminas, createLamina, updateLamina, deleteLamina } from "./queries/laminas";
import { fetchTornillos, createTornillo, updateTornillo, deleteTornillo } from "./queries/tornillos";
import { fetchDuretanes, createDuretane, updateDuretane, deleteDuretane } from "./queries/duretanes";
import { fetchHerramientas, createHerramienta, updateHerramienta, deleteHerramienta } from "./queries/herramientas";
import { fetchCanoas, createCanoa, updateCanoa, deleteCanoa } from "./queries/canoas";
import { fetchBajantes, createBajante, updateBajante, deleteBajante } from "./queries/bajantes";
import { fetchCumbreras, createCumbrera, updateCumbrera, deleteCumbrera } from "./queries/cumbreras";
import { fetchConos, createCono, updateCono, deleteCono } from "./queries/conos";
import { fetchOtrosMateriales, createOtroMaterial, updateOtroMaterial, deleteOtroMaterial } from "./queries/otros_materiales";

import type {
  InventoryItemType, InventorySummary, LowStockAlert,
  CreateLaminaInput, CreateTornilloInput, CreateDuretaneInput, CreateHerramientaInput,
  CreateCanoaInput, CreateBajanteInput, CreateCumbreraInput, CreateConoInput, CreateOtroMaterialInput,
} from "./types";

export const getLaminas = fetchLaminas;
export const getTornillos = fetchTornillos;
export const getDuretanes = fetchDuretanes;
export const getHerramientas = fetchHerramientas;
export const getCanoas = fetchCanoas;
export const getBajantes = fetchBajantes;
export const getCumbreras = fetchCumbreras;
export const getConos = fetchConos;
export const getOtrosMateriales = fetchOtrosMateriales;

const THRESHOLDS: Record<string, number> = {
  lamina: 10, tornillo: 50, duretane: 2,
  canoa: 5, bajante: 5, cumbrera: 5, cono: 5, otro_material: 3,
};

export async function getLowStockAlerts(): Promise<LowStockAlert[]> {
  const [laminas, tornillos, duretanes, canoas, bajantes, cumbreras, conos, otros] = await Promise.all([
    fetchLaminas(), fetchTornillos(), fetchDuretanes(),
    fetchCanoas(), fetchBajantes(), fetchCumbreras(), fetchConos(), fetchOtrosMateriales(),
  ]);

  const alerts: LowStockAlert[] = [];

  laminas.filter(l => l.cantidad < THRESHOLDS.lamina).forEach(l =>
    alerts.push({ type: "lamina", id: l.id, name: `${l.tipo_calibre} ${l.ancho}cm`, cantidad: l.cantidad, threshold: THRESHOLDS.lamina }));
  tornillos.filter(t => t.cantidad < THRESHOLDS.tornillo).forEach(t =>
    alerts.push({ type: "tornillo", id: t.id, name: `Tornillo ${t.tipo} ${t.longitud}"`, cantidad: t.cantidad, threshold: THRESHOLDS.tornillo }));
  duretanes.filter(d => d.cantidad < THRESHOLDS.duretane).forEach(d =>
    alerts.push({ type: "duretane", id: d.id, name: d.tipo, cantidad: d.cantidad, threshold: THRESHOLDS.duretane }));
  canoas.filter(c => c.cantidad < THRESHOLDS.canoa).forEach(c =>
    alerts.push({ type: "canoa", id: c.id, name: `Canoa ${c.calibre} ${c.tamano_pulgadas}"`, cantidad: c.cantidad, threshold: THRESHOLDS.canoa }));
  bajantes.filter(b => b.cantidad < THRESHOLDS.bajante).forEach(b =>
    alerts.push({ type: "bajante", id: b.id, name: `Bajante ${b.tipo} ${b.tamano_pulgadas}"`, cantidad: b.cantidad, threshold: THRESHOLDS.bajante }));
  cumbreras.filter(c => c.cantidad < THRESHOLDS.cumbrera).forEach(c =>
    alerts.push({ type: "cumbrera", id: c.id, name: `Cumbrera ${c.calibre} ${c.tamano_pulgadas}"`, cantidad: c.cantidad, threshold: THRESHOLDS.cumbrera }));
  conos.filter(c => c.cantidad < THRESHOLDS.cono).forEach(c =>
    alerts.push({ type: "cono", id: c.id, name: `Cono ${c.longitud}m`, cantidad: c.cantidad, threshold: THRESHOLDS.cono }));
  otros.filter(o => o.cantidad < THRESHOLDS.otro_material).forEach(o =>
    alerts.push({ type: "otro_material", id: o.id, name: o.descripcion, cantidad: o.cantidad, threshold: THRESHOLDS.otro_material }));

  return alerts;
}

export async function getInventorySummary(): Promise<InventorySummary> {
  const [laminas, tornillos, duretanes, herramientas, canoas, bajantes, cumbreras, conos, otros] = await Promise.all([
    fetchLaminas(), fetchTornillos(), fetchDuretanes(), fetchHerramientas(),
    fetchCanoas(), fetchBajantes(), fetchCumbreras(), fetchConos(), fetchOtrosMateriales(),
  ]);

  return {
    laminas: { total: laminas.reduce((s, l) => s + l.cantidad, 0), low_stock: laminas.filter(l => l.cantidad < THRESHOLDS.lamina).length },
    tornillos: { total: tornillos.reduce((s, t) => s + t.cantidad, 0), low_stock: tornillos.filter(t => t.cantidad < THRESHOLDS.tornillo).length },
    duretanes: { total: duretanes.reduce((s, d) => s + d.cantidad, 0), low_stock: duretanes.filter(d => d.cantidad < THRESHOLDS.duretane).length },
    herramientas: { total: herramientas.reduce((s, h) => s + h.cantidad, 0), damaged: herramientas.filter(h => h.estado === "dañado").length },
    canoas: { total: canoas.reduce((s, c) => s + c.cantidad, 0), low_stock: canoas.filter(c => c.cantidad < THRESHOLDS.canoa).length },
    bajantes: { total: bajantes.reduce((s, b) => s + b.cantidad, 0), low_stock: bajantes.filter(b => b.cantidad < THRESHOLDS.bajante).length },
    cumbreras: { total: cumbreras.reduce((s, c) => s + c.cantidad, 0), low_stock: cumbreras.filter(c => c.cantidad < THRESHOLDS.cumbrera).length },
    conos: { total: conos.reduce((s, c) => s + c.cantidad, 0), low_stock: conos.filter(c => c.cantidad < THRESHOLDS.cono).length },
    otros_materiales: { total: otros.reduce((s, o) => s + o.cantidad, 0), low_stock: otros.filter(o => o.cantidad < THRESHOLDS.otro_material).length },
  };
}

export async function createItem(type: InventoryItemType, data: unknown) {
  if (type === "lamina") return createLamina(data as CreateLaminaInput);
  if (type === "tornillo") return createTornillo(data as CreateTornilloInput);
  if (type === "duretane") return createDuretane(data as CreateDuretaneInput);
  if (type === "herramienta") return createHerramienta(data as CreateHerramientaInput);
  if (type === "canoa") return createCanoa(data as CreateCanoaInput);
  if (type === "bajante") return createBajante(data as CreateBajanteInput);
  if (type === "cumbrera") return createCumbrera(data as CreateCumbreraInput);
  if (type === "cono") return createCono(data as CreateConoInput);
  return createOtroMaterial(data as CreateOtroMaterialInput);
}

export async function updateItem(type: InventoryItemType, id: string, data: unknown) {
  if (type === "lamina") return updateLamina(id, data as Partial<CreateLaminaInput>);
  if (type === "tornillo") return updateTornillo(id, data as Partial<CreateTornilloInput>);
  if (type === "duretane") return updateDuretane(id, data as Partial<CreateDuretaneInput>);
  if (type === "herramienta") return updateHerramienta(id, data as Partial<CreateHerramientaInput>);
  if (type === "canoa") return updateCanoa(id, data as Partial<CreateCanoaInput>);
  if (type === "bajante") return updateBajante(id, data as Partial<CreateBajanteInput>);
  if (type === "cumbrera") return updateCumbrera(id, data as Partial<CreateCumbreraInput>);
  if (type === "cono") return updateCono(id, data as Partial<CreateConoInput>);
  return updateOtroMaterial(id, data as Partial<CreateOtroMaterialInput>);
}

export async function deleteItem(type: InventoryItemType, id: string) {
  if (type === "lamina") return deleteLamina(id);
  if (type === "tornillo") return deleteTornillo(id);
  if (type === "duretane") return deleteDuretane(id);
  if (type === "herramienta") return deleteHerramienta(id);
  if (type === "canoa") return deleteCanoa(id);
  if (type === "bajante") return deleteBajante(id);
  if (type === "cumbrera") return deleteCumbrera(id);
  if (type === "cono") return deleteCono(id);
  return deleteOtroMaterial(id);
}
