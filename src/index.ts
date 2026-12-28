import { createServer } from './server.ts'

const port = Number(process.env.port) || 8080

createServer(port)

console.log(`WebSocket server is running on ws://localhost:${port}`)
console.log('Node version:', process.version)
