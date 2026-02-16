import React, { useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { TodayScreen } from '../screens/TodayScreen';
import { CalendarScreen } from '../screens/CalendarScreen';
import { DayDetailScreen } from '../screens/DayDetailScreen';
import { SummaryScreen } from '../screens/SummaryScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { View } from 'react-native';

const Tab = createBottomTabNavigator();

function CalendarTab() {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (selectedDate) {
    return (
      <DayDetailScreen
        date={selectedDate}
        onBack={() => setSelectedDate(null)}
      />
    );
  }

  return <CalendarScreen onSelectDate={setSelectedDate} />;
}

export function AppNavigator() {
  const { role } = useAuth();

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName: keyof typeof Ionicons.glyphMap = 'help-circle';
            if (route.name === 'Today') {
              iconName = focused ? 'today' : 'today-outline';
            } else if (route.name === 'Calendar') {
              iconName = focused ? 'calendar' : 'calendar-outline';
            } else if (route.name === 'Summary') {
              iconName = focused ? 'stats-chart' : 'stats-chart-outline';
            } else if (route.name === 'Settings' || route.name === 'Profile') {
              iconName = focused ? 'settings' : 'settings-outline';
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: '#4A90D9',
          tabBarInactiveTintColor: '#9E9E9E',
          headerStyle: {
            backgroundColor: '#fff',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 4,
            elevation: 2,
          },
          headerTitleStyle: {
            fontWeight: '700',
            color: '#212121',
          },
        })}
      >
        <Tab.Screen
          name="Today"
          component={TodayScreen}
          options={{ headerTitle: 'Today' }}
        />
        <Tab.Screen
          name="Calendar"
          component={CalendarTab}
          options={{ headerTitle: 'Calendar – 2026' }}
        />
        <Tab.Screen
          name="Summary"
          component={SummaryScreen}
          options={{ headerTitle: 'Summary' }}
        />
        <Tab.Screen
          name={role === 'admin' ? 'Settings' : 'Profile'}
          component={SettingsScreen}
          options={{
            headerTitle: role === 'admin' ? 'Settings' : 'Profile & Help',
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
