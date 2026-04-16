import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import OnlineIndicator from './OnlineIndicator';

type Props = { conversation: any; onPress: () => void };

export default function ConversationItem({ conversation, onPress }: Props) {
  const { otherUserName, otherUserColor, lastMessage, lastMessageTime, unreadCount, otherUserStatus } = conversation;

  const formatTime = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    else if (days === 1) return 'Yesterday';
    else if (days < 7) return date.toLocaleDateString([], { weekday: 'short' });
    else return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={[styles.avatar, { backgroundColor: otherUserColor }]}>
        <Text style={styles.avatarText}>{otherUserName.charAt(0).toUpperCase()}</Text>
        {otherUserStatus === 'online' && <View style={styles.onlineIndicator}><OnlineIndicator /></View>}
      </View>
      <View style={styles.content}>
        <View style={styles.topRow}><Text style={styles.name}>{otherUserName}</Text><Text style={styles.time}>{formatTime(lastMessageTime)}</Text></View>
        <View style={styles.bottomRow}>
          <Text style={[styles.lastMessage, unreadCount > 0 && styles.unreadMessage]} numberOfLines={1}>{lastMessage || 'Start a conversation...'}</Text>
          {unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount}</Text></View>}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', padding: 18, backgroundColor: Colors.surface, borderRadius: 24, marginBottom: 14, borderWidth: 1, borderColor: '#0D2A44', shadowColor: '#000', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.08, shadowRadius: 24, elevation: 4 },
  avatar: { width: 54, height: 54, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 16, position: 'relative' },
  avatarText: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  onlineIndicator: { position: 'absolute', bottom: 0, right: 0 },
  content: { flex: 1, justifyContent: 'center' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name: { color: Colors.text, fontSize: 16, fontWeight: '800' },
  time: { color: Colors.textSecondary, fontSize: 12 },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lastMessage: { color: Colors.textSecondary, fontSize: 14, flex: 1, marginRight: 10 },
  unreadMessage: { color: Colors.text, fontWeight: '600' },
  badge: { backgroundColor: Colors.primary, borderRadius: 12, minWidth: 24, height: 24, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  badgeText: { color: Colors.textDark, fontSize: 12, fontWeight: 'bold' },
});