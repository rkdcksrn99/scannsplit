import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  Dimensions,
  Share,
  Alert,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useStore } from "../src/stores/store";
import { COLORS } from "../src/constants/colors";
import { T } from "../src/constants/theme";

const { height: screenHeight } = Dimensions.get("window");
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

export default function SummaryScreen() {
  const router = useRouter();
  const items = useStore((s) => s.items);
  const people = useStore((s) => s.people);
  const taxRate = useStore((s) => s.taxRate);
  const tipCents = useStore((s) => s.tipCents);
  const reset = useStore((s) => s.reset);

  const [detailPerson, setDetailPerson] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const effectiveTaxRate = taxRate ?? 0;

  const personTotals = useMemo(() => {
    const totals: Record<
      string,
      {
        subtotalCents: number;
        taxCents: number;
        tipCents: number;
        items: Array<{
          name: string;
          shareCents: number;
          splitWith: string[];
        }>;
      }
    > = {};

    for (const p of people) {
      totals[p.id] = { subtotalCents: 0, taxCents: 0, tipCents: 0, items: [] };
    }

    for (const item of items) {
      if (item.assignedTo.length === 0) continue;
      const splitCount = item.assignedTo.length;
      const shareCents = Math.round(item.priceCents / splitCount);

      for (const pid of item.assignedTo) {
        if (!totals[pid]) continue;
        totals[pid].subtotalCents += shareCents;
        if (item.taxable) {
          totals[pid].taxCents += Math.round(
            (shareCents * effectiveTaxRate) / 100
          );
        }
        totals[pid].items.push({
          name: item.name,
          shareCents,
          splitWith: item.assignedTo.filter((id) => id !== pid),
        });
      }
    }

    // Split tip proportionally based on each person's subtotal share
    if (tipCents && tipCents > 0) {
      const totalSubtotal = Object.values(totals).reduce(
        (sum, pt) => sum + pt.subtotalCents,
        0
      );
      if (totalSubtotal > 0) {
        for (const pid of Object.keys(totals)) {
          totals[pid].tipCents = Math.round(
            (totals[pid].subtotalCents / totalSubtotal) * tipCents
          );
        }
      }
    }

    return totals;
  }, [items, people, effectiveTaxRate, tipCents]);

  const grandTotal = useMemo(() => {
    return Object.values(personTotals).reduce(
      (sum, pt) => sum + pt.subtotalCents + pt.taxCents + pt.tipCents,
      0
    );
  }, [personTotals]);

  const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const handleShare = async () => {
    setSharing(true);
    try {
      // Build share payload with person names for splitWith
      const sharePayload = {
        grandTotalCents: grandTotal,
        taxRate: effectiveTaxRate,
        people: people.map((p) => {
          const pt = personTotals[p.id];
          return {
            name: p.name,
            color: COLORS[p.colorIndex],
            subtotalCents: pt?.subtotalCents ?? 0,
            taxCents: pt?.taxCents ?? 0,
            tipCents: pt?.tipCents ?? 0,
            items: (pt?.items ?? []).map((it) => ({
              name: it.name,
              shareCents: it.shareCents,
              splitWith: it.splitWith.map((sid) => {
                const sp = people.find((pp) => pp.id === sid);
                return sp ? sp.name : "?";
              }),
            })),
          };
        }),
      };

      const resp = await fetch(`${API_URL}/api/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sharePayload),
      });

      if (!resp.ok) throw new Error("Failed to create share link");

      const { url } = await resp.json();

      await Share.share({
        message: `Here's our receipt split (${fmt(grandTotal)} total):\n${url}`,
        url,
      });
    } catch (err) {
      if ((err as any)?.message !== "User did not share") {
        Alert.alert("Error", "Failed to create share link. Check your connection.");
      }
    } finally {
      setSharing(false);
    }
  };

  const detailPersonData = detailPerson
    ? {
        person: people.find((p) => p.id === detailPerson)!,
        totals: personTotals[detailPerson],
      }
    : null;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Grand total hero */}
        <LinearGradient
          colors={T.gradient as unknown as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.totalCard}
        >
          <Text style={styles.totalLabel}>GRAND TOTAL</Text>
          <Text style={styles.totalAmount}>{fmt(grandTotal)}</Text>
          <View style={styles.totalChips}>
            <View style={styles.chip}>
              <Ionicons name="receipt-outline" size={14} color="rgba(255,255,255,0.8)" />
              <Text style={styles.chipText}>
                {items.filter((i) => i.assignedTo.length > 0).length} items
              </Text>
            </View>
            <View style={styles.chip}>
              <Ionicons name="people-outline" size={14} color="rgba(255,255,255,0.8)" />
              <Text style={styles.chipText}>{people.length} people</Text>
            </View>
            {effectiveTaxRate > 0 && (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{effectiveTaxRate}% tax</Text>
              </View>
            )}
            {tipCents != null && tipCents > 0 && (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{fmt(tipCents)} tip</Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* Section label */}
        <Text style={styles.sectionLabel}>BREAKDOWN</Text>

        {/* Person rows */}
        {people.map((p) => {
          const pt = personTotals[p.id];
          if (!pt) return null;
          const total = pt.subtotalCents + pt.taxCents + pt.tipCents;
          const color = COLORS[p.colorIndex];

          return (
            <TouchableOpacity
              key={p.id}
              style={styles.personCard}
              onPress={() => setDetailPerson(p.id)}
              activeOpacity={0.7}
            >
              {/* Avatar */}
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: color + "20" },
                ]}
              >
                <Text style={[styles.avatarText, { color }]}>
                  {p.name.charAt(0).toUpperCase()}
                </Text>
              </View>

              {/* Info */}
              <View style={{ flex: 1 }}>
                <Text style={styles.personName}>{p.name}</Text>
                <Text style={styles.personSub}>
                  {pt.items.length} item{pt.items.length !== 1 ? "s" : ""}
                  {pt.taxCents > 0 ? ` + ${fmt(pt.taxCents)} tax` : ""}
                  {pt.tipCents > 0 ? ` + ${fmt(pt.tipCents)} tip` : ""}
                </Text>
              </View>

              {/* Amount + chevron */}
              <Text style={styles.personTotal}>{fmt(total)}</Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={T.textTertiary}
              />
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomRow}>
          {/* Share button */}
          <TouchableOpacity
            style={styles.shareBtn}
            onPress={handleShare}
            activeOpacity={0.7}
            disabled={sharing}
          >
            {sharing ? (
              <ActivityIndicator size="small" color={T.primary} />
            ) : (
              <Ionicons name="share-outline" size={22} color={T.primary} />
            )}
            <Text style={styles.shareBtnText}>Share</Text>
          </TouchableOpacity>

          {/* New Split button */}
          <TouchableOpacity
            style={{ flex: 1 }}
            onPress={() => {
              reset();
              router.dismissAll();
              router.replace("/");
            }}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={T.gradient as unknown as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.doneBtn}
            >
              <Ionicons name="checkmark-circle-outline" size={22} color="#FFF" />
              <Text style={styles.doneBtnText}>New Split</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Detail modal */}
      <Modal
        visible={!!detailPerson}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailPerson(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDetailPerson(null)}
        >
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}
          >
            {/* Handle bar */}
            <View style={styles.handleBar} />

            {detailPersonData && (
              <>
                {/* Header */}
                <View style={styles.modalHeader}>
                  <View
                    style={[
                      styles.modalAvatar,
                      {
                        backgroundColor:
                          COLORS[detailPersonData.person.colorIndex] + "20",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modalAvatarText,
                        {
                          color:
                            COLORS[detailPersonData.person.colorIndex],
                        },
                      ]}
                    >
                      {detailPersonData.person.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.modalTitle}>
                      {detailPersonData.person.name}
                    </Text>
                    <Text style={styles.modalSubtitle}>
                      {detailPersonData.totals.items.length} item
                      {detailPersonData.totals.items.length !== 1 ? "s" : ""}
                    </Text>
                  </View>
                </View>

                {/* Items list */}
                <ScrollView
                  style={{ maxHeight: screenHeight * 0.55 }}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled
                >
                  {detailPersonData.totals.items.map((it, i) => (
                    <View key={i} style={styles.detailRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.detailName}>{it.name}</Text>
                        {it.splitWith.length > 0 && (
                          <View style={styles.splitTag}>
                            <Ionicons
                              name="git-branch-outline"
                              size={12}
                              color={T.primary}
                            />
                            <Text style={styles.detailSplit}>
                              1/{it.splitWith.length + 1} with{" "}
                              {it.splitWith
                                .map((sid) => {
                                  const sp = people.find(
                                    (p) => p.id === sid
                                  );
                                  return sp ? sp.name : "?";
                                })
                                .join(", ")}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.detailAmount}>
                        {fmt(it.shareCents)}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.detailDivider} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal</Text>
                    <Text style={styles.summaryValue}>
                      {fmt(detailPersonData.totals.subtotalCents)}
                    </Text>
                  </View>

                  {detailPersonData.totals.taxCents > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Tax</Text>
                      <Text style={styles.summaryValue}>
                        {fmt(detailPersonData.totals.taxCents)}
                      </Text>
                    </View>
                  )}

                  {detailPersonData.totals.tipCents > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Tip</Text>
                      <Text style={styles.summaryValue}>
                        {fmt(detailPersonData.totals.tipCents)}
                      </Text>
                    </View>
                  )}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalRowLabel}>Total</Text>
                    <Text style={styles.totalRowValue}>
                      {fmt(
                        detailPersonData.totals.subtotalCents +
                          detailPersonData.totals.taxCents +
                          detailPersonData.totals.tipCents
                      )}
                    </Text>
                  </View>
                </ScrollView>

                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setDetailPerson(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.closeBtnText}>Got it</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },

  // --- Hero Card ---
  totalCard: {
    padding: 28,
    borderRadius: T.r.xxl,
    alignItems: "center",
    marginBottom: 28,
  },
  totalLabel: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  totalAmount: {
    color: "#FFF",
    fontSize: 44,
    fontWeight: "800",
    letterSpacing: -1,
  },
  totalChips: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: T.r.pill,
  },
  chipText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "600",
  },

  // --- Breakdown ---
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: T.textTertiary,
    letterSpacing: 1,
    marginBottom: 14,
  },
  personCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: T.surface,
    padding: 16,
    borderRadius: T.r.lg,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: T.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "700",
  },
  personName: {
    fontSize: 16,
    fontWeight: "700",
    color: T.text,
  },
  personSub: {
    fontSize: 13,
    color: T.textSecondary,
    marginTop: 2,
  },
  personTotal: {
    fontSize: 18,
    fontWeight: "800",
    color: T.text,
    letterSpacing: -0.3,
  },

  // --- Bottom Bar ---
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
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shareBtn: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    width: 64,
    paddingVertical: 10,
    borderRadius: T.r.lg,
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.border,
  },
  shareBtnText: {
    fontSize: 11,
    fontWeight: "600",
    color: T.primary,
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

  // --- Modal ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: T.surfaceElevated,
    borderTopLeftRadius: T.r.xxl,
    borderTopRightRadius: T.r.xxl,
    padding: 20,
    paddingBottom: 40,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: T.textTertiary,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 20,
  },
  modalAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  modalAvatarText: {
    fontSize: 22,
    fontWeight: "700",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: T.text,
  },
  modalSubtitle: {
    fontSize: 14,
    color: T.textSecondary,
    marginTop: 2,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 10,
    gap: 12,
  },
  detailName: {
    fontSize: 15,
    color: T.text,
    fontWeight: "500",
  },
  splitTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  detailSplit: {
    fontSize: 12,
    color: T.primary,
    fontWeight: "500",
  },
  detailAmount: {
    fontSize: 15,
    fontWeight: "600",
    color: T.text,
  },
  detailDivider: {
    height: 1,
    backgroundColor: T.border,
    marginVertical: 10,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  summaryLabel: {
    fontSize: 15,
    color: T.textSecondary,
    fontWeight: "500",
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: "600",
    color: T.textSecondary,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    marginTop: 4,
  },
  totalRowLabel: {
    fontSize: 17,
    fontWeight: "800",
    color: T.text,
  },
  totalRowValue: {
    fontSize: 20,
    fontWeight: "800",
    color: T.text,
    letterSpacing: -0.3,
  },
  closeBtn: {
    backgroundColor: T.surfaceHighlight,
    paddingVertical: 16,
    borderRadius: T.r.pill,
    alignItems: "center",
    marginTop: 16,
  },
  closeBtnText: {
    color: T.text,
    fontSize: 16,
    fontWeight: "700",
  },
});
