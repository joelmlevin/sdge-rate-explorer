/**
 * Navigation component - Simple header for the app
 */

import ContractYearSelector from './ContractYearSelector';
import { useRateStore } from '../../store/useRateStore';
import type { ContractYear } from '../../config/contractYears';

export default function Navigation() {
  const { contractYear, switchContractYear, isLoading } = useRateStore();

  const handleYearChange = async (year: ContractYear) => {
    await switchContractYear(year);
  };

  return (
    <nav className="bg-white border-b border-black">
      <div className="px-4">
        <div className="flex items-center justify-between gap-3 min-h-12 py-1 sm:min-h-16 sm:py-2">
          <div className="flex items-center">
            <h1 className="text-[15px] leading-tight sm:text-3xl tracking-tight font-bold text-black">SDG&E NBT Export Rate Tool</h1>
          </div>
          {contractYear !== null && (
            <ContractYearSelector
              currentYear={contractYear}
              onYearChange={handleYearChange}
              isLoading={isLoading}
            />
          )}
        </div>
      </div>
    </nav>
  );
}
