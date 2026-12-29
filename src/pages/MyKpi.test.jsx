import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyKpi from "./MyKpi";
import { getKpiReport, saveKpiReport, submitKpiReport } from "../api/kpiService";

jest.mock("../api/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock("../api/kpiService");
jest.mock("../utils/kpi", () => ({ ...jest.requireActual("../utils/kpi"), defaultKpiMonth: () => "2026-11" }));

const answer = (report = {}, extra = {}) => ({
    status: true, month: "2026-11", user: { id: 2, name: "Ali" }, branch: { id: 1, name: "Filial A" }, editable: true,
    crm: { requests: 20, contracts: [{ lead_id: 7, name: "Lidiya", came_at: "2026-11-05" }] }, previous_now: 282,
    report: { id: null, status: null, requests_count: null, start_count: null, left_count: null, admin_comment: null,
        rates: { employee: 50000, marketer: 30000 }, students: [], ...report },
    ...extra,
});
const student = (id, with_kpi) => ({ id, name: `O'quvchi ${id}`, came_at: "2026-11-03", with_kpi, note: null, lead_id: null });
const open = () => render(<MemoryRouter><MyKpi /></MemoryRouter>);

beforeEach(() => {
    jest.resetAllMocks();
    window.confirm = jest.fn(() => true);
});

it("CRM takliflari bilan to'ldirib yuboradi, summalar darrov hisoblanadi", async () => {
    getKpiReport.mockResolvedValue(answer());
    saveKpiReport.mockResolvedValue(answer({ id: 5, status: "draft" }));
    submitKpiReport.mockResolvedValue(answer({ id: 5, status: "submitted" }, { editable: false, crm: null }));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "CRM'da: 20" }));
    fireEvent.click(screen.getByRole("button", { name: "O'tgan oy oxirida: 282" }));
    fireEvent.click(screen.getByRole("button", { name: "CRM shartnomalaridan qo'shish (1)" }));
    expect(screen.getByRole("button", { name: "Tekshirishga yuborish" })).toBeDisabled();       // KPI belgilanmagan
    fireEvent.click(screen.getByRole("radio", { name: "KPI bilan" }));
    expect(within(screen.getByRole("group", { name: "Mening KPI" })).getByText("50 000 so'm", { selector: "b" })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Marketolog KPI" })).getByText("30 000 so'm", { selector: "b" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tekshirishga yuborish" }));
    await waitFor(() => expect(submitKpiReport).toHaveBeenCalledWith(5));
    expect(saveKpiReport).toHaveBeenCalledWith({
        month: "2026-11", requests_count: 20, start_count: 282, left_count: null,
        students: [{ name: "Lidiya", came_at: "2026-11-05", with_kpi: true, note: "", lead_id: 7 }],
    });
    expect(await screen.findByText("Tekshirishda")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Saqlash" })).not.toBeInTheDocument();
});

it("saqlash xato bersa yozilganlar yo'qolmaydi va yuborilmaydi", async () => {
    getKpiReport.mockResolvedValue(answer({ requests_count: 5, students: [student(1, true)] }));
    saveKpiReport.mockResolvedValue(null);
    open();
    fireEvent.change(await screen.findByLabelText("1-o'quvchi ismi"), { target: { value: "Yangi ism" } });
    fireEvent.click(screen.getByRole("button", { name: "Tekshirishga yuborish" }));
    await waitFor(() => expect(saveKpiReport).toHaveBeenCalled());
    expect(submitKpiReport).not.toHaveBeenCalled();
    expect(screen.getByLabelText("1-o'quvchi ismi")).toHaveValue("Yangi ism");
});

it("saqlanmagan o'zgarish bilan boshqa oyga o'tishdan oldin so'raydi", async () => {
    getKpiReport.mockResolvedValue(answer());
    window.confirm.mockReturnValue(false);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "O'quvchi qo'shish" }));
    const select = screen.getByRole("combobox", { name: "Oy" });
    fireEvent.change(select, { target: { value: select.options[2].value } });
    expect(window.confirm).toHaveBeenCalled();
    expect(getKpiReport).toHaveBeenCalledTimes(1);
});

it("qaytarilgan hisobotda admin izohi, filialsiz operatorga tushuntirish", async () => {
    getKpiReport.mockResolvedValue(answer({ id: 5, status: "returned", admin_comment: "3-qator xato" }));
    const { unmount } = open();
    expect(await screen.findByRole("alert")).toHaveTextContent("3-qator xato");
    unmount();
    getKpiReport.mockResolvedValue(answer({}, { branch: null }));
    open();
    expect(await screen.findByText(/filial biriktirilmagan, shuning uchun/)).toBeInTheDocument();
});
