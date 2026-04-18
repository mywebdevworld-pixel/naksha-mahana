import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { maktabToEmail, MAKTAB_NAMES } from '../constants/maktabs';

export default function LoginScreen({ navigation }) {
  const { login, isAdmin } = useAuth();
  const [maktabInput, setMaktabInput] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const handleMaktabChange = (text) => {
    setMaktabInput(text);
    if (text.length > 1) {
      const filtered = MAKTAB_NAMES.filter((n) =>
        n.toLowerCase().includes(text.toLowerCase())
      );
      setSuggestions(filtered.slice(0, 5));
    } else {
      setSuggestions([]);
    }
  };

  const selectSuggestion = (name) => {
    setMaktabInput(name);
    setSuggestions([]);
  };

  const handleLogin = async () => {
    if (!maktabInput || !password) {
      Alert.alert('Error', 'Please enter maktab name and password');
      return;
    }
    const isAdminLogin = maktabInput.trim().toLowerCase() === 'admin';
    const email = isAdminLogin
      ? 'admin@nakshamahana.app'
      : maktabToEmail(maktabInput);
    setLoading(true);
    try {
      await login(email, password);
      // Navigate based on role
      if (isAdminLogin) {
        navigation.replace('AdminDashboard');
      } else {
        navigation.replace('Upload');
      }
    } catch (error) {
      Alert.alert('Login Failed', 'Invalid maktab name or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.inner}>
        <Text style={styles.appTitle}>نقشہ ماہانہ</Text>
        <Text style={styles.subtitle}>Naksha Mahana Portal</Text>

        <TextInput
          style={styles.input}
          placeholder="Maktab Name  (or 'Admin')"
          value={maktabInput}
          onChangeText={handleMaktabChange}
          autoCorrect={false}
        />

        {/* Autocomplete suggestions */}
        {suggestions.length > 0 && (
          <View style={styles.suggestions}>
            {suggestions.map((s) => (
              <TouchableOpacity key={s} onPress={() => selectSuggestion(s)} style={styles.suggestionItem}>
                <Text style={styles.suggestionText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Login</Text>}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.forgotBtn}
          onPress={() =>
            Alert.alert(
              'Forgot Password',
              'Please contact the admin to reset your password:\n\n📞 7889586702\n📞 7006212837',
              [{ text: 'OK' }]
            )
          }
        >
          <Text style={styles.forgotText}>Forgot Password?</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('Home')}>
          <Text style={styles.backText}>← Back to Home</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f8' },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  appTitle: {
    fontSize: 36, fontWeight: 'bold', textAlign: 'center', color: '#1a5276',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16, textAlign: 'center', color: '#5d6d7e', marginBottom: 36,
  },
  input: {
    backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 16,
    paddingVertical: 12, fontSize: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#d5d8dc', elevation: 1,
  },
  suggestions: {
    backgroundColor: '#fff', borderRadius: 8, borderWidth: 1,
    borderColor: '#d5d8dc', marginTop: -8, marginBottom: 12,
  },
  suggestionItem: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  suggestionText: { fontSize: 15, color: '#2c3e50' },
  button: {
    backgroundColor: '#1a5276', borderRadius: 10, paddingVertical: 14,
    alignItems: 'center', marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  forgotBtn: { alignItems: 'center', marginTop: 14 },
  forgotText: { color: '#1a5276', fontSize: 14, textDecorationLine: 'underline' },
  backBtn: { alignItems: 'center', marginTop: 16 },
  backText: { color: '#5d6d7e', fontSize: 15 },
});
