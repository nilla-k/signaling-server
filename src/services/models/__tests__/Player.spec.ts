import { Player } from "../Player.ts"
import { WebSocket } from "ws"

const mockSocket = jest.fn as unknown as WebSocket

describe('Player', () => {
  describe('constructor', () => {
    it('should generate 8-digit ID', () => {
      const player = new Player(mockSocket);
      const idRegex = RegExp('^\\d{8}$')

      expect(player.id).toMatch(idRegex)
    })

    it('should generate a unique ID for each player', () => {
      const player1 = new Player(mockSocket);
      const player2 = new Player(mockSocket);

      expect(player1.id).not.toEqual(player2.id)
    })
  })

  describe('setName', () => {
    it('should set player name as provided name', () => {
      const player = new Player(mockSocket);
      player.setName('cool guy');

      expect(player.name).toBe('cool guy')
    })
  })
})
