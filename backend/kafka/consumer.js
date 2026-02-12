// backend/kafka/consumer.js
const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'healthcare-dashboard-consumer',
  brokers: ['kafka:9092'],
  retry: {
    initialRetryTime: 100,
    retries: 8
  }
});

// Topic configuration
const TOPICS = {
  WAREHOUSE: 'supply-chain-warehouse',
  TRANSPORT: 'supply-chain-transport',
  DELIVERY: 'supply-chain-delivery',
  ALERTS: 'supply-chain-alerts'
};

// Consumer groups
const CONSUMER_GROUPS = {
  DASHBOARD: 'dashboard-consumer-group'
};

async function createConsumer(topic, groupId, broadcastFunction) {
  const consumer = kafka.consumer({ groupId });
  
  await consumer.connect();
  await consumer.subscribe({ topic, fromBeginning: false });
  
  console.log(`Consumer connected to topic: ${topic}`);
  
  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const event = JSON.parse(message.value.toString());
        
        console.log(`[${topic}] Received event:`, event.event_type || event.shipment_id || event.delivery_id);
        
        // Broadcast to WebSocket clients
        broadcastFunction(topic, event);
        
        // Process specific events
        processEvent(topic, event);
        
      } catch (error) {
        console.error(`Error processing message from ${topic}:`, error);
      }
    }
  });
  
  return consumer;
}

function processEvent(topic, event) {
  switch (topic) {
    case TOPICS.TRANSPORT:
      // Check for temperature violations
      if (event.environment?.temperature_c > 8 || event.environment?.temperature_c < 2) {
        console.log(`⚠️ Temperature alert: ${event.shipment_id} - ${event.environment.temperature_c}°C`);
      }
      break;
      
    case TOPICS.WAREHOUSE:
      // Check regulatory approval
      if (event.regulatory_check?.is_approved === false) {
        console.log(`⚠️ Regulatory rejection: ${event.batch_id}`);
      }
      break;
      
    case TOPICS.DELIVERY:
      // Track delivery completion
      if (event.status === 'DELIVERED') {
        console.log(`✅ Delivery completed: ${event.delivery_id}`);
      }
      break;
  }
}

async function startKafkaConsumers(broadcastFunction) {
  console.log('Starting Kafka consumers...');
  
  const consumers = [];
  
  try {
    // Create consumer for each topic
    for (const [key, topic] of Object.entries(TOPICS)) {
      const consumer = await createConsumer(
        topic, 
        `${CONSUMER_GROUPS.DASHBOARD}-${topic}`, 
        broadcastFunction
      );
      consumers.push(consumer);
    }
    
    console.log(`Started ${consumers.length} Kafka consumers`);
    
  } catch (error) {
    console.error('Failed to start Kafka consumers:', error);
    process.exit(1);
  }
  
  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('Shutting down Kafka consumers...');
    for (const consumer of consumers) {
      await consumer.disconnect();
    }
    process.exit(0);
  });
}

module.exports = { startKafkaConsumers, TOPICS };