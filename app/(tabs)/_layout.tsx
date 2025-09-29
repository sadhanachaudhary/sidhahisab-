// app/(tabs)/_layout.tsx
import AppHeader from "@/components/AppHeader";
import { Colors } from "@/constants/Colors";
import { FontAwesome5, Ionicons, Octicons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import React from "react";
import { Image, Pressable, SafeAreaView, View } from "react-native";

export default function TabLayout() {
  const router = useRouter();

  return (
    <Tabs
      initialRouteName="home"
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: Colors.light.background,
          height: 100,
        },
        headerTitle: () => (
          <View style={{ marginLeft: 8 }}>
            <AppHeader />
          </View>
        ),
        headerLeft: () => (
          <Image
            source={require("../../assets/images/logo.png")}
            style={{ width: 48, height: 48, marginLeft: 16 }}
            resizeMode="contain"
          />
        ),
        headerRight: () => (
          <Pressable
            onPress={() => router.push("/notifications")}
            style={{ marginRight: 16 }}
          >
            <Ionicons
              name="notifications-outline"
              size={24}
              color={Colors.light.primary}
            />
          </Pressable>
        ),
        tabBarStyle: {
          backgroundColor: Colors.light.background,
          paddingBottom: 12,
        },
        tabBarActiveTintColor: Colors.light.primary,
        tabBarInactiveTintColor: Colors.light.tabIconDefault,
        tabBarShowLabel: true,
        tabBarItemStyle: {
          margin: 4,
          borderRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarButton: (props) => <CustomTabButton {...props} />,
          tabBarIcon: ({ color, size }) => (
            <Octicons name="home" size={size ?? 22} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="products"
        options={{
          title: "Products",
          tabBarButton: (props) => <CustomTabButton {...props} />,
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="box-open" size={size ?? 22} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="partners"
        options={{
          title: "Partners",
          tabBarButton: (props) => <CustomTabButton {...props} />,
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="user-friends" size={size ?? 20} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarButton: (props) => <CustomTabButton {...props} />,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cart" size={size ?? 24} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarButton: (props) => <CustomTabButton {...props} />,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size ?? 24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

// custom button
const CustomTabButton = (props: any) => {
  const { ref, ...rest } = props;
  return (
    <SafeAreaView>
      <Pressable {...rest} android_ripple={null} style={props.style}>
        {props.children}
      </Pressable>
    </SafeAreaView>
  );
};
