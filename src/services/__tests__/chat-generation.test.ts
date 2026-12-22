import type { Mocked } from 'vitest';
import API_CONSTANTS from '../../constants/api';
import { ChatGenerationService, GenerationCallbacks } from '../chat-generation';
import { APIService } from '../api';
import ValidationService from '../validation';
import { PluginMessengerService } from '../plugin-messenger';
import LoadingStateManager from '../loading-state';
import { ChatItem } from '../../types/chat';
import createMockChatItem from '../../test/test-helpers';

// Mock dependencies
vi.mock('../api');
vi.mock('../validation');
vi.mock('../plugin-messenger');
vi.mock('../loading-state');

describe('ChatGenerationService', () => {
  let chatGenerationService: ChatGenerationService;
  let mockApiService: Mocked<APIService>;
  let mockValidationService: Mocked<ValidationService>;
  let mockMessengerService: Mocked<PluginMessengerService>;
  let mockLoadingManager: Mocked<LoadingStateManager>;
  let mockCallbacks: GenerationCallbacks;

  beforeEach(() => {
    mockApiService = new APIService() as Mocked<APIService>;
    mockValidationService = new ValidationService() as Mocked<ValidationService>;
    mockMessengerService = new PluginMessengerService() as Mocked<PluginMessengerService>;
    mockLoadingManager = new LoadingStateManager() as Mocked<LoadingStateManager>;

    chatGenerationService = new ChatGenerationService(
      mockApiService,
      mockValidationService,
      mockMessengerService,
      mockLoadingManager
    );

    mockCallbacks = {
      onLoadingStateChange: vi.fn(),
      onStreamingStateChange: vi.fn(),
      onMessagesUpdate: vi.fn(),
      onError: vi.fn(),
    };

    // Default mock implementations
    mockValidationService.validateApiKey = vi.fn().mockReturnValue({ valid: true });
    mockApiService.generateChat = vi.fn().mockResolvedValue(undefined);
    mockApiService.generateChatWithTestData = vi.fn().mockResolvedValue(undefined);
    mockLoadingManager.reset = vi.fn();
    mockLoadingManager.onStreamStart = vi.fn();
    mockLoadingManager.onStreamComplete = vi.fn();
    mockLoadingManager.onBuildStart = vi.fn();
    mockMessengerService.sendBuildRequest = vi.fn();
  });

  describe('generateChat with real API', () => {
    const prompt = 'Test prompt';
    const apiKey = 'sk-ant-test-key';
    const style = 'light';
    const includePrototype = true;

    it('should validate API key before generating', async () => {
      await chatGenerationService.generateChat(
        prompt,
        apiKey,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockValidationService.validateApiKey).toHaveBeenCalledWith(apiKey);
    });

    it('should handle invalid API key', async () => {
      mockValidationService.validateApiKey = vi.fn().mockReturnValue({
        valid: false,
        error: 'API key is required',
      });

      await chatGenerationService.generateChat(
        prompt,
        null,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockCallbacks.onError).toHaveBeenCalledWith('API key is required');
      expect(mockCallbacks.onLoadingStateChange).toHaveBeenCalledWith(false);
      expect(mockApiService.generateChat).not.toHaveBeenCalled();
    });

    it('should reset loading manager and start stream', async () => {
      await chatGenerationService.generateChat(
        prompt,
        apiKey,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockLoadingManager.reset).toHaveBeenCalled();
      expect(mockLoadingManager.onStreamStart).toHaveBeenCalled();
      expect(mockCallbacks.onLoadingStateChange).toHaveBeenCalledWith(true);
    });

    it('should call API service with correct parameters', async () => {
      await chatGenerationService.generateChat(
        prompt,
        apiKey,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        false,
        '3',
        '20',
        mockCallbacks
      );

      expect(mockApiService.generateChat).toHaveBeenCalledWith(
        prompt,
        apiKey,
        API_CONSTANTS.FALLBACK_MODEL,
        '3',
        '20',
        expect.objectContaining({
          onProgress: expect.any(Function),
          onComplete: expect.any(Function),
          onError: expect.any(Function),
        })
      );
    });

    it('should handle API errors', async () => {
      mockApiService.generateChat = vi.fn().mockRejectedValue(new Error('API failed'));

      await chatGenerationService.generateChat(
        prompt,
        apiKey,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockCallbacks.onError).toHaveBeenCalledWith('API failed');
      expect(mockCallbacks.onLoadingStateChange).toHaveBeenCalledWith(false);
    });
  });

  describe('generateChat with test data', () => {
    const prompt = 'Test prompt';
    const style = 'light';
    const includePrototype = false;

    it('should skip API key validation when using test data', async () => {
      await chatGenerationService.generateChat(
        prompt,
        null,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        true,
        '3',
        '15',
        mockCallbacks
      );

      expect(mockValidationService.validateApiKey).not.toHaveBeenCalled();
    });

    it('should call generateChatWithTestData with correct participants', async () => {
      await chatGenerationService.generateChat(
        prompt,
        null,
        API_CONSTANTS.FALLBACK_MODEL,
        style,
        includePrototype,
        true,
        '3',
        '15',
        mockCallbacks
      );

      expect(mockApiService.generateChatWithTestData).toHaveBeenCalledWith(
        '3',
        expect.objectContaining({
          onProgress: expect.any(Function),
          onComplete: expect.any(Function),
          onError: expect.any(Function),
        })
      );
    });
  });

  describe('stream callbacks', () => {
    const chatData: ChatItem[] = [createMockChatItem({ name: 'Alice', message: 'Hello' })];

    it('should forward onProgress to callbacks', async () => {
      mockApiService.generateChat = vi.fn().mockImplementation(async (_, __, ___, ____, _____, streamCallbacks) => {
        streamCallbacks.onProgress(chatData);
      });

      await chatGenerationService.generateChat(
        'Test',
        'sk-ant-key',
        API_CONSTANTS.FALLBACK_MODEL,
        'light',
        true,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockCallbacks.onStreamingStateChange).toHaveBeenCalledWith(true);
      expect(mockCallbacks.onMessagesUpdate).toHaveBeenCalledWith(chatData);
    });

    it('should handle onComplete and send to build', async () => {
      mockApiService.generateChat = vi.fn().mockImplementation(async (_, __, ___, ____, _____, streamCallbacks) => {
        streamCallbacks.onComplete(chatData);
      });

      await chatGenerationService.generateChat(
        'Test',
        'sk-ant-key',
        API_CONSTANTS.FALLBACK_MODEL,
        'light',
        true,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockCallbacks.onStreamingStateChange).toHaveBeenCalledWith(false);
      expect(mockLoadingManager.onStreamComplete).toHaveBeenCalled();
      expect(mockLoadingManager.onBuildStart).toHaveBeenCalled();
      expect(mockMessengerService.sendBuildRequest).toHaveBeenCalledWith(chatData, 'light', 'Test', true);
    });

    it('should handle stream errors', async () => {
      mockApiService.generateChat = vi.fn().mockImplementation(async (_, __, ___, ____, _____, streamCallbacks) => {
        streamCallbacks.onError('Stream error');
      });

      await chatGenerationService.generateChat(
        'Test',
        'sk-ant-key',
        API_CONSTANTS.FALLBACK_MODEL,
        'light',
        true,
        false,
        '2',
        '15',
        mockCallbacks
      );

      expect(mockCallbacks.onStreamingStateChange).toHaveBeenCalledWith(false);
      expect(mockCallbacks.onLoadingStateChange).toHaveBeenCalledWith(false);
      expect(mockCallbacks.onError).toHaveBeenCalledWith('Stream error');
    });
  });
});
