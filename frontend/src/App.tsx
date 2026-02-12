import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/layout/Layout';
import Dashboard from './components/Dashboard';
import WarehouseMonitor from './components/WarehouseMonitor';
import TransportTracker from './components/TransportTracker';
import MapView from './components/MapView';
import AlertPanel from './components/AlertPanel';
import webSocketService from './services/websocket';

function App() {
  const [activePage, setActivePage] = useState('dashboard');

  React.useEffect(() => {
    webSocketService.connect();
    return () => {
      webSocketService.disconnect();
    };
  }, []);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard />;
      case 'warehouse':
        return <WarehouseMonitor />;
      case 'transport':
        return <TransportTracker />;
      case 'map':
        return <MapView />;
      case 'alerts':
        return <AlertPanel />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <ThemeProvider>
      <Layout activeItem={activePage} onNavigate={setActivePage}>
        {renderPage()}
      </Layout>
    </ThemeProvider>
  );
}

export default App;
