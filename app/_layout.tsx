import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

const BG = "#050506";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: BG },
          headerTintColor: "#FFFFFF",
          headerTitleStyle: { fontWeight: "600", fontSize: 17 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: BG },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="people"
          options={{
            title: "Who's Splitting?",
            headerTitleStyle: { fontWeight: "700", fontSize: 18, color: "#FFF" },
          }}
        />
        <Stack.Screen
          name="items"
          options={{
            title: "Assign Items",
            headerTitleStyle: { fontWeight: "700", fontSize: 18, color: "#FFF" },
          }}
        />
        <Stack.Screen
          name="summary"
          options={{
            title: "Summary",
            headerBackVisible: false,
            headerTitleStyle: { fontWeight: "700", fontSize: 18, color: "#FFF" },
          }}
        />
      </Stack>
    </>
  );
}
