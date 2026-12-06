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

const FILTERS = [
    { id: 4, name: "Keladi" },
    { id: 5, name: "O'ylab ko'radi" },
];
const LEAD = { id: 12, lead: "Aziz", phone: "998901112233", number: 0, come: false };

let order;

async function openCame(lead = LEAD) {
    service.getLeads.mockResolvedValue([{ filter_id: 4, name: "Keladi", leads: [lead] }]);
    render(<Dashboard />);
    fireEvent.click(await screen.findByText("✅ Keldi"));
}

describe("«Keldi» oqimi", () => {
    beforeEach(() => {
        order = [];
        const track = (name) => async (...args) => {
            order.push([name, ...args.slice(0, 2)]);
            return { status: true };
        };
        service.getFilters.mockResolvedValue(FILTERS);
        service.getContract.mockResolvedValue([]);
        service.getSources.mockResolvedValue([]);
        service.markCome.mockImplementation(track("come"));
        service.markContract.mockImplementation(track("contract"));
        service.changeFilter.mockImplementation(track("filter"));
    });

    it("«Faqat keldi» — faqat belgilanadi, bosqich o'zgarmaydi", async () => {
        await openCame();
        fireEvent.click(screen.getByText("✅ Faqat keldi"));
        await waitFor(() => expect(order).toEqual([["come", 12, true]]));
    });

    it("«Shartnoma» — avval keldi, keyin shartnoma", async () => {
        await openCame();
        fireEvent.click(screen.getByText("📄 Shartnoma qiladi"));
        await waitFor(() => expect(order).toEqual([["come", 12, true], ["contract", 12]]));
    });

    it("«O'ylab ko'radi» — sana saqlanganda yoziladi, bekor qilinsa hech narsa yozilmaydi", async () => {
        await openCame();
        fireEvent.click(screen.getByText("🧠 O‘ylab ko‘radi"));
        fireEvent.click(await screen.findByText(/Bekor/));
        expect(order).toEqual([]);

        fireEvent.click(screen.getByText("✅ Keldi"));
        fireEvent.click(screen.getByText("🧠 O‘ylab ko‘radi"));
        fireEvent.click(await screen.findByText(/Saqlash/));
        await waitFor(() => expect(order).toEqual([["come", 12, true], ["filter", 5, 12]]));
    });

    it("«Kelmadi» — keldi deb yozilmaydi", async () => {
        service.getLeads.mockResolvedValue([{ filter_id: 4, name: "Keladi", leads: [LEAD] }]);
        render(<Dashboard />);
        fireEvent.click(await screen.findByText(/Kelmadi/));
        fireEvent.click(await screen.findByText(/Saqlash/));
        await waitFor(() => expect(order).toEqual([["filter", 4, 12]]));
    });

    it("kelgan leadda belgi ko'rinadi, «Faqat keldi» qayta taklif qilinmaydi", async () => {
        await openCame({ ...LEAD, come: true });
        expect(screen.getByText("✅ Kelgan")).toBeTruthy();
        expect(screen.queryByText("✅ Faqat keldi")).toBeNull();
    });
});
