import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { getSelectedTenant } from "@/services/TenantService";
import tenentService from "@/services/tenentService";
import { useFocusEffect } from "@react-navigation/native";
import { useNavigation, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";

type TenantForm = {
    // profile
    name: string;
    email: string;
    mobile: string;
    domain: string;

    // address
    streetNo: string;
    streetAddress: string;
    nearby: string;
    pinCode: string;
    city: string;
    state: string;
    country: string;

    // bank
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    branchName: string;

    // gst
    gstNo: string;

    // missing required field from backendr
    orderPage: string;
};

export default function EditProfile() {
    const navigation = useNavigation();
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [tenantId, setTenantId] = useState<string | null>(null);
    const [form, setForm] = useState<TenantForm>({
        name: "",
        email: "",
        mobile: "",
        domain: "",
        streetNo: "",
        streetAddress: "",
        nearby: "",
        pinCode: "",
        city: "",
        state: "",
        country: "",
        accountHolderName: "",
        accountNumber: "",
        ifscCode: "",
        bankName: "",
        branchName: "",
        gstNo: "",
        orderPage: "",
    });

    useEffect(() => {
        navigation.setOptions({
            title: "Edit Profile",
            headerStyle: { backgroundColor: Colors.dark.primary },
            headerTintColor: Colors.dark.white,
            headerRight: () => (
                <View style={{ backgroundColor: Colors.dark.white, paddingHorizontal: 2, paddingVertical: 2, borderRadius: 18, borderColor: Colors.dark.white, }}>



                    <TouchableOpacity
                        onPress={handleSave}
                        // disabled={!canSave}
                        style={[{
                            width: '100%',
                            marginRight: 0,
                            backgroundColor: Colors.light.primary,
                            paddingHorizontal: 14,
                            paddingVertical: 8,
                            borderRadius: 18,
                            opacity: saving ? 0.7 : 1,

                        },
                            //  !canSave && { opacity: 0.6 }
                        ]}
                        activeOpacity={0.85}
                    >
                        {saving ? <ActivityIndicator color="#fff" /> : <RnText style={styles.saveText}>Save Changes</RnText>}
                    </TouchableOpacity>


                </View>
            ),
        });
    }, [navigation]);

    // Load existing tenant
    useEffect(() => {
        (async () => {



        })();
    }, []);


    const fetchTenantDetails = useCallback(async () => {
        try {
            setLoading(true);
            const selected = await getSelectedTenant();
            // ⚠️ If your storage has tenantReference instead:
            // const id = selected?.tenantReference;
            const id = selected?.TenantID;
            if (!id) {
                Alert.alert("Missing tenant", "No tenant selected in storage.");
                setLoading(false);
                return;
            }
            setTenantId(String(id));
            const res = await tenentService.getTenantDetails(String(id));
            const t = res?.data?.tenant || {};
            setForm({
                name: t.name || "",
                email: t.email || "",
                mobile: t.mobile || "",
                domain: t.domain || "",

                streetNo: t.streetNo || "",
                streetAddress: t.streetAddress || "",
                nearby: t.nearby || "",
                pinCode: t.pinCode || "",
                city: t.city || "",
                state: t.state || "",
                country: t.country || "",

                accountHolderName: t.accountHolderName || "",
                accountNumber: t.accountNumber || "",
                ifscCode: t.ifscCode || "",
                bankName: t.bankName || "",
                branchName: t.branchName || "",

                gstNo: t.gstNo || "",
                orderPage: t.orderPage || "",
            });
        } catch (e) {
            console.error("EditProfile load error", e);
            Alert.alert("Error", "Failed to load profile.");
        } finally {
            setLoading(false);
        }
    }, []);



    useFocusEffect(
        React.useCallback(() => {
            fetchTenantDetails();
        }, [fetchTenantDetails])
    );


    const setVal = (k: keyof TenantForm, v: string) => setForm((p) => ({ ...p, [k]: v }));
    const isValidEmail = useMemo(() => {
        if (!form.email) return true; // optional
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
    }, [form.email]);

    const canSave = useMemo(() => {
        const isPhoneValid = form.mobile.trim().length === 10;
        const minOK = form.name.trim().length > 0 && isPhoneValid && isValidEmail;
        return !saving && minOK;
    }, [form, saving, isValidEmail]);

    // inside EditProfile component, replace handleSave's commented area with this:
    const handleSave = async () => {
        if (!tenantId) return;
        if (!form.name.trim()) {
            Alert.alert("Validation", "Name is required.");
            return;
        }
        if (form.email && !isValidEmail) {
            Alert.alert("Validation", "Please enter a valid email.");
            return;
        }
        if (!form.mobile || form.mobile.trim().length !== 10) {
            Alert.alert("Validation", "Please enter a valid 10-digit phone number.");
            return;
        }

        try {
            setSaving(true);

            // Map to backend field names (use the shape you posted)
            const payload = {
                tenantName: form.name,
                domain: form.domain,
                email: form.email,
                mobile: form.mobile,

                StreetNo: form.streetNo,
                StreetAddress: form.streetAddress,
                Nearby: form.nearby,
                PinCode: form.pinCode,
                City: form.city,
                State: form.state,
                Country: form.country,

                AccountHolderName: form.accountHolderName,
                AccountNumber: form.accountNumber,
                ifscCode: form.ifscCode,
                BankName: form.bankName,
                BranchName: form.branchName,

                GstNo: form.gstNo,
                OrderPage: form.orderPage || "Default", // backend requirement
                TermsAndCondition: form.gstNo ? true : false,
                // any other keys your backend accepts:
                // orderRemarks, CMSContent, currency, etc.
            };

            // Call backend
            const res = await tenentService.updateTenantDetails(tenantId, payload);

            // Optionally, if the backend returns updated tenant, update local storage:
            // await saveSelectedTenant(res.data)  // implement if you have such util

            Alert.alert("Saved", res.data.message, [
                { text: "OK", onPress: () => router.back() },
            ]);
        } catch (e: any) {
            console.error("EditProfile save error:", e?.response?.data || e?.message || e);
            const msg =
                e?.response?.data?.message ||
                e?.response?.data?.title ||
                e?.response?.data ||
                "Could not save your changes.";
            Alert.alert("Error", String(msg));
        } finally {
            setSaving(false);
        }
    };


    if (loading) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator size="large" color={Colors.light.primary} />
            </View>
        );
    }

    return (
        <ScrollContainer>
            <View style={{ padding: 12, paddingBottom: 56, paddingTop: 12 }}>
                {/* Profile */}
                <Card title="Profile">
                    <Row>
                        <Input label="Business Name" value={form.name} onChangeText={(t) => setVal("name", t)} />
                    </Row>
                    <Row>
                        <Input label="Email" value={form.email} onChangeText={(t) => setVal("email", t)} keyboardType="email-address" error={!isValidEmail ? "Invalid email" : ""} />
                    </Row>
                    <Row>
                        <Input
                            label="Phone"
                            value={form.mobile}
                            onChangeText={(t) => setVal("mobile", t.replace(/[^0-9]/g, ""))}
                            keyboardType="phone-pad"
                            maxLength={10}
                            error={form.mobile && form.mobile.length !== 10 ? "Must be 10 digits" : ""}
                        />
                    </Row>
                    <Row>
                        <Input label="Domain" value={form.domain} onChangeText={(t) => setVal("domain", t)} placeholder="example.com" />
                    </Row>
                </Card>

                {/* Address */}
                <Card title="Address">
                    <Row twoCol>
                        <Input label="Street No" value={form.streetNo} onChangeText={(t) => setVal("streetNo", t)} />
                        <Input label="Near By" value={form.nearby} onChangeText={(t) => setVal("nearby", t)} />
                    </Row>
                    <Row>
                        <Input 
                            label="Street Address" 
                            value={form.streetAddress} 
                            onChangeText={(t) => setVal("streetAddress", t)} 
                            multiline 
                            scrollEnabled={false}
                        />
                    </Row>
                    <Row twoCol>
                        <Input label="City" value={form.city} onChangeText={(t) => setVal("city", t)} />
                        <Input label="State" value={form.state} onChangeText={(t) => setVal("state", t)} />
                    </Row>
                    <Row twoCol>
                        <Input label="Country" value={form.country} onChangeText={(t) => setVal("country", t)} />
                        <Input
                            label="Pin Code"
                            value={form.pinCode}
                            onChangeText={(t) => setVal("pinCode", t.replace(/[^0-9]/g, ""))}
                            keyboardType="numeric"
                            maxLength={6}
                        />
                    </Row>
                </Card>

                {/* Bank */}
                <Card title="Bank & Tax">
                    <Row twoCol>
                        <Input label="Account Holder Name" value={form.accountHolderName} onChangeText={(t) => setVal("accountHolderName", t)} />
                        <Input
                            label="Account Number"
                            value={form.accountNumber}
                            onChangeText={(t) => setVal("accountNumber", t.replace(/[^0-9]/g, ""))}
                            keyboardType="numeric"
                            maxLength={18}
                        />
                    </Row>
                    <Row twoCol>
                        <Input
                            label="IFSC Code"
                            value={form.ifscCode}
                            onChangeText={(t) => setVal("ifscCode", t.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                            maxLength={11}
                            placeholder="e.g. SNIB000123"
                        />
                        <Input label="Bank Name" value={form.bankName} onChangeText={(t) => setVal("bankName", t)} />
                    </Row>
                    <Row twoCol>
                        <Input label="Branch Name" value={form.branchName} onChangeText={(t) => setVal("branchName", t)} />
                        <Input
                            label="GST No"
                            value={form.gstNo}
                            onChangeText={(t) => setVal("gstNo", t.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                            maxLength={15}
                        />
                    </Row>
                </Card>
                <TouchableOpacity style={[styles.saveBtn, !canSave && { opacity: 0.6 }]} onPress={handleSave} >
                    {saving ? <ActivityIndicator color="#fff" /> : <RnText style={styles.saveText}>Save Changes</RnText>}
                </TouchableOpacity>
            </View>

            {saving && (
                <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color={Colors.light.primary} />
                </View>
            )}
        </ScrollContainer>
    );
}

/* ---------- tiny UI helpers ---------- */

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={styles.card}>
        <RnText style={styles.cardTitle}>{title}</RnText>
        <View style={{ gap: 10 }}>{children}</View>
    </View>
);

/* ---------- Row & Input (replace existing implementations) ---------- */

const Row = ({ children, twoCol = false }: { children: React.ReactNode; twoCol?: boolean }) => {
    const kids = React.Children.toArray(children);
    if (twoCol) {
        // Render exactly two columns: each child gets flex:1 and a small gap
        const left = kids[0] ?? null;
        const right = kids[1] ?? null;
        return (
            <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>{left}</View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>{right}</View>
            </View>
        );
    }

    // single column: stack children vertically and allow them to fill width
    return <View style={{ flexDirection: "column", gap: 8 }}>{kids.map((c, i) => <View key={i}>{c}</View>)}</View>;
};

const Input = ({
    label,
    value,
    onChangeText,
    keyboardType,
    placeholder,
    error,
    maxLength,
    multiline,
    scrollEnabled,
}: {
    label: string;
    value: string;
    onChangeText: (t: string) => void;
    keyboardType?: "default" | "email-address" | "numeric" | "phone-pad" | "url";
    placeholder?: string;
    error?: string;
    maxLength?: number;
    multiline?: boolean;
    scrollEnabled?: boolean;
}) => (
    <View style={{ width: "100%" }}>
        <RnText style={styles.label}>{label}</RnText>
        <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            keyboardType={keyboardType || "default"}
            style={[styles.input, !!error && { borderColor: "#ef4444" }, multiline && { height: 80, textAlignVertical: 'top' }]}
            placeholderTextColor="#9ca3af"
            maxLength={maxLength}
            multiline={multiline}
            scrollEnabled={scrollEnabled}
        />
        {!!error && <RnText style={styles.error}>{error}</RnText>}
    </View>
);


/* ---------- styles ---------- */

const styles = StyleSheet.create({
    loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: Colors.light.gray },

    card: {
        backgroundColor: "#fff",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        padding: 12,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 2,
        elevation: 1,
    },
    cardTitle: { fontWeight: "800", color: Colors.light.primary, marginBottom: 8 },

    row: { flexDirection: "row" },

    label: { fontSize: 12, fontWeight: "700", color: "#64748b", marginBottom: 6 },
    input: {
        borderWidth: 1,
        borderColor: "#e5e7eb",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        color: "#111827",
        backgroundColor: "#fff",
    },


    error: { color: "#b91c1c", fontSize: 11, marginTop: 4 },

    saveBtn: {
        backgroundColor: Colors.light.primary,
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: "center",
        marginTop: 6,
    },
    saveText: { color: "#fff", fontSize: 15, fontWeight: "800" },
    /* Loading overlay */
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.6)",
    },
});
