// screens/AddProductFormScreen.tsx
import ScrollContainer from '@/components/RnScrollContainer';
import CustomDropdown from '@/components/ui/CustomDropdown';
import CustomInput from '@/components/ui/CustomInput';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import Checkbox from 'expo-checkbox';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function AddProductFormScreen() {
    const navigation = useNavigation();
    const { id } = useLocalSearchParams();
    const [unitsList, setUnitsList] = useState<any[]>([]);
    const [categoriesList, setCategoriesList] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // ✅ Form state with correct defaults
    const [form, setForm] = useState({
        TaxIds: 1, // backend usually expects an array
        Name: '',
        Price: 0,
        hsnCode: '',
        CategoryId: 0,
        MainUnit: 0,
        Description: '',
        isActive: false,
        Quantity: 0,
    });

    // ✅ Fetch Units
    const fetchUnits = async () => {
        try {
            setLoading(true);
            const response = await inventoryService.getAllUnits();
            const data = await response.data;
            console.log('Fetched units:', data);
            setUnitsList(data);
        } catch (error) {
            console.error('Error fetching units:', error);
        } finally {
            setLoading(false);
        }
    };

    // ✅ Fetch Categories
    const fetchCategories = async () => {
        try {
            setLoading(true);
            const response = await inventoryService.getParentCategories();
            const data = await response.data;
            console.log('Fetched categories:', data);
            setCategoriesList(data);
        } catch (error) {
            console.error('Error fetching categories:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUnits();
        fetchCategories();
    }, []);

    useLayoutEffect(() => {
        navigation.setOptions({
            title: 'Add New Product',
            headerStyle: { backgroundColor: Colors.dark.primary },
            headerTintColor: Colors.dark.white,
        });
    }, [navigation]);

    // ✅ Update state
    const handleChange = (key: keyof typeof form, value: any) => {
        setForm((prev) => ({ ...prev, [key]: value }));
    };

    // ✅ Save
const handleSave = async () => {
    console.log('Form Data:', form);
    try {
        setLoading(true);

        const formData = new FormData();
        formData.append("CategoryId", String(form.CategoryId));
        formData.append("Description", form.Description || "");
        formData.append("MainUnit", String(form.MainUnit));
        formData.append("Name", form.Name);
        formData.append("Price", String(form.Price || 0));
        formData.append("Quantity", String(form.Quantity || 0));
        formData.append("TaxIds", String(form.TaxIds));
        formData.append("hsnCode", form.hsnCode || "");
        formData.append("isActive", form.isActive ? "true" : "false");

        if (id) {
            await inventoryService.updateProduct(id as string, formData);
            Alert.alert("Success", "Product updated successfully!");
        } else {
            await inventoryService.createProduct(formData);
            Alert.alert("Success", "Product created successfully!");
        }
        navigation.goBack();
    } catch (error: any) {
        console.error("Error saving product:", error.response?.data || error.message);
        Alert.alert("Error", error.response?.data?.message || "Something went wrong");
    } finally {
        setLoading(false);
    }
};


    const handleReset = () => {
        setForm({
            TaxIds: 1,
            Name: '',
            Price: 0,
            hsnCode: '',
            CategoryId: 0,
            MainUnit: 0,
            Description: '',
            isActive: false,
            Quantity: 0,
        });
    };

    return (
        <ScrollContainer>
            <View style={{ gap: 16, paddingBottom: 32, paddingHorizontal: 8, paddingTop: 16 }}>
                <CustomInput
                    placeholder="Product Name"
                    value={form.Name}
                    onChangeText={(text) => handleChange('Name', text)}
                />
                <CustomInput
                    placeholder="Product Price"
                    keyboardType="numeric"
                    value={form.Price.toString()}
                    onChangeText={(text) => handleChange('Price', parseFloat(text) || 0)}
                />
                <CustomInput
                    placeholder="HSN Code"
                    value={form.hsnCode}
                    onChangeText={(text) => handleChange('hsnCode', text)}
                />
                <CustomDropdown
                    label="Category"
                    value={categoriesList.find((cat) => cat.categoryId === form.CategoryId)?.name || ''}
                    options={categoriesList.map((cat) => cat.name)}
                    onSelect={(selectedName) => {
                        const selectedCategory = categoriesList.find((cat) => cat.name === selectedName);
                        if (selectedCategory) {
                            console.log("Selected Category ID:", selectedCategory.categoryId);
                            handleChange("CategoryId", selectedCategory.categoryId);
                        }
                    }}
                />

                <CustomDropdown
                    label="Measure Unit(s)"
                    value={unitsList.find((unit) => unit.unitID === form.MainUnit)?.unitName || ''}
                    options={unitsList.map((unit) => unit.unitName)}
                    onSelect={(selectedName) => {
                        const selectedUnit = unitsList.find((unit) => unit.unitName === selectedName);
                        if (selectedUnit) {
                            console.log("Selected Unit ID:", selectedUnit.unitID);
                            handleChange("MainUnit", selectedUnit.unitID);
                        }
                    }}
                />

                <CustomInput
                    placeholder="Quantity"
                    keyboardType="numeric"
                    value={form.Quantity.toString()}
                    onChangeText={(text) => handleChange('Quantity', parseInt(text) || 0)}
                />
                <CustomInput
                    placeholder="Product Description"
                    value={form.Description}
                    onChangeText={(text) => handleChange('Description', text)}
                    multiline
                />

                <View style={styles.checkboxRow}>
                    <Checkbox
                        value={form.isActive}
                        onValueChange={(val) => handleChange('isActive', val)}
                        style={{ marginRight: 8 }}
                    />
                    <Text>Is Active</Text>
                </View>

                <View style={styles.btnRow}>
                    <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                        <Text style={styles.resetText}>Reset</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                        <Text style={styles.saveText}>Save</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </ScrollContainer>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16, gap: 12 },
    checkboxRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
    btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
    resetBtn: {
        flex: 1,
        backgroundColor: '#ccc',
        padding: 12,
        borderRadius: 6,
        alignItems: 'center',
    },
    resetText: { color: '#333' },
    saveBtn: {
        flex: 1,
        backgroundColor: Colors.light.primary,
        padding: 12,
        borderRadius: 6,
        alignItems: 'center',
    },
    saveText: { color: '#fff' },
});
