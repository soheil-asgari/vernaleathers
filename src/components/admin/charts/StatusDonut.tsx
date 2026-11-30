"use client";

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { toFa } from "@/lib/toFa";

const COLORS = ["#C9A24B", "#E6C877", "#8A6D2B", "#4E9B6E", "#B05B3B", "#6E6E6E", "#4A7FA5"];

interface Slice {
  status: string;
  count: number;
}

export function StatusDonut({ data }: { data: Slice[] }) {
  const rows = data.map((d) => ({
    ...d,
    label: ORDER_STATUS_LABELS[d.status as keyof typeof ORDER_STATUS_LABELS] ?? d.status,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rows}
            dataKey="count"
            nameKey="label"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={2}
            stroke="#151515"
          >
            {rows.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: "#151515", border: "1px solid #1E1E1E", borderRadius: 12 }}
            formatter={(value) => [`${toFa(Number(value))} سفارش`]}
          />
          <Legend
            formatter={(value) => <span style={{ color: "#9A9A9A", fontSize: 12 }}>{String(value)}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
