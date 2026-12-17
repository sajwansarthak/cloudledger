import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { costsApi, projectsApi, resourcesApi } from '../api/endpoints.js';
import { BudgetMeter } from '../components/BudgetMeter.jsx';
import { SpendTrendChart } from '../components/charts/SpendTrendChart.jsx';
import { ConfirmDialog, Modal } from '../components/Modal.jsx';
import { MonthPicker } from '../components/MonthPicker.jsx';
import { CostChange, StatTile } from '../components/StatTile.jsx';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui.jsx';
import { useMonth } from '../context/month.js';
import { useToast } from '../context/toast.js';
import { ProjectForm } from '../features/projects/ProjectForm.jsx';
import { CostHistory } from '../features/resources/CostHistory.jsx';
import { RecordCostsForm } from '../features/resources/RecordCostsForm.jsx';
import { ResourceForm } from '../features/resources/ResourceForm.jsx';
import { ResourceTable } from '../features/resources/ResourceTable.jsx';
import { formatCurrency, formatMonth } from '../lib/format.js';
import { shiftMonth } from '../lib/month.js';

/**
 * One project: spend and budget for the selected month, a 6-month trend and the
 * resources table. Every create/edit/delete opens in a modal; `dialog` says which.
 */
export function ProjectDetailPage() {
  const { projectId } = useParams();
  const { month } = useMonth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const projectQuery = useQuery({
    queryKey: ['project', projectId, month],
    queryFn: () => projectsApi.get(projectId, month),
    placeholderData: keepPreviousData,
  });
  const resourcesQuery = useQuery({
    queryKey: ['resources', projectId, month],
    queryFn: () => resourcesApi.list(projectId, month),
    placeholderData: keepPreviousData,
  });

  // After any change, refetch everything: totals on the dashboard and project list
  // depend on the same data, and this app is small enough that it costs nothing.
  const refreshAll = () => queryClient.invalidateQueries();

  const deleteProject = useMutation({
    mutationFn: () => projectsApi.remove(projectId),
    onSuccess: () => {
      notify(`Project "${projectQuery.data.project.name}" deleted`);
      navigate('/projects', { replace: true });
      // Drop the deleted project's cached queries instead of refetching them (they would 404).
      const isDeletedProject = (query) => query.queryKey[1] === projectId;
      queryClient.removeQueries({ predicate: isDeletedProject });
      queryClient.invalidateQueries({ predicate: (query) => !isDeletedProject(query) });
    },
  });

  const deleteResource = useMutation({
    mutationFn: (resource) => resourcesApi.remove(resource.id),
    onSuccess: async (_result, resource) => {
      close();
      await refreshAll();
      notify(`Resource "${resource.name}" deleted`);
    },
  });

  if (projectQuery.isPending) return <LoadingState label="Loading project" />;
  if (projectQuery.isError) {
    if (projectQuery.error.status === 404) {
      return (
        <EmptyState
          title="Project not found"
          description="It may have been deleted, or the link is wrong."
          action={
            <Link to="/projects" className="btn btn-primary">
              Back to projects
            </Link>
          }
        />
      );
    }
    return <ErrorState error={projectQuery.error} onRetry={projectQuery.refetch} />;
  }

  const { project } = projectQuery.data;
  const resources = resourcesQuery.data?.resources ?? [];
  const activeCount = resources.filter((r) => r.status === 'active').length;
  const dimmed = projectQuery.isPlaceholderData;

  async function saveProject(values) {
    await projectsApi.update(projectId, values);
    await refreshAll();
    close();
    notify('Project updated');
  }

  async function saveResource(values) {
    if (dialog.resource) await resourcesApi.update(dialog.resource.id, values);
    else await resourcesApi.create(projectId, values);
    await refreshAll();
    close();
    notify(dialog.resource ? 'Resource updated' : `Resource "${values.name}" added`);
  }

  async function saveCosts(entries) {
    if (entries.length > 0) {
      await costsApi.saveMonth(projectId, month, entries);
      await refreshAll();
    }
    close();
    notify(entries.length > 0 ? `Costs saved for ${formatMonth(month)}` : 'No changes to save');
  }

  return (
    <>
      <PageHeader
        title={project.name}
        description={project.description || undefined}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDialog({ type: 'editProject' })}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-secondary hover:text-critical-text"
              onClick={() => setDialog({ type: 'deleteProject' })}
            >
              Delete
            </button>
          </>
        }
      >
        <Link to="/projects" className="mb-1 inline-block text-sm text-ink-muted hover:text-ink">
          ← Projects
        </Link>
      </PageHeader>

      <div className="mb-4">
        <MonthPicker />
      </div>

      <div className={`grid gap-4 transition-opacity md:grid-cols-3 ${dimmed ? 'opacity-50' : ''}`}>
        <StatTile
          label={`Spend in ${formatMonth(month)}`}
          value={formatCurrency(project.spent)}
          footer={
            <CostChange
              pct={project.changePct}
              comparedTo={formatMonth(shiftMonth(month, -1), 'short')}
            />
          }
        />
        <div className="card p-5">
          <p className="mb-2 text-sm text-ink-muted">Monthly budget</p>
          <BudgetMeter
            spent={project.spent}
            budget={project.monthlyBudget}
            usedPct={project.budgetUsedPct}
            status={project.budgetStatus}
          />
        </div>
        <StatTile
          label="Resources"
          value={project.resourceCount}
          footer={<p className="text-sm text-ink-muted">{activeCount} active</p>}
        />
      </div>

      <div className="mt-4">
        <SpendTrendChart
          title="Monthly spend"
          subtitle={`${project.name}, last 6 months`}
          trend={project.trend}
          selectedMonth={month}
          budget={project.monthlyBudget}
          dimmed={dimmed}
        />
      </div>

      <section className="card mt-4 overflow-hidden" aria-labelledby="resources-title">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 id="resources-title" className="font-semibold">
              Resources
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">Cloud resources billed to this project</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDialog({ type: 'recordCosts' })}
              disabled={resources.length === 0}
            >
              Record {formatMonth(month, 'short')} costs
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDialog({ type: 'resource' })}
            >
              Add resource
            </button>
          </div>
        </div>

        {resourcesQuery.isPending ? (
          <LoadingState label="Loading resources" />
        ) : resourcesQuery.isError ? (
          <div className="p-5 pt-0">
            <ErrorState error={resourcesQuery.error} onRetry={resourcesQuery.refetch} />
          </div>
        ) : resources.length === 0 ? (
          <p className="border-t border-line px-5 py-10 text-center text-sm text-ink-muted">
            No resources yet. Add the VMs, databases, buckets and services this project pays for.
          </p>
        ) : (
          <div
            className={`border-t border-line transition-opacity ${resourcesQuery.isPlaceholderData ? 'opacity-50' : ''}`}
          >
            <ResourceTable
              resources={resources}
              monthLabel={formatMonth(month, 'short')}
              onEdit={(resource) => setDialog({ type: 'resource', resource })}
              onDelete={(resource) => setDialog({ type: 'deleteResource', resource })}
              onHistory={(resource) => setDialog({ type: 'history', resource })}
            />
          </div>
        )}
      </section>

      <Modal open={dialog?.type === 'editProject'} title="Edit project" onClose={close}>
        <ProjectForm initial={project} onSubmit={saveProject} onCancel={close} />
      </Modal>

      <Modal
        open={dialog?.type === 'resource'}
        title={dialog?.resource ? `Edit ${dialog.resource.name}` : 'Add resource'}
        onClose={close}
      >
        <ResourceForm
          initial={dialog?.resource}
          submitLabel={dialog?.resource ? 'Save' : 'Add resource'}
          onSubmit={saveResource}
          onCancel={close}
        />
      </Modal>

      <Modal
        wide
        open={dialog?.type === 'recordCosts'}
        title={`Record costs for ${formatMonth(month)}`}
        description="Enter each resource's cost from your cloud bill."
        onClose={close}
      >
        <RecordCostsForm
          resources={resources}
          month={month}
          onSubmit={saveCosts}
          onCancel={close}
        />
      </Modal>

      <Modal
        open={dialog?.type === 'history'}
        title={dialog?.resource ? `${dialog.resource.name}: cost history` : ''}
        onClose={close}
      >
        {dialog?.resource && <CostHistory resourceId={dialog.resource.id} />}
      </Modal>

      <ConfirmDialog
        open={dialog?.type === 'deleteProject'}
        title="Delete project?"
        message={`"${project.name}", its ${project.resourceCount} resources and their full cost history will be permanently deleted.`}
        confirmLabel="Delete project"
        pending={deleteProject.isPending}
        error={deleteProject.error?.message}
        onConfirm={() => deleteProject.mutate()}
        onClose={() => {
          deleteProject.reset();
          close();
        }}
      />

      <ConfirmDialog
        open={dialog?.type === 'deleteResource'}
        title="Delete resource?"
        message={`"${dialog?.resource?.name}" and its cost history will be permanently deleted.`}
        confirmLabel="Delete resource"
        pending={deleteResource.isPending}
        error={deleteResource.error?.message}
        onConfirm={() => deleteResource.mutate(dialog.resource)}
        onClose={() => {
          deleteResource.reset();
          close();
        }}
      />
    </>
  );
}
