/** Line item types backed by an inventory row (they move stock). Everything else is a service. */
export const PHYSICAL_ITEM_TYPES = [
  "lamina", "tornillo", "duretane", "canoa", "bajante", "cumbrera", "cono", "otro_material",
] as const;

export type PhysicalItemType = (typeof PHYSICAL_ITEM_TYPES)[number];
