import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import { Ionicons } from '@expo/vector-icons';

type Props = { message: any; isMe: boolean; otherUserColor: string; };

export default function MessageBubble({ message, isMe, otherUserColor }: Props) {
  const formatTime = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View style={[styles.container, isMe ? styles.containerMe : styles.containerThem]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem, !isMe && { backgroundColor: otherUserColor ? otherUserColor + '20' : Colors.bubbleThem }]}>
        <Text style={[styles.text, isMe ? styles.textMe : styles.textThem]}>{message.text}</Text>
        <View style={styles.footer}>
          <Text style={[styles.time, isMe ? styles.timeMe : styles.timeThem]}>{formatTime(message.createdAt)}</Text>
          {isMe && <Ionicons name={message.status === 'read' ? 'checkmark-done' : 'checkmark'} size={14} color={message.status === 'read' ? Colors.text : 'rgba(255,255,255,0.7)'} style={styles.checkIcon} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginVertical: 6, flexDirection: 'row', paddingHorizontal: 12 },
  containerMe: { justifyContent: 'flex-end' },
  containerThem: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', padding: 16, borderRadius: 28 },
  bubbleMe: { backgroundColor: Colors.primary, borderBottomRightRadius: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 3 },
  bubbleThem: { backgroundColor: Colors.surface, borderBottomLeftRadius: 8, borderWidth: 1, borderColor: '#0D2A44' },
  text: { fontSize: 16, lineHeight: 22 },
  textMe: { color: Colors.textDark },
  textThem: { color: Colors.text },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 8 },
  time: { fontSize: 11, opacity: 0.88 },
  timeMe: { color: Colors.textDark },
  timeThem: { color: Colors.textSecondary },
  checkIcon: { marginLeft: 8 },
});