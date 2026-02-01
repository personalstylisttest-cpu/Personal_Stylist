import AsyncStorage from '@react-native-async-storage/async-storage';

export const saveSession = async (session: any) => {
  try {
    await AsyncStorage.setItem('ps_supabase_session', JSON.stringify(session));
  } catch (e) {
    // handle error
  }
};

export const getSession = async () => {
  try {
    const session = await AsyncStorage.getItem('ps_supabase_session');
    return session ? JSON.parse(session) : null;
  } catch (e) {
    return null;
  }
};

export const clearSession = async () => {
  try {
    await AsyncStorage.removeItem('ps_supabase_session');
  } catch (e) {
    // handle error
  }
};
