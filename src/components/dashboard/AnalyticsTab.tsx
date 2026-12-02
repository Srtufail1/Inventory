"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  TrendingUp,
  UserPlus,
  Users,
  Boxes,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import CollapsibleSection from "./CollapsibleSection";
import { Badge } from "./dashboard-utils";
import type {
  MonthlyTrend,
  CustomerMonthlyTrends,
  CustomerGrowth,
  TopCustomer,
  TopItem,
  CustomerBalance,
} from "./types";

// ── Reusable RankedList ─────────────────────────────────────────────

const RankedList = <T extends Record<string, any>>({
  items,
  labelKey,
  valueKey,
  barColor,
}: {
  items: T[];
  labelKey: keyof T;
  valueKey: keyof T;
  barColor: string;
}) => {
  if (items.length === 0) {
    return (
      <p className="text-muted-foreground text-sm text-center py-4">
        No data
      </p>
    );
  }

  const maxQty = (items[0]?.[valueKey] as number) || 1;

  return (
    <table className="w-full text-sm">
      <tbody>
        {items.map((item, i) => {
          const value = item[valueKey] as number;
          const pct = Math.round((value / maxQty) * 100);
          return (
            <tr
              key={i}
              className="border-b last:border-0 hover:bg-muted/30 transition-colors"
            >
              <td className="pl-4 py-2 w-8 text-xs text-muted-foreground font-medium">
                {i + 1}
              </td>
              <td className="py-2 font-medium">{String(item[labelKey])}</td>
              <td className="py-2 pr-4 text-right w-32">
                <div className="flex items-center gap-2 justify-end">
                  <div className="w-16 bg-muted rounded-full h-1.5">
                    <div
                      className={`${barColor} h-1.5 rounded-full`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-12 text-right">
                    {value.toLocaleString("en-IN")}
                  </span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

// ── CustomerBalanceCard ─────────────────────────────────────────────

const CustomerBalanceCard = ({
  cb,
  index,
}: {
  cb: CustomerBalance;
  index: number;
}) => {
  const isNegative = cb.remaining < 0;

  const barColor = isNegative
    ? "bg-red-500 dark:bg-red-400"
    : cb.dispatchPercent >= 80
    ? "bg-orange-500"
    : cb.dispatchPercent >= 50
    ? "bg-amber-500"
    : "bg-teal-500";

  return (
    <div
      className={`flex items-center gap-3 p-2.5 rounded-lg border transition-colors ${
        isNegative
          ? "border-red-300 dark:border-red-800/50 bg-red-50/50 dark:bg-red-900/10 hover:bg-red-50 dark:hover:bg-red-900/20"
          : "bg-muted/20 hover:bg-muted/40"
      }`}
    >
      <span className="text-xs font-bold text-muted-foreground w-5 text-center">
        {index + 1}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">{cb.customer}</p>
          {isNegative && <Badge color="red">OVER-DISPATCHED</Badge>}
        </div>
        <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
          <span>In: {cb.totalInward.toLocaleString("en-IN")}</span>
          <span>Out: {cb.totalOutward.toLocaleString("en-IN")}</span>
          <span
            className={`font-semibold ${
              isNegative
                ? "text-red-600 dark:text-red-400"
                : "text-foreground"
            }`}
          >
            Bal: {cb.remaining.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="mt-1 w-full bg-muted rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full transition-all ${barColor}`}
            style={{
              width: `${Math.min(isNegative ? 100 : cb.dispatchPercent, 100)}%`,
            }}
          />
        </div>
      </div>
      <span
        className={`text-xs font-medium whitespace-nowrap ${
          isNegative
            ? "text-red-600 dark:text-red-400"
            : "text-muted-foreground"
        }`}
      >
        {isNegative
          ? `${cb.dispatchPercent}% out!`
          : `${cb.dispatchPercent}% out`}
      </span>
    </div>
  );
};

// ── Custom tooltip for recharts ─────────────────────────────────────

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-background border rounded-lg shadow-lg p-2.5 text-xs">
      <p className="font-medium text-foreground mb-1">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} style={{ color: entry.color }}>
          {entry.name}: {Number(entry.value).toLocaleString("en-IN")}
        </p>
      ))}
    </div>
  );
};

// ── Main Component ──────────────────────────────────────────────────

// Width allotted to each month in the scrollable trends chart
const TREND_MONTH_WIDTH = 64;
const ALL_CUSTOMERS = "__all__";
const TREND_Y_AXIS_WIDTH = 50;
const TREND_X_AXIS_HEIGHT = 30;
const TREND_CHART_HEIGHT = 220;
const TREND_CHART_MARGIN = { top: 5, right: 0, left: 0, bottom: 5 };
const TREND_INWARD_COLOR = "hsl(217, 91%, 60%)";
const TREND_OUTWARD_COLOR = "hsl(25, 95%, 53%)";

const AnalyticsTab = ({
  monthlyTrends,
  allMonthlyTrends,
  customerMonthlyTrends,
  customerGrowth,
  topCustomers,
  topItems,
  customerBalances,
}: {
  monthlyTrends: MonthlyTrend[];
  allMonthlyTrends: MonthlyTrend[];
  customerMonthlyTrends: CustomerMonthlyTrends;
  customerGrowth: CustomerGrowth[];
  topCustomers: TopCustomer[];
  topItems: TopItem[];
  customerBalances: CustomerBalance[];
}) => {
  const [trendCustomer, setTrendCustomer] = useState(ALL_CUSTOMERS);

  const trendCustomerOptions = useMemo(
    () =>
      Object.keys(customerMonthlyTrends).sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      ),
    [customerMonthlyTrends]
  );

  // Shorten month labels for chart axis (e.g. "Jan 2025" → "Jan '25").
  // When a customer is selected, swap in that customer's quantities (0 for inactive months).
  const trendsData = useMemo(() => {
    const customerMonths =
      trendCustomer === ALL_CUSTOMERS
        ? null
        : customerMonthlyTrends[trendCustomer] ?? {};
    return allMonthlyTrends.map((m) => {
      const [mon, year] = m.month.split(" ");
      const shortMonth = `${mon} '${year?.slice(-2) ?? ""}`;
      if (!customerMonths) return { ...m, shortMonth };
      const c = customerMonths[m.month];
      return {
        ...m,
        shortMonth,
        inwardQty: c?.inwardQty ?? 0,
        outwardQty: c?.outwardQty ?? 0,
      };
    });
  }, [allMonthlyTrends, customerMonthlyTrends, trendCustomer]);

  // Start the scrollable chart at the most recent month
  const scrollToLatest = useCallback((el: HTMLDivElement | null) => {
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const growthData = customerGrowth.map((c) => ({
    ...c,
    shortMonth: c.month.split(" ")[0],
  }));

  return (
    <>
      {/* Analytics Quick Stats */}
      <div className="border rounded-xl overflow-hidden bg-card">
        <div className="px-4 py-2.5 border-b bg-muted/50 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-blue-500" />
          <h3 className="text-sm font-semibold text-foreground">
            Trends at a Glance
          </h3>
          <span className="ml-auto text-xs text-muted-foreground">
            Last {monthlyTrends.length} months
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x">
          <div className="p-3 text-center">
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
              {monthlyTrends
                .reduce((s, m) => s + m.inwardQty, 0)
                .toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Total Inward Qty
            </p>
          </div>
          <div className="p-3 text-center">
            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
              {monthlyTrends
                .reduce((s, m) => s + m.outwardQty, 0)
                .toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Total Outward Qty
            </p>
          </div>
          <div className="p-3 text-center">
            <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
              {customerGrowth.reduce((s, c) => s + c.newCustomers, 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">New Customers</p>
          </div>
          <div className="p-3 text-center">
            <p className="text-lg font-bold text-teal-600 dark:text-teal-400">
              {monthlyTrends.length > 0
                ? Math.round(
                    monthlyTrends.reduce((s, m) => s + m.inwardQty, 0) /
                      monthlyTrends.length
                  ).toLocaleString("en-IN")
                : 0}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Avg Monthly Inward
            </p>
          </div>
        </div>
      </div>

      {/* Charts side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly Trends Chart — recharts */}
        <CollapsibleSection
          title="Monthly Trends (Quantity)"
          icon={<TrendingUp className="h-4 w-4" />}
        >
          <div className="p-4">
            <div className="flex items-center justify-end gap-2 mb-3">
              <span className="text-xs text-muted-foreground">Customer</span>
              <Select value={trendCustomer} onValueChange={setTrendCustomer}>
                <SelectTrigger className="h-8 w-[200px] text-xs">
                  <SelectValue placeholder="All customers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_CUSTOMERS} className="text-xs">
                    All customers
                  </SelectItem>
                  {trendCustomerOptions.map((c) => (
                    <SelectItem key={c} value={c} className="text-xs">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex">
              {/* Fixed Y-axis — same data & bars (invisible) so ticks match the scrolling chart */}
              <div className="shrink-0" style={{ width: TREND_Y_AXIS_WIDTH }}>
                <BarChart
                  width={TREND_Y_AXIS_WIDTH}
                  height={TREND_CHART_HEIGHT}
                  data={trendsData}
                  margin={TREND_CHART_MARGIN}
                >
                  <XAxis
                    dataKey="shortMonth"
                    height={TREND_X_AXIS_HEIGHT}
                    tick={false}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={TREND_Y_AXIS_WIDTH}
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => v.toLocaleString("en-IN")}
                  />
                  <Bar dataKey="inwardQty" fillOpacity={0} isAnimationActive={false} />
                  <Bar dataKey="outwardQty" fillOpacity={0} isAnimationActive={false} />
                </BarChart>
              </div>

              {/* Scrollable bars */}
              <div ref={scrollToLatest} className="flex-1 min-w-0 overflow-x-auto">
                <div
                  style={{
                    width: trendsData.length * TREND_MONTH_WIDTH,
                    minWidth: "100%",
                  }}
                >
                  <ResponsiveContainer width="100%" height={TREND_CHART_HEIGHT}>
                    <BarChart
                      data={trendsData}
                      margin={{ ...TREND_CHART_MARGIN, right: 10 }}
                    >
                      <XAxis
                        dataKey="shortMonth"
                        height={TREND_X_AXIS_HEIGHT}
                        interval={0}
                        tick={{ fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis hide />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="inwardQty"
                        name="Inward"
                        fill={TREND_INWARD_COLOR}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={40}
                      />
                      <Bar
                        dataKey="outwardQty"
                        name="Outward"
                        fill={TREND_OUTWARD_COLOR}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={40}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Fixed legend */}
            <div className="flex items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5"
                  style={{ backgroundColor: TREND_INWARD_COLOR }}
                />
                <span style={{ color: TREND_INWARD_COLOR }}>Inward</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5"
                  style={{ backgroundColor: TREND_OUTWARD_COLOR }}
                />
                <span style={{ color: TREND_OUTWARD_COLOR }}>Outward</span>
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* Customer Growth Chart — recharts */}
        <CollapsibleSection
          title="Customer Growth"
          icon={<UserPlus className="h-4 w-4" />}
        >
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={growthData}
                margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
              >
                <XAxis
                  dataKey="shortMonth"
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="newCustomers"
                  name="New Customers"
                  fill="hsl(271, 91%, 65%)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
            <div className="flex items-center justify-center mt-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-sm bg-purple-500/70 dark:bg-purple-400/70" />
                <span>
                  {customerGrowth.reduce((sum, c) => sum + c.newCustomers, 0)}{" "}
                  new in 12 months
                </span>
              </div>
            </div>
          </div>
        </CollapsibleSection>
      </div>

      {/* Top Customers + Top Items — reusable RankedList */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border rounded-xl overflow-hidden bg-card">
          <div className="px-4 py-2.5 border-b bg-muted/50 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4" />
              Top Customers
            </h3>
            <span className="text-xs text-muted-foreground">
              {topCustomers.length}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <RankedList
              items={topCustomers}
              labelKey="customer"
              valueKey="quantity"
              barColor="bg-purple-500"
            />
          </div>
        </div>

        <div className="border rounded-xl overflow-hidden bg-card">
          <div className="px-4 py-2.5 border-b bg-muted/50 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Boxes className="h-4 w-4" />
              Top Items
            </h3>
            <span className="text-xs text-muted-foreground">
              {topItems.length}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <RankedList
              items={topItems}
              labelKey="item"
              valueKey="quantity"
              barColor="bg-green-500"
            />
          </div>
        </div>
      </div>

      {/* Customer Balance Summary — extracted cards */}
      {customerBalances.length > 0 && (
        <CollapsibleSection
          title="Customer Balance Summary"
          icon={
            <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          }
          badge={
            <Badge color="teal" className="ml-2">
              {customerBalances.length}
            </Badge>
          }
          defaultOpen={false}
        >
          <div className="max-h-96 overflow-y-auto">
            <div className="p-3 space-y-2">
              {customerBalances.map((cb, i) => (
                <CustomerBalanceCard key={cb.customer} cb={cb} index={i} />
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </>
  );
};

export default AnalyticsTab;