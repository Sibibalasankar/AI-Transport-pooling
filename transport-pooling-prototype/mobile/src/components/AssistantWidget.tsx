import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FieldfareMark } from '@/src/components/FieldfareBrand';
import { colors } from '@/src/theme';

type AssistantPath = '/(tabs)/find' | '/(tabs)/trips' | '/(tabs)/tracking';

interface AssistantAction {
  label: string;
  path: AssistantPath;
}

interface Message {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  action?: AssistantAction;
}

function getReply(question: string): Omit<Message, 'id' | 'role'> {
  const query = question.toLowerCase();

  if (/track|where is|location|eta|arriv/.test(query)) {
    return {
      text: 'The sample banana trip is near Villupuram, with an estimated 1 hr 45 min to Chennai. This is not live GPS.',
      action: { label: 'Open tracking', path: '/(tabs)/tracking' },
    };
  }

  if (/booking|reservation|trip status/.test(query)) {
    return {
      text: 'Your sample trips include one accepted booking and one trip marked in transit.',
      action: { label: 'View trips', path: '/(tabs)/trips' },
    };
  }

  if (/book|reserve|ride|route|transport|vehicle|available/.test(query)) {
    return {
      text: 'There are three sample journeys to explore. Requests are only examples and are not sent to providers.',
      action: { label: 'Find transport', path: '/(tabs)/find' },
    };
  }

  return {
    text: 'I can help you find sample transport, check a booking, or open trip tracking. Ask me about a route, your trips, or your delivery.',
  };
}

const quickQuestions = ['Find transport', 'Check my bookings', 'Track my trip'];

export default function AssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Hi! Ask me about finding transport, checking trips, or tracking a sample delivery.',
    },
  ]);
  const nextId = useRef(1);

  function sendQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const reply = getReply(trimmed);
    const userId = nextId.current++;
    const assistantId = nextId.current++;
    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', text: trimmed },
      { id: assistantId, role: 'assistant', ...reply },
    ]);
    setQuestion('');
  }

  return (
    <>
      <View pointerEvents="box-none" style={styles.launcherPosition}>
        <Pressable
          accessibilityLabel="Ask Fieldfare assistant"
          accessibilityRole="button"
          onPress={() => setIsOpen(true)}
          style={({ pressed }) => [styles.launcher, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[colors.greenLight, colors.greenDark]}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.launcherFill}
          >
            <Text style={styles.launcherSparkle}>✦</Text>
            <Text style={styles.launcherText}>Ask Fieldfare</Text>
          </LinearGradient>
        </Pressable>
      </View>

      <Modal
        animationType="slide"
        onRequestClose={() => setIsOpen(false)}
        transparent
        visible={isOpen}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close assistant"
            onPress={() => setIsOpen(false)}
            style={styles.backdrop}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
            style={styles.sheetPosition}
          >
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <FieldfareMark size={39} />
                <View style={styles.headerCopy}>
                  <Text style={styles.panelTitle}>Fieldfare assistant</Text>
                  <Text style={styles.panelSubtitle}>App help · sample information</Text>
                </View>
                <Pressable
                  accessibilityLabel="Close assistant"
                  accessibilityRole="button"
                  onPress={() => setIsOpen(false)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.messages}
                keyboardShouldPersistTaps="handled"
                style={styles.messagesContainer}
              >
                {messages.map((message) => {
                  const action = message.action;
                  return (
                    <View
                      key={message.id}
                      style={[
                        styles.message,
                        message.role === 'user' ? styles.userMessage : styles.assistantMessage,
                      ]}
                    >
                      <Text
                        style={[
                          styles.messageText,
                          message.role === 'user' && styles.userMessageText,
                        ]}
                      >
                        {message.text}
                      </Text>
                      {action ? (
                        <Pressable
                          onPress={() => {
                            setIsOpen(false);
                            router.push(action.path);
                          }}
                          style={styles.actionButton}
                        >
                          <Text style={styles.actionText}>{action.label} →</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
                {messages.length === 1 ? (
                  <View style={styles.quickQuestions}>
                    {quickQuestions.map((item) => (
                      <Pressable
                        key={item}
                        onPress={() => sendQuestion(item)}
                        style={styles.quickQuestion}
                      >
                        <Text style={styles.quickQuestionText}>{item}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </ScrollView>

              <View style={styles.inputRow}>
                <TextInput
                  accessibilityLabel="Ask about transport, trips, or tracking"
                  onChangeText={setQuestion}
                  onSubmitEditing={() => sendQuestion(question)}
                  placeholder="Ask about your transport..."
                  placeholderTextColor={colors.muted}
                  returnKeyType="send"
                  style={styles.input}
                  value={question}
                />
                <Pressable
                  accessibilityLabel="Send message"
                  accessibilityRole="button"
                  disabled={!question.trim()}
                  onPress={() => sendQuestion(question)}
                  style={({ pressed }) => [
                    styles.sendButton,
                    !question.trim() && styles.sendDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.sendText}>↑</Text>
                </Pressable>
              </View>
              <Text style={styles.disclaimer}>
                Answers use sample data; no real bookings or live GPS.
              </Text>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  launcherPosition: {
    position: 'absolute',
    right: 16,
    bottom: 80,
  },
  launcher: {
    minHeight: 48,
    overflow: 'hidden',
    borderRadius: 24,
    elevation: 5,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.19,
    shadowRadius: 9,
  },
  launcherFill: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  pressed: {
    opacity: 0.8,
  },
  launcherSparkle: {
    color: colors.white,
    fontSize: 17,
  },
  launcherText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(24, 37, 29, 0.28)',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetPosition: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  panel: {
    height: '78%',
    maxHeight: 650,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingBottom: 14,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  headerCopy: {
    flex: 1,
  },
  panelTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  panelSubtitle: {
    marginTop: 3,
    color: colors.muted,
    fontSize: 10,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: colors.muted,
    fontSize: 27,
  },
  messages: {
    flexGrow: 1,
    gap: 10,
    paddingVertical: 16,
  },
  messagesContainer: {
    flex: 1,
  },
  message: {
    maxWidth: '88%',
    padding: 12,
    borderRadius: 15,
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderBottomLeftRadius: 5,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: colors.green,
    borderBottomRightRadius: 5,
  },
  messageText: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 19,
  },
  userMessageText: {
    color: colors.white,
  },
  actionButton: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 6,
  },
  actionText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: '800',
  },
  quickQuestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  quickQuestion: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
  },
  quickQuestionText: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '700',
  },
  inputRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 13,
    paddingRight: 5,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderRadius: 15,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 46,
    color: colors.ink,
    fontSize: 13,
  },
  sendButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green,
    borderRadius: 12,
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendText: {
    color: colors.white,
    fontSize: 21,
    fontWeight: '700',
  },
  disclaimer: {
    marginTop: 9,
    color: colors.muted,
    fontSize: 9,
    textAlign: 'center',
  },
});
