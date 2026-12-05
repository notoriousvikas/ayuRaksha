import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList } from '../types';
import { useAuth } from '../context/AuthContext';
import { HomeScreen } from '../screens/home/HomeScreen';
import { EmergencyHistoryScreen } from '../screens/history/EmergencyHistoryScreen';
import { AmbulanceDispatchScreen } from '../screens/provider/AmbulanceDispatchScreen';
import { MedicalIdScreen } from '../screens/medical-id/MedicalIdScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { COLORS } from '../theme/tokens';

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabNavigator() {
  const { user } = useAuth();
  const isProviderUser = Boolean(
    user?.role && ['provider', 'driver', 'paramedic', 'admin'].includes(user.role)
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Emergencies') {
            iconName = focused ? 'pulse' : 'pulse-outline';
          } else if (route.name === 'Dispatch') {
            iconName = focused ? 'car-sport' : 'car-sport-outline';
          } else if (route.name === 'MedicalId') {
            iconName = focused ? 'medical' : 'medical-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen
        name="Emergencies"
        component={EmergencyHistoryScreen}
        options={{ title: 'Emergencies' }}
      />
      {isProviderUser ? (
        <Tab.Screen
          name="Dispatch"
          component={AmbulanceDispatchScreen}
          options={{ title: 'Dispatch' }}
        />
      ) : null}
      <Tab.Screen
        name="MedicalId"
        component={MedicalIdScreen}
        options={{ title: 'Medical ID' }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}
