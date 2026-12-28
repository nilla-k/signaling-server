import { createServer } from './server.ts'

const PORT = Number(process.env.port) || 8080
const API_KEY = process.env.WS_API_KEY;
if (!API_KEY) throw new Error('WS_API_KEY not set');
	
createServer(PORT, API_KEY)

console.log(`WebSocket server is running on ws://localhost:${PORT}`)
console.log('Node version:', process.version)
