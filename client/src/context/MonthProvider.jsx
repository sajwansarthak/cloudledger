import { useMemo, useState } from 'react';
import { currentMonth } from '../lib/month.js';
import { MonthContext } from './month.js';

/** One selected month shared by every page, so switching pages keeps the context. */
export function MonthProvider({ children }) {
  const [month, setMonth] = useState(currentMonth);
  const value = useMemo(() => ({ month, setMonth }), [month]);
  return <MonthContext.Provider value={value}>{children}</MonthContext.Provider>;
}
