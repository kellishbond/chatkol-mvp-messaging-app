import { useEffect, useState, useRef } from 'react';
import { AppState, AppStateStatus, View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, SafeAreaView, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../context/AuthContext';
import { requestNotificationPermissions, sendLocalNotification } from '../../config/notifications';
import { Colors } from '../../constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import MessageBubble from '../../components/MessageBubble';

type Message = { id: string; text: string; senderId: string; createdAt: any; status: 'sent' | 'delivered' | 'read'; };

export default function ChatScreen() {
  const { id } = useLocalSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [otherUser, setOtherUser] = useState<any>(null);
  const [conversation, setConversation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const [conversationExists, setConversationExists] = useState(true);
  const { user } = useAuth();
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);
  const lastMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    requestNotificationPermissions();
    const subscription = AppState.addEventListener('change', (status) => setAppState(status));

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);

    const loadConversation = async () => {
      try {
        const convoDoc = await getDoc(doc(db, 'conversations', id as string));
        if (convoDoc.exists()) {
          const data = convoDoc.data();
          setConversation(data);
          const otherUserId = data.participants.find((p: string) => p !== user?.uid);
          const otherUserDoc = await getDoc(doc(db, 'users', otherUserId));
          if (otherUserDoc.exists()) setOtherUser(otherUserDoc.data());
          setConversationExists(true);
        } else {
          setConversationExists(false);
        }
      } catch (loadError: any) {
        setError(loadError.message || 'Unable to load chat.');
      }
    };
    loadConversation();

    const q = query(collection(db, 'conversations', id as string, 'messages'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs: Message[] = [];
        snapshot.docs.forEach((doc) => msgs.push({ id: doc.id, ...doc.data() } as Message));
        setMessages(msgs);
        setLoading(false);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

        const latestMessage = msgs[msgs.length - 1];
        if (latestMessage && latestMessage.id !== lastMessageIdRef.current) {
          if (latestMessage.senderId !== user?.uid && appState !== 'active') {
            sendLocalNotification(`New message from ${otherUser?.displayName || 'a contact'}`, latestMessage.text || 'Tap to view.');
          }
          lastMessageIdRef.current = latestMessage.id;
        }
      },
      (snapshotError) => {
        setError(snapshotError.message || 'Unable to load messages.');
        setLoading(false);
      }
    );

    const markAsRead = async () => {
      if (user?.uid) {
        await updateDoc(doc(db, 'conversations', id as string), { [`unreadCount.${user.uid}`]: 0 });
      }
    };
    markAsRead();

    return unsubscribe;
  }, [id, user, appState, otherUser?.displayName]);

  const sendMessage = async () => {
    if (!inputText.trim() || !user) return;
    const text = inputText.trim();
    setInputText('');
    setSending(true);
    try {
      const otherUserId = conversation?.participants?.find((pid: string) => pid !== user.uid);
      await addDoc(collection(db, 'conversations', id as string, 'messages'), { text, senderId: user.uid, createdAt: serverTimestamp(), status: 'sent' });
      await updateDoc(doc(db, 'conversations', id as string), {
        lastMessage: text,
        lastMessageTime: serverTimestamp(),
        [`unreadCount.${otherUserId}`]: (conversation?.unreadCount?.[otherUserId] || 0) + 1,
      });
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!conversationExists) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyStateContainer}>
          <Text style={styles.emptyStateTitle}>Conversation not found</Text>
          <Text style={styles.emptyStateText}>This chat may have been deleted or does not exist.</Text>
          <TouchableOpacity style={styles.emptyStateButton} onPress={() => router.replace('/conversations')}>
            <Text style={styles.emptyStateButtonText}>Back to inbox</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}><Ionicons name="chevron-back" size={28} color={Colors.text} /></TouchableOpacity>
        <View style={styles.headerProfile}>
          <View style={[styles.avatar, { backgroundColor: otherUser?.avatarColor || Colors.primary }]}>
            <Text style={styles.avatarText}>{otherUser?.displayName?.charAt(0).toUpperCase() || 'C'}</Text>
          </View>
          <View style={styles.headerCenter}>
            <Text style={styles.headerName}>{otherUser?.displayName || 'Chat'}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, otherUser?.status === 'online' ? styles.statusOnline : styles.statusOffline]} />
              <Text style={styles.headerStatus}>{otherUser?.status === 'online' ? 'Online' : 'Offline'}</Text>
            </View>
          </View>
        </View>
        <View style={styles.placeholder} />
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <MessageBubble message={item} isMe={item.senderId === user?.uid} otherUserColor={otherUser?.avatarColor} />}
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor={Colors.textSecondary}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={1000}
            editable={!sending}
          />
          <TouchableOpacity style={[styles.sendButton, (!inputText.trim() || sending) && styles.sendButtonDisabled]} onPress={sendMessage} disabled={!inputText.trim() || sending}>
            {sending ? <ActivityIndicator size="small" color={Colors.textDark} /> : <Ionicons name="send" size={20} color={inputText.trim() ? Colors.textDark : Colors.textSecondary} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 16, borderBottomWidth: 0.5, borderBottomColor: Colors.border, backgroundColor: Colors.surface },
  backButton: { padding: 8 },
  headerProfile: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: 6 },
  avatar: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: Colors.textDark, fontSize: 18, fontWeight: '800' },
  headerCenter: { flex: 1, justifyContent: 'center' },
  headerName: { color: Colors.text, fontSize: 17, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6, backgroundColor: Colors.offline },
  statusOnline: { backgroundColor: Colors.online },
  statusOffline: { backgroundColor: Colors.offline },
  headerStatus: { color: Colors.textSecondary, fontSize: 13 },
  placeholder: { width: 44 },
  messagesList: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },
  emptyStateContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  emptyStateTitle: { color: Colors.text, fontSize: 22, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
  emptyStateText: { color: Colors.textSecondary, fontSize: 15, textAlign: 'center', marginBottom: 24 },
  emptyStateButton: { backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28 },
  emptyStateButtonText: { color: Colors.textDark, fontWeight: '700' },
  inputContainer: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, backgroundColor: Colors.background, borderTopWidth: 0.5, borderTopColor: Colors.border },
  input: { flex: 1, backgroundColor: Colors.inputBg, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, paddingRight: 44, color: Colors.text, fontSize: 16, maxHeight: 120, borderWidth: 1, borderColor: Colors.surface },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', marginLeft: 8, marginBottom: 4, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 2 },
  sendButtonDisabled: { backgroundColor: Colors.surface },
});