import { AppText as Text } from "@/components/AppText";
import GoogleSignInButton from "@/components/social-auth-buttons/google-sign-in-button";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SignIn() {
  // const [showToast, setShowToast] = useState(false);

  // Stable animation values (lazy initialized once on mount)
  // const [toastOpacity] = useState(() => new Animated.Value(0));
  // const [toastTranslateY] = useState(() => new Animated.Value(20));
  // const [buttonScale] = useState(() => new Animated.Value(1));

  // Pulse animation for button when processing
  // const startPulse = () => {
  //   Animated.loop(
  //     Animated.sequence([
  //       Animated.timing(buttonScale, {
  //         toValue: 0.96,
  //         duration: 400,
  //         useNativeDriver: true,
  //       }),
  //       Animated.timing(buttonScale, {
  //         toValue: 1.0,
  //         duration: 400,
  //         useNativeDriver: true,
  //       }),
  //     ]),
  //   ).start();
  // };

  // const stopPulse = () => {
  //   buttonScale.setValue(1);
  // };

  // const handleGetStarted = () => {
  //   if (showToast) return;

  //   setShowToast(true);
  //   startPulse();

  //   // Animate Toast In
  //   Animated.parallel([
  //     Animated.timing(toastOpacity, {
  //       toValue: 1,
  //       duration: 400,
  //       useNativeDriver: true,
  //     }),
  //     Animated.timing(toastTranslateY, {
  //       toValue: 0,
  //       duration: 400,
  //       useNativeDriver: true,
  //     }),
  //   ]).start();

  //   // Wait and navigate
  //   setTimeout(() => {
  //     // Animate Toast Out
  //     Animated.parallel([
  //       Animated.timing(toastOpacity, {
  //         toValue: 0,
  //         duration: 300,
  //         useNativeDriver: true,
  //       }),
  //       Animated.timing(toastTranslateY, {
  //         toValue: 20,
  //         duration: 300,
  //         useNativeDriver: true,
  //       }),
  //     ]).start(() => {
  //       setShowToast(false);
  //       stopPulse();
  //       // Navigation handled automatically by Stack.Protected in _layout.tsx
  //       // when auth state changes after Google OAuth
  //     });
  //   }, 1800);
  // };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        contentContainerClassName="flex-grow justify-center items-center py-10"
        showsVerticalScrollIndicator={false}
        className="relative z-10 w-full"
      >
        <View className="w-full max-w-[420px] px-6 items-center">
          {/* App Logo & Identity */}
          <View className="mb-8 items-center">
            <View className="w-16 h-16 rounded-2xl bg-secondary-container/20 border border-secondary/20 items-center justify-center mb-3">
              <MaterialCommunityIcons
                name="source-branch"
                size={32}
                color="#44e2cd"
              />
            </View>
            <Text className="text-2xl font-bold tracking-tight text-on-surface font-inter">
              Accountable
            </Text>
          </View>

          {/* Glassmorphic Welcome Card */}
          <View className="w-full rounded-[32px] overflow-hidden border border-white/10 shadow-2xl shadow-black/50">
            <BlurView
              tint="dark"
              intensity={90}
              className="p-8 items-center text-center"
            >
              <Text className="text-on-surface font-semibold text-center mb-4 font-inter text-[32px] leading-[40px] tracking-[-0.64px]">
                Master Your Focus.
              </Text>

              <Text className="text-base text-on-surface-variant/80 text-center mb-8 font-inter leading-6 max-w-[280px]">
                The high-performance workspace for your habits and goals.
              </Text>

              {/* CTA Primary Button*/}
              {/* <Animated.View
                style={{ width: "100%", transform: [{ scale: buttonScale }] }}
              >
                <Pressable
                  onPress={handleGetStarted}
                  onPressIn={() => setIsPressed(true)}
                  onPressOut={() => setIsPressed(false)}
                  className={`w-full h-14 bg-secondary rounded-xl flex-row items-center justify-center gap-2 transition-all shadow shadow-secondary ${
                    isPressed ? "opacity-90" : "opacity-100"
                  }`}
                >
                  <Text className="text-on-secondary-fixed text-lg font-semibold font-inter">
                    Get Started
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color="#00201c" />
                </Pressable>
              </Animated.View> */}

              {/* Divider */}
              <View className="w-full flex-row items-center mt-8 mb-4">
                <View className="flex-1 h-[1px] bg-white/10" />
                <Text className="mx-4 text-xs text-on-surface-variant/50 font-geist">
                  or
                </Text>
                <View className="flex-1 h-[1px] bg-white/10" />
              </View>

              {/* Google Sign In */}
              <GoogleSignInButton />
            </BlurView>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Notification */}
      {/* {showToast && (
        <Animated.View
          className="absolute bottom-8 self-center rounded-full overflow-hidden border border-white/10"
          style={{
            opacity: toastOpacity,
            transform: [{ translateY: toastTranslateY }],
          }}
        >
          <BlurView
            tint="dark"
            intensity={100}
            className="px-6 py-3 items-center"
          >
            <Text className="text-xs font-semibold text-secondary font-geist">
              Entering Deep Focus Mode...
            </Text>
          </BlurView>
        </Animated.View>
      )} */}
    </SafeAreaView>
  );
}
