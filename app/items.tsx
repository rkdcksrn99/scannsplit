import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useStore } from "../src/stores/store";
import { COLORS } from "../src/constants/colors";
import { T } from "../src/constants/theme";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function ItemsScreen() {
  const router = useRouter();
  const items = useStore((s) => s.items);
  const people = useStore((s) => s.people);
  const taxRate = useStore((s) => s.taxRate);
  const toggleAssignment = useStore((s) => s.toggleAssignment);
  const effectiveTaxRate = taxRate ?? 0;

  const [expandedDiscounts, setExpandedDiscounts] = useState<Set<number>>(new Set());

  const toggleDiscount = useCallback((itemId: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedDiscounts((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const unassignedCount = useMemo(
    () => items.filter((it) => it.assignedTo.length === 0).length,
    [items]
  );

  const handleToggle = (itemId: number, personId: string) => {
    toggleAssignment(itemId, personId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDone = () => {
    if (unassignedCount > 0) {
      Alert.alert(
        "Unassigned Items",
        `${unassignedCount} item${unassignedCount > 1 ? "s are" : " is"} not assigned to anyone. Continue anyway?`,
        [
          { text: "Go Back", style: "cancel" },
          { text: "Continue", onPress: () => router.push("/summary") },
        ]
      );
    } else {
      router.push("/summary");
    }
  };

  return (
    <View style={styles.container}>
      {/* Legend bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.legendBar}
        contentContainerStyle={styles.legendContent}
      >
        {people.map((p) => {
          const color = COLORS[p.colorIndex];
          return (
            <View key={p.id} style={[styles.legendChip, { borderColor: color + "40" }]}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={[styles.legendName, { color }]}>{p.name}</Text>
            </View>
          );
        })}
      </ScrollView>

      <Text style={styles.hint}>
        Tap circles to assign people to items
      </Text>

      {/* Items */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {items.map((item) => {
          const assigned = item.assignedTo;
          const splitCount = assigned.length;
          const perPersonCents =
            splitCount > 0 ? Math.round(item.priceCents / splitCount) : 0;
          const isUnassigned = assigned.length === 0;

          return (
            <View
              key={item.id}
              style={[
                styles.itemCard,
                isUnassigned && styles.itemCardUnassigned,
              ]}
            >
              {/* Item info */}
              <View style={styles.itemTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.badgeRow}>
                    {item.taxable && effectiveTaxRate > 0 && (
                      <View style={styles.taxBadge}>
                        <Text style={styles.taxBadgeText}>
                          TAX +${(Math.round(item.priceCents * effectiveTaxRate / 100) / 100).toFixed(2)}
                        </Text>
                      </View>
                    )}
                    {item.taxable && effectiveTaxRate === 0 && (
                      <View style={styles.taxBadge}>
                        <Text style={styles.taxBadgeText}>TAX</Text>
                      </View>
                    )}
                    {item.discountCents != null && item.discountCents > 0 && (
                      <TouchableOpacity
                        onPress={() => toggleDiscount(item.id)}
                        activeOpacity={0.7}
                        style={styles.saleBadge}
                      >
                        <Ionicons name="pricetag" size={10} color={T.success} />
                        <Text style={styles.saleBadgeText}>SALE</Text>
                        <Ionicons
                          name={expandedDiscounts.has(item.id) ? "chevron-up" : "chevron-down"}
                          size={10}
                          color={T.success}
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <View style={styles.priceColumn}>
                  <Text style={styles.itemPrice}>
                    ${(item.priceCents / 100).toFixed(2)}
                  </Text>
                  {item.discountCents != null && item.discountCents > 0 && (
                    <Text style={styles.originalPrice}>
                      ${((item.originalPriceCents ?? item.priceCents) / 100).toFixed(2)}
                    </Text>
                  )}
                </View>
              </View>

              {/* Discount detail dropdown */}
              {item.discountCents != null && item.discountCents > 0 && expandedDiscounts.has(item.id) && (
                <View style={styles.discountDetail}>
                  <View style={styles.discountRow}>
                    <Text style={styles.discountLabel}>Original</Text>
                    <Text style={styles.discountValue}>
                      ${((item.originalPriceCents ?? item.priceCents) / 100).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.discountRow}>
                    <Text style={[styles.discountLabel, { color: T.success }]}>Discount</Text>
                    <Text style={[styles.discountValue, { color: T.success }]}>
                      −${(item.discountCents / 100).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.discountDivider} />
                  <View style={styles.discountRow}>
                    <Text style={[styles.discountLabel, { fontWeight: "700" }]}>You pay</Text>
                    <Text style={[styles.discountValue, { fontWeight: "800" }]}>
                      ${(item.priceCents / 100).toFixed(2)}
                    </Text>
                  </View>
                </View>
              )}

              {/* Split info */}
              {splitCount > 1 && (
                <View style={styles.splitRow}>
                  <Ionicons name="git-branch-outline" size={14} color={T.primary} />
                  <Text style={styles.splitText}>
                    Split {splitCount} ways = ${((perPersonCents + (item.taxable && effectiveTaxRate > 0 ? Math.round((perPersonCents * effectiveTaxRate) / 100) : 0)) / 100).toFixed(2)}/ea
                    {item.taxable && effectiveTaxRate > 0 ? ` (incl. ${(Math.round((perPersonCents * effectiveTaxRate) / 100) / 100).toFixed(2)} tax)` : ""}
                  </Text>
                </View>
              )}

              {/* Person circles */}
              <View style={styles.peopleRow}>
                {people.map((p) => {
                  const isAssigned = assigned.includes(p.id);
                  const color = COLORS[p.colorIndex];
                  return (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => handleToggle(item.id, p.id)}
                      activeOpacity={0.7}
                      style={[
                        styles.personCircle,
                        {
                          backgroundColor: isAssigned ? color : "transparent",
                          borderColor: isAssigned ? color : color + "40",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.personInitial,
                          { color: isAssigned ? "#FFF" : color + "80" },
                        ]}
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  unassignedCount === 0 ? T.success : T.warning,
              },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: unassignedCount === 0 ? T.success : T.warning },
            ]}
          >
            {unassignedCount === 0
              ? "All items assigned"
              : `${unassignedCount} of ${items.length} unassigned`}
          </Text>
        </View>

        <TouchableOpacity onPress={handleDone} activeOpacity={0.85}>
          <LinearGradient
            colors={
              unassignedCount === 0
                ? (["#059669", "#10B981"] as [string, string])
                : (T.gradient as unknown as [string, string, ...string[]])
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.doneBtn}
          >
            <Text style={styles.doneBtnText}>View Summary</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  legendBar: {
    maxHeight: 50,
    flexGrow: 0,
    borderBottomWidth: 1,
    borderBottomColor: T.border,
  },
  legendContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    alignItems: "center",
  },
  legendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: T.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: T.r.pill,
    borderWidth: 1,
  },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { fontSize: 13, fontWeight: "600" },
  hint: {
    fontSize: 12,
    color: T.textTertiary,
    textAlign: "center",
    paddingVertical: 10,
  },
  itemCard: {
    backgroundColor: T.surface,
    marginBottom: 10,
    padding: 16,
    borderRadius: T.r.lg,
    gap: 12,
    borderWidth: 1,
    borderColor: T.border,
  },
  itemCardUnassigned: {
    borderColor: T.warning + "30",
    backgroundColor: T.warningBg,
  },
  itemTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "600",
    color: T.text,
    lineHeight: 20,
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: "800",
    color: T.text,
    letterSpacing: -0.3,
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  splitText: {
    fontSize: 13,
    color: T.primary,
    fontWeight: "500",
  },
  peopleRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  personCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  personInitial: {
    fontSize: 16,
    fontWeight: "800",
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
    flexWrap: "wrap",
  },
  taxBadge: {
    alignSelf: "flex-start",
    backgroundColor: T.warningBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  taxBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: T.warning,
    letterSpacing: 0.5,
  },
  saleBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: T.successBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  saleBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: T.success,
    letterSpacing: 0.5,
  },
  priceColumn: {
    alignItems: "flex-end",
  },
  originalPrice: {
    fontSize: 13,
    fontWeight: "500",
    color: T.textTertiary,
    textDecorationLine: "line-through",
    marginTop: 2,
  },
  discountDetail: {
    backgroundColor: T.surfaceElevated,
    borderRadius: T.r.md,
    padding: 12,
    gap: 6,
  },
  discountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  discountLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: T.textSecondary,
  },
  discountValue: {
    fontSize: 13,
    fontWeight: "600",
    color: T.textSecondary,
  },
  discountDivider: {
    height: 1,
    backgroundColor: T.border,
    marginVertical: 2,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: T.bg,
    borderTopWidth: 1,
    borderTopColor: T.border,
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
    fontWeight: "600",
  },
  doneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 18,
    borderRadius: T.r.pill,
  },
  doneBtnText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
