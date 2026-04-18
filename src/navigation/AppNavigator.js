import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import UploadScreen from '../screens/UploadScreen';
import AdminDashboard from '../screens/AdminDashboard';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1a5276" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Public home — always accessible */}
        <Stack.Screen name="Home" component={HomeScreen} />

        {/* Login screen (pushed when user taps Upload without being logged in) */}
        <Stack.Screen name="Login" component={LoginScreen} />

        {/* Admin dashboard (pushed after admin login) */}
        <Stack.Screen name="AdminDashboard" component={AdminDashboard} />

        {/* Upload screen (pushed after maktab login) */}
        <Stack.Screen
          name="Upload"
          component={UploadScreen}
          options={{
            headerShown: true,
            title: 'Upload Naksha Mahana',
            headerStyle: { backgroundColor: '#1a5276' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
        <Stack.Screen
          name="ChangePassword"
          component={ChangePasswordScreen}
          options={{
            headerShown: true,
            title: 'Change Password',
            headerStyle: { backgroundColor: '#1a5276' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
