import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SystemsManage from "./SystemsManage";
import * as service from "../../../api/leadService";

jest.mock("../../../api/leadService");

beforeEach(() => {
    jest.clearAllMocks();
    service.getSystems.mockResolvedValue([{ id: 1, name: "Chirchiq", system: "chirchiq" }]);
    service.getRegistrationBranches.mockResolvedValue({
        branches: [{ id: 1, brand: "gennis", remote_branch_id: 3 }],
        remote: { turon: [], gennis: [{ id: 3, name: "Chirchiq filiali" }, { id: 4, name: "Sergeli" }] },
    });
    service.updateSystem.mockResolvedValue({ status: true });
    service.saveRegistrationBranch.mockResolvedValue({ status: true });
});

const openEdit = async () => {
    render(<SystemsManage />);
    expect(await screen.findByText("Gennis: Chirchiq filiali")).toBeTruthy();
    fireEvent.click(screen.getByText("Tahrirlash"));
};

it("tahrirlashda brend saqlanib qoladi, filial moslanadi", async () => {
    await openEdit();
    expect(screen.getByLabelText(/Gennis rejimi/).checked).toBe(true);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "4" } });
    fireEvent.click(screen.getByText("Saqlash"));
    await waitFor(() => expect(service.saveRegistrationBranch).toHaveBeenCalledWith(1, 4));
    expect(service.updateSystem).toHaveBeenCalledWith({ name: "Chirchiq", system: "chirchiq", turon: false, gennis: true, system_id: 1 });
});

it("filial o'zgarmasa moslash qayta yozilmaydi", async () => {
    await openEdit();
    fireEvent.click(screen.getByText("Saqlash"));
    await waitFor(() => expect(service.updateSystem).toHaveBeenCalled());
    expect(service.saveRegistrationBranch).not.toHaveBeenCalled();
});
