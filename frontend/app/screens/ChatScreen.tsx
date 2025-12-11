import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { GiftedChat, IMessage, Send, Bubble } from 'react-native-gifted-chat';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export const ChatScreen = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    loadChatHistory();
  }, []);

  const loadChatHistory = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/chat/history`, {
        withCredentials: true,
      });
      
      const formattedMessages = response.data.reverse().map((msg: any) => ({
        _id: msg.message_id,
        text: msg.content,
        createdAt: new Date(msg.timestamp),
        user: {
          _id: msg.role === 'user' ? user?.user_id || '1' : '2',
          name: msg.role === 'user' ? user?.name : 'Assistant',
          avatar: msg.role === 'user' ? user?.picture : undefined,
        },
      }));
      
      setMessages(formattedMessages);
      
      // Add welcome message if no history
      if (formattedMessages.length === 0) {
        setMessages([
          {
            _id: 'welcome',
            text: `Hello ${user?.name}! 👋\n\nI'm your restoration assistant. I can help you:\n\n🚗 Add cars to your restoration fleet\n🔧 Manage parts inventory\n📝 Log disassembly/assembly steps\n📸 Track photos\n❓ Answer restoration questions\n\nWhat would you like to do today?`,
            createdAt: new Date(),
            user: {
              _id: '2',
              name: 'Assistant',
            },
          },
        ]);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    }
  };

  const onSend = useCallback(async (newMessages: IMessage[] = []) => {
    const userMessage = newMessages[0];
    setMessages(previousMessages => GiftedChat.append(previousMessages, newMessages));
    setIsTyping(true);

    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/chat`,
        {
          message: userMessage.text,
          car_id: null,
        },
        { withCredentials: true }
      );

      const assistantMessage: IMessage = {
        _id: response.data.message_id,
        text: response.data.response,
        createdAt: new Date(),
        user: {
          _id: '2',
          name: 'Assistant',
        },
      };

      setMessages(previousMessages => GiftedChat.append(previousMessages, [assistantMessage]));
    } catch (error) {
      console.error('Chat error:', error);
      const errorMessage: IMessage = {
        _id: Math.random().toString(),
        text: 'Sorry, I encountered an error. Please try again.',
        createdAt: new Date(),
        user: {
          _id: '2',
          name: 'Assistant',
        },
      };
      setMessages(previousMessages => GiftedChat.append(previousMessages, [errorMessage]));
    } finally {
      setIsTyping(false);
    }
  }, []);

  const renderBubble = (props: any) => {
    return (
      <Bubble
        {...props}
        wrapperStyle={{
          right: {
            backgroundColor: '#2563eb',
          },
          left: {
            backgroundColor: '#1f2937',
          },
        }}
        textStyle={{
          right: {
            color: '#ffffff',
          },
          left: {
            color: '#ffffff',
          },
        }}
      />
    );
  };

  const renderSend = (props: any) => {
    return (
      <Send {...props}>
        <View style={styles.sendButton}>
          <Ionicons name="send" size={24} color="#2563eb" />
        </View>
      </Send>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <GiftedChat
        messages={messages}
        onSend={messages => onSend(messages)}
        user={{
          _id: user?.user_id || '1',
          name: user?.name,
          avatar: user?.picture,
        }}
        renderBubble={renderBubble}
        renderSend={renderSend}
        isTyping={isTyping}
        placeholder="Ask me anything about restoration..."
        alwaysShowSend
        scrollToBottom
        messagesContainerStyle={styles.messagesContainer}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  messagesContainer: {
    backgroundColor: '#0c0c0c',
  },
  sendButton: {
    marginRight: 12,
    marginBottom: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
