import { WebSocketServer } from 'ws'
import { handleMessage } from './handlers/messageHandler.ts'
import { AppError, Either, eitherToString } from './types/utils.ts'
import { Player } from './services/models/Player.ts'
import { ConnectionStartMessage, ErrorMessage, MessageType } from './types/messages.ts'
import { roomManager } from './services/RoomManager.ts'

const port = Number(process.env.port) || 8080
const server = new WebSocketServer({ port: port })

server.on('connection', (socket) => {
	const player = new Player(socket)

	// Acknowledge connection success
	console.log(`New client connected! Player ID ${player.id}`)
	const startMessage: ConnectionStartMessage = {
		type: MessageType.ConnectionStart,
		data: {
			playerId: player.id,
		},
	}
	socket.send(JSON.stringify(startMessage))

	// Message handling
	socket.on('message', (data) => {
		const response: Either<AppError, string> = handleMessage(data, player)

		if (response.tag === 'left') {
			const errorMessage: ErrorMessage = {
				type: MessageType.Error,
				data: {
					message: response.error.message,
				},
			}
			socket.send(JSON.stringify(errorMessage))
		} else {
			socket.send(response.value)
		}
	})

	socket.on('close', () => {
		const result = roomManager.removePlayerFromRoom(player)
		console.log(`Player ${player.id} has disconnected: ${eitherToString(result)}`)
	})
})

console.log(`WebSocket server is running on ws://localhost:${port}`)
console.log('Node version:', process.version)
