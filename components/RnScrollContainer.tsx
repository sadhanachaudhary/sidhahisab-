import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import { RnContainerProps } from "@/types";
import { wp } from "@/utils";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

const ScrollContainer: React.FC<RnContainerProps> = ({
  topBar,
  children,
  customStyle,
  props,
}) => {
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? "dark" : "light";

  const styles = StyleSheet.create({
    mainContainer: {
      flex: 1,
      backgroundColor: Colors[theme].background,
    },
    innerContainer: {
      flexGrow: 1,
      paddingHorizontal: wp(4),
      paddingBottom: 120, // Added extra space for keyboard scrolling
    },
  });

  return (
    <View style={styles.mainContainer} {...props}>
      {topBar && topBar}
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.innerContainer, customStyle]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={true}
        extraScrollHeight={Platform.select({ ios: 100, android: 150 })}
        extraHeight={150}
      >
        {children}
      </KeyboardAwareScrollView>
    </View>
  );
};

export default ScrollContainer;
