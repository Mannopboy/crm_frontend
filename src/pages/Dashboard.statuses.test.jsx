import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import Dashboard from "./Dashboard";
import * as service from "../api/leadService";
import { boardColumns, codeOf } from "../utils/statuses";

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

// Bazadagi nomlar o'zgargan bo'lsa ham mantiq kod bo'yicha ishlashini tekshirish uchun nomlar ataylab boshqacha
const FILTERS = [
    { id: 1, name: "Yangi lid", code: "new" },
    { id: 2, name: "Ko'tarmadi", code: "no_answer" },
    { id: 3, name: "Vaqti yo'q", code: "no_time" },
    { id: 4, name: "Keladi", code: "will_visit" },
    { id: 5, name: "O'ylab ko'radi", code: "will_call" },
    { id: 6, name: "Shartnoma qiladi", code: "contract" },
    { id: 7, name: "Yaroqsiz", code: "bad" },
    { id: 8, name: "Jadval bo'yicha qo'ng'iroq", code: "scheduled" },
    { id: 9, name: "Gennis — guruh kutmoqda", code: "waiting_group" },
    { id: 10, name: "Farzandi sinovda", code: "trial" },
];
const LEAD = { id: 12, lead: "Aziz", phone: "998901112233", number: 2, date: "2030-01-01T10:00:00", come: false };

let calls;

function setup(groups = [{ filter_id: 1, leads: [LEAD] }]) {
    calls = [];
    service.getFilters.mockResolvedValue(FILTERS);
    service.getLeads.mockResolvedValue(groups);
    service.getContract.mockResolvedValue([]);
    service.getSources.mockResolvedValue([]);
    service.changeFilter.mockImplementation(async (...args) => {
        calls.push(args);
        return { status: true };
    });
    service.makeCall.mockResolvedValue({});
    service.increaseCallNumber.mockResolvedValue({ call_count: 3 });
    return render(<Dashboard />);
}

const column = async (title) => (await screen.findByRole("heading", { name: title })).closest(".filter-block");

describe("ADR-008 statuslar (kod bo'yicha)", () => {
    it("kanban ish tartibida, «Sifatsiz» ustun emas", async () => {
        setup();
        await screen.findByText("Aziz");
        const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent).filter((t) => t !== "Aziz");
        expect(titles).toEqual([
            "Yangi lid", "Ko'tarmadi", "Vaqti yo'q", "O'ylab ko'radi", "Jadval bo'yicha qo'ng'iroq",
            "Keladi", "Farzandi sinovda", "Gennis — guruh kutmoqda", "Shartnoma qiladi",
        ]);
    });

    it.each([
        ["Jadval bo'yicha qo'ng'iroq", 8, "Mijoz aytgan qo‘ng‘iroq vaqti"],
        ["Gennis — guruh kutmoqda", 9, "Guruh kutmoqda"],
        ["Farzandi sinovda", 10, "Farzandi sinovda — keyingi"],
    ])("«%s» ga sudralsa sana so'raladi va shu statusga yoziladi", async (title, id, modal) => {
        setup();
        fireEvent.dragStart(await screen.findByText("Aziz"));
        fireEvent.drop(await column(title));
        expect(await screen.findByText(new RegExp(modal))).toBeInTheDocument();
        fireEvent.click(screen.getByText(/Saqlash/));
        await waitFor(() => expect(calls.length).toBe(2));
        expect(calls[0].slice(0, 2)).toEqual([id, 12]);
        expect(calls[1][0]).toBe(id);
        expect(calls[1][2]).toMatch(/^\d{4}-\d\d-\d\dT/);           // sana yuborildi
    });

    it("qo'ng'iroq sanog'i va «Sifatsiz» nomga emas, kodga qaraydi", async () => {
        setup([{ filter_id: 2, leads: [LEAD] }]);
        const card = (await screen.findByText("Aziz")).closest(".lead-card");
        expect(within(card).getByText("📞 2/5")).toBeInTheDocument();
        fireEvent.click(within(card).getByTitle("Qo‘ng‘iroq"));
        await waitFor(() => expect(service.increaseCallNumber).toHaveBeenCalledWith(12));

        fireEvent.dragStart(card);
        fireEvent.drop(screen.getByText(/Sifatsiz leadlar/).closest(".trash-icon"));
        fireEvent.change(await screen.findByRole("textbox"), { target: { value: "noto'g'ri raqam" } });
        fireEvent.click(screen.getByText("Yuborish"));
        await waitFor(() => expect(calls).toContainEqual([7, 12, null, null, "noto'g'ri raqam"]));
    });

    it("yangi bosqichlarda harorat va keyingi qo'ng'iroq sanasi ko'rinadi", async () => {
        setup([{ filter_id: 10, leads: [LEAD] }]);
        const card = (await screen.findByText("Aziz")).closest(".lead-card");
        expect(within(card).getByRole("combobox")).toBeInTheDocument();
        expect(within(card).getByText(/Qayta qo‘ng‘iroq/)).toBeInTheDocument();
    });
});

describe("eski javob (kodsiz) ham ishlaydi", () => {
    it("kod nomdan topiladi, egri apostrof ham", () => {
        expect(codeOf({ name: "Telifon o’chiq / Ko'tarmadi" })).toBe("no_answer");
        expect(codeOf({ name: "Sifatsiz" })).toBe("bad");
        expect(codeOf({ name: "Nomalum" })).toBeNull();
        expect(boardColumns([{ id: 7, name: "Sifatsiz" }, { id: 1, name: "Yangi" }]).map((f) => f.id)).toEqual([1]);
    });
});
