import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/src/theme/appTheme';

export type AppToastType = 'success' | 'info' | 'warning' | 'error';

type AppToastProps = {
  message?: string | null;
  title?: string | null;
  visible?: boolean;
  type?: AppToastType;
  position?: 'top' | 'bottom';
  onDismiss?: () => void;
  duration?: number;
};

const TOAST_META: Record<
  AppToastType,
  { icon: string; accent: string; darkAccent: string; background: string; darkBackground: string }
> = {
  success: {
    icon: '✓',
    accent: '#2E7D57',
    darkAccent: '#86EFAC',
    background: '#EAF7EF',
    darkBackground: '#123123',
  },
  info: {
    icon: 'i',
    accent: '#2563EB',
    darkAccent: '#7DD3FC',
    background: '#EAF2FF',
    darkBackground: '#102642',
  },
  warning: {
    icon: '!',
    accent: '#C76B2A',
    darkAccent: '#FDBA74',
    background: '#FFF3E5',
    darkBackground: '#382515',
  },
  error: {
    icon: '!',
    accent: '#BE123C',
    darkAccent: '#FDA4AF',
    background: '#FFF1F2',
    darkBackground: '#3B1720',
  },
};

const SWIPE_DISMISS_DISTANCE = 88;
const SWIPE_DISMISS_VELOCITY = 0.85;
const SWIPE_DISMISS_OFFSET = 420;

function nativeShadowColor(shadowColor: string) {
  return Platform.OS === 'web' ? null : { shadowColor };
}

function platformShadow(boxShadow: string, nativeShadow: Record<string, unknown>) {
  return Platform.OS === 'web' ? ({ boxShadow } as any) : nativeShadow;
}

export function AppToast({
  duration = 5000,
  message,
  onDismiss,
  position = 'top',
  title,
  type = 'info',
  visible,
}: AppToastProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const toastTranslateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-24)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;
  const [isDismissed, setIsDismissed] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const dismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasContent = Boolean(title || message);
  const isVisible = (visible ?? hasContent) && hasContent && !isDismissed;
  const displayTitle = title ?? message;
  const displayMessage = title ? message : null;
  const meta = TOAST_META[type];
  const iconText = type === 'success' ? String.fromCharCode(10003) : meta.icon;
  const accentColor =
    type === 'success'
      ? theme.success
      : type === 'warning'
        ? theme.warning
        : type === 'error'
          ? theme.danger
          : theme.primary;
  const backgroundColor =
    type === 'success'
      ? theme.successSoft
      : type === 'warning'
        ? theme.warningSoft
        : type === 'error'
          ? theme.dangerSoft
          : theme.primarySoft;
  const dragOpacity = toastTranslateX.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [0.65, 1, 0.65],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    setIsDismissed(false);
    toastTranslateX.setValue(0);
    translateY.setValue(-24);
    progressAnim.setValue(1);
  }, [message, progressAnim, title, toastTranslateX, translateY, type]);

  useEffect(() => {
    if (isVisible) {
      setShouldRender(true);
      progressAnim.stopAnimation();
      progressAnim.setValue(1);
    }

    Animated.parallel([
      Animated.timing(opacity, {
        duration: isVisible ? 300 : 220,
        easing: isVisible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
        toValue: isVisible ? 1 : 0,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        duration: isVisible ? 300 : 220,
        easing: isVisible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
        toValue: isVisible ? 0 : -24,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished && !isVisible) {
        setShouldRender(false);
      }
    });
  }, [isVisible, opacity, progressAnim, translateY]);

  function dismissToast() {
    if (dismissTimeoutRef.current) {
      clearTimeout(dismissTimeoutRef.current);
      dismissTimeoutRef.current = null;
    }

    progressAnim.stopAnimation();

    Animated.parallel([
      Animated.timing(opacity, {
        duration: 220,
        easing: Easing.in(Easing.cubic),
        toValue: 0,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        duration: 220,
        easing: Easing.in(Easing.cubic),
        toValue: -24,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsDismissed(true);
      setShouldRender(false);
      onDismiss?.();
    });
  }

  function resumeDismissTimer() {
    if (!isVisible || !duration || duration <= 0) {
      return;
    }

    progressAnim.stopAnimation((currentValue) => {
      const remainingDuration = Math.max(600, Math.round(duration * Number(currentValue)));

      Animated.timing(progressAnim, {
        duration: remainingDuration,
        easing: Easing.linear,
        toValue: 0,
        useNativeDriver: false,
      }).start();

      dismissTimeoutRef.current = setTimeout(dismissToast, remainingDuration);
    });
  }

  const panResponder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 8 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderGrant: () => {
        if (dismissTimeoutRef.current) {
          clearTimeout(dismissTimeoutRef.current);
          dismissTimeoutRef.current = null;
        }
        progressAnim.stopAnimation();
        toastTranslateX.stopAnimation();
      },
      onPanResponderMove: (_, gestureState) => {
        toastTranslateX.setValue(gestureState.dx);
      },
      onPanResponderRelease: (_, gestureState) => {
        const shouldDismiss =
          Math.abs(gestureState.dx) > SWIPE_DISMISS_DISTANCE ||
          Math.abs(gestureState.vx) > SWIPE_DISMISS_VELOCITY;

        if (shouldDismiss) {
          const direction = gestureState.dx === 0 ? (gestureState.vx >= 0 ? 1 : -1) : Math.sign(gestureState.dx);

          Animated.timing(toastTranslateX, {
            duration: 180,
            easing: Easing.out(Easing.cubic),
            toValue: direction * SWIPE_DISMISS_OFFSET,
            useNativeDriver: true,
          }).start(dismissToast);
          return;
        }

        Animated.spring(toastTranslateX, {
          damping: 16,
          stiffness: 180,
          toValue: 0,
          useNativeDriver: true,
        }).start(resumeDismissTimer);
      },
      onPanResponderTerminate: () => {
        Animated.spring(toastTranslateX, {
          damping: 16,
          stiffness: 180,
          toValue: 0,
          useNativeDriver: true,
        }).start(resumeDismissTimer);
      },
  });

  useEffect(() => {
    if (!isVisible || !duration || duration <= 0) {
      return undefined;
    }

    progressAnim.stopAnimation();
    progressAnim.setValue(1);
    Animated.timing(progressAnim, {
      duration,
      easing: Easing.linear,
      toValue: 0,
      useNativeDriver: false,
    }).start();

    dismissTimeoutRef.current = setTimeout(dismissToast, duration);

    return () => {
      if (dismissTimeoutRef.current) {
        clearTimeout(dismissTimeoutRef.current);
        dismissTimeoutRef.current = null;
      }
      progressAnim.stopAnimation();
    };
  }, [duration, isVisible, progressAnim]);

  if (!shouldRender || !displayTitle) {
    return null;
  }

  return (
    <View style={styles.modalRoot}>
      <Animated.View
        style={[
          styles.toastPositioner,
          {
            bottom: position === 'bottom' ? insets.bottom + 82 : undefined,
            left: 16,
            opacity,
            right: 16,
            top: position === 'top' ? insets.top + 12 : undefined,
            transform: [{ translateY }],
          },
        ]}>
        <Animated.View
          accessibilityHint="Swipe left or right to dismiss"
          {...panResponder.panHandlers}
          style={[
            styles.toast,
            {
              backgroundColor,
              opacity: dragOpacity,
              paddingTop: 12,
              transform: [{ translateX: toastTranslateX }],
            },
            nativeShadowColor(theme.shadow),
          ]}>
          <View style={[styles.iconBubble, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.72)' }]}>
            <Text style={[styles.iconText, { color: accentColor }]}>{iconText}</Text>
          </View>
          <View style={styles.textBlock}>
            <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
              {displayTitle}
            </Text>
            {displayMessage ? (
              <Text numberOfLines={2} style={[styles.message, { color: theme.mutedText }]}>
                {displayMessage}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityLabel="Dismiss notification"
            accessibilityRole="button"
            onPress={dismissToast}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
            <Text style={[styles.closeText, { color: theme.mutedText }]}>x</Text>
          </Pressable>
          {duration > 0 ? (
            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: accentColor,
                    width: progressAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    ...(Platform.OS === 'web' ? null : { elevation: 9999 }),
    pointerEvents: 'box-none',
  },
  toastPositioner: {
    position: 'absolute',
    zIndex: 9999,
    ...(Platform.OS === 'web' ? null : { elevation: 999 }),
    pointerEvents: 'box-none',
  },
  toast: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    overflow: 'hidden',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingBottom: 10,
    ...platformShadow('0px 8px 16px rgba(15, 23, 42, 0.14)', {
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
      elevation: 999,
    }),
    pointerEvents: 'auto',
  },
  progressTrack: {
    position: 'absolute',
    right: 16,
    bottom: 6,
    left: 16,
    height: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  iconBubble: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  iconText: {
    fontSize: 22,
    fontWeight: '900',
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '900',
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  closeButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  closeText: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  pressed: {
    opacity: 0.72,
  },
});
