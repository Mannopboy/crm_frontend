import { useState } from "react";
import styles from "../styles.module.css";
import StatsCards from "./stats-cards";
import ManagersTable from "./managers-table";
import SlaWidget from "./SlaWidget";
import MonthSelect from "./MonthSelect";
import "./analytics.css";

export default function DashboardAdmin(){
    // "" — barcha vaqt, "YYYY-MM" — shu oy (kartalar va operatorlar jadvali)
    const [month, setMonth] = useState("");

    return(
        <div className={styles.container}>
            <div className={`${styles.header} analytics-toolbar`}>
                <div>
                    <h1 className={styles.title}>Dashboard</h1>
                    <p className={styles.subtitle}>Operatorlar faoliyatini kuzatish</p>
                </div>
                <MonthSelect value={month} onChange={setMonth} />
            </div>
            {/* ⚠️ SLA buzilishlari — jonli (SSE sla_breach) yangilanadi */}
            <SlaWidget period="today" />
            <StatsCards month={month} />
            <ManagersTable month={month} />
        </div>
    )
}
