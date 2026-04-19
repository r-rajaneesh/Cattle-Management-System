/**
 * Dynamic Configuration for the CattleWand System.
 * Automatically determines the server's LAN IP based on where the browser is running.
 */

// If we are on localhost, connect to the server on the same machine.
// If we are accessing via a LAN IP (e.g. 192.168.1.41), connect to that specific machine.
const SERVER_HOST = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const PORT = 5000;

export const BASE_URL = `http://${SERVER_HOST}:${PORT}`;
export const SOCKET_URL = `http://${SERVER_HOST}:${PORT}`;
export const API_URL = `${BASE_URL}/api`;

console.log(`[CONFIG] Network Discovery - Server at: ${BASE_URL}`);

export default {
  BASE_URL,
  SOCKET_URL,
  API_URL,
};
