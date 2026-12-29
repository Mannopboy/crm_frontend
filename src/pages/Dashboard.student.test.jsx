import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Dashboard from "./Dashboard";
import * as service from "../api/leadService";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../api/leadService");
jest.mock("../api/sseClient", () => ({ disconnectSse: jest.fn() }));
jest.mock("../hooks/useRealtime", () => ({ useSseEvent: jest.fn() }));
jest.mock("../components/CallPopup", () => () => null);
jest.mock("../components/NotificationBell", () => () => null);
jest.mock("../components/TodayRemindersCard", () => () => null);
jest.mock("../components/LeadDetailsModal", () => () => null);
jest.mock("../components/dashboard/ProfileModal", () => () => null);
jest.mock("../components/dashboard/LeaderboardModal", () => () => null);

const LEAD = { id: 12, lead: "Vali aka", phone: "998901112233", number: 0, come: false };
const field = (label) => screen.getByLabelText(new RegExp(`^${label}`));
const type = (label, value) => fireEvent.change(field(label), { target: { value } });

async function openBoard({ info, contracts = [] } = {}) {
    service.getFilters.mockResolvedValue([{ id: 6, name: "Shartnoma qiladi" }, { id: 4, name: "Keladi" }]);
    service.getLeads.mockResolvedValue([{ filter_id: 6, name: "Shartnoma qiladi", leads: [LEAD] }]);
    service.getContract.mockResolvedValue(contracts);
    service.getSources.mockResolvedValue([]);
    service.getRegistration.mockResolvedValue(info);
    service.markContract.mockResolvedValue({ status: true });
    service.saveRegistration.mockResolvedValue({ status: true });
    const { container } = render(<Dashboard />);
    await screen.findByText(/Vali aka/);
    return container;
}

beforeEach(() => jest.clearAllMocks());

describe("Shartnoma va o'quvchi formasi (VZ-20)", () => {
    it("tizim ulangan — ism-familiya tasdiqlanmaguncha shartnoma yuborilmaydi", async () => {
        const container = await openBoard({ info: { target: "gennis", connected: true, registration: null } });
        fireEvent.click(container.querySelector(".lead-card .btn-contract, .btn-contract"));
        await screen.findByRole("dialog", { name: /quvchi/ });
        expect(service.markContract).not.toHaveBeenCalled();
        expect(field("Telefon").value).toBe("998901112233");
        expect(field("Ism").value).toBe(""); // lid ota-ona bo'lishi mumkin
        expect(screen.getByRole("button", { name: "Shartnoma qildi" }).disabled).toBe(true);

        type("Familiya", " Valiyev ");
        type("Ism", "Ali");
        type("Tug‘ilgan sana", "2015-05-20");
        fireEvent.click(screen.getByRole("button", { name: "Shartnoma qildi" }));
        await waitFor(() => expect(service.markContract).toHaveBeenCalledWith(12, {
            surname: "Valiyev", name: "Ali", father_name: null, phone: "998901112233", birth_date: "2015-05-20",
            parent_name: null, parent_phone: null,
        }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: /quvchi/ })).toBeNull());
    });

    it.each([[{ target: "turon", connected: false, registration: null }], [null],
        [{ target: "gennis", connected: true, registration: { status: "sent" } }]])(
        "forma kerak bo'lmasa (%j) shartnoma darhol belgilanadi", async (info) => {
            const container = await openBoard({ info });
            fireEvent.click(container.querySelector(".btn-contract"));
            await waitFor(() => expect(service.markContract).toHaveBeenCalledWith(12));
            expect(screen.queryByRole("dialog", { name: /quvchi/ })).toBeNull();
        });

    it("server xatosi formada ko'rinadi, yozilgan ma'lumot yo'qolmaydi", async () => {
        const container = await openBoard({ info: { target: "gennis", connected: true, registration: null } });
        fireEvent.click(container.querySelector(".btn-contract"));
        await screen.findByRole("dialog", { name: /quvchi/ });
        service.markContract.mockRejectedValue({ response: { status: 400, data: { message: "Telefon kerak" } } });
        type("Familiya", "Valiyev");
        type("Ism", "Ali");
        fireEvent.click(screen.getByRole("button", { name: "Shartnoma qildi" }));
        expect((await screen.findByRole("alert")).textContent).toContain("Telefon kerak");
        expect(field("Familiya").value).toBe("Valiyev");
    });

    it("rad etilgan o'quvchi ro'yxatdan tuzatiladi", async () => {
        const student = { surname: "Valiyev", name: "Ali", phone: "+998901112233", birth_date: null };
        await openBoard({
            info: { target: "gennis", connected: true, registration: { status: "failed", student } },
            contracts: [{ id: 30, lead: "Salim", phone: "1", registration: { target: "gennis", status: "queued" } }],
        });
        // Holat fonda o'zgardi — ro'yxat ochilganda yangisi ko'rinishi kerak
        service.getContract.mockResolvedValue([
            { id: 30, lead: "Salim", phone: "1", registration: { target: "gennis", status: "failed", error: "phone: xato" } },
        ]);
        fireEvent.click(screen.getByText(/Shartnoma qilgan/));
        expect(await screen.findByText(/Gennis: qabul qilinmadi \(phone: xato\)/)).toBeTruthy();
        fireEvent.click(screen.getByText("Tuzatish"));
        await screen.findByRole("dialog", { name: /quvchi/ });
        type("Telefon", "+998907654321");
        fireEvent.click(screen.getByRole("button", { name: "Saqlash va yuborish" }));
        await waitFor(() => expect(service.saveRegistration).toHaveBeenCalledWith(30, expect.objectContaining({
            surname: "Valiyev", phone: "+998907654321" })));
        expect(service.markContract).not.toHaveBeenCalled();
    });
});
