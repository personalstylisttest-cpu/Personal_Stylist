import { supabase } from '@/config/supabase';
import { UserProfile, SignUpData, SignInData } from '@/types';
import * as Crypto from 'expo-crypto';

export class AuthService {
  // Phone number logic removed

  // Check if email exists
  async checkEmailExists(email: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .limit(1);
      if (error) {
        console.error('Error checking email:', error);
        return false;
      }
      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking email existence:', error);
      return false;
    }
  }

  // Sign up new user
  async signUp(signUpData: SignUpData & { password: string }): Promise<{ success: boolean; user?: UserProfile; message: string }> {
    try {
      // Check if email already exists
      const emailExists = await this.checkEmailExists(signUpData.email);
      if (emailExists) {
        return { success: false, message: 'Email already registered' };
      }

      // Generate user ID
      const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Hash password using SHA256
      const passwordHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, signUpData.password);

      // Create user profile (only fields present in signUpData)
      const userProfile: UserProfile = {
        id: userId,
        email: signUpData.email,
        preferredStyles: signUpData.preferredStyles,
        category: '',
        size: '',
        budget: { min: 0, max: 0 },
        gender: 'Male',
        age: 0,
        location: signUpData.location || '',
        climate: 'hot',
        bodyType: 'Rectangle',
        skinShadeKey: signUpData.skinShadeKey,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      };

      // Insert user into database (only fields present in signUpData)
      const { data, error } = await supabase
        .from('users')
        .insert({
          id: userId,
          email: signUpData.email,
          password_hash: passwordHash,
          preferred_styles: signUpData.preferredStyles,
          gender: 'Male',
          skin_shade_key: signUpData.skinShadeKey,
          location: signUpData.location || '',
          climate: signUpData.climate || 'hot',
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating user:', error);
        return { success: false, message: 'Failed to create user account' };
      }

      return { success: true, user: userProfile, message: 'Account created successfully' };
    } catch (error) {
      console.error('Error signing up:', error);
      return { success: false, message: 'An error occurred during sign up' };
    }
  }

  // Sign in existing user
  async signIn(signInData: SignInData & { password: string }): Promise<{ success: boolean; user?: UserProfile; message: string }> {
    try {
      // Get user data by email only
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', signInData.email)
        .limit(1);
      if (error) {
        return { success: false, message: 'Database error: ' + error.message };
      }
      if (!data || data.length === 0) {
        return { success: false, message: 'User not found' };
      }
      const user = data[0];
      // Compare password
      const candidate = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, signInData.password);
      if (candidate !== (user.password_hash || '')) {
        return { success: false, message: 'Invalid email or password' };
      }
      // Update last login
      await supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', user.id);
      // Convert database format to UserProfile (provide safe defaults for all fields)
      const userProfile: UserProfile = {
        id: user.id || '',
        email: user.email || '',
        preferredStyles: user.preferred_styles || [],
        category: user.category || '',
        size: user.size || '',
        budget: {
          min: typeof user.budget_min === 'number' ? user.budget_min : 0,
          max: typeof user.budget_max === 'number' ? user.budget_max : 0,
        },
        gender: user.gender || 'Male',
        age: typeof user.age === 'number' ? user.age : 0,
        location: user.location || '',
        climate: user.climate || 'hot',
        bodyType: user.body_type || 'Rectangle',
        skinShadeKey: user.skin_shade_key || 'shade_5',
        createdAt: user.created_at || new Date().toISOString(),
        updatedAt: user.updated_at || new Date().toISOString(),
        lastLogin: user.last_login || new Date().toISOString(),
      };
      return { success: true, user: userProfile, message: 'Signed in successfully' };
    } catch (error) {
      return { success: false, message: 'An error occurred during sign in' };
    }
  }

  // Update user profile
  async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<{ success: boolean; message: string }> {
    try {
      const updateData: any = {};
      
      if (updates.preferredStyles) updateData.preferred_styles = updates.preferredStyles;
      if (updates.category) updateData.category = updates.category;
      if (updates.size) updateData.size = updates.size;
      if (updates.budget) {
        updateData.budget_min = updates.budget.min;
        updateData.budget_max = updates.budget.max;
      }
      if (updates.age) updateData.age = updates.age;
      if (updates.location) updateData.location = updates.location;
      if (updates.climate) updateData.climate = updates.climate;
      if (updates.bodyType) updateData.body_type = updates.bodyType;
      if (updates.skinShadeKey) updateData.skin_shade_key = updates.skinShadeKey;

      const { error } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId);

      if (error) {
        console.error('Error updating profile:', error);
        return { success: false, message: 'Failed to update profile' };
      }

      return { success: true, message: 'Profile updated successfully' };
    } catch (error) {
      console.error('Error updating profile:', error);
      return { success: false, message: 'An error occurred while updating profile' };
    }
  }
}

export const authService = new AuthService();
