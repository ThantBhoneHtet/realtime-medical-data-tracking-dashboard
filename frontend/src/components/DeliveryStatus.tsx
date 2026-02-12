// frontend/src/components/DeliveryStatus.tsx
import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  Truck, 
  Clock, 
  MapPin, 
  Package, 
  QrCode, 
  Fingerprint, 
  RefreshCcw,
  Navigation,
  CheckCircle,
  Activity,
  History,
  Target
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import webSocketService from '../services/websocket';
import { Card } from './ui/Card';

interface DeliveryEvent {
  delivery_id: string;
  batch_id: string;
  recipient_address: string;
  status: string;
  proof_of_delivery: {
    method: string;
    signature_hash: string;
  };
  timestamp: number;
}

const DeliveryStatus: React.FC = () => {
  const [deliveryEvents, setDeliveryEvents] = useState<DeliveryEvent[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    delivered: 0,
    inTransit: 0,
    pending: 0,
    other: 0
  });

  useEffect(() => {
    const handleDeliveryEvent = (event: DeliveryEvent) => {
      setDeliveryEvents(prev => [event, ...prev.slice(0, 19)]);
      
      setStats(prev => {
        const newStats = { ...prev, total: prev.total + 1 };
        switch (event.status) {
          case 'DELIVERED':
          case 'SIGNED':
          case 'CONFIRMED':
            newStats.delivered++;
            break;
          case 'IN_TRANSIT':
          case 'AT_HOSPITAL':
            newStats.inTransit++;
            break;
          case 'PENDING':
            newStats.pending++;
            break;
          default:
            newStats.other++;
        }
        return newStats;
      });
    };

    webSocketService.subscribe('supply-chain-delivery', handleDeliveryEvent);
    return () => webSocketService.unsubscribe('supply-chain-delivery', handleDeliveryEvent);
  }, []);

  const pieData = [
    { name: 'Delivered', value: stats.delivered, color: 'hsl(var(--primary))' },
    { name: 'In Transit', value: stats.inTransit, color: 'hsl(217, 91%, 60%)' },
    { name: 'Pending', value: stats.pending, color: 'hsl(35, 92%, 50%)' },
    { name: 'Other', value: stats.other, color: 'hsl(var(--muted-foreground))' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Target className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Last-Mile Fulfillment</h2>
            <p className="text-sm text-muted-foreground">End-to-end delivery tracking and proof of arrival</p>
          </div>
        </div>
        <button 
          onClick={() => {
            setDeliveryEvents([]);
            setStats({ total: 0, delivered: 0, inTransit: 0, pending: 0, other: 0 });
          }}
          className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
        >
          <RefreshCcw className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Handled', value: stats.total, icon: Package, color: 'text-indigo-500' },
          { label: 'Successful', value: stats.delivered, icon: CheckCircle2, color: 'text-green-500' },
          { label: 'In Movement', value: stats.inTransit, icon: Truck, color: 'text-blue-500' },
          { label: 'Success Rate', value: `${stats.total ? ((stats.delivered / stats.total) * 100).toFixed(0) : 0}%`, icon: Activity, color: 'text-primary' },
        ].map((item, idx) => (
          <Card key={idx} className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{item.label}</p>
              <p className="text-xl font-bold">{item.value}</p>
            </div>
            <item.icon className={`w-8 h-8 opacity-20 ${item.color}`} />
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Distribution Chart */}
        <Card title="Status Distribution" className="lg:col-span-1">
          <div className="h-[300px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="45%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    borderRadius: '8px',
                    border: '1px solid hsl(var(--border))'
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Recent Timeline */}
        <Card title="Live Delivery Feed" className="lg:col-span-2 overflow-hidden">
          <div className="mt-4 space-y-1 overflow-y-auto max-h-[300px] pr-2 custom-scrollbar">
            <AnimatePresence initial={false}>
              {deliveryEvents.map((event, idx) => (
                <motion.div
                  key={event.delivery_id + idx}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-muted/50 transition-colors border-b border-border/50 last:border-0"
                >
                  <div className={`p-2 rounded-full shrink-0 ${
                    ['DELIVERED', 'SIGNED'].includes(event.status) ? 'bg-green-500/10 text-green-600' : 'bg-blue-500/10 text-blue-600'
                  }`}>
                    {['DELIVERED', 'SIGNED'].includes(event.status) ? <CheckCircle2 className="w-5 h-5" /> : <Truck className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start">
                      <h4 className="text-sm font-bold truncate">Shipment {event.delivery_id.split('-')[0]}</h4>
                      <span className="text-[10px] text-muted-foreground font-mono">{new Date(event.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        ['DELIVERED', 'SIGNED'].includes(event.status) ? 'bg-green-500/20 text-green-700' : 'bg-blue-500/20 text-blue-700'
                      }`}>
                        {event.status}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">{event.recipient_address.substring(0, 15)}...</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1 shrink-0 px-2 border-l border-border/50">
                    {event.proof_of_delivery.method === 'QR_SCAN' ? <QrCode className="w-4 h-4 text-muted-foreground" /> : <Fingerprint className="w-4 h-4 text-muted-foreground" />}
                    <span className="text-[8px] text-muted-foreground font-medium uppercase tracking-tighter">{event.proof_of_delivery.method.replace('_SCAN', '')}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {deliveryEvents.length === 0 && (
              <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground gap-3 opacity-50">
                <History className="w-10 h-10" />
                <p>Waiting for delivery updates...</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DeliveryStatus;
