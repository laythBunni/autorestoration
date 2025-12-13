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
          name: msg.role === 'user' ? user?.name : 'Assistant',
          avatar: msg.role === 'user' ? user?.picture : undefined,
        },
      }));
      
      setMessages(formattedMessages);
      
      if (formattedMessages.length === 0) {
        setMessages([
          {
            _id: 'welcome',
            text: `Welcome to your restoration project!\n\nI'm here to guide you through every step using your parts manual.\n\nWhat would you like to work on today?`,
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
      const response = await chatApi.sendMessage(userMessage.text, projectId);

      const assistantMessage: IMessage = {
        _id: response.message_id,
        text: response.response,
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
  }, [projectId]);

  const renderBubble = (props: any) => {
    return (
      <Bubble
        {...props}
        wrapperStyle={{
          right: {
            backgroundColor: '#2563eb',
            marginVertical: 4,
            marginRight: 12,
            marginLeft: 48,
            borderRadius: 18,
            paddingVertical: 6,
            paddingHorizontal: 6,
          },
          left: {
            backgroundColor: '#1f2937',
            marginVertical: 4,
            marginLeft: 12,
            marginRight: 48,
            borderRadius: 18,
            paddingVertical: 6,
            paddingHorizontal: 6,
          },
        }}
        textStyle={{
          right: {
            color: '#ffffff',
            fontSize: 15,
            lineHeight: 22,
            flexWrap: 'wrap',
          },
          left: {
            color: '#ffffff',
            fontSize: 15,
            lineHeight: 22,
            flexWrap: 'wrap',
          },
        }}
        containerStyle={{
          right: {
            marginBottom: 12,
            flex: 1,
            maxWidth: '100%',
          },
          left: {
            marginBottom: 12,
            flex: 1,
            maxWidth: '100%',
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
        textInputStyle={styles.textInput}
        composerHeight={56}
        minComposerHeight={56}
        maxComposerHeight={120}
        listViewProps={{
          style: styles.listView,
          contentContainerStyle: styles.listContentContainer,
        }}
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
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  listView: {
    flex: 1,
  },
  listContentContainer: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  textInput: {
    backgroundColor: '#1f2937',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    color: '#ffffff',
    fontSize: 15,
    lineHeight: 20,
    marginLeft: 12,
    marginRight: 8,
    marginTop: 8,
    marginBottom: 8,
    minHeight: 44,
  },
  sendButton: {
    marginRight: 12,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1f2937',
  },
});
