import { MessageType, RoomCreatedMessage } from '../../types/messages.ts';
import { Player } from '../models/Player.ts';
import { RoomManager } from '../RoomManager.ts';
import WebSocket from 'ws';

describe('RoomManager', () => {

  beforeEach(() => {
    // silence console output during tests
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });   
  
  describe('createRoom', () => {
    it('should set provided player as host', () => {
      const testRoomManager = new RoomManager();
      const mockPlayer = createMockPlayer();

      const roomId = createRoomWith(testRoomManager, mockPlayer);
      
      const room = testRoomManager.getRoom(roomId);
      expect(room).toBeDefined();
      expect(room?.hostId).toBe(mockPlayer.id);
    });

    it('should create a new room and add player to it', () => {
      const testRoomManager = new RoomManager();
      const mockPlayer = createMockPlayer();
      const roomId = createRoomWith(testRoomManager, mockPlayer);
      const createdRoom = testRoomManager.getRoom(roomId);

      expect(createdRoom).toBeDefined();
      expect(createdRoom?.players.has(mockPlayer.id)).toBe(true);
    });

    it('should return an error if player is already in a room', () => {
      const testRoomManager = new RoomManager();
      const mockPlayer = createMockPlayer();
      testRoomManager.createRoom(mockPlayer);

      const result = testRoomManager.createRoom(mockPlayer);
      expect(result.tag).toBe('left');
      if (result.tag === 'left') {
        expect(result.error.message).toMatch(/Cannot create room - already in room/);
      }
    });

    it('should return RoomCreatedMessage on successful room creation', () => {
      const testRoomManager = new RoomManager();
      const mockPlayer = createMockPlayer();
      const result = testRoomManager.createRoom(mockPlayer);

      if (result.tag === 'left') {
        throw new Error(`Expected right, got left with error: ${result.error.message}`);
      }

      const roomCreatedMessage: RoomCreatedMessage = JSON.parse(result.value) as RoomCreatedMessage;
      expect(roomCreatedMessage.type).toBe(MessageType.RoomCreated);
      expect(roomCreatedMessage.data.roomId).toBeDefined();
      expect(roomCreatedMessage.data.hostId).toBe(mockPlayer.id);
    });
  })

  describe('joinRoom', () => {
    describe('when the room exists', () => {
      let testRoomManager: RoomManager;
      let roomId: string;
      const mockHostPlayer = createMockPlayer({ id: 'host123' });

      beforeEach(() => {
        testRoomManager = new RoomManager();
        roomId = createRoomWith(testRoomManager, mockHostPlayer);
      });

      it('should add the player to the room', () => {
        const mockJoiningPlayer = createMockPlayer({ id: 'joiner456' });

        testRoomManager.joinRoom(roomId, mockJoiningPlayer);
        const updatedRoom = testRoomManager.getRoom(roomId);
        expect(updatedRoom?.players.has(mockJoiningPlayer.id)).toBe(true);
      });
      
      it('should return right with the room on successful join', () => {
        const mockJoiningPlayer = createMockPlayer({ id: 'joiner456' });
        const result = testRoomManager.joinRoom(roomId, mockJoiningPlayer);

        expect(result.tag).toBe('right');
        if (result.tag === 'right') {
          expect(result.value.id).toBe(roomId);
          expect(result.value.players.has(mockJoiningPlayer.id)).toBe(true);
        }
      });
    });

    describe('when the room does not exist', () => {
      it('should return left with an error', () => {
        const testRoomManager = new RoomManager();
        const mockJoiningPlayer = createMockPlayer({ id: 'joiner456' });
        const result = testRoomManager.joinRoom('NONEXISTENT', mockJoiningPlayer);

        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe('Room NONEXISTENT not found');
        }
      });
    });
  });

  describe('getRoom', () => {
    const testRoomManager = new RoomManager();
    let roomId: string;

    beforeAll(() => {
      const mockPlayer = createMockPlayer();
      roomId = createRoomWith(testRoomManager, mockPlayer);
    });
    
    it('should return the room if it exists', () => {
      const result = testRoomManager.getRoom(roomId);
      expect(result).toBeDefined();
      expect(result?.id).toBe(roomId);
    });

    it('should return undefined if the room does not exist', () => {
      const testRoomManager = new RoomManager();
      const retrievedRoom = testRoomManager.getRoom('NONEXISTENT');
      expect(retrievedRoom).toBeUndefined();
    });
  });

  describe('removePlayerFromRoom', () => { 
    const mockPlayer = createMockPlayer({ id: 'player1' });
    
    describe('when the player is in a room', () => {
      describe('when the player is the only one in the room', () => {
        
        it('should return right and delete the room', () => {
          const testRoomManager = new RoomManager();
          const roomId = createRoomWith(testRoomManager, mockPlayer);
          
          const result = testRoomManager.removePlayerFromRoom(mockPlayer);
          
          expect(result.tag).toBe('right');
          if (result.tag === 'right') {
            expect(result.value).toContain('no other players left, closing room');
          }
          const updatedRoom = testRoomManager.getRoom(roomId);
          expect(updatedRoom).toBeUndefined();
        });
      });

      describe('when there are other players in the room', () => {
        it('should return right, not delete the room, and remove the player', () => {
          const testRoomManager = new RoomManager();
          const roomId = createRoomWith(testRoomManager, mockPlayer);
          const mockJoiningPlayer = createMockPlayer({ id: 'player2' });
          testRoomManager.joinRoom(roomId, mockJoiningPlayer);
          
          const result = testRoomManager.removePlayerFromRoom(mockPlayer);
          
          expect(result.tag).toBe('right');
          if (result.tag === 'right') {
            expect(result.value).toContain(`Player removed from room ${roomId}`);
          }
          const updatedRoom = testRoomManager.getRoom(roomId);
          expect(updatedRoom).toBeDefined();
          expect(updatedRoom?.players.has(mockPlayer.id)).toBe(false);
          expect(updatedRoom?.players.size).toBe(1); 
          expect(updatedRoom?.players.has(mockJoiningPlayer.id)).toBe(true);
        });
      });
    });

    describe('when the player is not in any room', () => {
      it('should return left with an error', () => {
        const testRoomManager = new RoomManager();
        
        const result = testRoomManager.removePlayerFromRoom(mockPlayer);
        
        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe('Leave room failed - player not in any room.');
        }
      });
    });
  });
});

/**
 * Creates a mock Player object for testing purposes.
 * @param overrides optional field overrides
 * @returns Mock player stub
 */
function createMockPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: '12345678',
    name: 'Mock Player',
    socket: {} as WebSocket,
    setName: jest.fn(),
    ...overrides,
  } as Player
}   

/**
 * Helper function to create a room with the provided RoomManager and Player.
 * Throws if room creation fails.
 * @param testRoomManager 
 * @param player 
 * @returns created room ID
 */
function createRoomWith(testRoomManager: RoomManager, player: Player): string {
  const roomCreatedResult = testRoomManager.createRoom(player);
  if (roomCreatedResult.tag === 'left') {
    throw new Error(`Expected right, got left with error: ${roomCreatedResult.error.message}`);
  }
  const roomCreatedMessage: RoomCreatedMessage = JSON.parse(roomCreatedResult.value) as RoomCreatedMessage;
  const roomId = roomCreatedMessage.data.roomId;

  return roomId;
}
