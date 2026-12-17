import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BudgetMeter, StatusBadge } from './BudgetMeter.jsx';

describe('BudgetMeter', () => {
  it('describes spend, budget and status in its accessible name', () => {
    render(<BudgetMeter spent={850} budget={1000} usedPct={85} status="warning" />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAccessibleName('$850.00 of $1,000.00 budget used (85%): Near limit');
    expect(meter).toHaveAttribute('aria-valuenow', '85');
  });

  it('caps the bar at 100% when over budget but reports the real percentage', () => {
    render(<BudgetMeter spent={1200} budget={1000} usedPct={120} status="over" />);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('120% of monthly budget')).toBeInTheDocument();
    expect(screen.getByText('Over budget')).toBeInTheDocument();
  });

  it('shows a no-budget message instead of a meter', () => {
    render(<BudgetMeter spent={34} budget={0} usedPct={null} status="no_budget" />);
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
    expect(screen.getByText(/no budget set/)).toBeInTheDocument();
  });
});

describe('StatusBadge', () => {
  it('always pairs the status with a text label', () => {
    render(<StatusBadge status="ok" />);
    expect(screen.getByText('On track')).toBeInTheDocument();
  });
});
