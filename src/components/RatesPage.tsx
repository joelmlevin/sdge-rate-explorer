/**
 * Everything below the intro: asks for the contract year if it is not known yet, then
 * loads that year's rates and shows the prices or the credit page. No rates are requested before a year is known.
 */

import { useEffect } from 'react';
import { useRateStore } from '../store/useRateStore';
import CalendarExplorerV2 from './calendar/CalendarExplorerV2';
import CreditsPage from './credits/CreditsPage';
import ContractYearQuestion from './shared/ContractYearQuestion';
import ErrorMessage from './shared/ErrorMessage';
import LoadingSpinner from './shared/LoadingSpinner';

export default function RatesPage() {
  const { contractYear, loadData, isLoading, error, allRates, switchContractYear, page } = useRateStore();

  // Load the year from the address or the last visit, if there is one
  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (contractYear === null) return <ContractYearQuestion onChoose={switchContractYear} />;

  // Once some rates are loaded, both pages handle loading and errors themselves
  if (allRates.length > 0) return page === 'credits' ? <CreditsPage /> : <CalendarExplorerV2 />;

  return (
    <div className="flex-1 flex items-center justify-center bg-gray-50 p-4">
      {error && !isLoading ? <ErrorMessage error={error} /> : <LoadingSpinner message={`Loading ${contractYear} prices...`} />}
    </div>
  );
}
