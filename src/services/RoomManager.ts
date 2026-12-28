import { MessageType, RoomCreatedMessage } from '../types/messages.ts'
import { AppError, Either, left, right } from '../types/utils.ts'
import { Player } from './models/Player.ts'
import { Room } from './models/Room.ts'

/**
 * Singleton used for managing the creation and joining of rooms.
 */
export class RoomManager {
	private rooms: Map<string, Room> = new Map<string, Room>()

	/**
	 *
	 * @param player - Player which is creating the room.
	 * @returns A string with RoomCreated message containing room ID and host ID on success, Error if player is already in an existing room.
	 */
	public createRoom = (player: Player): Either<AppError, string> => {
		if (this.getPlayerRoom(player)) {
			return left(
				new AppError(
					`Cannot create room - already in room ${this.getPlayerRoom(player)?.id}`
				)
			)
		}

		const newRoom = new Room(player)

		this.rooms.set(newRoom.id, newRoom)

		const successMessage: RoomCreatedMessage = {
			type: MessageType.RoomCreated,
			data: {
				roomId: newRoom.id,
				hostId: player.id,
			},
		}

		return right(JSON.stringify(successMessage))
	}

	/**
	 * Adds player to room
	 * @param roomId - ID of room to join
	 * @param player - Player object to add
	 * @returns Room that was joined on sucess, Error if room is not found
	 */
	public joinRoom = (roomId: string, player: Player): Either<AppError, Room> => {
		const maybeRoom = this.rooms.get(roomId.toUpperCase())

		if (maybeRoom) {
			maybeRoom.addPlayer(player)
			return right(maybeRoom)
		} else {
			return left(new AppError(`Room ${roomId} not found`))
		}
	}

	/**
	 * Get room by ID.
	 * @param roomId
	 * @returns Room object if exists
	 */
	public getRoom = (roomId: string): Room | undefined => {
		return this.rooms.get(roomId.toUpperCase())
	}

	/**
	 * Check whether a player has joined a room.
	 * @param player - Player object to check
	 * @returns String message indicating player status.
	 */
	public getStatus = (player: Player): string => {
		for (const [key, value] of this.rooms.entries()) {
			const maybePlayer = value.players.get(player.id)

			if (maybePlayer) {
				return `Player in room ${key}`
			}
		}

		return 'Not joined room yet.'
	}

	private getPlayerRoom = (player: Player): Room | null => {
		for (const [, value] of this.rooms.entries()) {
			const maybePlayer = value.players.get(player.id)

			if (maybePlayer) {
				return value
			}
		}

		return null
	}

	public removePlayerFromRoom = (player: Player): Either<AppError, string> => {
		const playerRoom = this.getPlayerRoom(player)
		if (playerRoom) {			
			const arePlayersRemaining = playerRoom?.removePlayer(player)

			if (arePlayersRemaining) {
				return right(`Player removed from room ${playerRoom.id}`)
			} else {
				this.rooms.delete(playerRoom?.id)
				return right(`Player removed from room ${playerRoom.id} - no other players left, closing room.`)
			}
		} else {
			return left(new AppError("Leave room failed - player not in any room."))
		}
	}
}

export const roomManager = new RoomManager()
