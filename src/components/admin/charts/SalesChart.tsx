"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPrice } from "@/lib/formatPrice";

interface Point {
  label: string;
  sales: number;
  orders: number;
}

/** RTL-friendly area chart of daily sales with Jalali x labels. */
export function SalesChart({ data }: { data: Point[] }) {
  return (
    <div dir="ltr" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C9A24B" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#C9A24B" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1E1E1E" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#9A9A9A", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#1E1E1E" }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: "#9A9A9A", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => (v >= 1_000_000 ? `${Math.round(v / 1_000_000)}M` : `${Math.round(v / 1000)}K`)}
            width={48}
          />
          <Tooltip
            contentStyle={{
              background: "#151515",
              border: "1px solid #1E1E1E",
              borderRadius: 12,
              fontFamily: "inherit",
            }}
            labelStyle={{ color: "#E6C877" }}
            formatter={(value, name) => [
              name === "sales" ? formatPrice(Number(value)) : String(value),
              name === "sales" ? "فروش" : "سفارش",
            ]}
          />
          <Area type="monotone" dataKey="sales" stroke="#C9A24B" strokeWidth={2} fill="url(#salesFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
