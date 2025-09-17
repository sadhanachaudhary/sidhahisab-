import { Ionicons } from "@expo/vector-icons"; // or FontAwesome
import React, { useState } from "react";
import { FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type CustomDropdownProps = {
    label: string;
    value: string;
    options: any[];
    onSelect: (item: any) => void;
};

const CustomDropdown: React.FC<CustomDropdownProps> = ({ label, value, options, onSelect }) => {
    const [visible, setVisible] = useState(false);

    const handleSelect = (item: string) => {
        onSelect(item);
        setVisible(false);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.label}>{label}</Text>

            <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setVisible(true)}
                activeOpacity={0.7}
            >
                <Text style={styles.value}>{value || `Select ${label}`}</Text>
                <Ionicons name="chevron-down" size={18} color="#333" />
            </TouchableOpacity>

            <Modal visible={visible} transparent animationType="fade">
                <TouchableOpacity
                    style={styles.overlay}
                    onPress={() => setVisible(false)}
                    activeOpacity={1}
                >
                    <View style={styles.listContainer}>
                        <FlatList
                            data={options}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.item}
                                    onPress={() => handleSelect(item)}
                                >
                                    <Text style={styles.itemText}>{item}</Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </TouchableOpacity>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { marginVertical: 4 },
    label: { fontSize: 14, fontWeight: "bold", marginVertical: 4 },
    dropdown: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "#ccc",
        padding: 12,
        borderRadius: 8,
        backgroundColor: "#fff",
    },
    value: { fontSize: 16, color: "#333" },
    overlay: {
        flex: 1,
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.3)",
    },
    listContainer: {
        marginHorizontal: 40,
        backgroundColor: "#fff",
        borderRadius: 10,
        paddingVertical: 8,
        maxHeight: 250,
    },
    item: { padding: 12 },
    itemText: { fontSize: 16, color: "#333" },
});

export default CustomDropdown;
