import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, RefreshControl, Modal, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { collection, query, where, onSnapshot, orderBy, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { requestNotificationPermissions } from '../config/notifications';
import { Colors } from '../constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import ConversationItem from '../components/ConversationItem';

type Conversation = {
  id: string;
  participants: string[];
  participantNames: string[];
  participantColors: string[];
  lastMessage?: string;
  lastMessageTime?: any;
  unreadCount: number;
  otherUserId: string;
  otherUserName: string;
  otherUserColor: string;
  otherUserStatus: string;
};

export default function ConversationsScreen() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newChatEmail, setNewChatEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    requestNotificationPermissions();
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);

    if (!user) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid),
      orderBy('lastMessageTime', 'desc')
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const convos: Conversation[] = [];
        snapshot.docs.forEach((doc) => {
          const data = doc.data();
          const otherUserIndex = data.participants.indexOf(user.uid) === 0 ? 1 : 0;
          convos.push({
            id: doc.id,
            ...data,
            otherUserId: data.participants[otherUserIndex],
            otherUserName: data.participantNames[otherUserIndex],
            otherUserColor: data.participantColors[otherUserIndex],
            otherUserStatus: data.participantStatus?.[otherUserIndex] || 'offline',
          } as Conversation);
        });
        setConversations(convos);
        setLoading(false);
      },
      (snapshotError) => {
        setError(snapshotError.message || 'Unable to load conversations.');
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [user]);

  const startNewChat = async () => {
    if (!newChatEmail.trim() || !user) return;
    
    try {
      // Find user by email
      const usersQuery = query(collection(db, 'users'), where('email', '==', newChatEmail.trim()));
      const userSnap = await getDocs(usersQuery);
      
      if (userSnap.empty) {
        Alert.alert('User not found', 'No user found with this email');
        return;
      }
      
      const otherUser = userSnap.docs[0].data();
      const otherUserId = userSnap.docs[0].id;
      
      // Check if conversation already exists
      const existingQuery = query(
        collection(db, 'conversations'),
        where('participants', 'array-contains', user.uid)
      );
      const existingSnap = await getDocs(existingQuery);
      const existing = existingSnap.docs.find(doc => {
        const data = doc.data();
        return data.participants.includes(otherUserId);
      });
      
      if (existing) {
        setModalVisible(false);
        setNewChatEmail('');
        router.push(`/chat/${existing.id}`);
        return;
      }
      
      // Create new conversation
      const newConvo = await addDoc(collection(db, 'conversations'), {
        participants: [user.uid, otherUserId],
        participantNames: [user.displayName || 'You', otherUser.displayName || 'User'],
        participantColors: ['#00D8FF', otherUser.avatarColor || '#4ECDC4'],
        participantStatus: ['online', otherUser.status || 'offline'],
        lastMessage: '',
        lastMessageTime: serverTimestamp(),
        unreadCount: { [user.uid]: 0, [otherUserId]: 0 },
      });
      
      setModalVisible(false);
      setNewChatEmail('');
      router.push(`/chat/${newConvo.id}`);
      
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const filteredConversations = conversations.filter((c) => 
    c.otherUserName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.appTitle}>ChatKol</Text>
            <Text style={styles.appSubtitle}>Premium messaging</Text>
          </View>
          <View style={styles.headerButtons}>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.iconButton}>
              <Ionicons name="add" size={22} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleLogout} style={styles.iconButton}>
              <Ionicons name="log-out-outline" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search chats"
            placeholderTextColor={Colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ConversationItem conversation={item} onPress={() => router.push(`/chat/${item.id}`)} />}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setTimeout(() => setRefreshing(false), 800); }} tintColor={Colors.primary} />}
          ListEmptyComponent={<View style={styles.emptyState}><Ionicons name="chatbubbles-outline" size={48} color={Colors.textSecondary} /><Text style={styles.emptyText}>No conversations yet</Text><Text style={styles.emptySubtext}>Tap + to start a chat</Text></View>}
        />
      )}

      {/* New Chat Modal */}
      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New Chat</Text>
            <Text style={styles.modalSubtitle}>Enter user's email</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="email@example.com"
              placeholderTextColor={Colors.textSecondary}
              value={newChatEmail}
              onChangeText={setNewChatEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.startButton]} onPress={startNewChat}>
                <Text style={styles.startButtonText}>Start Chat</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 18, backgroundColor: Colors.background, borderBottomWidth: 0, borderBottomColor: 'transparent' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  appTitle: { color: Colors.text, fontSize: 28, fontWeight: '800' },
  appSubtitle: { color: Colors.textSecondary, marginTop: 4 },
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: 40, height: 40, borderRadius: 14, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A182B', marginLeft: 8 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.searchBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  searchInput: { flex: 1, marginLeft: 10, color: Colors.text, fontSize: 16 },
  listContent: { padding: 20, paddingBottom: 120 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyText: { color: Colors.textSecondary, marginTop: 16, fontSize: 16 },
  emptySubtext: { color: Colors.textSecondary, marginTop: 8, fontSize: 14, opacity: 0.7 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  errorText: { color: Colors.text, fontSize: 16, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: Colors.surface, borderRadius: 16, padding: 24, width: '100%', maxWidth: 400 },
  modalTitle: { color: Colors.text, fontSize: 24, fontWeight: 'bold', marginBottom: 8 },
  modalSubtitle: { color: Colors.textSecondary, marginBottom: 20 },
  modalInput: { backgroundColor: Colors.inputBg, borderRadius: 12, padding: 16, color: Colors.text, fontSize: 16, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between' },
  modalButton: { flex: 1, padding: 16, borderRadius: 12, alignItems: 'center', marginHorizontal: 4 },
  cancelButton: { backgroundColor: Colors.inputBg },
  cancelButtonText: { color: Colors.text, fontWeight: '600' },
  startButton: { backgroundColor: Colors.primary },
  startButtonText: { color: Colors.textDark, fontWeight: 'bold' },
});