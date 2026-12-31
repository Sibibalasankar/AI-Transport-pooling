import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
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
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';
import type { AiDraftAction, CargoCategory } from '../../../src/models';

type AssistantPath = '/(tabs)/find' | '/(tabs)/trips' | '/(tabs)/tracking' | '/(tabs)/contacts' | '/(tabs)/profile' | '/(tabs)/home';

interface AssistantAction {
  label: string;
  path: AssistantPath;
}

interface Message {
  id: number;
  serverId?: string;
  role: 'assistant' | 'user';
  text: string;
  action?: AssistantAction;
  draftAction?: AiDraftAction;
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
  const {
    data,
    activeUserId,
    aiChat,
    deleteAiConversation,
    createLoad,
    createBooking,
    showToast,
  } = useFieldfareData();
  const { lang } = useMobileLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [liveTalkOpen, setLiveTalkOpen] = useState(false);
  const [liveMicMuted, setLiveMicMuted] = useState(false);
  const [livePhase, setLivePhase] = useState<'listening' | 'thinking' | 'speaking'>('listening');
  const [liveSubtitle, setLiveSubtitle] = useState('');
  const [liveInput, setLiveInput] = useState('');
  const [question, setQuestion] = useState('');
  const [activeConvId, setActiveConvId] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [executedDraftIds, setExecutedDraftIds] = useState<string[]>([]);
  const [pendingUserMsg, setPendingUserMsg] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const dotAnim = useRef(new Animated.Value(0)).current;
  const orbPulse = useRef(new Animated.Value(1)).current;
  const orbRing = useRef(new Animated.Value(0)).current;
  const nextId = useRef(1);

  useEffect(() => {
    if (!liveTalkOpen) {
      orbPulse.setValue(1);
      orbRing.setValue(0);
      return;
    }
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbPulse, {
          toValue: 1.09,
          duration: livePhase === 'speaking' ? 600 : 1200,
          useNativeDriver: true,
        }),
        Animated.timing(orbPulse, {
          toValue: 1,
          duration: livePhase === 'speaking' ? 600 : 1200,
          useNativeDriver: true,
        }),
      ]),
    );
    const ringLoop = Animated.loop(
      Animated.timing(orbRing, {
        toValue: 1,
        duration: livePhase === 'speaking' ? 1100 : 1900,
        useNativeDriver: true,
      }),
    );
    pulseLoop.start();
    ringLoop.start();
    return () => {
      pulseLoop.stop();
      ringLoop.stop();
    };
  }, [liveTalkOpen, livePhase, orbPulse, orbRing]);

  useEffect(() => {
    if (!isThinking) {
      dotAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(dotAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [dotAnim, isThinking]);

  const conversations = useMemo(() => {
    const userChats = (data.aiChats ?? []).filter((c) => c.userId === activeUserId);
    const groups = new Map<
      string,
      { id: string; title: string; updatedAt: string; messages: Message[] }
    >();
    for (const msg of userChats) {
      let g = groups.get(msg.conversationId);
      if (!g) {
        g = {
          id: msg.conversationId,
          title: msg.role === 'user' ? msg.text : 'Conversation',
          updatedAt: msg.createdAt,
          messages: [],
        };
        groups.set(msg.conversationId, g);
      }
      if (msg.role === 'user' && g.title === 'Conversation') g.title = msg.text;
      g.updatedAt = msg.createdAt;
      const mobilePath = mapWebPathToMobile(msg.action?.path);
      g.messages.push({
        id: nextId.current++,
        serverId: msg.id,
        role: msg.role,
        text: msg.text,
        action:
          mobilePath && msg.action?.label
            ? { label: msg.action.label, path: mobilePath }
            : undefined,
        draftAction: msg.draftAction,
      });
    }
    return [...groups.values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }, [activeUserId, data.aiChats]);

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [activeConvId, conversations]);

  const messages: Message[] = useMemo(() => {
    const found = conversations.find((c) => c.id === activeConvId);
    if (found && found.messages.length > 0) return found.messages;
    return [
      {
        id: 0,
        role: 'assistant',
        text:
          lang === 'ta'
            ? 'வணக்கம்! போக்குவரத்து, சுமைகள் அல்லது கண்காணிப்பு குறித்து கேளுங்கள்.'
            : 'Hi! Ask me about finding transport, checking trips, or tracking a delivery.',
      },
    ];
  }, [activeConvId, conversations, lang]);

  function mapWebPathToMobile(path?: string): AssistantPath | undefined {
    if (!path) return undefined;
    if (path.startsWith('/tracking')) return '/(tabs)/tracking';
    if (path.startsWith('/find-transport') || path.startsWith('/provider')) return '/(tabs)/find';
    if (path.startsWith('/loads') || path.startsWith('/bookings')) return '/(tabs)/trips';
    if (path.startsWith('/contacts')) return '/(tabs)/contacts';
    if (path.startsWith('/profile')) return '/(tabs)/profile';
    return '/(tabs)/home';
  }

  useEffect(() => {
    if (isOpen && !showHistory && scrollRef.current) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [isOpen, showHistory, messages.length, pendingUserMsg, isThinking]);

  async function sendQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;
    const convId = activeConvId || `chat-${Date.now()}`;
    if (!activeConvId) setActiveConvId(convId);
    setPendingUserMsg(trimmed);
    setQuestion('');
    setIsThinking(true);

    try {
      const reply = await aiChat(trimmed, lang, convId);
      if (reply.conversationId) setActiveConvId(reply.conversationId);
    } catch {
      // Fallback handled silently
    } finally {
      setIsThinking(false);
      setPendingUserMsg(null);
    }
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
                  <Text style={styles.panelSubtitle}>AI assistant · EN / தமிழ்</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable
                    onPress={() => {
                      setShowHistory(false);
                      setLiveTalkOpen((v) => !v);
                      setLivePhase('listening');
                    }}
                    style={[
                      styles.closeButton,
                      liveTalkOpen && { backgroundColor: colors.white },
                    ]}
                  >
                    <Text
                      style={[
                        styles.closeText,
                        { fontSize: 12 },
                        liveTalkOpen && { color: colors.greenDark },
                      ]}
                    >
                      〰
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setLiveTalkOpen(false);
                      setShowHistory((v) => !v);
                    }}
                    style={styles.closeButton}
                  >
                    <Text style={[styles.closeText, { fontSize: 11 }]}>
                      {showHistory ? 'Chat' : `(${conversations.length})`}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setActiveConvId(`chat-${Date.now()}`);
                      setShowHistory(false);
                    }}
                    style={styles.closeButton}
                  >
                    <Text style={styles.closeText}>+</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Close assistant"
                    accessibilityRole="button"
                    onPress={() => setIsOpen(false)}
                    style={styles.closeButton}
                  >
                    <Text style={styles.closeText}>×</Text>
                  </Pressable>
                </View>
              </View>

              {liveTalkOpen ? (
                <View style={styles.liveContainer}>
                  <View style={styles.liveBadge}>
                    <Text style={styles.liveBadgeText}>
                      {lang === 'ta' ? 'தமிழ் நேரடி உரையாடல்' : 'Live Voice · EN / தமிழ்'}
                    </Text>
                  </View>

                  <View style={styles.orbStage}>
                    <Animated.View
                      style={[
                        styles.orbRing,
                        {
                          opacity: orbRing.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.65, 0],
                          }),
                          transform: [
                            {
                              scale: orbRing.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.95, 1.45],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                    <Animated.View
                      style={[
                        styles.orbCore,
                        livePhase === 'speaking' && styles.orbCoreSpeaking,
                        { transform: [{ scale: orbPulse }] },
                      ]}
                    >
                      <View style={styles.orbWaveRow}>
                        {[20, 34, 46, 36, 22].map((h, i) => (
                          <View
                            key={i}
                            style={[
                              styles.orbWaveBar,
                              { height: h },
                              livePhase === 'speaking' && { backgroundColor: '#ffffff' },
                            ]}
                          />
                        ))}
                      </View>
                    </Animated.View>
                  </View>

                  <Text style={styles.liveStatusText}>
                    {liveMicMuted
                      ? lang === 'ta'
                        ? 'மைக் ஒலியடக்கப்பட்டது'
                        : 'Mic muted'
                      : livePhase === 'thinking'
                        ? lang === 'ta'
                          ? 'பதில் தயாராகிறது…'
                          : 'Thinking…'
                        : livePhase === 'speaking'
                          ? lang === 'ta'
                            ? 'பேசுகிறது…'
                            : 'Speaking…'
                          : lang === 'ta'
                            ? 'கேட்கிறது… கேளுங்கள்'
                            : 'Listening…'}
                  </Text>

                  <View style={styles.liveBottomArea}>
                    {liveSubtitle ? (
                      <View style={styles.liveSubtitleCard}>
                        <Text style={styles.liveSubtitleText}>{liveSubtitle}</Text>
                      </View>
                    ) : null}

                    <View style={styles.livePromptRow}>
                      <TextInput
                        onChangeText={setLiveInput}
                        placeholder={
                          lang === 'ta'
                            ? 'தமிழ் / English-ல் கேளுங்கள்...'
                            : 'Ask in English or தமிழ்...'
                        }
                        placeholderTextColor={colors.muted}
                        returnKeyType="send"
                        style={styles.liveInput}
                        value={liveInput}
                        onSubmitEditing={async () => {
                          const q = liveInput.trim();
                          if (!q) return;
                          setLiveInput('');
                          setLivePhase('thinking');
                          try {
                            const convId = activeConvId || `chat-${Date.now()}`;
                            const reply = await aiChat(q, lang, convId);
                            if (reply.conversationId) setActiveConvId(reply.conversationId);
                            setLiveSubtitle(reply.text);
                            setLivePhase('speaking');
                            setTimeout(() => setLivePhase('listening'), 2600);
                          } catch {
                            setLivePhase('listening');
                          }
                        }}
                      />
                      <Pressable
                        onPress={() => setLiveMicMuted((m) => !m)}
                        style={[
                          styles.liveCircleBtn,
                          liveMicMuted && { backgroundColor: '#e5e7eb' },
                        ]}
                      >
                        <Text style={{ fontSize: 15 }}>
                          {liveMicMuted ? '🔇' : '🎙️'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setLiveTalkOpen(false)}
                        style={[styles.liveCircleBtn, { backgroundColor: '#fde8e4' }]}
                      >
                        <Text style={{ fontSize: 18, color: '#b42318', fontWeight: '700' }}>
                          ×
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : showHistory ? (
                <ScrollView
                  contentContainerStyle={styles.messages}
                  style={styles.messagesContainer}
                >
                  {conversations.map((c) => (
                    <View
                      key={c.id}
                      style={[
                        styles.message,
                        styles.assistantMessage,
                        { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          setActiveConvId(c.id);
                          setShowHistory(false);
                        }}
                        style={{ flex: 1 }}
                      >
                        <Text style={{ fontWeight: '700', color: colors.ink }}>{c.title}</Text>
                        <Text style={{ fontSize: 11, color: colors.muted }}>{c.messages.length} msgs</Text>
                      </Pressable>
                      <Pressable onPress={() => void deleteAiConversation(c.id)}>
                        <Text style={{ fontSize: 18, color: '#a94e3b', paddingHorizontal: 8 }}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              ) : (
              <ScrollView
                ref={scrollRef}
                contentContainerStyle={styles.messages}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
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
                      {message.draftAction ? (
                        <View
                          style={{
                            marginTop: 8,
                            padding: 10,
                            borderRadius: 10,
                            backgroundColor: '#f3f7f2',
                            borderWidth: 1,
                            borderColor: '#d6e4d4',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '600',
                              color: colors.ink,
                              marginBottom: 6,
                            }}
                          >
                            {message.draftAction.summary}
                          </Text>
                          <Pressable
                            disabled={executedDraftIds.includes(
                              message.serverId ?? String(message.id),
                            )}
                            onPress={async () => {
                              const draft = message.draftAction!;
                              const draftKey = message.serverId ?? String(message.id);
                              try {
                                if (draft.type === 'create_load') {
                                  const p = draft.payload;
                                  await createLoad({
                                    pickup: String(p.pickup ?? 'Thanjavur'),
                                    destination: String(p.destination ?? 'Chennai'),
                                    cargoLabel: String(p.cargoLabel ?? 'Fresh produce'),
                                    cargoCategory: (['vegetables', 'grains', 'fruit', 'mixed'].includes(
                                      String(p.cargoCategory),
                                    )
                                      ? String(p.cargoCategory)
                                      : 'vegetables') as CargoCategory,
                                    weightKg: Math.max(10, Number(p.weightKg ?? 100)),
                                    budget: Math.max(100, Number(p.budget ?? 1000)),
                                    requestedDate: String(
                                      p.requestedDate ??
                                        new Date(Date.now() + 86_400_000)
                                          .toISOString()
                                          .slice(0, 10),
                                    ),
                                  });
                                  showToast('Load posted from AI assistant.', 'success');
                                } else if (draft.type === 'create_booking') {
                                  const p = draft.payload;
                                  await createBooking(String(p.journeyId ?? ''), {
                                    weightKg: Math.max(10, Number(p.weightKg ?? 100)),
                                  });
                                  showToast('Booking created from AI assistant.', 'success');
                                }
                                setExecutedDraftIds((prev) => [...prev, draftKey]);
                              } catch (err) {
                                showToast(
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not complete AI action.',
                                  'error',
                                );
                              }
                            }}
                            style={styles.actionButton}
                          >
                            <Text style={styles.actionText}>
                              {executedDraftIds.includes(
                                message.serverId ?? String(message.id),
                              )
                                ? 'Confirmed ✓'
                                : message.draftAction.label}
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
                {pendingUserMsg ? (
                  <View style={[styles.message, styles.userMessage]}>
                    <Text style={[styles.messageText, styles.userMessageText]}>
                      {pendingUserMsg}
                    </Text>
                  </View>
                ) : null}
                {isThinking ? (
                  <View style={[styles.message, styles.assistantMessage]}>
                    <View style={{ flexDirection: 'row', gap: 5, paddingVertical: 4 }}>
                      {[0, 1, 2].map((i) => (
                        <Animated.View
                          key={i}
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 4,
                            backgroundColor: colors.green,
                            opacity: dotAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: i === 1 ? [0.9, 0.3] : [0.3, 0.95],
                            }),
                          }}
                        />
                      ))}
                    </View>
                  </View>
                ) : null}
                {messages.length === 1 && !pendingUserMsg ? (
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
              )}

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
  liveContainer: {
    flex: 1,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f6faf5',
  },
  liveBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#e6f2e5',
  },
  liveBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.greenDark,
  },
  orbStage: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: colors.green,
  },
  orbCore: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: '#cde7cb',
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbCoreSpeaking: {
    backgroundColor: colors.greenDark,
  },
  orbWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orbWaveBar: {
    width: 6,
    borderRadius: 3,
    backgroundColor: colors.greenDark,
  },
  liveStatusText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  liveBottomArea: {
    width: '100%',
    gap: 10,
  },
  liveSubtitleCard: {
    backgroundColor: 'rgba(23, 36, 26, 0.9)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  liveSubtitleText: {
    color: '#ffffff',
    fontSize: 13,
    lineHeight: 19,
  },
  livePromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveInput: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#d3ded1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    fontSize: 13,
    color: colors.ink,
  },
  liveCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#d3ded1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
