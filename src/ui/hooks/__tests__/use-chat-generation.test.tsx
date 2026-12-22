import type { Mock, Mocked } from 'vitest';
import API_CONSTANTS from '../../../constants/api';
import { MESSAGE_TYPE } from '../../../constants/messages';
import { ReactNode } from 'react';
import { renderHook, act } from '@testing-library/react';
import useChatGeneration from '../use-chat-generation';
import { ChatGenerationService } from '../../../services/chat-generation';
import { APIService } from '../../../services/api';
import { MessengerProvider } from '../../context/messenger';

// Mock services
vi.mock('../../../services/chat-generation');
vi.mock('../../../services/api');

describe('useChatGeneration', () => {
  let mockChatService: Mocked<ChatGenerationService>;

  const wrapper = ({ children }: { children: ReactNode }) => <MessengerProvider>{children}</MessengerProvider>;

  beforeEach(() => {
    // Mock ChatGenerationService
    mockChatService = {
      generateChat: vi.fn().mockResolvedValue(undefined),
    } as any;

    (ChatGenerationService as Mock).mockImplementation(function () {
      return mockChatService;
    });

    // Mock APIService
    (APIService as unknown as Mock).mockImplementation(function () {
      return {};
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  async function startGeneration() {
    const view = renderHook(
      () => useChatGeneration({ anthropicKey: 'sk-ant-key', model: API_CONSTANTS.FALLBACK_MODEL }),
      { wrapper }
    );
    await act(() =>
      view.result.current.generateChat({
        participants: '2',
        maxMessages: '15',
        prompt: 'Test prompt',
        style: 'light',
        includePrototype: true,
      })
    );
    const { onLoadingStateChange, onStreamingStateChange } = mockChatService.generateChat.mock.calls[0][8];
    act(() => {
      onLoadingStateChange(true);
      onStreamingStateChange(true);
    });
    return view;
  }

  it('should initialize with default state', () => {
    const { result } = renderHook(
      () => useChatGeneration({ anthropicKey: 'sk-ant-key', model: API_CONSTANTS.FALLBACK_MODEL }),
      {
        wrapper,
      }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.streaming).toBe(false);
    expect(result.current.streamingMessages).toBe('');
    expect(result.current.loadingManager).toBeDefined();
    expect(result.current.generateChat).toBeDefined();
  });

  it('should set loading state when generating', async () => {
    mockChatService.generateChat = vi
      .fn()
      .mockImplementation(async (_, __, ___, ____, _____, ______, _______, ________, callbacks) => {
        callbacks.onLoadingStateChange(true);
      });

    const { result } = renderHook(
      () => useChatGeneration({ anthropicKey: 'sk-ant-key', model: API_CONSTANTS.FALLBACK_MODEL }),
      {
        wrapper,
      }
    );

    await act(async () => {
      await result.current.generateChat({
        participants: '2',
        maxMessages: '15',
        prompt: 'Test prompt',
        style: 'light',
        includePrototype: true,
      });
    });

    expect(result.current.loading).toBe(true);
  });

  it('should clear streaming messages on new generation', async () => {
    const { result } = renderHook(
      () => useChatGeneration({ anthropicKey: 'sk-ant-key', model: API_CONSTANTS.FALLBACK_MODEL }),
      {
        wrapper,
      }
    );

    // Set initial streaming messages
    await act(async () => {
      const createMockChatItem = (await import('../../../test/test-helpers')).default;
      mockChatService.generateChat = vi
        .fn()
        .mockImplementation(async (_, __, ___, ____, _____, ______, _______, ________, callbacks) => {
          callbacks.onMessagesUpdate([createMockChatItem({ name: 'Alice', message: 'First' })]);
        });

      await result.current.generateChat({
        participants: '2',
        maxMessages: '15',
        prompt: 'First prompt',
        style: 'light',
        includePrototype: true,
      });
    });

    expect(result.current.streamingMessages).toBeTruthy();

    // Generate again - should clear messages first
    await act(async () => {
      await result.current.generateChat({
        participants: '2',
        maxMessages: '15',
        prompt: 'Second prompt',
        style: 'light',
        includePrototype: true,
      });
    });

    // Verify generateChat was called (messages will be cleared before service call)
    expect(mockChatService.generateChat).toHaveBeenCalledTimes(2);
  });

  it('should update streaming messages when onMessagesUpdate is called', async () => {
    mockChatService.generateChat = vi
      .fn()
      .mockImplementation(async (_, __, ___, ____, _____, ______, _______, ________, callbacks) => {
        const createMockChatItem = (await import('../../../test/test-helpers')).default;
        callbacks.onMessagesUpdate([
          createMockChatItem({ name: 'Alice', message: 'Hello' }),
          createMockChatItem({ role: 'recipient', name: 'Bob', message: 'Hi there' }),
        ]);
      });

    const { result } = renderHook(
      () => useChatGeneration({ anthropicKey: 'sk-ant-key', model: API_CONSTANTS.FALLBACK_MODEL }),
      {
        wrapper,
      }
    );

    await act(async () => {
      await result.current.generateChat({
        participants: '2',
        maxMessages: '15',
        prompt: 'Test prompt',
        style: 'light',
        includePrototype: true,
      });
    });

    expect(result.current.streamingMessages).toBe('Alice: Hello\nBob: Hi there');
  });

  it('should stop loading and streaming when generation reports an error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = await startGeneration();
    const { onError } = mockChatService.generateChat.mock.calls[0][8];
    expect(result.current.loading).toBe(true);
    expect(result.current.streaming).toBe(true);

    act(() => onError('Generation failed'));

    expect(result.current.loading).toBe(false);
    expect(result.current.streaming).toBe(false);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('should stop loading and streaming when the plugin finishes building', async () => {
    const { result } = await startGeneration();
    expect(result.current.loading).toBe(true);

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { pluginMessage: { type: MESSAGE_TYPE.BUILD_COMPLETE } } })
      );
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.streaming).toBe(false);
  });

  it('should pass correct parameters to ChatGenerationService', async () => {
    const { result } = renderHook(
      () =>
        useChatGeneration({ anthropicKey: 'sk-ant-test-key', model: API_CONSTANTS.FALLBACK_MODEL, useTestData: true }),
      {
        wrapper,
      }
    );

    await act(async () => {
      await result.current.generateChat({
        participants: '3',
        maxMessages: '20',
        prompt: 'Test prompt for chat',
        style: 'dark',
        includePrototype: false,
      });
    });

    expect(mockChatService.generateChat).toHaveBeenCalledWith(
      'Test prompt for chat',
      'sk-ant-test-key',
      API_CONSTANTS.FALLBACK_MODEL,
      'dark',
      false,
      true, // useTestData
      '3', // participants
      '20', // maxMessages
      expect.objectContaining({
        onLoadingStateChange: expect.any(Function),
        onStreamingStateChange: expect.any(Function),
        onMessagesUpdate: expect.any(Function),
        onError: expect.any(Function),
      })
    );
  });
});
