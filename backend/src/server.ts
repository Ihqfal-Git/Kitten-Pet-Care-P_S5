import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import './config/env';
import { createApiRouter } from './routes';

const app = express();
const server = http.createServer(app);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const io = new SocketIOServer(server, {
  cors: {
    origin: clientOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  },
});

app.use(cors({ origin: clientOrigin }));
app.use(express.json());
app.use('/uploads', express.static(path.resolve(__dirname, '..', 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Kitten Pet Care API' });
});

app.use('/api', createApiRouter(io));

io.on('connection', (socket) => {
  socket.emit('connected', { message: 'Terhubung ke Live Queue Tracker Kitten Pet Care' });
});

const port = Number(process.env.PORT || 5000);
server.listen(port, () => {
  console.log(`Kitten Pet Care Backend berjalan di http://localhost:${port}`);
});

