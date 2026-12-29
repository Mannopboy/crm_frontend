import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import KpiReports from "./KpiReports";
import { approveKpiReport, getKpiList, getKpiRates, getKpiReport, returnKpiReport, saveKpiRate } from "../../../api/kpiService";

jest.mock("../../../api/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock("../../../api/kpiService");
jest.mock("../../../utils/kpi", () => ({ ...jest.requireActual("../../../utils/kpi"), defaultKpiMonth: () => "2026-11" }));

const report = (status, kpi, employee, marketer) => ({
    id: status ? kpi : null, status, totals: { enrolled: kpi + 1, kpi, acquainted: 1, unmarked: 0, now: null },
    rates: { employee, marketer }, amounts: { employee: employee === null ? null : employee * kpi, marketer: marketer === null ? null : marketer * kpi },
});
const LIST = {
    rows: [
        { user: { id: 2, name: "Ali", surname: "Valiyev" }, branch: { id: 1, name: "Filial A" }, report: report("submitted", 8, 50000, 30000) },
        { user: { id: 3, name: "Vali", surname: null }, branch: { id: 2, name: "Filial B" }, report: report("approved", 6, 300000, 200000) },
        { user: { id: 4, name: "Yangi", surname: null }, branch: null, report: report(null, 0, null, null) },
    ],
};
const DETAIL = {
    month: "2026-11", editable: false, crm: null, previous_now: null, branch: { id: 1, name: "Filial A" },
    report: { ...report("submitted", 8, 50000, 30000), requests_count: 20, start_count: 282, left_count: 7, admin_comment: null,
        students: [{ id: 1, name: "Birinchi", came_at: "2026-11-03", with_kpi: true, note: null, lead_id: null }] },
};

beforeEach(() => {
    jest.resetAllMocks();
    getKpiList.mockResolvedValue(LIST);
    getKpiReport.mockResolvedValue(DETAIL);
});

it("hamma operatorni ko'rsatadi, filial bo'yicha ajratadi", async () => {
    render(<KpiReports />);
    const row = await screen.findByRole("row", { name: /Ali Valiyev/ });
    expect(within(row).getByText("400 000 so'm")).toBeInTheDocument();
    expect(within(row).getByText("240 000 so'm")).toBeInTheDocument();
    expect(screen.getByText("1 ta hisobot tekshirishni kutyapti")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /Yangi/ })).queryByRole("button")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Filial" }), { target: { value: "2" } });
    expect(screen.queryByRole("row", { name: /Ali Valiyev/ })).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Vali/ })).toBeInTheDocument();
});

it("tasdiqlaydi va ro'yxatni yangilaydi", async () => {
    approveKpiReport.mockResolvedValue({ ...DETAIL, report: { ...DETAIL.report, status: "approved" } });
    render(<KpiReports />);
    fireEvent.click(within(await screen.findByRole("row", { name: /Ali Valiyev/ })).getByRole("button", { name: "Ko'rish" }));
    expect(await screen.findByText("Birinchi")).toBeInTheDocument();
    expect(getKpiReport).toHaveBeenCalledWith("2026-11", 2);
    fireEvent.click(screen.getByRole("button", { name: "Tasdiqlash" }));
    await waitFor(() => expect(getKpiList).toHaveBeenCalledTimes(2));
    expect(approveKpiReport).toHaveBeenCalledWith(8);
    expect(screen.queryByRole("button", { name: "Tasdiqlash" })).not.toBeInTheDocument();
});

it("izohsiz qaytarib bo'lmaydi", async () => {
    returnKpiReport.mockResolvedValue({ ...DETAIL, report: { ...DETAIL.report, status: "returned", admin_comment: "Sana xato" } });
    render(<KpiReports />);
    fireEvent.click(within(await screen.findByRole("row", { name: /Ali Valiyev/ })).getByRole("button", { name: "Ko'rish" }));
    fireEvent.click(await screen.findByRole("button", { name: "Qaytarish" }));
    expect(screen.getByRole("button", { name: "Operatorga qaytarish" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nimani to'g'irlash kerak?"), { target: { value: " Sana xato " } });
    fireEvent.click(screen.getByRole("button", { name: "Operatorga qaytarish" }));
    await waitFor(() => expect(returnKpiReport).toHaveBeenCalledWith(8, "Sana xato"));
});

it("filial narxini saqlaydi", async () => {
    getKpiRates.mockResolvedValue({ rates: [{ branch: { id: 1, name: "Filial A" }, employee: null, marketer: null }] });
    saveKpiRate.mockResolvedValue({ status: true });
    render(<KpiReports />);
    fireEvent.click(await screen.findByRole("button", { name: "Narxlar" }));
    const employee = await screen.findByLabelText("Filial A: xodimga");
    expect(screen.getByRole("button", { name: "Saqlash" })).toBeDisabled();
    fireEvent.change(employee, { target: { value: "50 000" } });
    fireEvent.change(screen.getByLabelText("Filial A: marketologga"), { target: { value: "30000" } });
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    await waitFor(() => expect(saveKpiRate).toHaveBeenCalledWith(1, { employee: 50000, marketer: 30000 }));
});
