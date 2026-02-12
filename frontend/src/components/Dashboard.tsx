// frontend/src/components/Dashboard.tsx
import React, { useState, useEffect } from 'react';
import { Package, Truck, ClipboardCheck, ThermometerSun, Map as MapIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import WarehouseMonitor from './WarehouseMonitor';
import TransportTracker from './TransportTracker';
import DeliveryStatus from './DeliveryStatus';
import TemperatureChart from './TemperatureChart';
import AlertPanel from './AlertPanel';
import MapView from './MapView';
import webSocketService from '../services/websocket';
import { Card } from './ui/Card';

interface DashboardStats {
  warehouse: { total: number; approved: number; rejected: number };
  transport: { total: number; normal: number; alerts: number };
  delivery: { total: number; delivered: number; inTransit: number };
}

const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('temperature');
  const [stats, setStats] = useState<DashboardStats>({
    warehouse: { total: 0, approved: 0, rejected: 0 },
    transport: { total: 0, normal: 0, alerts: 0 },
    delivery: { total: 0, delivered: 0, inTransit: 0 }
  });
  const [alerts, setAlerts] = useState<any[]>([]);

  useEffect(() => {
    webSocketService.subscribe('supply-chain-warehouse', (event) => {
      setStats(prev => ({
        ...prev,
        warehouse: {
          total: prev.warehouse.total + 1,
          approved: prev.warehouse.approved + (event.regulatory_check?.is_approved ? 1 : 0),
          rejected: prev.warehouse.rejected + (event.regulatory_check?.is_approved === false ? 1 : 0)
        }
      }));
    });

    webSocketService.subscribe('supply-chain-transport', (event) => {
      setStats(prev => ({
        ...prev,
        transport: {
          total: prev.transport.total + 1,
          normal: prev.transport.normal + (event.alert === 'normal' ? 1 : 0),
          alerts: prev.transport.alerts + (event.alert !== 'normal' ? 1 : 0)
        }
      }));

      if (event.alert !== 'normal') {
        setAlerts(prev => [{
          id: Date.now(),
          type: 'temperature',
          severity: event.environment.temperature_c > 8 ? 'high' : 'low',
          message: `Temperature ${event.alert}: ${event.shipment_id}`,
          value: event.environment.temperature_c,
          timestamp: event.timestamp
        }, ...prev.slice(0, 9)]);
      }
    });

    webSocketService.subscribe('supply-chain-delivery', (event) => {
      setStats(prev => ({
        ...prev,
        delivery: {
          total: prev.delivery.total + 1,
          delivered: prev.delivery.delivered + (event.status === 'DELIVERED' ? 1 : 0),
          inTransit: prev.delivery.inTransit + (event.status === 'IN_TRANSIT' ? 1 : 0)
        }
      }));
    });

    return () => {
      // Disconnect handled by App.tsx
    };
  }, []);

  const tabs = [
    { id: 'temperature', label: 'Temperature', icon: ThermometerSun },
    { id: 'warehouse', label: 'Warehouse', icon: Package },
    { id: 'transport', label: 'Transport', icon: Truck },
    { id: 'delivery', label: 'Delivery', icon: ClipboardCheck },
    { id: 'map', label: 'Map View', icon: MapIcon },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card 
          title="Warehouse Activity" 
          subtitle="Storage monitoring"
          icon={Package}
        >
          <div className="mt-2 text-2xl font-bold">{stats.warehouse.total} <span className="text-sm font-normal text-muted-foreground">Events</span></div>
          <div className="flex gap-2 mt-4">
            <span className="px-2 py-1 rounded-md bg-green-500/10 text-green-600 text-xs font-medium">Approved: {stats.warehouse.approved}</span>
            <span className="px-2 py-1 rounded-md bg-red-500/10 text-red-600 text-xs font-medium">Rejected: {stats.warehouse.rejected}</span>
          </div>
        </Card>

        <Card 
          title="Transport Status" 
          subtitle="Real-time shipments"
          icon={Truck}
        >
          <div className="mt-2 text-2xl font-bold">{stats.transport.total} <span className="text-sm font-normal text-muted-foreground">Shipments</span></div>
          <div className="flex gap-2 mt-4">
            <span className="px-2 py-1 rounded-md bg-green-500/10 text-green-600 text-xs font-medium">Normal: {stats.transport.normal}</span>
            <span className="px-2 py-1 rounded-md bg-amber-500/10 text-amber-600 text-xs font-medium">Alerts: {stats.transport.alerts}</span>
          </div>
        </Card>

        <Card 
          title="Delivery Progress" 
          subtitle="Completion status"
          icon={ClipboardCheck}
        >
          <div className="mt-2 text-2xl font-bold">{stats.delivery.total} <span className="text-sm font-normal text-muted-foreground">Deliveries</span></div>
          <div className="flex gap-2 mt-4">
            <span className="px-2 py-1 rounded-md bg-green-500/10 text-green-600 text-xs font-medium">Delivered: {stats.delivery.delivered}</span>
            <span className="px-2 py-1 rounded-md bg-blue-500/10 text-blue-600 text-xs font-medium">In Transit: {stats.delivery.inTransit}</span>
          </div>
        </Card>
      </div>

      {/* Alert Panel */}
      <AlertPanel alerts={alerts} />

      {/* Interactive Tabs Section */}
      <Card className="p-0 overflow-hidden">
        <div className="flex border-b border-border overflow-x-auto no-scrollbar bg-card">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all relative whitespace-nowrap ${
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" />}
                {tab.label}
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'temperature' && <TemperatureChart />}
              {activeTab === 'warehouse' && <WarehouseMonitor />}
              {activeTab === 'transport' && <TransportTracker />}
              {activeTab === 'delivery' && <DeliveryStatus />}
              {activeTab === 'map' && <MapView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;