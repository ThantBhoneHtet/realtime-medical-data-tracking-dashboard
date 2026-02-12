// frontend/src/components/TransportTracker.tsx
import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  RefreshCcw, 
  AlertTriangle, 
  MapPin, 
  Navigation, 
  Navigation2,
  Thermometer,
  CloudLightning,
  Clock,
  Gauge,
  CheckCircle2,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  Legend, 
  ResponsiveContainer, 
  ReferenceLine,
  AreaChart,
  Area
} from 'recharts';
import webSocketService from '../services/websocket';
import { Card } from './ui/Card';

interface TransportEvent {
  shipment_id: string;
  vehicle_id: string;
  driver_id: string;
  route_id: string;
  timestamp: number;
  gps: {
    latitude: number;
    longitude: number;
    speed_kmh: number;
  };
  environment: {
    temperature_c: number;
    humidity_percent: number;
    light_exposure_lux: number;
  };
  alert: string;
}

const TransportTracker: React.FC = () => {
  const [transportEvents, setTransportEvents] = useState<TransportEvent[]>([]);
  const [activeShipments, setActiveShipments] = useState<Set<string>>(new Set());
  const [temperatureData, setTemperatureData] = useState<any[]>([]);

  useEffect(() => {
    const handleTransportEvent = (event: TransportEvent) => {
      setTransportEvents(prev => [event, ...prev.slice(0, 49)]);
      
      setActiveShipments(prev => {
        const updated = new Set(prev);
        updated.add(event.shipment_id);
        return updated;
      });

      const tempPoint = {
        timestamp: event.timestamp,
        time: new Date(event.timestamp).toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit', 
          second: '2-digit' 
        }),
        temperature: event.environment.temperature_c,
        shipment: event.shipment_id,
        alert: event.alert
      };

      setTemperatureData(prev => {
        const updated = [tempPoint, ...prev.slice(0, 29)];
        return updated;
      });

      setTimeout(() => {
        setActiveShipments(prev => {
          const updated = new Set(prev);
          updated.delete(event.shipment_id);
          return updated;
        });
      }, 10 * 60 * 1000);
    };

    webSocketService.subscribe('supply-chain-transport', handleTransportEvent);
    return () => webSocketService.unsubscribe('supply-chain-transport', handleTransportEvent);
  }, []);

  const calculateStats = () => {
    const stats = {
      total: transportEvents.length,
      normal: 0,
      alerts: 0,
      avgSpeed: 0,
      avgTemp: 0,
      maxTemp: -Infinity,
      minTemp: Infinity
    };

    if (transportEvents.length === 0) return stats;

    transportEvents.forEach(event => {
      if (event.alert === 'normal') stats.normal++;
      else stats.alerts++;
      
      stats.avgSpeed += event.gps.speed_kmh;
      stats.avgTemp += event.environment.temperature_c;
      
      if (event.environment.temperature_c > stats.maxTemp) 
        stats.maxTemp = event.environment.temperature_c;
      if (event.environment.temperature_c < stats.minTemp) 
        stats.minTemp = event.environment.temperature_c;
    });

    stats.avgSpeed = Math.round(stats.avgSpeed / transportEvents.length);
    stats.avgTemp = parseFloat((stats.avgTemp / transportEvents.length).toFixed(1));
    
    return stats;
  };

  const stats = calculateStats();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Truck className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Transport Fleet Monitoring</h2>
            <p className="text-sm text-muted-foreground">Real-time telematics and cold chain tracking</p>
          </div>
        </div>
        <button 
          onClick={() => setTransportEvents([])}
          className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
        >
          <RefreshCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Mini Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Shipments', value: activeShipments.size, icon: Navigation2, color: 'text-blue-500' },
          { label: 'Avg Temperature', value: `${stats.avgTemp}°C`, icon: Thermometer, color: stats.avgTemp > 8 ? 'text-red-500' : 'text-green-500' },
          { label: 'Avg Speed', value: `${stats.avgSpeed} km/h`, icon: Gauge, color: 'text-indigo-500' },
          { label: 'Active Alerts', value: stats.alerts, icon: AlertTriangle, color: stats.alerts > 0 ? 'text-amber-500' : 'text-muted-foreground' },
        ].map((item, idx) => (
          <Card key={idx} className="p-4 flex items-center gap-4">
            <div className="p-2 rounded-lg bg-background border border-border">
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
        {/* Real-time Graph */}
        <Card title="Cold Chain Telemetry" className="lg:col-span-2">
           <div className="h-[300px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[...temperatureData].reverse()}>
                <defs>
                  <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="time" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} 
                  interval="preserveStartEnd"
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} 
                  domain={[0, 15]}
                />
                <RechartsTooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <ReferenceLine y={8} stroke="hsl(var(--destructive))" strokeDasharray="3 3" label={{ position: 'right', value: '8°C', fill: 'hsl(var(--destructive))', fontSize: 10 }} />
                <ReferenceLine y={2} stroke="hsl(var(--primary))" strokeDasharray="3 3" label={{ position: 'right', value: '2°C', fill: 'hsl(var(--primary))', fontSize: 10 }} />
                <Area 
                  type="monotone" 
                  dataKey="temperature" 
                  stroke="hsl(var(--primary))" 
                  fillOpacity={1} 
                  fill="url(#colorTemp)" 
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Shipment Status List */}
        <Card title="Active Fleet Status" className="lg:col-span-1 border-primary/20 bg-primary/5">
          <div className="space-y-4 mt-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
            <AnimatePresence>
              {transportEvents.slice(0, 8).map((event, idx) => (
                <motion.div
                  key={event.shipment_id + idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 bg-card border border-border rounded-xl flex items-center justify-between shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${event.alert === 'normal' ? 'bg-green-500/10 text-green-600' : 'bg-amber-500/10 text-amber-600'}`}>
                      <Navigation className="w-4 h-4 rotate-45" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">{event.shipment_id.split('-')[0]}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">{event.vehicle_id}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold ${event.environment.temperature_c > 8 ? 'text-red-500' : 'text-foreground'}`}>
                      {event.environment.temperature_c.toFixed(1)}°C
                    </p>
                    <p className="text-[10px] text-muted-foreground">{event.gps.speed_kmh} km/h</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Card>
      </div>

      {/* Detail Table */}
      <Card className="overflow-hidden p-0">
        <div className="px-6 py-4 border-b border-border bg-muted/30">
          <h3 className="font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            Recent Telemetry Logs
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-muted/30 text-muted-foreground border-b border-border">
              <tr>
                <th className="px-6 py-3">Shipment / Route</th>
                <th className="px-6 py-3">Vehicle / Driver</th>
                <th className="px-6 py-3">Temp / Humidity</th>
                <th className="px-6 py-3">GPS / Speed</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {transportEvents.slice(0, 10).map((event, idx) => (
                <tr key={idx} className="hover:bg-muted/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="font-bold">{event.shipment_id}</div>
                    <div className="text-xs text-muted-foreground">{event.route_id}</div>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">
                    <div>{event.vehicle_id}</div>
                    <div className="text-[10px]">Driver: {event.driver_id}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className={`font-mono font-bold ${event.environment.temperature_c > 8 ? 'text-red-600' : 'text-green-600'}`}>
                      {event.environment.temperature_c.toFixed(1)}°C
                    </div>
                    <div className="text-[10px] text-muted-foreground">{event.environment.humidity_percent}% Humidity</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-muted-foreground" />
                      <span className="text-xs">{event.gps.latitude.toFixed(3)}, {event.gps.longitude.toFixed(3)}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">{event.gps.speed_kmh} km/h</div>
                  </td>
                  <td className="px-6 py-4">
                     <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        event.alert === 'normal' 
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 animate-pulse'
                      }`}>
                        {event.alert === 'normal' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                        {event.alert}
                      </span>
                  </td>
                  <td className="px-6 py-4 text-right text-muted-foreground font-mono text-xs">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default TransportTracker;
