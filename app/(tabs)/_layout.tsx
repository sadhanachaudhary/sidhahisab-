import AppHeader from "@/components/AppHeader";
import { Colors } from "@/constants/Colors";
import { FontAwesome5, Ionicons, Octicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { Image, Pressable, SafeAreaView, View } from "react-native";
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
      screenOptions={({ route }) => ({
        headerShown: true,
        headerStyle: {
          backgroundColor: Colors.light.background,
          height: 100,
        },
        headerTitle: () => (
          // <Text style={{ fontSize: 18, fontWeight: "700", color: Colors.light.primary }}>
          //   {/* {route.name.charAt(0).toUpperCase() + route.name.slice(1)} */}
          //   Sidhahisab
          // </Text>
            <View style={{marginLeft:8}}>
                <AppHeader />
            </View>
        
        ),
        headerLeft: () => (
          <Image
            source={require("../../assets/images/logo.png")} // 👈 your logo here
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
      })}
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
