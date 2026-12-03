import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UsersCallsPage from "./UsersCallsPage";
import { getUserCallLeads } from "../../../api/leadService";

jest.mock("../../../api/leadService", () => ({ getUserCallLeads: jest.fn() }));

const SAMPLE = {
    status: true,
    leads: [
        { id: 1, name: "Aziz", phone: "998901", stage: "Keladi", last_comment: "Ota-onasi bilan gaplashadi",
          calls: [{ id: 11, filter: "Keladi", comment: "Ota-onasi bilan gaplashadi", created_at: "2026-11-10T08:00:00Z" }] },
        { id: 2, name: "Bobur", phone: "998902", stage: "Keladi", last_comment: null, calls: [] },
        { id: 3, name: "Dilnoza", phone: "998903", stage: "O'ylab ko'radi", last_comment: null,
          calls: [{ id: 12, filter: "O'ylab ko'radi", comment: null }] },
    ],
    stages: [{ name: "Keladi", count: 2 }, { name: "O'ylab ko'radi", count: 1 }],
    summary: { total: 3, not_called: 1, no_comment: 2 },
};

function renderPage(state = { name: "Sevinch", month: "2026-11" }) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: "/admin/calls/7", state }]}>
            <Routes><Route path="/admin/calls/:userId" element={<UsersCallsPage />} /></Routes>
        </MemoryRouter>
    );
}

describe("UsersCallsPage", () => {
    beforeEach(() => {
        getUserCallLeads.mockReset();
        getUserCallLeads.mockResolvedValue(SAMPLE);
    });

    it("dashboard'dan kelgan oy bilan yuklaydi, bosqichlar sonlari bilan", async () => {
        renderPage();
        expect(await screen.findByRole("tab", { name: /Keladi 2/ })).toBeInTheDocument();
        expect(getUserCallLeads).toHaveBeenCalledWith("7", "2026-11");
        expect(screen.getByRole("tab", { name: /Qo‘ng‘iroq qilinmagan 1/ })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: /Izohsiz 2/ })).toBeInTheDocument();
        expect(screen.getAllByRole("row")).toHaveLength(4);   // sarlavha + 3 lead
    });

    it("bosqich tanlansa faqat o'sha mijozlar; izohsizlar alohida", async () => {
        renderPage();
        fireEvent.click(await screen.findByRole("tab", { name: /O'ylab ko'radi 1/ }));
        expect(screen.getAllByRole("row")).toHaveLength(2);
        expect(screen.getByRole("row", { name: /Dilnoza/ })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("tab", { name: /Izohsiz/ }));
        const rows = screen.getAllByRole("row").slice(1);
        expect(rows.map((r) => within(r).getAllByRole("cell")[1].textContent)).toEqual(["Bobur", "Dilnoza"]);
        expect(within(rows[0]).getByText("Izoh yo‘q")).toBeInTheDocument();
    });

    it("izoh va qo'ng'iroq izohi ko'rinadi; oy almashsa qayta yuklaydi", async () => {
        renderPage();
        const row = await screen.findByRole("row", { name: /Aziz/ });
        expect(within(row).getAllByText(/Ota-onasi bilan gaplashadi/)).toHaveLength(2);

        fireEvent.change(screen.getByRole("combobox", { name: "Oy" }), { target: { value: "" } });
        expect(getUserCallLeads).toHaveBeenLastCalledWith("7", "");
    });
});
