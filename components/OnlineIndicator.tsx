import { View, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';

export default function OnlineIndicator() {
  return <View style={styles.outer}><View style={styles.inner} /></View>;
}

const styles = StyleSheet.create({
  outer: { width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' },
  inner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.online, shadowColor: Colors.online, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 4 },
});