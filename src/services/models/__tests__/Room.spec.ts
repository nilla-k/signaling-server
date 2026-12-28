import { createMockPlayer } from "../../../testUtils/mockPlayer.ts"
import { Room } from "../Room.ts";

describe('Room', () => {
  describe('constructor', () => {
    const player = createMockPlayer();
    const room = new Room(player);

    it('should generate six character alphanumeric ID for the room', () => {
      const roomIdRegex = RegExp('^[\\w\\d]{6}$')
      expect(room.id).toMatch(roomIdRegex)
    })
    
    it('should set ID of provided player as hostId', () => {
      expect(room.hostId).toBe(player.id)
    })

    it('should add provided player into list of players', () => {
      expect(room.players.size).toBe(1)
      expect(room.players.get(player.id)).toBeDefined()
    })

    it('should generate a unique ID for each room', () => {
      const secondRoom = new Room(player)

      expect(room.id).not.toEqual(secondRoom.id)
    })
  })

  describe('addPlayer', () => {
    it('should add provided player to list of players, mapped to ID', () => {
      const host = createMockPlayer();
      const room = new Room(host);

      room.addPlayer(createMockPlayer({ id: "new-player" }))
      
      expect(room.players.size).toBe(2)
      expect(room.players.get('new-player')).toBeDefined()
    })

    it('should log player ID and room ID', () => {
      const mockLog = jest.spyOn(console, 'log').mockImplementation(() => { })

      const host = createMockPlayer();
      const room = new Room(host);

      room.addPlayer(createMockPlayer({ id: "new-player" }))

      expect(mockLog).toHaveBeenCalledWith(`Player new-player joined room ${room.id}`)
    })
  })

  describe('removePlayer', () => {
    const host = createMockPlayer();

    describe('when other players are in the room', () => {
      it('should remove player from list of players and return true', () => {
        const room = new Room(host);
        const newPlayer = createMockPlayer({ id: 'new-player' })
        room.addPlayer(newPlayer)
        
        const result = room.removePlayer(newPlayer)

        expect(room.players.size).toBe(1)
        expect(room.players.get('new-player')).toBeUndefined()
        expect(result).toBe(true)
      })
      
      it('should reassign host if provided player is the host', () => {
        const room = new Room(host);
        room.addPlayer(createMockPlayer({ id: 'new-player' }))
        
        const result = room.removePlayer(host)

        expect(room.hostId).toBe('new-player')
        expect(result).toBe(true)
      })

      it('should log if the host is reassigned', () => {
        const mockLog = jest.spyOn(console, 'log').mockImplementation(() => { })
        const room = new Room(host);
        room.addPlayer(createMockPlayer({ id: 'new-player' }))

        room.removePlayer(host)
        
        expect(mockLog).toHaveBeenCalledWith(`Re-assigning host of room ${room.id} to player new-player.`)
      })
    })

    describe('when only one player is in the room', () => {
      const room = new Room(host)

      it('should not remove the player', () => {
        room.removePlayer(host)

        expect(room.players.size).toBe(1)
        expect(room.players.get(host.id)).toBeDefined()
      })

      it('should return false', () => {
        const result = room.removePlayer(host)

        expect(result).toBe(false)
      })
    })
  })
})
