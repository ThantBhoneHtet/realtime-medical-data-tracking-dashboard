# Project setup

## 1. Create main project directory
```bash
    mkdir healthcare-dashboard
    cd healthcare-dashboard
```

## 2. Create Backend (Node.js Kafka Consumer API)
```bash
    mkdir backend
    cd backend
```

### Initialize Node.js project
```bash
    npm init -y
```

### Create directory structure
```bash
    mkdir kafka
```

### Create files
```bash
    touch server.js
    touch kafka/consumer.js
    touch kafka/topics.js
    touch kafka/eventProcessor.js
    touch Dockerfile
```

## 3. Go back and create Frontend (React)
```bash
    cd ..
    mkdir frontend
    cd frontend
```
### Create React app with TypeScript
```bash
    npx create-react-app . --template typescript
```

### Create Dockerfile
```bash
    touch Dockerfile
```

## 4. Go back to root and create docker-compose.yml
```bash
    cd ..
    touch docker-compose.yml
```
