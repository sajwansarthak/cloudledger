import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import { ProjectForm } from './projects/ProjectForm.jsx';
import { RecordCostsForm } from './resources/RecordCostsForm.jsx';

describe('ProjectForm', () => {
  it('blocks submission and shows errors for invalid input', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ProjectForm onSubmit={onSubmit} onCancel={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Project name')).toHaveAccessibleDescription('Name is required');
    expect(screen.getByLabelText('Monthly budget (USD)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('submits trimmed, typed values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ProjectForm onSubmit={onSubmit} onCancel={() => {}} />);

    await user.type(screen.getByLabelText('Project name'), '  Storefront ');
    await user.type(screen.getByLabelText('Monthly budget (USD)'), '1500.50');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Storefront',
      description: '',
      monthlyBudget: 1500.5,
      alertThreshold: 80,
    });
  });

  it('shows a duplicate-name error from the server next to the name field', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(409, 'You already have a project with this name'));
    render(
      <ProjectForm
        initial={{ name: 'Shop', description: '', monthlyBudget: 10, alertThreshold: 80 }}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('You already have a project with this name'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Project name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('maps server field errors onto the matching inputs', async () => {
    const user = userEvent.setup();
    const error = new ApiError(400, 'Validation failed', [
      { field: 'monthlyBudget', message: 'Cannot exceed 10,000,000' },
    ]);
    render(
      <ProjectForm
        initial={{ name: 'Shop', description: '', monthlyBudget: 10, alertThreshold: 80 }}
        onSubmit={vi.fn().mockRejectedValue(error)}
        onCancel={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByLabelText('Monthly budget (USD)')).toHaveAccessibleDescription(
      'Cannot exceed 10,000,000',
    );
  });
});

describe('RecordCostsForm', () => {
  const resources = [
    {
      id: 'r1',
      name: 'web-api',
      provider: 'aws',
      category: 'compute',
      status: 'active',
      cost: 100,
      previousCost: 90,
    },
    {
      id: 'r2',
      name: 'orders-db',
      provider: 'aws',
      category: 'database',
      status: 'active',
      cost: null,
      previousCost: 200,
    },
    {
      id: 'r3',
      name: 'cache',
      provider: 'aws',
      category: 'database',
      status: 'active',
      cost: 15,
      previousCost: null,
    },
  ];

  it('sends only changed rows, with empty fields as null', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue();
    render(
      <RecordCostsForm
        resources={resources}
        month="2026-12"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await user.clear(screen.getByLabelText('web-api'));
    await user.type(screen.getByLabelText('web-api'), '120.5');
    await user.clear(screen.getByLabelText('cache'));
    await user.click(screen.getByRole('button', { name: 'Save costs' }));

    expect(onSubmit).toHaveBeenCalledWith([
      { resourceId: 'r1', amount: 120.5 },
      { resourceId: 'r3', amount: null },
    ]);
  });

  it("copies last month's cost into empty fields and updates the total", async () => {
    const user = userEvent.setup();
    render(
      <RecordCostsForm
        resources={resources}
        month="2026-12"
        onSubmit={vi.fn()}
        onCancel={() => {}}
      />,
    );

    expect(screen.getByText('$115.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy last month into empty fields' }));

    expect(screen.getByLabelText('orders-db')).toHaveValue('200.00');
    expect(screen.getByLabelText('web-api')).toHaveValue('100.00'); // already filled: untouched
    expect(screen.getByText('$315.00')).toBeInTheDocument();
  });

  it('flags an invalid amount on its own row', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <RecordCostsForm
        resources={resources}
        month="2026-12"
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );

    await user.type(screen.getByLabelText('orders-db'), '-4');
    await user.click(screen.getByRole('button', { name: 'Save costs' }));

    expect(onSubmit).not.toHaveBeenCalled();
    const row = screen.getByLabelText('orders-db').closest('tr');
    expect(within(row).getByText(/positive amount/)).toBeInTheDocument();
  });
});
