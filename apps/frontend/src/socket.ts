import { io } from 'socket.io-client';
import { SOCKET_URL } from './config';

const socket = io(SOCKET_URL);

socket.on('connect', () => {
  console.log('%c[SOCKET] Connected to Backend', 'color: #22c55e; font-weight: bold');
});

socket.on('disconnect', () => {
  console.log('%c[SOCKET] Disconnected', 'color: #ef4444; font-weight: bold');
});

export default socket;
