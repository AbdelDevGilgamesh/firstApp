import { StyleSheet, Text, View } from 'react-native';
import { expo } from '../../app.json';

const [first, ...rest] = expo.name.split(' ');

export function AppWordmark({ size }: { size: number }) {
  return (
    <View accessible accessibilityLabel={expo.name} style={styles.mark}>
      <Text allowFontScaling={false} style={[styles.title, { fontSize: size }]}>{first}</Text>
      {rest.length > 0 && (
        <View style={styles.ribbon}>
          <View style={styles.rule} />
          <Text allowFontScaling={false} style={styles.subtitle}>{rest.join(' ')}</Text>
          <View style={styles.rule} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center' },
  title: { color: '#FFFAE9', fontWeight: '900', letterSpacing: -1.5,
    textShadowOffset: { width: 0, height: 4 }, textShadowColor: '#061F36', textShadowRadius: 1 },
  ribbon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { height: 2, width: 28, borderRadius: 2, backgroundColor: '#E9AD42' },
  subtitle: { color: '#FFDC76', fontSize: 19, fontWeight: '900', letterSpacing: 5, paddingStart: 5 },
});
