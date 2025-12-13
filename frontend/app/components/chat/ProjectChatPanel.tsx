import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { GiftedChat, IMessage, Send, Bubble } from 'react-native-gifted-chat';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { chatApi } from '../../lib/api';

interface ProjectChatPanelProps {
  projectId: string;
}

export const ProjectChatPanel: React.FC<ProjectChatPanelProps> = ({ projectId }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    loadChatHistory();
  }, [projectId]);

  const loadChatHistory = async () => {
    try {
      const history = await chatApi.getHistory(projectId);
      
      const formattedMessages = history.reverse().map((msg) => ({
        _id: msg.message_id,
        text: msg.content,
        createdAt: new Date(msg.timestamp),
        user: {
          _id: msg.role === 'user' ? user?.user_id || '1' : '2',
          name: msg.role === 'user' ? user?.name : 'Restoration Assistant',
          avatar: msg.role === 'user' ? user?.picture : undefined,
        },
      }));
      
      setMessages(formattedMessages);
      
      if (formattedMessages.length === 0) {
        setMessages([
          {
            _id: 'welcome',
            text: `🔧 Welcome to your restoration project workspace!\n\nI'm here to guide you through every step:\n\n📖 I've analyzed your parts manual\n🔍 Ask me about any part or procedure\n📝 I'll help you log parts with photos and QR codes\n✅ Track your progress as we work\n\nWhat would you like to start with today?`,
            createdAt: new Date(),
            user: {
              _id: '2',
              name: 'Restoration Assistant',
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
      const response = await chatApi.sendMessage(userMessage.text, projectId);

      const assistantMessage: IMessage = {
        _id: response.message_id,
        text: response.response,
        createdAt: new Date(),
        user: {
          _id: '2',
          name: 'Restoration Assistant',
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
          name: 'Restoration Assistant',
        },
      };
      setMessages(previousMessages => GiftedChat.append(previousMessages, [errorMessage]));
    } finally {
      setIsTyping(false);
    }
  }, [projectId]);

  const renderBubble = (props: any) => {
    return (
      <Bubble
        {...props}
        wrapperStyle={{
          right: {
            backgroundColor: '#2563eb',
            marginVertical: 4,
            marginHorizontal: 8,
            paddingVertical: 4,
            paddingHorizontal: 8,
            borderRadius: 16,
            maxWidth: '75%',
          },
          left: {
            backgroundColor: '#1f2937',
            marginVertical: 4,
            marginHorizontal: 8,
            paddingVertical: 4,
            paddingHorizontal: 8,
            borderRadius: 16,
            maxWidth: '75%',
          },
        }}
        textStyle={{
          right: {
            color: '#ffffff',
            fontSize: 15,
            lineHeight: 24,
            paddingVertical: 8,
            paddingHorizontal: 12,
          },
          left: {
            color: '#ffffff',
            fontSize: 15,
            lineHeight: 24,
            paddingVertical: 8,
            paddingHorizontal: 12,
          },
        }}
        containerStyle={{
          right: {
            marginBottom: 16,
          },
          left: {
            marginBottom: 16,
          },
        }}
        timeTextStyle={{
          right: {
            color: '#bfdbfe',
            fontSize: 11,
            marginTop: 4,
          },
          left: {
            color: '#9ca3af',
            fontSize: 11,
            marginTop: 4,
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
        placeholder="Ask about restoration, parts, or procedures..."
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
