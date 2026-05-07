import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getRealm } from './src/storage/realmStorage';

import DashboardScreen from './src/screens/DashboardScreen';
import StaffListScreen from './src/screens/StaffListScreen';
import AddEditStaffScreen from './src/screens/AddEditStaffScreen';
import AttendanceScreen from './src/screens/AttendanceScreen';
import SiteListScreen from './src/screens/SiteListScreen';
import CreateSiteScreen from './src/screens/CreateSiteScreen';
import AssignStaffScreen from './src/screens/AssignStaffScreen';
import StaffReportScreen from './src/screens/StaffReportScreen';
import SiteBillScreen from './src/screens/SiteBillScreen';
import ScheduleSiteScreen from './src/screens/ScheduleSiteScreen';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: '#1a73e8' },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '600' },
};

export default function App() {
  // Open the Realm database eagerly on app start to avoid cold-start
  // latency on the first data access.
  useEffect(() => {
    getRealm();
  }, []);

  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Stack.Navigator screenOptions={screenOptions}>
        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="StaffList"
          component={StaffListScreen}
          options={{ title: 'Staff' }}
        />
        <Stack.Screen
          name="AddEditStaff"
          component={AddEditStaffScreen}
          options={{ title: 'Staff Details' }}
        />
        <Stack.Screen
          name="Attendance"
          component={AttendanceScreen}
          options={{ title: 'Attendance' }}
        />
        <Stack.Screen
          name="SiteList"
          component={SiteListScreen}
          options={{ title: 'Sites' }}
        />
        <Stack.Screen
          name="CreateSite"
          component={CreateSiteScreen}
          options={{ title: 'Site Details' }}
        />
        <Stack.Screen
          name="AssignStaff"
          component={AssignStaffScreen}
          options={{ title: 'Assign Staff' }}
        />
        <Stack.Screen
          name="StaffReport"
          component={StaffReportScreen}
          options={{ title: 'Staff Report' }}
        />
        <Stack.Screen
          name="SiteBill"
          component={SiteBillScreen}
          options={{ title: 'Site Bill' }}
        />
        <Stack.Screen
          name="ScheduleSite"
          component={ScheduleSiteScreen}
          options={{ title: 'Schedule Site' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
