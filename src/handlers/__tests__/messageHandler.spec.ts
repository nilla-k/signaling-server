import { RawData } from "ws";
import { Player } from "../../services/models/Player.ts";
import { AnswerMessage, CandidateMessage, CreateRoomMessage, GetStatusMessage, JoinRoomMessage, LeaveRoomMessage, Message, MessageType, OfferMessage, PlayerConnectedMessage } from "../../types/messages.ts";
import { handleMessage } from "../messageHandler.ts";
import { AppError, left, right } from "../../types/utils.ts";
import { Room } from "../../services/models/Room.ts";
import { createMockPlayer } from "../../testUtils/mockPlayer.ts";

const mockCreateRoom: jest.Mock = jest.fn(player => right("created room with player " + player.id));
const mockJoinRoom: jest.Mock = jest.fn((roomId: string, player: Player) => right(createMockRoom(player, { id: roomId })));
const mockRemovePlayerFromRoom: jest.Mock = jest.fn((player: Player) => right("removed player " + player.id + " from room"));
const mockGetRoomStatus: jest.Mock = jest.fn((player: Player) => right("status for player " + player.id));
const mockGetRoom: jest.Mock = jest.fn((roomId: string) => createMockRoom(createMockPlayer(), { id: roomId }));

jest.mock("../../services/RoomManager.ts", () => ({
  roomManager: {
    createRoom: (player: Player) => mockCreateRoom(player),
    joinRoom: (roomId: string, player: Player) => mockJoinRoom(roomId, player),
    removePlayerFromRoom: (player: Player) => mockRemovePlayerFromRoom(player),
    getStatus: (player: Player) => mockGetRoomStatus(player),
    getRoom: (roomId: string) => mockGetRoom(roomId),
  },
}));

describe('messageHandler', () => {
  const offerMessageData: OfferMessage = {
    type: MessageType.Offer,
    data: "test offer data",
    peer: 0,
    orgPeer: 0,
    roomId: ""
  };
  
  const answerMessageData: AnswerMessage = {
    type: MessageType.Answer,
    data: "test answer data",
    peer: 0,
    orgPeer: 0,
    roomId: ""
  };
  
  const candidateMessageData: CandidateMessage = {
    type: MessageType.Candidate,
    peer: 0,
    orgPeer: 0,
    roomId: "",
    mid: null,
    index: null,
    sdp: ""
  };

  const convertToRawData = (data: Message): RawData => {
    return JSON.stringify(data) as unknown as RawData;
  }
  
  const offerMessage: RawData = convertToRawData(offerMessageData)
  const answerMessage: RawData = convertToRawData(answerMessageData)
  const candidateMessage: RawData = convertToRawData(candidateMessageData)
  
  const mockPlayer = createMockPlayer();

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => { })
    jest.spyOn(console, 'error').mockImplementation(() => { });
    jest.clearAllMocks();
  });

  describe('when receiving a JSON message of valid MessageType', () => {
    describe('logging', () => {
      it('should not log messages related to ICE candidate exchange', () => {
        const mockLog = jest.spyOn(console, 'log').mockImplementation(() => { });
        
        handleMessage(offerMessage, mockPlayer);
        handleMessage(answerMessage, mockPlayer);
        handleMessage(candidateMessage, mockPlayer);
        expect(mockLog).not.toHaveBeenCalled();
      });
  
      it('should log messages related to room management', () => {
        const mockLog = jest.spyOn(console, 'log').mockImplementation(() => { });
        
        handleMessage(convertToRawData({
          type: MessageType.CreateRoom,
          data: {
            playerName: "New Player Name"
          }
        }), mockPlayer);
        expect(mockLog).toHaveBeenCalledWith(expect.stringContaining("Received message:"));
      });
    });

    describe('when receiving a CreateRoom message', () => {
      const messageData: CreateRoomMessage = {
        type: MessageType.CreateRoom,
        data: {
          playerName: "New Player Name"
        }
      };

      it('should set the player name provided in the message', () => {
        const message = convertToRawData(messageData);

        handleMessage(message, mockPlayer);
        expect(mockPlayer.setName).toHaveBeenCalledWith("New Player Name");
      });

      it('should create a room with provided player when receiving a CreateRoom message', () => {
        const message = convertToRawData(messageData);

        handleMessage(message, mockPlayer);
        expect(mockCreateRoom).toHaveBeenCalledWith(mockPlayer);
      });
    });

    describe('when receiving a JoinRoom message', () => {
      const messageData: JoinRoomMessage = {
        type: MessageType.JoinRoom,
        data: {
          roomId: "ROOM123",
          playerName: "Test Player"
        }
      };
      const joinMessage = convertToRawData(messageData)

      it('should set the player name provided in the message', () => {
        handleMessage(joinMessage, mockPlayer);
        expect(mockPlayer.setName).toHaveBeenCalledWith("Test Player");
      });

      it('should add the player to the room when receiving a JoinRoom message', () => {
        handleMessage(joinMessage, mockPlayer);
        expect(mockJoinRoom).toHaveBeenCalledWith("ROOM123", mockPlayer);
      });

      it('should send PlayerConnected messages to existing players', () => {
        const existingPlayer1 = createMockPlayer({ id: "existing1" });
        const existingPlayer2 = createMockPlayer({ id: "existing2" });
        
        // Simulate existing players in the room
        mockJoinRoom.mockImplementationOnce((roomId: string, player: Player) => {
          const room = createMockRoom(existingPlayer1, {
            id: roomId,
            players: new Map<string, Player>([
              [existingPlayer1.id, existingPlayer1],
              [existingPlayer2.id, existingPlayer2],
              [player.id, player]])
          });
          return right(room);
        });

        handleMessage(joinMessage, mockPlayer);

        const expectedMessageData: PlayerConnectedMessage = {
          type: MessageType.PlayerConnected,
          data: {
            playerId: mockPlayer.id,
            playerName: mockPlayer.name,
            isHost: false,
            roomId: "ROOM123"
          }
        }
        const expectedMessage = JSON.stringify(expectedMessageData);

        expect(existingPlayer1.socket.send).toHaveBeenCalledWith(expectedMessage);
        expect(existingPlayer2.socket.send).toHaveBeenCalledWith(expectedMessage);
      });

      it('should send PlayerConnected message to the new player', () => {
        const existingPlayer1 = createMockPlayer({ id: "existing1" });
        const existingPlayer2 = createMockPlayer({ id: "existing2" });
        
        // Simulate existing players in the room
        mockJoinRoom.mockImplementationOnce((roomId: string, player: Player) => {
          const room = createMockRoom(existingPlayer1, {
            id: roomId,
            players: new Map<string, Player>([
              [existingPlayer1.id, existingPlayer1],
              [existingPlayer2.id, existingPlayer2],
              [player.id, player]])
          });
          return right(room);
        });

        handleMessage(joinMessage, mockPlayer);

        const expectedMessageData: PlayerConnectedMessage = {
          type: MessageType.PlayerConnected,
          data: {
            playerId: existingPlayer1.id,
            playerName: existingPlayer1.name,
            isHost: true,
            roomId: "ROOM123"
          }
        }

        const expectedMessage1 = JSON.stringify(expectedMessageData)
        const expectedMessage2 = JSON.stringify({
          ...expectedMessageData,
          data: {
            ...expectedMessageData.data,
            playerId: existingPlayer2.id,
            playerName: existingPlayer2.name,
            isHost: false,
          }
        })

        expect(mockPlayer.socket.send).toHaveBeenCalledWith(expectedMessage1);
        expect(mockPlayer.socket.send).toHaveBeenCalledWith(expectedMessage2);
      });

      it('should return Right of JoinedRoomMessage when successful', () => {
        const result = handleMessage(joinMessage, mockPlayer);

        expect(result.tag).toBe('right');
        if (result.tag === 'right') {
          const joinedRoomMessage = JSON.parse(result.value) as { type: MessageType, data: { roomId: string } };
          expect(joinedRoomMessage.type).toBe(MessageType.JoinedRoom);
          expect(joinedRoomMessage.data.roomId).toBe("ROOM123");
        }
      });

      it('should propagate left when joinRoom returns a Left', () => {
        mockJoinRoom.mockImplementationOnce((roomId: string, player: Player) => {
          return left(new AppError(`Player ${player.id} failed to join room ${roomId}`));
        });

        const result = handleMessage(joinMessage, mockPlayer);
        
        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe("Player 12345678 failed to join room ROOM123");
        }
      });
    });

    describe('when receiving a GetStatus message', () => {
      it('should call roomManager.getRoomStatus with the player', () => {
        const messageData: GetStatusMessage = {
          type: MessageType.GetStatus,
          data: {}
        };
        const message = convertToRawData(messageData)

        handleMessage(message, mockPlayer);

        expect(mockGetRoomStatus).toHaveBeenCalledWith(mockPlayer);
      });
    });
    
    describe('when receiving a LeaveRoom message', () => {
      const messageData: LeaveRoomMessage = {
        type: MessageType.LeaveRoom,
        data: {
          roomId: "ABC123"
        }
      };
      const leaveRoomMessage = convertToRawData(messageData)

      it('should call roomManager.removePlayerFromRoom with the player', () => {
        handleMessage(leaveRoomMessage, mockPlayer);

        expect(mockRemovePlayerFromRoom).toHaveBeenCalledWith(mockPlayer);
      });

      it('should send PlayerDisconnectedMessage to all players in the room', () => {
        const existingPlayer1 = createMockPlayer({ id: "existing1" });
        const existingPlayer2 = createMockPlayer({ id: "existing2" });

        // Simulate existing players in the room
        mockGetRoom.mockImplementationOnce((roomId: string) => {
          const room = createMockRoom(mockPlayer, {
            id: roomId,
            players: new Map<string, Player>([
              [mockPlayer.id, mockPlayer],
              [existingPlayer1.id, existingPlayer1],
              [existingPlayer2.id, existingPlayer2]])
          });
          return room;
        });

        handleMessage(leaveRoomMessage, mockPlayer);

        const expectedMessage = JSON.stringify({
						type: MessageType.PlayerDisconnected,
						data: {
							playerId: mockPlayer.id,
						},
					})

        expect(existingPlayer1.socket.send).toHaveBeenCalledWith(expectedMessage); 
        expect(existingPlayer2.socket.send).toHaveBeenCalledWith(expectedMessage); 
      });

      it('should return Right PlayerDisconnectedMessage when successful', () => {
        const result = handleMessage(leaveRoomMessage, mockPlayer);
        
        expect(result.tag).toBe('right');
        if (result.tag === 'right') {
          const playerDisconnectedMessage = JSON.parse(result.value) as { type: MessageType, data: { playerId: string } };
          expect(playerDisconnectedMessage.type).toBe(MessageType.PlayerDisconnected);
          expect(playerDisconnectedMessage.data.playerId).toBe(mockPlayer.id);
        }
      });

      it('should propagate left when removePlayerFromRoom returns a Left', () => {
        mockRemovePlayerFromRoom.mockImplementationOnce((player: Player) => {
          return { tag: 'left', error: new Error(`Failed to remove player ${player.id}`) };
        });

        const result = handleMessage(leaveRoomMessage, mockPlayer);
        
        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe("Failed to remove player 12345678");
        }
      });
    });

    describe('when receiving ICE messages', () => {
      const targetPlayer = createMockPlayer({ id: "123456" });
      const mockRoom = createMockRoom(targetPlayer, {
        players: new Map<string, Player>([
          [mockPlayer.id, mockPlayer],
          [targetPlayer.id, targetPlayer]
        ])
      });

      beforeEach(() => {
        mockGetRoom.mockImplementation(() => {
          return mockRoom;
        });
      });

      it('should fetch room with provided id', () => {
        const messageData: AnswerMessage = {
          type: MessageType.Answer,
          data: "test answer data",
          peer: 123456,
          orgPeer: 0,
          roomId: "ABC123"
        };
        const message = convertToRawData(messageData)

        handleMessage(message, mockPlayer);

        expect(mockGetRoom).toHaveBeenCalledWith("ABC123")
      })

      it('should pass Answer messages to target player', () => {
        const messageData: AnswerMessage = {
          type: MessageType.Answer,
          data: "test answer data",
          peer: 123456,
          orgPeer: 0,
          roomId: mockRoom.id
        };
        const message = convertToRawData(messageData)

        handleMessage(message, mockPlayer);

        expect(targetPlayer.socket.send).toHaveBeenCalledWith(expect.stringContaining(`"type":${MessageType.Answer}`));
      });

      it('should pass Offer messages to target player', () => {
        const messageData: OfferMessage = {
          type: MessageType.Offer,
          data: "test offer data",
          peer: 123456,
          orgPeer: 0,
          roomId: mockRoom.id
        };
        const message = convertToRawData(messageData)

        handleMessage(message, mockPlayer);

        expect(targetPlayer.socket.send).toHaveBeenCalledWith(expect.stringContaining(`"type":${MessageType.Offer}`));
      });

      it('should pass Candidate messages to target player', () => {
        const messageData: CandidateMessage = {
          type: MessageType.Candidate,
          peer: 123456,
          orgPeer: 0,
          roomId: mockRoom.id,
          mid: null,
          index: null,
          sdp: ""
        };
        const message = convertToRawData(messageData)

        handleMessage(message, mockPlayer);

        expect(targetPlayer.socket.send).toHaveBeenCalledWith(expect.stringContaining(`"type":${MessageType.Candidate}`));
      });

      it('should return left if room not found', () => {
        mockGetRoom.mockImplementationOnce(() => undefined);

        const messageData: OfferMessage = {
          type: MessageType.Offer,
          data: "test offer data",
          peer: 123456,
          orgPeer: 0,
          roomId: "NONEXISTENT"
        };
        const message = convertToRawData(messageData)

        const result = handleMessage(message, mockPlayer);

        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe('Error finding peer: room not found');
        }
      })

      it('should return left if target player not found', () => {
        const messageData: OfferMessage = {
          type: MessageType.Offer,
          data: "test offer data",
          peer: 999999, // Non-existent player ID
          orgPeer: 0,
          roomId: mockRoom.id
        };
        const message = convertToRawData(messageData)

        const result = handleMessage(message, mockPlayer);

        expect(result.tag).toBe('left');
        if (result.tag === 'left') {
          expect(result.error.message).toBe('Error finding peer: player not found');
        }
      });
    });
  });

  describe('when receiving an invalid message', () => {
    it('should return a left of AppError for invalid JSON', () => {
      const message = 'invalid json' as unknown as RawData;

      const result = handleMessage(message, mockPlayer);

      expect(result.tag).toBe('left');
      if (result.tag === 'left') {
        expect(result.error).toBeInstanceOf(AppError);
        expect(result.error.message).toMatch(/Unexpected token/);
      }
    });

    it('should return a left of AppError for invalid MessageType', () => {
      const messageData = {
        type: 'invalid_type',
        data: 'test data'
      };
      const message = JSON.stringify(messageData) as unknown as RawData;

      const result = handleMessage(message, mockPlayer);

      expect(result.tag).toBe('left');
      if (result.tag === 'left') {
        expect(result.error).toBeInstanceOf(AppError);
        expect(result.error.message).toBe('Invalid message schema received');
      }
    });

    it('should return a left of AppError for valid JSON but invalid message schema', () => {
      const message = '{"json": "object"}' as unknown as RawData;

      const result = handleMessage(message, mockPlayer);

      expect(result.tag).toBe('left');
      if (result.tag === 'left') {
        expect(result.error).toBeInstanceOf(AppError);
        expect(result.error.message).toBe('Invalid message schema received');
      }
    });
  });
});


function createMockRoom(player: Player = createMockPlayer(), overrides: Partial<Room> = {}): Room {
  return {
    id: 'ROOM123',
    hostId: player.id,
    players: new Map<string, Player>([[player.id, player]]),
    addPlayer: jest.fn(),
    removePlayer: jest.fn().mockReturnValue(true),
    ...overrides,
  } as Room;
}
