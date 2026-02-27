import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useStore } from "../src/stores/store";
import { COLORS } from "../src/constants/colors";
import { T } from "../src/constants/theme";

export default function PeopleScreen() {
  const router = useRouter();
  const people = useStore((s) => s.people);
  const addPerson = useStore((s) => s.addPerson);
  const removePerson = useStore((s) => s.removePerson);
  const items = useStore((s) => s.items);

  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState(0);

  const usedColors = new Set(people.map((p) => p.colorIndex));

  const handleAdd = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Enter a name");
      return;
    }
    if (people.length >= 12) {
      Alert.alert("Max 12 people");
      return;
    }
    addPerson(trimmed, selectedColor);
    setName("");
    for (let i = 0; i < COLORS.length; i++) {
      if (!usedColors.has(i) && i !== selectedColor) {
        setSelectedColor(i);
        break;
      }
    }
  };

  const handleNext = () => {
    if (people.length < 2) {
      Alert.alert("Add at least 2 people to split");
      return;
    }
    router.push("/items");
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Info badge */}
        <View style={styles.infoBadge}>
          <Ionicons name="receipt-outline" size={16} color={T.primary} />
          <Text style={styles.infoText}>
            {items.length} items detected on receipt
          </Text>
        </View>

        {/* Added people */}
        {people.map((p) => (
          <View key={p.id} style={styles.personRow}>
            <View
              style={[
                styles.personAvatar,
                { backgroundColor: COLORS[p.colorIndex] + "20" },
              ]}
            >
              <Text
                style={[
                  styles.personInitial,
                  { color: COLORS[p.colorIndex] },
                ]}
              >
                {p.name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.personName}>{p.name}</Text>
            <TouchableOpacity
              style={styles.removeCircle}
              onPress={() => removePerson(p.id)}
              activeOpacity={0.6}
            >
              <Ionicons name="close" size={16} color={T.textTertiary} />
            </TouchableOpacity>
          </View>
        ))}

        {/* Add person form */}
        <View style={styles.addSection}>
          <Text style={styles.sectionLabel}>Add Person</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter name"
            value={name}
            onChangeText={setName}
            onSubmitEditing={handleAdd}
            returnKeyType="done"
            placeholderTextColor={T.textTertiary}
            selectionColor={T.primary}
          />

          {/* Color picker */}
          <View style={styles.colorRow}>
            {COLORS.map((color, i) => {
              const used = usedColors.has(i);
              const active = selectedColor === i;
              return (
                <TouchableOpacity
                  key={i}
                  onPress={() => !used && setSelectedColor(i)}
                  disabled={used}
                  activeOpacity={0.7}
                  style={[
                    styles.colorCircle,
                    { backgroundColor: color, opacity: used ? 0.15 : 1 },
                    active && { borderColor: "#FFF", borderWidth: 3 },
                  ]}
                >
                  {active && !used && (
                    <Ionicons name="checkmark" size={16} color="#FFF" />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.addBtn}
            onPress={handleAdd}
            activeOpacity={0.7}
          >
            <Ionicons name="add" size={20} color={T.primary} />
            <Text style={styles.addBtnText}>Add Person</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          onPress={handleNext}
          activeOpacity={people.length < 2 ? 1 : 0.85}
          style={{ opacity: people.length < 2 ? 0.3 : 1 }}
        >
          <LinearGradient
            colors={T.gradient as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.nextBtn}
          >
            <Text style={styles.nextBtnText}>
              Assign Items
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
        {people.length < 2 && (
          <Text style={styles.hint}>Add at least 2 people to continue</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  infoBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
    backgroundColor: T.primaryBold + "15",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: T.r.pill,
    marginBottom: 24,
  },
  infoText: {
    fontSize: 14,
    color: T.primary,
    fontWeight: "600",
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.surface,
    padding: 14,
    borderRadius: T.r.lg,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: T.border,
  },
  personAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  personInitial: {
    fontSize: 18,
    fontWeight: "700",
  },
  personName: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: T.text,
  },
  removeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: T.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  addSection: {
    backgroundColor: T.surface,
    padding: 20,
    borderRadius: T.r.xl,
    marginTop: 8,
    gap: 16,
    borderWidth: 1,
    borderColor: T.border,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: T.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: T.surfaceElevated,
    borderWidth: 1,
    borderColor: T.borderLight,
    borderRadius: T.r.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: T.text,
  },
  colorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  colorCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: T.primaryBold + "15",
    paddingVertical: 14,
    borderRadius: T.r.md,
  },
  addBtnText: {
    color: T.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: T.bg,
    borderTopWidth: 1,
    borderTopColor: T.border,
    padding: 20,
    paddingBottom: 36,
    gap: 8,
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 18,
    borderRadius: T.r.pill,
  },
  nextBtnText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
  hint: {
    fontSize: 13,
    color: T.textTertiary,
    textAlign: "center",
  },
});
