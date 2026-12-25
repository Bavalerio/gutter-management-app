import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

describe("IconButton", () => {
  it("exposes the label as accessible name and as a tooltip, and defaults to type=button", () => {
    render(<IconButton label="Eliminar">x</IconButton>);
    const btn = screen.getByRole("button", { name: "Eliminar" });
    expect(btn).toHaveAttribute("type", "button");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Eliminar");
  });
});

describe("ConfirmDialog", () => {
  it("only runs the action after explicit confirmation", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog title="Eliminar X" description="Irreversible" confirmLabel="Borrar" onConfirm={onConfirm} onCancel={onCancel} />);

    expect(screen.getByRole("alertdialog", { name: "Eliminar X" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Borrar" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("disables both buttons while loading", () => {
    render(<ConfirmDialog title="t" confirmLabel="Borrar" loading onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.getByRole("button", { name: "Borrar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "cancelar" })).toBeDisabled();
  });
});
