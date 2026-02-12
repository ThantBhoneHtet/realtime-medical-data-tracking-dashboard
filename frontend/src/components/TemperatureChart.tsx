// frontend/src/components/TemperatureChart.tsx
import React, { useState, useEffect } from 'react';
import { 
  Thermometer, 
  AlertTriangle, 
  TrendingDown, 
  RefreshCcw, 
  Filter,
  Activity,
  Zap,
  Clock,
  ChevronRight,
  Target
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
  Area,
  AreaChart,
  Scatter,
  ScatterChart,
  ZAxis
} from 'recharts';
import webSocketService from '../services/websocket';
import { Card } from './ui/Card';

interface TemperatureEvent {
  timestamp: number;
  time: string;
  temperature: number;
  shipment_id: string;
  vehicle_id: string;
  alert: string;
}

const TemperatureChart: React.FC = () => {
  const [temperatureData, setTemperatureData] = useState<TemperatureEvent[]>([]);
  const [filteredData, setFilteredData] = useState<TemperatureEvent[]>([]);
  const [selectedShipment, setSelectedShipment] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<string>('5m');
  const [stats, setStats] = useState({
    totalReadings: 0,
    violations: 0,
    avgTemperature: 0,
    maxTemperature: -Infinity,
    minTemperature: Infinity,
    currentViolations: 0
  });

  useEffect(() => {
    const handleTransportEvent = (event: any) => {
      const newEvent: TemperatureEvent = {
        timestamp: event.timestamp,
        time: new Date(event.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }),
        temperature: event.environment?.temperature_c || 0,
        shipment_id: event.shipment_id,
        vehicle_id: event.vehicle_id,
        alert: event.alert
      };

      setTemperatureData(prev => [newEvent, ...prev].slice(0, 100));

      setStats(prev => {
        const isViolation = newEvent.alert !== 'normal';
        const newTotal = prev.totalReadings + 1;
        return {
          totalReadings: newTotal,
          violations: prev.violations + (isViolation ? 1 : 0),
          avgTemperature: ((prev.avgTemperature * prev.totalReadings) + newEvent.temperature) / newTotal,
          maxTemperature: Math.max(prev.maxTemperature, newEvent.temperature),
          minTemperature: Math.min(prev.minTemperature, newEvent.temperature),
          currentViolations: isViolation ? prev.currentViolations + 1 : prev.currentViolations
        };
      });
    };

    webSocketService.subscribe('supply-chain-transport', handleTransportEvent);
    return () => webSocketService.unsubscribe('supply-chain-transport', handleTransportEvent);
  }, []);

  useEffect(() => {
    let filtered = [...temperatureData];
    if (selectedShipment !== 'all') filtered = filtered.filter(item => item.shipment_id === selectedShipment);
    
    const now = Date.now();
    const rangeMap: Record<string, number> = { '5m': 5, '15m': 15, '30m': 30 };
    if (rangeMap[timeRange]) {
      filtered = filtered.filter(item => now - item.timestamp <= rangeMap[timeRange] * 60 * 1000);
    }
    setFilteredData(filtered);
  }, [temperatureData, selectedShipment, timeRange]);

  const uniqueShipments = Array.from(new Set(temperatureData.map(item => item.shipment_id))).slice(0, 10);
  const violationData = filteredData
    .filter(item => item.alert !== 'normal')
    .map(item => ({ ...item, severity: item.temperature > 8 ? 'high' : 'low' }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-xl">
             <Thermometer className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Thermal Intelligence</h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Activity className="w-3 h-3" /> Real-time environmental telemetry
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
           <button 
             onClick={() => setTemperatureData([])}
             className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground"
           >
             <RefreshCcw className="w-4 h-4" />
           </button>
           <div className="h-4 w-px bg-border mx-2" />
           <div className="flex gap-2">
              <select 
                value={selectedShipment} 
                onChange={(e) => setSelectedShipment(e.target.value)}
                className="bg-muted text-xs font-bold rounded-lg border-none px-3 py-1.5"
              >
                <option value="all">Fleet View</option>
                {uniqueShipments.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select 
                value={timeRange} 
                onChange={(e) => setTimeRange(e.target.value)}
                className="bg-muted text-xs font-bold rounded-lg border-none px-3 py-1.5"
              >
                 <option value="5m">5 MIN</option>
                 <option value="15m">15 MIN</option>
                 <option value="30m">30 MIN</option>
                 <option value="all">ALL</option>
              </select>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Asset Readings', value: stats.totalReadings, icon: Target, color: 'text-blue-500' },
          { label: 'Thermal Breaches', value: stats.violations, icon: AlertTriangle, color: stats.violations > 0 ? 'text-amber-500' : 'text-green-500' },
          { label: 'Mean Cold Chain', value: `${stats.avgTemperature.toFixed(1)}°C`, icon: Zap, color: 'text-primary' },
          { label: 'Asset Status', value: stats.currentViolations > 0 ? 'ALERT' : 'OPTIMAL', icon: Activity, color: stats.currentViolations > 0 ? 'text-red-500' : 'text-green-500' },
        ].map((stat, idx) => (
          <div key={idx} className="bg-card border border-border p-3 rounded-2xl shadow-sm">
             <div className="flex items-center justify-between mb-2">
                <stat.icon className={`w-4 h-4 ${stat.color} opacity-60`} />
                <span className="text-[10px] font-bold text-muted-foreground uppercase">{stat.label}</span>
             </div>
             <p className="text-xl font-bold tracking-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              Temporal Velocity
            </h4>
            <div className="flex gap-4">
               <div className="flex items-center gap-2 text-[10px] font-bold">
                  <div className="w-2 h-2 rounded-full bg-red-500" /> Upper (8°C)
               </div>
               <div className="flex items-center gap-2 text-[10px] font-bold">
                  <div className="w-2 h-2 rounded-full bg-blue-500" /> Lower (2°C)
               </div>
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[...filteredData].reverse()}>
                <defs>
                   <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                   </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="time" hide />
                <YAxis hide domain={[0, 15]} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '12px', border: '1px solid hsl(var(--border))' }}
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                />
                <ReferenceLine y={8} stroke="red" strokeDasharray="5 5" />
                <ReferenceLine y={2} stroke="#3b82f6" strokeDasharray="5 5" />
                <Area
                  type="monotone"
                  dataKey="temperature"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  fill="url(#tempGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Violation Matrix" icon={AlertTriangle}>
           <div className="h-[300px]">
             {violationData.length > 0 ? (
               <ResponsiveContainer width="100%" height="100%">
                 <ScatterChart>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                   <XAxis type="number" dataKey="timestamp" hide />
                   <YAxis type="number" dataKey="temperature" hide domain={[0, 15]} />
                   <ZAxis type="number" range={[100, 400]} />
                   <RechartsTooltip cursor={{ strokeDasharray: '3 3' }} />
                   <Scatter data={violationData.filter(d => d.severity === 'high')} fill="#f87171" />
                   <Scatter data={violationData.filter(d => d.severity === 'low')} fill="#60a5fa" />
                 </ScatterChart>
               </ResponsiveContainer>
             ) : (
               <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-2 opacity-50">
                  <Target className="w-8 h-8" />
                  <p className="text-xs font-bold uppercase tracking-widest">Compliant State</p>
               </div>
             )}
           </div>
        </Card>
      </div>
    </div>
  );
};

export default TemperatureChart;
