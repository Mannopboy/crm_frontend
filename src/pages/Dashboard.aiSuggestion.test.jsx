import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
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
    { id: 1, name: "Yangi", code: "new" },
    { id: 7, name: "Sifatsiz", code: "bad" },
    { id: 10, name: "Farzandi sinovda", code: "trial" },
];
const lead = (suggestion) => ({
    id: 12, lead: "Aziz", phone: "998901112233", number: 0, date: null, come: false, ai_suggestion: suggestion,
});

function setup(suggestion) {
    service.getFilters.mockResolvedValue(FILTERS);
    service.getLeads.mockResolvedValue([{ filter_id: 1, leads: [lead(suggestion)] }]);
    service.getContract.mockResolvedValue([]);
    service.getSources.mockResolvedValue([]);
    service.acceptAiSuggestion.mockResolvedValue({});
    service.dismissAiSuggestion.mockResolvedValue({});
    service.changeFilter.mockResolvedValue({ status: true });
    return render(<Dashboard />);
}

const card = async () => (await screen.findByText("Aziz")).closest(".lead-card");

describe("Lead kartasida AI taklifi (ADR-008)", () => {
    beforeEach(() => jest.clearAllMocks());

    it("taklif yo'q bo'lsa hech narsa chiqmaydi", async () => {
        setup(null);
        expect(within(await card()).queryByText(/AI taklifi/)).not.toBeInTheDocument();
    });

    it("qabul qilinsa API chaqiriladi va ro'yxat yangilanadi", async () => {
        setup({ code: "trial", name: "Farzandi sinovda", summary: "Sinovga yozildi" });
        const c = await card();
        expect(within(c).getByText(/AI taklifi/)).toHaveTextContent("Farzandi sinovda");
        expect(c.querySelector(".lead-ai")).toHaveAttribute("title", "Sinovga yozildi");
        fireEvent.click(within(c).getByTitle("Qabul qilish"));
        await waitFor(() => expect(service.acceptAiSuggestion).toHaveBeenCalledWith(12));
        await waitFor(() => expect(service.getLeads).toHaveBeenCalledTimes(2));
    });

    it("rad etilsa taklif o'chiriladi", async () => {
        setup({ code: "trial", name: "Farzandi sinovda", summary: null });
        fireEvent.click(within(await card()).getByTitle("Rad etish"));
        await waitFor(() => expect(service.dismissAiSuggestion).toHaveBeenCalledWith(12));
        expect(service.acceptAiSuggestion).not.toHaveBeenCalled();
    });

    it("«Sifatsiz» taklifi sabab oynasini AI xulosasi bilan ochadi", async () => {
        setup({ code: "bad", name: "Sifatsiz", summary: "Raqam noto'g'ri" });
        fireEvent.click(within(await card()).getByTitle("Qabul qilish"));
        expect(await screen.findByText(/Sifatsiz — sabab kiriting/)).toBeInTheDocument();
        expect(screen.getByDisplayValue("Raqam noto'g'ri")).toBeInTheDocument();
        expect(service.acceptAiSuggestion).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Yuborish" }));
        await waitFor(() => expect(service.changeFilter).toHaveBeenCalledWith(7, 12, null, null, "Raqam noto'g'ri"));
    });
});
