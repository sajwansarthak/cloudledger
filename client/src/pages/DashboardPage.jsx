import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { dashboardApi } from '../api/endpoints.js';
import { BudgetMeter, StatusBadge } from '../components/BudgetMeter.jsx';
import { BreakdownList } from '../components/charts/BreakdownList.jsx';
import { SpendTrendChart } from '../components/charts/SpendTrendChart.jsx';
import { MonthPicker } from '../components/MonthPicker.jsx';
import { CostChange, StatTile } from '../components/StatTile.jsx';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui.jsx';
import { useMonth } from '../context/month.js';
import { InsightsList } from '../features/dashboard/InsightsList.jsx';
import { CATEGORIES, labelFor, PROVIDERS } from '../lib/constants.js';
import { formatCurrency, formatMonth, formatPercent } from '../lib/format.js';
import { shiftMonth } from '../lib/month.js';

// Combined budget has no per-project threshold, so use the default 80% alert level.
const combinedStatus = ({ spent, budget, budgetUsedPct }) =>
  spent > budget ? 'over' : budgetUsedPct >= 80 ? 'warning' : 'ok';

export function DashboardPage() {
  const { month } = useMonth();
  const { data, error, isPending, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ['dashboard', month],
    queryFn: () => dashboardApi.get(month),
    // Switching months keeps the previous numbers on screen (dimmed) until the new ones arrive.
    placeholderData: keepPreviousData,
  });

  const header = (
    <PageHeader
      title="Overview"
      description="Cloud spend across all your projects"
      actions={<MonthPicker />}
    />
  );

  if (isPending)
    return (
      <>
        {header}
        <LoadingState label="Loading dashboard" />
      </>
    );
  if (isError)
    return (
      <>
        {header}
        <ErrorState error={error} onRetry={refetch} />
      </>
    );

  if (data.totals.projectCount === 0) {
    return (
      <>
        {header}
        <EmptyState
          title="No projects yet"
          description="Create a project, add the cloud resources it uses and record what they cost each month."
          action={
            <Link to="/projects" className="btn btn-primary">
              Create a project
            </Link>
          }
        />
      </>
    );
  }

  const { totals, insights } = data;
  const previousLabel = formatMonth(shiftMonth(data.month, -1), 'short');
  const overBudget = data.projects.filter((p) => p.budgetStatus === 'over').length;
  const nearBudget = data.projects.filter((p) => p.budgetStatus === 'warning').length;
  const idle = insights.filter((i) => i.type === 'idle_spend');
  const idleSpend = idle.reduce((sum, i) => sum + i.amount, 0);
  const dimmed = isPlaceholderData;

  return (
    <>
      {header}

      <div
        className={`grid gap-4 transition-opacity md:grid-cols-2 lg:grid-cols-4 ${dimmed ? 'opacity-50' : ''}`}
      >
        <div className="md:col-span-2">
          <StatTile
            hero
            label={`Spend in ${formatMonth(data.month)}`}
            value={formatCurrency(totals.spent)}
            footer={
              <div className="space-y-3">
                <CostChange pct={totals.changePct} comparedTo={previousLabel} />
                {totals.budget > 0 && (
                  <div>
                    <BudgetMeter
                      compact
                      spent={totals.spent}
                      budget={totals.budget}
                      usedPct={totals.budgetUsedPct}
                      status={combinedStatus(totals)}
                    />
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {formatPercent(totals.budgetUsedPct)} of {formatCurrency(totals.budget)}{' '}
                      combined budget
                    </p>
                  </div>
                )}
              </div>
            }
          />
        </div>
        <StatTile
          label="Projects over budget"
          value={`${overBudget} of ${totals.projectCount}`}
          footer={<p className="text-sm text-ink-muted">{nearBudget} more near their limit</p>}
        />
        <StatTile
          label="Idle resource spend"
          value={formatCurrency(idleSpend)}
          footer={
            <p className="text-sm text-ink-muted">
              {idle.length === 0
                ? 'No stopped resources are billing'
                : `${idle.length} stopped or terminated ${idle.length === 1 ? 'resource' : 'resources'} still billing`}
            </p>
          }
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SpendTrendChart
            title="Monthly spend"
            subtitle="All projects, last 6 months"
            trend={data.trend}
            selectedMonth={data.month}
            budget={totals.budget}
            dimmed={dimmed}
          />
        </div>
        <InsightsList insights={insights} />
      </div>

      <div className="mt-4">
        <section className="card overflow-hidden" aria-labelledby="budgets-title">
          <div className="p-5 pb-3">
            <h2 id="budgets-title" className="font-semibold">
              Budgets by project
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Spend against each project's monthly budget
            </p>
          </div>
          <div className={`overflow-x-auto transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
            <table className="w-full min-w-[34rem]">
              <thead>
                <tr>
                  <th className="table-head">Project</th>
                  <th className="table-head text-right">Spent</th>
                  <th className="table-head w-40">Budget used</th>
                  <th className="table-head">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.projects.map((project) => (
                  <tr key={project.id} className="hover:bg-page">
                    <td className="table-cell">
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-medium hover:text-brand hover:underline"
                      >
                        {project.name}
                      </Link>
                    </td>
                    <td className="table-cell text-right tabular-nums">
                      {formatCurrency(project.spent)}
                      {project.monthlyBudget > 0 && (
                        <span className="block text-xs text-ink-muted">
                          of {formatCurrency(project.monthlyBudget)}
                        </span>
                      )}
                    </td>
                    <td className="table-cell">
                      {project.monthlyBudget > 0 ? (
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <BudgetMeter
                              compact
                              spent={project.spent}
                              budget={project.monthlyBudget}
                              usedPct={project.budgetUsedPct}
                              status={project.budgetStatus}
                            />
                          </div>
                          <span className="w-12 text-right text-xs text-ink-muted tabular-nums">
                            {formatPercent(project.budgetUsedPct)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                    <td className="table-cell">
                      <StatusBadge status={project.budgetStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div
        className={`mt-4 grid items-start gap-4 transition-opacity lg:grid-cols-2 ${dimmed ? 'opacity-50' : ''}`}
      >
        <section className="card p-5" aria-labelledby="provider-title">
          <h2 id="provider-title" className="font-semibold">
            Spend by provider
          </h2>
          <p className="mt-0.5 mb-4 text-sm text-ink-muted">{formatMonth(data.month)}</p>
          <BreakdownList items={data.byProvider} labelFor={(key) => labelFor(PROVIDERS, key)} />
        </section>
        <section className="card p-5" aria-labelledby="category-title">
          <h2 id="category-title" className="font-semibold">
            Spend by category
          </h2>
          <p className="mt-0.5 mb-4 text-sm text-ink-muted">{formatMonth(data.month)}</p>
          <BreakdownList items={data.byCategory} labelFor={(key) => labelFor(CATEGORIES, key)} />
        </section>
      </div>
    </>
  );
}
