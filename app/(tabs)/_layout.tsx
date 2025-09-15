import { Colors } from "@/constants/Colors";
import { FontAwesome5, Ionicons, Octicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable } from "react-native";

export default function TabLayout() {
  const router = useRouter();

  useEffect(() => {
    const check = async () => {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        router.replace("/auth/loginwithemail");
      } else {
        router.replace("/(tabs)/home");
        console.log(`Token found: ${token}`);
      }
    };
    check();
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.light.background,
          paddingBottom: 12,
          // no extra margin/border/radius around icons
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

// keep your custom button to silence ripple/ref warning
const CustomTabButton = (props: any) => {
  const { ref, ...rest } = props;
  return (
    <Pressable {...rest} android_ripple={null} style={props.style}>
      {props.children}
    </Pressable>
  );
};
