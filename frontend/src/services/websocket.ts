// frontend/src/services/websocket.ts
import { io, Socket } from 'socket.io-client';

class WebSocketService {
  private socket: Socket | null = null;
  private eventCallbacks: Map<string, ((data: any) => void)[]> = new Map();

  connect() {
    if (this.socket?.connected) return;

    this.socket = io('http://localhost:3001', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    this.socket.on('connect', () => {
      console.log('Connected to WebSocket server');
      
      // Join default rooms
      this.joinTopic('supply-chain-warehouse');
      this.joinTopic('supply-chain-transport');
      this.joinTopic('supply-chain-delivery');
    });

    this.socket.on('kafka-event', (event: any) => {
      this.triggerCallbacks(event.topic, event.data);
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from WebSocket server');
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinTopic(topic: string) {
    this.socket?.emit('join-topic', topic);
  }

  leaveTopic(topic: string) {
    this.socket?.emit('leave-topic', topic);
  }

  subscribe(topic: string, callback: (data: any) => void) {
    if (!this.eventCallbacks.has(topic)) {
      this.eventCallbacks.set(topic, []);
    }
    this.eventCallbacks.get(topic)?.push(callback);
  }

  unsubscribe(topic: string, callback: (data: any) => void) {
    const callbacks = this.eventCallbacks.get(topic);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private triggerCallbacks(topic: string, data: any) {
    const callbacks = this.eventCallbacks.get(topic) || [];
    callbacks.forEach(callback => callback(data));
  }
}

export default new WebSocketService();