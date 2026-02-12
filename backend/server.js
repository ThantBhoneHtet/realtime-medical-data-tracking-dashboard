// backend/server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { startKafkaConsumers } = require('./kafka/consumer');

const app = express();
app.use(cors());
app.use(express.json());

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000", // React frontend
    methods: ["GET", "POST"]
  }
});

// Store connected clients by room
const connectedClients = new Map();

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  
  // Join specific topic rooms
  socket.on('join-topic', (topic) => {
    socket.join(topic);
    console.log(`Client ${socket.id} joined topic: ${topic}`);
  });
  
  // Leave topic rooms
  socket.on('leave-topic', (topic) => {
    socket.leave(topic);
    console.log(`Client ${socket.id} left topic: ${topic}`);
  });
  
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// Function to broadcast events to specific rooms
function broadcastEvent(topic, event) {
  io.to(topic).emit('kafka-event', {
    topic,
    timestamp: new Date().toISOString(),
    data: event
  });
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    kafka: 'connected',
    timestamp: new Date().toISOString() 
  });
});

// Get recent events (optional - for initial page load)
app.get('/api/events/:topic', (req, res) => {
  const { topic } = req.params;
  const limit = parseInt(req.query.limit) || 50;
  
  // In production, you'd fetch from database
  res.json({ 
    topic, 
    count: 0, 
    message: 'Implement database storage for historical data' 
  });
});

// Start Kafka consumers with Socket.io broadcast
startKafkaConsumers(broadcastEvent);

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Dashboard API running on port ${PORT}`);
  console.log(`WebSocket server ready for connections`);
});