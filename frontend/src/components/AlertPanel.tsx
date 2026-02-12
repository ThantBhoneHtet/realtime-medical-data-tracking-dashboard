// frontend/src/components/AlertPanel.tsx
import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  BellOff, 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  CheckCircle2, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Trash2, 
  Trash,
  Truck,
  Warehouse,
  History,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import webSocketService from '../services/websocket';

interface Alert {
  id: string;
  type: 'temperature' | 'regulatory' | 'delivery' | 'system';
  severity: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  details?: string;
  timestamp: number;
  acknowledged: boolean;
  source?: string;
}

const AlertPanel: React.FC<{ alerts?: Alert[] }> = ({ alerts: propAlerts }) => {
  const [alerts, setAlerts] = useState<Alert[]>(propAlerts || []);
  const [isExpanded, setIsExpanded] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const handleTransportEvent = (event: any) => {
      if (event.alert !== 'normal') {
        const newAlert: Alert = {
          id: `${event.shipment_id}-${event.timestamp}`,
          type: 'temperature',
          severity: event.environment.temperature_c > 8 ? 'high' : 'medium',
          title: `Temperature ${event.alert === 'high_temp' ? 'High' : 'Low'}`,
          message: `Shipment ${event.shipment_id} temperature violation: ${event.environment.temperature_c.toFixed(1)}°C`,
          timestamp: event.timestamp,
          acknowledged: false,
          source: 'transport'
        };
        addAlert(newAlert);
      }
    };

    const handleWarehouseEvent = (event: any) => {
      if (event.regulatory_check?.is_approved === false) {
        const newAlert: Alert = {
          id: `${event.batch_id}-${event.scan_timestamp}`,
          type: 'regulatory',
          severity: 'high',
          title: 'Regulatory Rejection',
          message: `Batch ${event.batch_id} failed compliance: ${event.regulatory_check.compliance_standard}`,
          timestamp: event.scan_timestamp,
          acknowledged: false,
          source: 'warehouse'
        };
        addAlert(newAlert);
      }
    };

    const handleDeliveryEvent = (event: any) => {
      if (['DELIVERED', 'SIGNED'].includes(event.status)) {
        const newAlert: Alert = {
          id: `${event.delivery_id}-${event.timestamp}`,
          type: 'delivery',
          severity: 'low',
          title: 'Delivery Success',
          message: `Shipment ${event.delivery_id} reached destination`,
          timestamp: event.timestamp,
          acknowledged: false,
          source: 'delivery'
        };
        addAlert(newAlert);
      }
    };

    webSocketService.subscribe('supply-chain-transport', handleTransportEvent);
    webSocketService.subscribe('supply-chain-warehouse', handleWarehouseEvent);
    webSocketService.subscribe('supply-chain-delivery', handleDeliveryEvent);

    return () => {
      webSocketService.unsubscribe('supply-chain-transport', handleTransportEvent);
      webSocketService.unsubscribe('supply-chain-warehouse', handleWarehouseEvent);
      webSocketService.unsubscribe('supply-chain-delivery', handleDeliveryEvent);
    };
  }, []);

  const addAlert = (alert: Alert) => {
    setAlerts(prev => {
      if (prev.some(a => a.id === alert.id)) return prev;
      setUnreadCount(c => c + 1);
      return [alert, ...prev].slice(0, 50);
    });
  };

  const acknowledgeAlert = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledged: true } : a));
    setUnreadCount(c => Math.max(0, c - 1));
  };

  const clearAll = () => {
    setAlerts([]);
    setUnreadCount(0);
  };

  const getSeverityStyles = (severity: string) => {
    switch (severity) {
      case 'high': return 'border-red-500 bg-red-50 dark:bg-red-900/10 text-red-600';
      case 'medium': return 'border-amber-500 bg-amber-50 dark:bg-amber-900/10 text-amber-600';
      default: return 'border-blue-500 bg-blue-50 dark:bg-blue-900/10 text-blue-600';
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'temperature': return <AlertTriangle className="w-4 h-4" />;
      case 'regulatory': return <AlertCircle className="w-4 h-4" />;
      case 'delivery': return <CheckCircle2 className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  const getSourceIcon = (source?: string) => {
    switch (source) {
      case 'transport': return <Truck className="w-3 h-3" />;
      case 'warehouse': return <Warehouse className="w-3 h-3" />;
      default: return <Activity className="w-3 h-3" />;
    }
  };

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      {/* Header */}
      <div 
        className={`px-4 py-3 flex items-center justify-between cursor-pointer transition-colors ${unreadCount > 0 ? 'bg-primary/5' : 'bg-muted/30'}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <div className="relative">
             <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'text-primary animate-bounce' : 'text-muted-foreground'}`} />
             {unreadCount > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-card" />}
          </div>
          <h3 className="font-bold">Live Intelligence Feed</h3>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full">
              {unreadCount} NEW
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
           <button 
            onClick={(e) => { e.stopPropagation(); clearAll(); }}
            className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden border-t border-border"
          >
            <div className="max-h-[400px] overflow-y-auto p-2 space-y-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {alerts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2 opacity-50">
                    <BellOff className="w-10 h-10" />
                    <p className="text-sm font-medium">No active alerts</p>
                  </div>
                ) : (
                  alerts.slice(0, 20).map((alert) => (
                    <motion.div
                      key={alert.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`relative group p-3 rounded-xl border-l-4 transition-all ${getSeverityStyles(alert.severity)} ${alert.acknowledged ? 'opacity-50 grayscale bg-muted/50' : 'shadow-sm'}`}
                    >
                      <div className="flex gap-3">
                        <div className="shrink-0 mt-0.5">
                          {getIcon(alert.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                             <h4 className="text-sm font-bold truncate">{alert.title}</h4>
                             <span className="flex items-center gap-1 text-[10px] opacity-60 font-medium uppercase">
                                {getSourceIcon(alert.source)}
                                {alert.source}
                             </span>
                          </div>
                          <p className="text-xs mt-1 leading-relaxed">{alert.message}</p>
                          <div className="flex items-center gap-2 mt-2">
                             <History className="w-3 h-3 opacity-60" />
                             <span className="text-[10px] opacity-60 font-mono">
                                {new Date(alert.timestamp).toLocaleTimeString()}
                             </span>
                          </div>
                        </div>
                        {!alert.acknowledged && (
                          <button 
                            onClick={() => acknowledgeAlert(alert.id)}
                            className="shrink-0 p-1 hover:bg-black/5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Banner for High Severity */}
      {alerts.some(a => a.severity === 'high' && !a.acknowledged) && (
        <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between text-xs font-bold animate-pulse">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            CRITICAL INTERVENTION REQUIRED
          </div>
          <span>{alerts.filter(a => a.severity === 'high' && !a.acknowledged).length} ALERTS</span>
        </div>
      )}
    </div>
  );
};

export default AlertPanel;
