import React from "react";
import { monthLabel, monthOptions } from "../../../utils/months";
import "./analytics.css";

// "" — barcha vaqt; aks holda "YYYY-MM"
export default function MonthSelect({ value, onChange }) {
    const options = monthOptions(12);
    const known = !value || options.some((o) => o.value === value);
    return (
        <select className="analytics-select" aria-label="Oy" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Barcha vaqt</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            {!known && <option value={value}>{monthLabel(value)}</option>}
        </select>
    );
}
