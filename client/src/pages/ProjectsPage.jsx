import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { projectsApi } from '../api/endpoints.js';
import { BudgetMeter } from '../components/BudgetMeter.jsx';
import { Modal } from '../components/Modal.jsx';
import { MonthPicker } from '../components/MonthPicker.jsx';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui.jsx';
import { useMonth } from '../context/month.js';
import { useToast } from '../context/toast.js';
import { ProjectForm } from '../features/projects/ProjectForm.jsx';
import { formatMonth } from '../lib/format.js';

export function ProjectsPage() {
  const { month } = useMonth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [creating, setCreating] = useState(false);

  const { data, error, isPending, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ['projects', month],
    queryFn: () => projectsApi.list(month),
    placeholderData: keepPreviousData,
  });

  async function createProject(values) {
    const { project } = await projectsApi.create(values);
    await queryClient.invalidateQueries();
    setCreating(false);
    notify(`Project "${project.name}" created`);
  }

  const newProjectButton = (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      New project
    </button>
  );

  let content;
  if (isPending) content = <LoadingState label="Loading projects" />;
  else if (isError) content = <ErrorState error={error} onRetry={refetch} />;
  else if (data.projects.length === 0)
    content = (
      <EmptyState
        title="No projects yet"
        description="A project groups the cloud resources of one product or team and gives them a monthly budget."
        action={newProjectButton}
      />
    );
  else
    content = (
      <ul
        className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${isPlaceholderData ? 'opacity-50' : ''}`}
      >
        {data.projects.map((project) => (
          <li key={project.id}>
            <Link
              to={`/projects/${project.id}`}
              className="card flex h-full flex-col p-5 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand"
            >
              <h2 className="font-semibold">{project.name}</h2>
              <p className="mt-1 line-clamp-2 min-h-10 text-sm text-ink-muted">
                {project.description || 'No description'}
              </p>
              <div className="mt-4">
                <BudgetMeter
                  spent={project.spent}
                  budget={project.monthlyBudget}
                  usedPct={project.budgetUsedPct}
                  status={project.budgetStatus}
                />
              </div>
              <p className="mt-auto pt-4 text-xs text-ink-muted">
                {project.resourceCount} {project.resourceCount === 1 ? 'resource' : 'resources'}
                {project.monthlyBudget > 0 && ` · alert at ${project.alertThreshold}%`}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <PageHeader
        title="Projects"
        description={`Spend and budgets for ${formatMonth(month)}`}
        actions={
          <>
            <MonthPicker />
            {newProjectButton}
          </>
        }
      />
      {content}
      <Modal open={creating} title="New project" onClose={() => setCreating(false)}>
        <ProjectForm
          submitLabel="Create project"
          onSubmit={createProject}
          onCancel={() => setCreating(false)}
        />
      </Modal>
    </>
  );
}
