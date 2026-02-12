// frontend/src/components/WarehouseMonitor.tsx
import React, { useState, useEffect } from 'react';
import { 
  Warehouse, 
  RefreshCcw, 
  CheckCircle2, 
  XCircle, 
  Package, 
  Database,
  Search,
  ArrowUpRight,
  TrendingUp,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  Legend, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import webSocketService from '../services/websocket';
import { Card } from './ui/Card';

interface WarehouseEvent {
  event_type: string;
  batch_id: string;
  medicine_id: string;
  name: string;
  quantity: number;
  donor_info: {
    donor_id: string;
    name: string;
  };
  expiry_date: string;
  warehouse_location: string;
  regulatory_check: {
    is_approved: boolean;
    checked_by: string;
    compliance_standard: string;
  } | null;
  scan_timestamp: number;
}

const WarehouseMonitor: React.FC = () => {
  const [warehouseEvents, setWarehouseEvents] = useState<WarehouseEvent[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    approved: 0,
    rejected: 0,
    totalQuantity: 0
  });

  useEffect(() => {
    const handleWarehouseEvent = (event: WarehouseEvent) => {
      setWarehouseEvents(prev => [event, ...prev.slice(0, 19)]);
      
      setStats(prev => ({
        total: prev.total + 1,
        approved: prev.approved + (event.regulatory_check?.is_approved ? 1 : 0),
        rejected: prev.rejected + (event.regulatory_check?.is_approved === false ? 1 : 0),
        totalQuantity: prev.totalQuantity + event.quantity
      }));
    };

    webSocketService.subscribe('supply-chain-warehouse', handleWarehouseEvent);
    return () => webSocketService.unsubscribe('supply-chain-warehouse', handleWarehouseEvent);
  }, []);

  const locationData = warehouseEvents.reduce((acc, event) => {
    const location = event.warehouse_location;
    acc[location] = (acc[location] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const chartData = Object.entries(locationData).map(([location, count]) => ({
    location,
    events: count
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Warehouse className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Warehouse Operations</h2>
            <p className="text-sm text-muted-foreground">Real-time inventory and regulatory monitoring</p>
          </div>
        </div>
        <button 
          onClick={() => setWarehouseEvents([])}
          className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
          title="Clear logs"
        >
          <RefreshCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Mini Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Events', value: stats.total, icon: Activity, color: 'text-blue-500' },
          { label: 'Approved', value: stats.approved, icon: CheckCircle2, color: 'text-green-500' },
          { label: 'Rejected', value: stats.rejected, icon: XCircle, color: 'text-red-500' },
          { label: 'Units Received', value: stats.totalQuantity.toLocaleString(), icon: Package, color: 'text-amber-500' },
        ].map((item, idx) => (
          <Card key={idx} className="p-4 flex items-center gap-4">
            <div className={`p-2 rounded-lg bg-background border border-border`}>
              <item.icon className={`w-5 h-5 ${item.color}`} />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{item.label}</p>
              <p className="text-xl font-bold">{item.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart Section */}
        <Card title="Traffic by Location" className="lg:col-span-1 h-fit">
          <div className="h-[250px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="location" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                />
                <RechartsTooltip 
                  cursor={{ fill: 'hsl(var(--secondary))', opacity: 0.4 }}
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '8px',
                    color: 'hsl(var(--foreground))'
                  }}
                />
                <Bar dataKey="events" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill="hsl(var(--primary))" fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Table Section */}
        <Card title="Recent Inventory Activity" className="lg:col-span-2 overflow-hidden">
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-medium">
                  <th className="px-4 py-3 pb-2">Batch / Medicine</th>
                  <th className="px-4 py-3 pb-2">Quantity</th>
                  <th className="px-4 py-3 pb-2">Location</th>
                  <th className="px-4 py-3 pb-2">Regulatory</th>
                  <th className="px-4 py-3 pb-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <AnimatePresence initial={false}>
                  {warehouseEvents.map((event, idx) => (
                    <motion.tr
                      key={event.batch_id + idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className={`group hover:bg-secondary/50 transition-colors ${
                        event.regulatory_check?.is_approved === false ? 'bg-red-500/5' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{event.batch_id}</div>
                        <div className="text-xs text-muted-foreground truncate max-w-[150px]">{event.name}</div>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {event.quantity.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-secondary text-secondary-foreground border border-border">
                          {event.warehouse_location}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {event.regulatory_check ? (
                          <div className={`flex items-center gap-1.5 font-medium ${
                            event.regulatory_check.is_approved ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {event.regulatory_check.is_approved ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <XCircle className="w-4 h-4" />
                            )}
                            <span className="text-xs">
                              {event.regulatory_check.is_approved ? 'Approved' : 'Rejected'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {new Date(event.scan_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {warehouseEvents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <Database className="w-8 h-8 opacity-20" />
                        <p>No recent warehouse activity recorded</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default WarehouseMonitor;
