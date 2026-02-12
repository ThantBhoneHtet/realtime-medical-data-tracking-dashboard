// frontend/src/components/MapView.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Map as MapIcon, 
  MapPin, 
  Layers, 
  Navigation, 
  Search, 
  Filter, 
  Maximize2, 
  Minimize2,
  Truck,
  Warehouse as WarehouseIcon,
  AlertTriangle,
  Activity,
  Gauge,
  Thermometer,
  Shield,
  Locate
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Tooltip as LeafletTooltip } from 'react-leaflet';
import webSocketService from '../services/websocket';

// Fix for default icons in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

interface TransportEvent {
  shipment_id: string;
  vehicle_id: string;
  timestamp: number;
  gps: {
    latitude: number;
    longitude: number;
    speed_kmh: number;
  };
  environment: {
    temperature_c: number;
  };
  alert: string;
}

interface WarehouseEvent {
  warehouse_location: string;
  gps?: {
    latitude: number;
    longitude: number;
  };
}

const MYANMAR_BOUNDS: L.LatLngBoundsExpression = [
  [9.8, 92.0],
  [28.5, 101.0]
];

const WAREHOUSE_LOCATIONS: Record<string, { lat: number; lng: number; name: string }> = {
  'YANGON-WH-01': { lat: 16.8409, lng: 96.1735, name: 'Yangon Warehouse' },
  'MANDALAY-WH-01': { lat: 21.9588, lng: 96.0891, name: 'Mandalay Warehouse' },
  'NAYPYITAW-WH-01': { lat: 19.7633, lng: 96.0785, name: 'Naypyitaw Warehouse' },
  'TAUNGGYI-WH-01': { lat: 20.7850, lng: 97.0370, name: 'Taunggyi Warehouse' },
  'MAGWAY-WH-01': { lat: 20.1496, lng: 94.9320, name: 'Magway Warehouse' }
};

const MapView: React.FC = () => {
  const [transportEvents, setTransportEvents] = useState<TransportEvent[]>([]);
  const [warehouseEvents, setWarehouseEvents] = useState<WarehouseEvent[]>([]);
  const [selectedLayer, setSelectedLayer] = useState<string>('all');
  const [zoomLevel, setZoomLevel] = useState<number>(7);
  const [mapCenter, setMapCenter] = useState<[number, number]>([16.8, 96.1]);
  const [showTelemetry, setShowTelemetry] = useState<boolean>(true);
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');

  useEffect(() => {
    const handleTransportEvent = (event: TransportEvent) => {
      setTransportEvents(prev => {
        const existingIndex = prev.findIndex(e => e.vehicle_id === event.vehicle_id);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = event;
          return updated;
        }
        return [event, ...prev].slice(0, 50);
      });
    };

    const handleWarehouseEvent = (event: any) => {
      if (event.warehouse_location && WAREHOUSE_LOCATIONS[event.warehouse_location]) {
        setWarehouseEvents(prev => {
          if (!prev.some(e => e.warehouse_location === event.warehouse_location)) {
            return [...prev, { warehouse_location: event.warehouse_location }];
          }
          return prev;
        });
      }
    };

    webSocketService.subscribe('supply-chain-transport', handleTransportEvent);
    webSocketService.subscribe('supply-chain-warehouse', handleWarehouseEvent);

    return () => {
      webSocketService.unsubscribe('supply-chain-transport', handleTransportEvent);
      webSocketService.unsubscribe('supply-chain-warehouse', handleWarehouseEvent);
    };
  }, []);

  const getVehicleIcon = (alert: string, temperature: number) => {
    const color = alert !== 'normal' 
      ? (temperature > 8 ? 'hsl(var(--destructive))' : '#3b82f6')
      : 'hsl(var(--primary))';
    
    return L.divIcon({
      html: `
        <div style="
          width: 32px;
          height: 32px;
          background: ${color};
          border-radius: 10px;
          border: 2px solid white;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          transition: transform 0.2s;
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 19 7-7-7-7"/></svg>
        </div>
      `,
      iconSize: [32, 32],
      className: 'vehicle-marker'
    });
  };

  const getWarehouseIcon = () => {
    return L.divIcon({
      html: `
        <div style="
          width: 36px;
          height: 36px;
          background: hsl(var(--card));
          border-radius: 50%;
          border: 2px solid hsl(var(--border));
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
          display: flex;
          align-items: center;
          justify-content: center;
          color: hsl(var(--foreground));
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 7.6 12 2 2 7.6V21h20z"/><path d="M12 13V6"/><path d="M12 18v-1"/><path d="M17 13h-1"/><path d="M17 18h-1"/><path d="M8 13h-1"/><path d="M8 18h-1"/></svg>
        </div>
      `,
      iconSize: [36, 36],
      className: 'warehouse-marker'
    });
  };

  const filteredTransportEvents = useMemo(() => {
    let filtered = transportEvents;
    if (selectedLayer === 'alerts') filtered = filtered.filter(event => event.alert !== 'normal');
    if (vehicleFilter !== 'all') filtered = filtered.filter(event => event.vehicle_id === vehicleFilter);
    return filtered;
  }, [transportEvents, selectedLayer, vehicleFilter]);

  const uniqueVehicles = Array.from(new Set(transportEvents.map(e => e.vehicle_id)));

  return (
    <div className="flex flex-col h-[700px] gap-6">
      {/* Premium Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Fleet', value: transportEvents.length, icon: Truck, color: 'text-blue-500' },
          { label: 'Asset Alerts', value: transportEvents.filter(e => e.alert !== 'normal').length, icon: AlertTriangle, color: 'text-red-500' },
          { label: 'Distribution Hubs', value: warehouseEvents.length, icon: WarehouseIcon, color: 'text-green-500' },
          { label: 'Avg Speed', value: `${(transportEvents.reduce((acc, e) => acc + e.gps.speed_kmh, 0) / (transportEvents.length || 1)).toFixed(0)} km/h`, icon: Activity, color: 'text-primary' },
        ].map((stat, idx) => (
          <div key={idx} className="bg-card border border-border p-3 rounded-2xl flex items-center justify-between shadow-sm">
             <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{stat.label}</p>
                <p className="text-xl font-bold">{stat.value}</p>
             </div>
             <stat.icon className={`w-8 h-8 opacity-20 ${stat.color}`} />
          </div>
        ))}
      </div>

      <div className="flex-1 flex gap-6 relative min-h-0">
        {/* Sidebar Controls */}
        <div className="w-72 bg-card border border-border rounded-3xl p-4 flex flex-col gap-6 shadow-sm hidden lg:flex">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2 mb-4">
              <Filter className="w-4 h-4 text-primary" />
              Geo-Fencing Filters
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground font-medium">Monitoring View</label>
                <div className="flex bg-muted rounded-xl p-1">
                  <button 
                    onClick={() => setSelectedLayer('all')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${selectedLayer === 'all' ? 'bg-card shadow-sm text-primary' : 'text-muted-foreground'}`}
                  >
                    Fleet
                  </button>
                  <button 
                    onClick={() => setSelectedLayer('alerts')}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${selectedLayer === 'alerts' ? 'bg-card shadow-sm text-destructive' : 'text-muted-foreground'}`}
                  >
                    Anomalies
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground font-medium">Specific Asset</label>
                <select 
                  value={vehicleFilter}
                  onChange={(e) => setVehicleFilter(e.target.value)}
                  className="w-full bg-muted border-none rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 ring-primary transition-all"
                >
                  <option value="all">All Units</option>
                  {uniqueVehicles.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
             <h3 className="text-sm font-bold flex items-center gap-2 mb-4">
              <Locate className="w-4 h-4 text-primary" />
              Asset Registry
            </h3>
            <div className="space-y-2">
              {filteredTransportEvents.slice(0, 10).map((vehicle, idx) => (
                <div 
                  key={idx} 
                  className="p-3 rounded-xl hover:bg-muted transition-colors border border-transparent hover:border-border group cursor-pointer"
                  onClick={() => setMapCenter([vehicle.gps.latitude, vehicle.gps.longitude])}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-xs font-bold">{vehicle.vehicle_id}</span>
                    <div className={`w-2 h-2 rounded-full ${vehicle.alert === 'normal' ? 'bg-green-500' : 'bg-red-500 animate-pulse'}`} />
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><Gauge className="w-3 h-3" />{vehicle.gps.speed_kmh} km/h</span>
                    <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" />{vehicle.environment.temperature_c.toFixed(1)}°C</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium">Telemetry Overlay</span>
                <button 
                  onClick={() => setShowTelemetry(!showTelemetry)}
                  className={`w-10 h-5 rounded-full relative transition-colors ${showTelemetry ? 'bg-primary' : 'bg-muted'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${showTelemetry ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
          </div>
        </div>

        {/* Map Area */}
        <div className="flex-1 bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm relative group">
          <MapContainer
            center={mapCenter}
            zoom={zoomLevel}
            style={{ height: '100%', width: '100%' }}
            bounds={MYANMAR_BOUNDS}
            scrollWheelZoom={true}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            />

            {/* Warehouse Markers */}
            {warehouseEvents.map((event, index) => {
              const location = WAREHOUSE_LOCATIONS[event.warehouse_location];
              if (!location) return null;
              return (
                <Marker key={`wh-${index}`} position={[location.lat, location.lng]} icon={getWarehouseIcon()}>
                  <Popup>
                    <div className="p-2 min-w-[150px]">
                      <h4 className="font-bold border-b pb-1 mb-2">{location.name}</h4>
                      <p className="text-xs text-muted-foreground">{event.warehouse_location}</p>
                      <div className="mt-2 flex items-center gap-2 text-xs font-bold text-green-600">
                        <Shield className="w-3 h-3" />
                        Regulatory Approved
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}

            {/* Vehicle Markers */}
            {filteredTransportEvents.map((event, index) => (
              <Marker
                key={`v-${index}`}
                position={[event.gps.latitude, event.gps.longitude]}
                icon={getVehicleIcon(event.alert, event.environment.temperature_c)}
              >
                <Popup>
                   <div className="p-3 min-w-[200px] font-sans">
                     <div className="flex justify-between items-center mb-3">
                        <span className="font-black text-lg tracking-tighter">{event.vehicle_id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${event.alert === 'normal' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {event.alert.toUpperCase()}
                        </span>
                     </div>
                     <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="space-y-0.5">
                           <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Payload ID</p>
                           <p className="text-xs font-mono font-bold leading-none">{event.shipment_id.split('-')[0]}</p>
                        </div>
                        <div className="space-y-0.5">
                           <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Temp</p>
                           <p className={`text-xs font-black leading-none ${event.environment.temperature_c > 8 ? 'text-red-600' : 'text-green-600'}`}>{event.environment.temperature_c.toFixed(1)}°C</p>
                        </div>
                     </div>
                     <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-3 border-t">
                        <span>LAT: {event.gps.latitude.toFixed(4)}</span>
                        <span>LON: {event.gps.longitude.toFixed(4)}</span>
                     </div>
                   </div>
                </Popup>
                {showTelemetry && (
                  <CircleMarker
                    center={[event.gps.latitude, event.gps.longitude]}
                    radius={15}
                    pathOptions={{
                      fillColor: event.environment.temperature_c > 8 ? 'hsl(var(--destructive))' : 'hsl(var(--primary))',
                      color: 'transparent',
                      fillOpacity: 0.15
                    }}
                  />
                )}
              </Marker>
            ))}
          </MapContainer>

          {/* Map Overlays */}
          <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
             <button onClick={() => setZoomLevel(z => Math.min(z+1, 18))} className="p-3 bg-card border border-border rounded-2xl shadow-lg hover:bg-muted transition-colors"><Maximize2 className="w-4 h-4" /></button>
             <button onClick={() => setZoomLevel(z => Math.max(z-1, 1))} className="p-3 bg-card border border-border rounded-2xl shadow-lg hover:bg-muted transition-colors"><Minimize2 className="w-4 h-4" /></button>
          </div>

          <div className="absolute bottom-4 left-4 z-[1000]">
             <div className="bg-card/90 backdrop-blur border border-border p-3 rounded-3xl shadow-2xl flex items-center gap-6">
                <div className="flex items-center gap-2">
                   <div className="w-3 h-3 bg-primary rounded-full shadow-[0_0_8px_hsl(var(--primary))]" />
                   <span className="text-[10px] font-bold uppercase tracking-tighter">Fleet Link</span>
                </div>
                <div className="flex items-center gap-2">
                   <div className="w-3 h-3 bg-destructive rounded-full" />
                   <span className="text-[10px] font-bold uppercase tracking-tighter">Thermal Breach</span>
                </div>
                <div className="flex items-center gap-2">
                   <div className="w-10 h-2 bg-gradient-to-r from-muted to-border rounded-full" />
                   <span className="text-[10px] font-bold uppercase tracking-tighter opacity-50">Signal Path</span>
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapView;
