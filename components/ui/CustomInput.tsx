import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';

interface CustomInputProps extends TextInputProps {
  iconName?: keyof typeof MaterialCommunityIcons.glyphMap;
}

export default function CustomInput({
  iconName,
  secureTextEntry = false,
  multiline = false,
  style,
  ...rest
}: CustomInputProps) {
  const [secure, setSecure] = useState(secureTextEntry);

  return (
    <View style={[styles.inputContainer, multiline && styles.multilineContainer, style]}>
      {iconName && (
        <MaterialCommunityIcons name={iconName} size={18} color="#555" style={styles.icon} />
      )}

      <TextInput
        style={[styles.input, multiline && styles.textArea]}
        secureTextEntry={secure}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...rest}
      />

      {secureTextEntry && (
        <TouchableOpacity onPress={() => setSecure(!secure)}>
          <Text style={styles.showText}>{secure ? 'SHOW' : 'HIDE'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingVertical: 6,
  },
  icon: {
    marginRight: 8,
    marginTop: 2,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
  textArea: {
    height: 80,
  },
  showText: {
    color: '#007BFF',
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
});
