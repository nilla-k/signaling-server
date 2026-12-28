import { Player } from "../services/models/Player.ts"

/**
 * Creates a mock Player object for testing purposes.
 * @param overrides optional field overrides
 * @returns Mock player stub
 */
export const createMockPlayer = (overrides: Partial<Player> = {}): Player => {
  return {
    id: '12345678',
    name: 'Mock Player',
    socket: {
      send: jest.fn(),
    } as unknown as WebSocket,
    setName: jest.fn(),
    ...overrides,
  } as Player
}
