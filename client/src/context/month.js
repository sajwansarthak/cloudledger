import { createContext, useContext } from 'react';

export const MonthContext = createContext(null);

/** The billing month every page is showing: { month, setMonth }. */
export function useMonth() {
  const value = useContext(MonthContext);
  if (!value) throw new Error('useMonth must be used inside <MonthProvider>');
  return value;
}
