import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../src/stores/store";
import { T } from "../src/constants/theme";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const setImageUri = useStore((s) => s.setImageUri);
  const setItems = useStore((s) => s.setItems);
  const reset = useStore((s) => s.reset);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  // Entrance animation
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const processImage = async (uri: string) => {
    setLoading(true);
    setStatus("Uploading receipt...");
    try {
      const formData = new FormData();
      formData.append("image", {
        uri,
        name: "receipt.jpg",
        type: "image/jpeg",
      } as any);

      setStatus("Analyzing receipt...");
      const resp = await fetch(`${API_URL}/api/scan`, {
        method: "POST",
        body: formData,
      });

      if (!resp.ok) {
        const err = await resp.text();
        throw new Error(`Server error: ${err}`);
      }

      const data = await resp.json();
      setImageUri(uri);
      setItems(data.items, data.taxRate, data.totalCents, data.tipCents ?? null, data.rawText);

      if (data.items.length === 0) {
        Alert.alert(
          "No Items Found",
          "Could not detect any items on this receipt. Try a clearer photo."
        );
        setLoading(false);
        setStatus("");
        return;
      }

      setLoading(false);
      setStatus("");
      router.push("/people");
    } catch (err) {
      setLoading(false);
      setStatus("");
      const msg = err instanceof Error ? err.message : "Failed to process";
      Alert.alert("Error", msg);
    }
  };

  const pickFromGallery = async () => {
    reset();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      processImage(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    reset();
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permission Needed",
        "Camera access is required to take photos."
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      processImage(result.assets[0].uri);
    }
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Animated.View
        style={[
          styles.content,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* Icon */}
        <View style={styles.iconOuter}>
          <LinearGradient
            colors={T.gradient as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconGradient}
          >
            <Ionicons name="scan-outline" size={42} color="#FFF" />
          </LinearGradient>
        </View>

        {/* Title */}
        <Text style={styles.title}>Receipt Scanner</Text>
        <Text style={styles.subtitle}>
          Scan, split, and settle{"\n"}in seconds
        </Text>
      </Animated.View>

      {/* Actions */}
      {loading ? (
        <View style={styles.loadingArea}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={T.primary} />
            <Text style={styles.loadingText}>{status}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.buttons}>
          <TouchableOpacity onPress={takePhoto} activeOpacity={0.85}>
            <LinearGradient
              colors={T.gradient as unknown as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              <Ionicons
                name="camera-outline"
                size={22}
                color="#FFF"
                style={{ marginRight: 10 }}
              />
              <Text style={styles.primaryBtnText}>Scan Receipt</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={pickFromGallery}
            activeOpacity={0.7}
          >
            <Ionicons
              name="images-outline"
              size={20}
              color={T.textSecondary}
              style={{ marginRight: 10 }}
            />
            <Text style={styles.secondaryBtnText}>Choose from Gallery</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: T.bg,
    paddingHorizontal: 24,
    justifyContent: "space-between",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  iconOuter: {
    marginBottom: 32,
    shadowColor: T.primaryBold,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  iconGradient: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 34,
    fontWeight: "800",
    color: T.text,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 17,
    color: T.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },
  buttons: {
    gap: 14,
    paddingBottom: 12,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: T.r.pill,
  },
  primaryBtnText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: T.r.pill,
    borderWidth: 1.5,
    borderColor: T.borderLight,
  },
  secondaryBtnText: {
    color: T.textSecondary,
    fontSize: 16,
    fontWeight: "600",
  },
  loadingArea: {
    paddingBottom: 40,
  },
  loadingCard: {
    backgroundColor: T.surface,
    borderRadius: T.r.xl,
    padding: 32,
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: T.border,
  },
  loadingText: {
    fontSize: 15,
    color: T.textSecondary,
    fontWeight: "500",
  },
});
