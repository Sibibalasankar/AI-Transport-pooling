import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FieldfareBrand from '@/src/components/FieldfareBrand';
import { useFieldfareData } from '@/src/data/FieldfareDataContext';
import { useMobileLanguage } from '@/src/i18n/LanguageContext';
import { colors } from '@/src/theme';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function ContactsScreen() {
  const { user: paramUser } = useLocalSearchParams<{ user?: string }>();
  const { data, activeUserId, sendMessage, showToast } = useFieldfareData();
  const { t } = useMobileLanguage();
  const [search, setSearch] = useState('');
  const [activeContactId, setActiveContactId] = useState<string | null>(
    paramUser ?? null,
  );
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (paramUser) {
      setActiveContactId(paramUser);
    }
  }, [paramUser]);

  const otherUsers = data.users.filter((u) => u.id !== activeUserId);
  const filtered = otherUsers.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q) ||
      u.homeRegion.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const selectedUser = activeContactId
    ? otherUsers.find((u) => u.id === activeContactId) ?? null
    : null;

  const thread = selectedUser
    ? (data.messages ?? []).filter(
        (m) =>
          (m.senderId === activeUserId && m.recipientId === selectedUser.id) ||
          (m.senderId === selectedUser.id && m.recipientId === activeUserId),
      )
    : [];

  useEffect(() => {
    if (selectedUser && scrollRef.current) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [selectedUser?.id, thread.length]);

  async function handleSend() {
    if (!selectedUser || !draft.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage(selectedUser.id, draft.trim());
      setDraft('');
    } catch (reason) {
      showToast(
        reason instanceof Error ? reason.message : 'Could not send message.',
        'error',
      );
    } finally {
      setSending(false);
    }
  }

  // Dedicated WhatsApp-style Chat Screen when a contact is selected
  if (selectedUser) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.chatScreen}
        >
          <View style={styles.chatHeader}>
            <Pressable
              accessibilityLabel="Back to contacts"
              onPress={() => setActiveContactId(null)}
              style={styles.backBtn}
            >
              <Text style={styles.backIcon}>←</Text>
            </Pressable>
            <View style={styles.chatAvatar}>
              <Text style={styles.chatAvatarText}>
                {getInitials(selectedUser.name)}
              </Text>
            </View>
            <View style={styles.chatHeaderInfo}>
              <Text style={styles.chatHeaderName}>{selectedUser.name}</Text>
              <Text style={styles.chatHeaderSub}>
                {selectedUser.role} · {selectedUser.phone}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                void Linking.openURL(
                  `tel:${selectedUser.phone.replace(/[^\d+]/g, '')}`,
                )
              }
              style={styles.callHeaderBtn}
            >
              <Text style={styles.callHeaderText}>📞 {t('action.call')}</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.chatBody}
            keyboardShouldPersistTaps="handled"
          >
            {thread.length === 0 ? (
              <View style={styles.emptyChatWrap}>
                <Text style={styles.emptyChat}>
                  Say hello to {selectedUser.name}
                </Text>
              </View>
            ) : (
              thread.map((m) => {
                const mine = m.senderId === activeUserId;
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleTheirs,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        mine && styles.bubbleTextMine,
                      ]}
                    >
                      {m.text}
                    </Text>
                    <Text
                      style={[
                        styles.bubbleTime,
                        mine && styles.bubbleTimeMine,
                      ]}
                    >
                      {new Date(m.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.composerBar}>
            <TextInput
              onChangeText={setDraft}
              placeholder={`${t('action.message')} ${selectedUser.name}...`}
              placeholderTextColor={colors.muted}
              style={styles.composerInput}
              value={draft}
            />
            <Pressable
              disabled={sending || !draft.trim()}
              onPress={() => void handleSend()}
              style={[
                styles.sendBtn,
                (!draft.trim() || sending) && styles.sendBtnDisabled,
              ]}
            >
              <Text style={styles.sendText}>
                {sending ? '…' : t('action.send')}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Contacts List View
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FieldfareBrand />
        <Text style={styles.title}>{t('contacts.title')}</Text>
        <Text style={styles.subtitle}>{t('contacts.intro')}</Text>

        <TextInput
          onChangeText={setSearch}
          placeholder={t('contacts.search')}
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          value={search}
        />

        <View style={styles.list}>
          {filtered.map((user) => {
            const userMsgs = (data.messages ?? []).filter(
              (m) =>
                (m.senderId === activeUserId && m.recipientId === user.id) ||
                (m.senderId === user.id && m.recipientId === activeUserId),
            );
            const lastMsg = userMsgs[userMsgs.length - 1];
            return (
              <Pressable
                key={user.id}
                onPress={() => setActiveContactId(user.id)}
                style={styles.contactRow}
              >
                <View style={styles.contactAvatar}>
                  <Text style={styles.contactAvatarText}>
                    {getInitials(user.name)}
                  </Text>
                </View>
                <View style={styles.contactBody}>
                  <View style={styles.contactTop}>
                    <Text style={styles.name}>{user.name}</Text>
                    <Text style={styles.roleBadge}>
                      {user.role === 'driver'
                        ? t('login.driver')
                        : t('login.farmer')}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={styles.preview}>
                    {lastMsg
                      ? lastMsg.text
                      : `${user.phone} · ${user.homeRegion}`}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel={`Call ${user.name}`}
                  onPress={(e) => {
                    e.stopPropagation();
                    void Linking.openURL(
                      `tel:${user.phone.replace(/[^\d+]/g, '')}`,
                    );
                  }}
                  style={styles.rowCallBtn}
                >
                  <Text style={styles.rowCallIcon}>📞</Text>
                </Pressable>
              </Pressable>
            );
          })}
          {filtered.length === 0 ? (
            <Text style={styles.emptyChat}>No matching users found.</Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 90, gap: 12 },
  title: { marginTop: 10, fontSize: 26, fontWeight: '800', color: colors.ink },
  subtitle: { fontSize: 13, color: colors.muted },
  searchInput: {
    height: 44,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    color: colors.ink,
  },
  list: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2ec',
  },
  contactAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactAvatarText: {
    color: colors.green,
    fontSize: 15,
    fontWeight: '800',
  },
  contactBody: { flex: 1, gap: 3 },
  contactTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontWeight: '800', color: colors.ink },
  roleBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.pale,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  preview: { fontSize: 12, color: colors.muted },
  rowCallBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCallIcon: { fontSize: 16 },
  chatScreen: { flex: 1, backgroundColor: '#f3f6ef' },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { fontSize: 20, fontWeight: '700', color: colors.ink },
  chatAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatAvatarText: { color: colors.white, fontSize: 13, fontWeight: '800' },
  chatHeaderInfo: { flex: 1 },
  chatHeaderName: { fontSize: 15, fontWeight: '800', color: colors.ink },
  chatHeaderSub: { fontSize: 11, color: colors.muted },
  callHeaderBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: '#cde0cf',
  },
  callHeaderText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  chatBody: { flexGrow: 1, padding: 14, gap: 8 },
  emptyChatWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyChat: { color: colors.muted, fontSize: 13, textAlign: 'center', padding: 16 },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
    gap: 4,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.green,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 14, color: colors.ink, lineHeight: 19 },
  bubbleTextMine: { color: colors.white },
  bubbleTime: { fontSize: 10, color: colors.muted, alignSelf: 'flex-end' },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.78)' },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  composerInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 14,
    backgroundColor: '#f7f8f2',
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 22,
    color: colors.ink,
  },
  sendBtn: {
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendText: { color: colors.white, fontWeight: '700', fontSize: 13 },
});
