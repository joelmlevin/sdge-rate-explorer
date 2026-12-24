/**
 * Main App component
 */

import Navigation from './components/shared/Navigation';
import About from './components/shared/About';
import RatesPage from './components/RatesPage';
import { useRateStore } from './store/useRateStore';

function App() {
  const page = useRateStore((state) => state.page);

  return (
    <div className="min-h-screen flex flex-col">
      <Navigation />
      {page === 'prices' && <About />}
      <RatesPage />
    </div>
  );
}

export default App;
