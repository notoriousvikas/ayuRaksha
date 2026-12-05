import React from 'react';
import { LinkingOptions, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Linking from 'expo-linking';
import { RootStackParamList } from '../types';
import { APP_CONFIG } from '../constants/config';
import { useAuth } from '../context/AuthContext';
import { SplashScreen } from '../screens/splash/SplashScreen';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { SosActivationScreen } from '../screens/emergency/SosActivationScreen';
import { SearchingAmbulanceScreen } from '../screens/emergency/SearchingAmbulanceScreen';
import { AmbulanceConfirmedScreen } from '../screens/emergency/AmbulanceConfirmedScreen';
import { LiveTrackingScreen } from '../screens/tracking/LiveTrackingScreen';
import { EmergencyContactsScreen } from '../screens/contacts/EmergencyContactsScreen';
import { EmergencyDetailScreen } from '../screens/history/EmergencyDetailScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/'), `${APP_CONFIG.deepLinkScheme}://`],
  config: {
    screens: {
      MainTabs: {
        screens: {
          Home: 'home',
          Emergencies: 'emergencies',
          Dispatch: 'dispatch',
          MedicalId: 'medical-id',
          Profile: 'profile',
        },
      },
      SosActivation: 'sos',
      LiveTracking: 'tracking/:bookingId',
      EmergencyContacts: 'contacts',
      EmergencyDetail: 'emergency/:bookingId',
    },
  },
};

export function RootNavigator() {
  const { isInitializing, isOnboardingComplete, isAuthenticated, isGuest } = useAuth();

  if (isInitializing) {
    return <SplashScreen />;
  }

  const canEnterApp = isAuthenticated || isGuest;

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isOnboardingComplete ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : !canEnterApp ? (
          <Stack.Screen name="AuthStack" component={AuthNavigator} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabNavigator} />
            <Stack.Screen
              name="SosActivation"
              component={SosActivationScreen}
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="SearchingAmbulance"
              component={SearchingAmbulanceScreen}
              options={{ gestureEnabled: false }}
            />
            <Stack.Screen name="AmbulanceConfirmed" component={AmbulanceConfirmedScreen} />
            <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
            <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
            <Stack.Screen name="EmergencyDetail" component={EmergencyDetailScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
