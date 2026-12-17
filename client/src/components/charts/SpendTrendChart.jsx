import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { niceTicks } from '../../lib/chart.js';
import {
  formatAxisCurrency,
  formatCurrency,
  formatMonth,
  formatMonthAbbrev,
} from '../../lib/format.js';
import { ChartCard } from './ChartCard.jsx';

// Chart colours come from the validated palette (see src/index.css).
const COLORS = {
  selected: '#257de0',
  context: '#84b9f3',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  inkMuted: '#666666',
  ink: '#191919',
};

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { month, spent } = payload[0].payload;
  return (
    <div className="rounded-lg border border-black/10 bg-surface px-3 py-2 text-sm shadow-md">
      <p className="font-semibold">{formatCurrency(spent)}</p>
      <p className="text-ink-muted">{formatMonth(month)}</p>
    </div>
  );
}

/** Value label on the selected month's bar only: one direct label, not one per bar. */
function SelectedLabel({ x, y, width, value, index, selectedIndex }) {
  if (index !== selectedIndex) return null;
  return (
    // The white stroke behind the text keeps it readable where it crosses the budget line.
    <text
      x={x + width / 2}
      y={y - 8}
      textAnchor="middle"
      fontSize={12}
      fontWeight={600}
      fill={COLORS.ink}
      stroke="#ffffff"
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {formatCurrency(value)}
    </text>
  );
}

/**
 * Monthly spend for the six months ending at the selected month. One series, so
 * no legend: the selected month is in the accent colour, earlier months one step
 * lighter. The budget is a labelled reference line.
 */
export function SpendTrendChart({ title, subtitle, trend, selectedMonth, budget, dimmed }) {
  const selectedIndex = trend.findIndex((point) => point.month === selectedMonth);
  // Leave headroom above the tallest bar or the budget line for their labels.
  const ticks = niceTicks(Math.max(budget || 0, ...trend.map((point) => point.spent)) * 1.08);
  const axisMax = ticks.at(-1);

  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr>
          <th className="table-head px-2">Month</th>
          <th className="table-head px-2 text-right">Spend</th>
          {budget > 0 && <th className="table-head px-2 text-right">Budget</th>}
        </tr>
      </thead>
      <tbody>
        {trend.map((point) => (
          <tr key={point.month} className={point.month === selectedMonth ? 'font-medium' : ''}>
            <td className="table-cell px-2">{formatMonth(point.month)}</td>
            <td className="table-cell px-2 text-right tabular-nums">
              {formatCurrency(point.spent)}
            </td>
            {budget > 0 && (
              <td className="table-cell px-2 text-right text-ink-muted tabular-nums">
                {formatCurrency(budget)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartCard title={title} subtitle={subtitle} table={table} dimmed={dimmed}>
      {/* The plot fills the card's height (min 18rem), e.g. to match a taller neighbour in a grid. */}
      <div
        className="relative min-h-72 flex-1"
        role="img"
        aria-label={`${title}. Use the Table view for exact values.`}
      >
        <ResponsiveContainer width="100%" height="100%" className="absolute inset-0">
          <BarChart data={trend} margin={{ top: 24, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={COLORS.grid} />
            <XAxis
              dataKey="month"
              tickFormatter={formatMonthAbbrev}
              tickLine={false}
              axisLine={{ stroke: COLORS.axis }}
              tick={{ fill: COLORS.inkMuted, fontSize: 12 }}
            />
            <YAxis
              domain={[0, axisMax]}
              ticks={ticks}
              tickFormatter={(value) => formatAxisCurrency(value, axisMax)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: COLORS.inkMuted, fontSize: 12 }}
              width={64}
              allowDecimals={false}
            />
            <Tooltip
              content={<TrendTooltip />}
              cursor={{ fill: 'rgba(37, 125, 224, 0.06)' }}
              isAnimationActive={false}
            />
            {budget > 0 && (
              <ReferenceLine
                y={budget}
                stroke={COLORS.inkMuted}
                strokeWidth={1.5}
                label={{
                  value: `Budget ${formatCurrency(budget)}`,
                  position: 'insideTopLeft',
                  fill: COLORS.inkMuted,
                  fontSize: 12,
                  dy: -18,
                }}
              />
            )}
            <Bar dataKey="spent" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {trend.map((point, index) => (
                <Cell
                  key={point.month}
                  fill={index === selectedIndex ? COLORS.selected : COLORS.context}
                />
              ))}
              <LabelList
                dataKey="spent"
                content={(props) => <SelectedLabel {...props} selectedIndex={selectedIndex} />}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
