-- inventory_changes is an audit trail (including the "eliminar" snapshot). Its foreign key to
-- inventory_items made it impossible to record a deletion (the row being deleted no longer
-- exists when the log row is inserted) and, with ON DELETE CASCADE, wiped an item's whole history
-- whenever it was removed. Keep item_id as a plain reference so the trail survives deletions.

ALTER TABLE public.inventory_changes
  DROP CONSTRAINT IF EXISTS inventory_changes_item_id_fkey;
