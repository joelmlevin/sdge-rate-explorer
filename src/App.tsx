/**
 * Main App component
 */

import Navigation from './components/shared/Navigation';
import About from './components/shared/About';
import RatesPage from './components/RatesPage';

function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navigation />
      <About />
      <RatesPage />
    </div>
  );
}

export default App;
