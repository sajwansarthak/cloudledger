import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { costsApi, resourcesApi } from '../../api/endpoints.js';
import { Alert, ErrorState, LoadingState } from '../../components/ui.jsx';
import { useToast } from '../../context/toast.js';
import { formatCurrency, formatMonth } from '../../lib/format.js';

/** Month-by-month cost history of one resource, with per-entry delete (two-step confirm). */
export function CostHistory({ resourceId }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [confirmingId, setConfirmingId] = useState(null);
  const [downloadError, setDownloadError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const { data, error, isPending, isError, refetch } = useQuery({
    queryKey: ['costs', resourceId],
    queryFn: () => resourcesApi.history(resourceId),
  });

  const removeEntry = useMutation({
    mutationFn: (entry) => costsApi.remove(entry.id),
    onSuccess: async (_result, entry) => {
      setConfirmingId(null);
      await queryClient.invalidateQueries();
      notify(`Removed the ${formatMonth(entry.month)} entry`);
    },
  });

  async function downloadHistory() {
    setDownloadError(null);
    setIsDownloading(true);
    try {
      const { blob, filename } = await resourcesApi.exportHistory(resourceId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify('Cost history downloaded');
    } catch (error) {
      setDownloadError(error);
    } finally {
      setIsDownloading(false);
    }
  }

  if (isPending) return <LoadingState label="Loading history" />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isDownloading}
          onClick={downloadHistory}
        >
          {isDownloading ? 'Downloading…' : 'Download CSV'}
        </button>
      </div>
      {downloadError && (
        <div className="mb-3">
          <Alert>{downloadError.message}</Alert>
        </div>
      )}
      {removeEntry.isError && (
        <div className="mb-3">
          <Alert>{removeEntry.error.message}</Alert>
        </div>
      )}
      {data.entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">
          No costs recorded for this resource yet.
        </p>
      ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th className="table-head">Month</th>
              <th className="table-head text-right">Cost</th>
              <th className="table-head">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.entries.map((entry) => (
              <tr key={entry.id}>
                <td className="table-cell">{formatMonth(entry.month)}</td>
                <td className="table-cell text-right tabular-nums">
                  {formatCurrency(entry.amount)}
                </td>
                <td className="table-cell text-right">
                  {confirmingId === entry.id ? (
                    <span className="inline-flex gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost py-1 text-xs"
                        onClick={() => setConfirmingId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger py-1 text-xs"
                        disabled={removeEntry.isPending}
                        onClick={() => removeEntry.mutate(entry)}
                      >
                        Confirm delete
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost py-1 text-xs"
                      onClick={() => setConfirmingId(entry.id)}
                      aria-label={`Delete ${formatMonth(entry.month)} entry`}
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
