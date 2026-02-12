// backend/kafka/eventProcessor.js
class EventProcessor {
  constructor() {
    this.stats = {
      warehouse: { total: 0, approved: 0, rejected: 0 },
      transport: { total: 0, normal: 0, alerts: 0 },
      delivery: { total: 0, delivered: 0, inTransit: 0 }
    };
    
    this.recentEvents = {
      warehouse: [],
      transport: [],
      delivery: []
    };
    
    this.maxRecentEvents = 1000;
  }
  
  processWarehouseEvent(event) {
    this.stats.warehouse.total++;
    
    if (event.regulatory_check) {
      if (event.regulatory_check.is_approved) {
        this.stats.warehouse.approved++;
      } else {
        this.stats.warehouse.rejected++;
      }
    }
    
    this.recentEvents.warehouse.unshift(event);
    if (this.recentEvents.warehouse.length > this.maxRecentEvents) {
      this.recentEvents.warehouse.pop();
    }
  }
  
  processTransportEvent(event) {
    this.stats.transport.total++;
    
    if (event.alert === 'normal') {
      this.stats.transport.normal++;
    } else {
      this.stats.transport.alerts++;
    }
    
    this.recentEvents.transport.unshift(event);
    if (this.recentEvents.transport.length > this.maxRecentEvents) {
      this.recentEvents.transport.pop();
    }
  }
  
  getStats() {
    return this.stats;
  }
  
  getRecentEvents(topic, limit = 50) {
    return this.recentEvents[topic]?.slice(0, limit) || [];
  }
}

module.exports = new EventProcessor();