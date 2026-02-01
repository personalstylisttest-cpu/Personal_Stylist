import 'react-native-gesture-handler';
import { supabase } from './src/config/supabase';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { useColorScheme, View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { UserProvider, useUser } from '@/context/AuthUserContext';
import SignUpScreen from '@/screens/Auth/SignUpScreen';
import SignInScreen from '@/screens/Auth/SignInScreen';
import OnboardingScreen from '@/screens/Onboarding/OnboardingScreen';
import HomeScreen from '@/screens/HomeScreen';
import GlowUpScreen from '@/screens/GlowUpScreen';
import TripPlannerFormScreen from '@/screens/TripPlannerFormScreen';
import TripPlannerResultScreen from '@/screens/TripPlannerResultScreen';
import WardrobeScreen from '@/screens/WardrobeScreen';
import ShopScreen from '@/screens/ShopScreen';
import MyAppScreen from '@/screens/MyAppScreen';
import WardrobeRevealScreen from '@/screens/WardrobeRevealScreen';
import PersonalStylistChatScreen from '@/screens/PersonalStylistChatScreen';

type RootStackParamList = {
  SignUp: undefined;
  SignIn: undefined;
  Onboarding: undefined;
  MainTabs: undefined;
  WardrobeReveal: { initialCategory?: 'Top' | 'Bottom' | 'Shoes' } | undefined;
  PersonalStylistChat: undefined;
};

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

export const navigationRef = createNavigationContainerRef<any>();

function HeaderAvatarButton({ userName }: { userName: string }) {
  const { authState, signOut } = useUser();
  const [visible, setVisible] = useState(false);

  const handleLogout = async () => {
    setVisible(false);
    await signOut();
    if (navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: 'SignUp' }] });
    }
  };

  return (
    <>
      <TouchableOpacity onPress={() => setVisible(true)} accessibilityLabel="Open profile">
        <View style={headerStyles.avatarCircle}>
          <Text style={headerStyles.avatarIcon}>👤</Text>
        </View>
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <View style={headerStyles.modalBackdrop}>
          <View style={headerStyles.modalCard}>
            <Text style={headerStyles.modalTitle}>Profile</Text>
            {authState.user && (
              <>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Phone</Text><Text style={headerStyles.value}>{authState.user.phoneNumber}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Styles</Text><Text style={headerStyles.value}>{authState.user.preferredStyles?.join(', ') || '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Category</Text><Text style={headerStyles.value}>{authState.user.category || '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Size</Text><Text style={headerStyles.value}>{String(authState.user.size || '-')}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Budget</Text><Text style={headerStyles.value}>{`₹${authState.user.budget?.min ?? '-'} - ₹${authState.user.budget?.max ?? '-'}`}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Age</Text><Text style={headerStyles.value}>{authState.user.age ?? '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Location</Text><Text style={headerStyles.value}>{authState.user.location || '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Climate</Text><Text style={headerStyles.value}>{authState.user.climate || '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Body Type</Text><Text style={headerStyles.value}>{authState.user.bodyType || '-'}</Text></View>
                <View style={headerStyles.row}><Text style={headerStyles.label}>Skin Shade</Text><Text style={headerStyles.value}>{authState.user.skinShadeKey || '-'}</Text></View>
              </>
            )}

            <View style={headerStyles.actions}>
              <TouchableOpacity style={headerStyles.secondary} onPress={() => setVisible(false)}>
                <Text style={headerStyles.secondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={headerStyles.primary} onPress={handleLogout}>
                <Text style={headerStyles.primaryText}>Log out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const headerStyles = StyleSheet.create({
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#e9ecef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    color: '#495057',
    fontWeight: '700',
  },
  avatarIcon: {
    fontSize: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    color: '#212529',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
  },
  label: {
    color: '#6c757d',
    fontSize: 14,
  },
  value: {
    color: '#212529',
    fontSize: 14,
    maxWidth: '60%',
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  secondary: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#e9ecef',
  },
  secondaryText: {
    color: '#212529',
    fontWeight: '600',
  },
  primary: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#dc3545',
  },
  primaryText: {
    color: '#fff',
    fontWeight: '700',
  },
});

function MainTabs() {
  const { authState } = useUser();
  const [userName, setUserName] = React.useState(authState.user?.name || authState.user?.email || '');

  React.useEffect(() => {
    console.log('MainTabs useEffect triggered, authState.user:', authState.user.id);
    async function fetchUserNameFromDB() {
      if (authState.user?.id) {
        const { data, error } = await supabase
          .from('users')
          .select('id, name, email')
          .eq('id', authState.user.id)
          .single();

        if (data && typeof data.name === 'string' && data.name.trim().length > 0) {
          setUserName(data.name.trim());
        } else if (data && typeof data.email === 'string') {
          setUserName(data.email);
        } else {
          setUserName('');
        }
      } else {
        console.log('authState.user?.id is missing, not fetching user name from DB');
      }
    }
    fetchUserNameFromDB();
  }, [authState.user?.id]);
  return (
    <Tab.Navigator
      id={undefined}
      screenOptions={({ route }) => ({
        headerRight: () => <HeaderAvatarButton userName={userName} />, 
        headerRightContainerStyle: { paddingRight: 12 },
        tabBarIcon: ({ color, size }) => {
          let icon = '';
          switch (route.name) {
            case 'Home':
              icon = '🏠';
              break;
            case 'AI Stylist':
              icon = '🤖';
              break;
            case 'Wardrobe':
              icon = '🧥';
              break;
            case 'Shop':
              icon = '🛒';
              break;
            default:
              icon = '❓';
          }
          return <Text style={{ fontSize: size || 20, color }}>{icon}</Text>;
        },
      })}
    >
      <Tab.Screen name="Home" component={MyAppScreen} options={{ headerTitle: () => <Text style={{ fontSize: 22, fontWeight: '700', color: '#222' }}>Hello, <Text style={{ fontWeight: '700' }}>{userName}</Text></Text> }} />
      <Tab.Screen name="AI Stylist" component={HomeScreen} options={{ headerTitle: () => <Text style={{ fontSize: 22, fontWeight: '700', color: '#222' }}>Hello, <Text style={{ fontWeight: '700' }}>{userName}</Text></Text> }}  />
      <Tab.Screen name="Wardrobe" component={WardrobeScreen} options={{ headerTitle: () => <Text style={{ fontSize: 22, fontWeight: '700', color: '#222' }}>Hello, <Text style={{ fontWeight: '700' }}>{userName}</Text></Text> }}  />
      <Tab.Screen name="Shop" component={ShopScreen} options={{ headerTitle: () => <Text style={{ fontSize: 22, fontWeight: '700', color: '#222' }}>Hello, <Text style={{ fontWeight: '700' }}>{userName}</Text></Text> }}  />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { authState } = useUser();
  const colorScheme = useColorScheme();

  return (
    <NavigationContainer ref={navigationRef} theme={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator id={undefined} screenOptions={{ headerShown: false }}>
        {authState.isAuthenticated ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="WardrobeReveal" component={WardrobeRevealScreen} />
            <Stack.Screen name="PersonalStylistChat" component={PersonalStylistChatScreen} />
            <Stack.Screen name="GlowUpScreen" component={GlowUpScreen} />
            <Stack.Screen name="TripPlannerForm" component={TripPlannerFormScreen} />
            <Stack.Screen name="TripPlannerResult" component={TripPlannerResultScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="SignUp" component={SignUpScreen} />
            <Stack.Screen name="SignIn" component={SignInScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <UserProvider>
      <AppNavigator />
    </UserProvider>
  );;
}
