import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastContext } from '../../context/toast.js';
import { CostHistory } from './CostHistory.jsx';

const { resourcesApi } = vi.hoisted(() => ({
  resourcesApi: {
    history: vi.fn(),
    exportHistory: vi.fn(),
  },
}));

vi.mock('../../api/endpoints.js', () => ({
  resourcesApi,
  costsApi: { remove: vi.fn() },
}));

describe('CostHistory CSV download', () => {
  it('downloads the resource history using the server filename', async () => {
    resourcesApi.history.mockResolvedValue({
      entries: [{ id: 'entry1', month: '2026-12', amount: 12.5 }],
    });
    resourcesApi.exportHistory.mockResolvedValue({
      blob: new Blob(['month,cost_usd\r\n2026-12,12.5\r\n']),
      filename: 'web-api-cost-history.csv',
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:history');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const notify = vi.fn();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastContext.Provider value={{ notify }}>
          <CostHistory resourceId="resource1" />
        </ToastContext.Provider>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Download CSV' }));

    await waitFor(() => {
      expect(resourcesApi.exportHistory).toHaveBeenCalledWith('resource1');
      expect(click).toHaveBeenCalledOnce();
      expect(notify).toHaveBeenCalledWith('Cost history downloaded');
    });
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
  });
});
