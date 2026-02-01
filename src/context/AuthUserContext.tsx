import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { UserProfile, FeedbackEvent, AuthState } from '@/types';
import { feedbackService, wardrobeService, uploadStatsService } from '@/services/database';
// RecommendationEngine removed with GPT wrapper; keep hooks minimal
import { authService } from '@/services/authService';
import { getSession, saveSession, clearSession } from '@/utils/session';
import { supabase } from '@/config/supabase';

type UserContextValue = {
	authState: AuthState;
	signIn: (email: string, password: string) => Promise<{ success: boolean; message: string }>;
	signUp: (userData: any) => Promise<{ success: boolean; message: string }>;
	signOut: () => Promise<void>;
	updateProfile: (updates: Partial<UserProfile>) => Promise<{ success: boolean; message: string }>;
	wardrobe: string[]; // item ids
	addToWardrobe: (id: string) => void;
	feedback: FeedbackEvent[];
	addFeedback: (event: FeedbackEvent) => void;
};

const UserContext = createContext<UserContextValue | undefined>(undefined);

const PROFILE_KEY = 'ps_profile';
const WARDROBE_KEY = 'ps_wardrobe';
const FEEDBACK_KEY = 'ps_feedback';

export const UserProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
	const [authState, setAuthState] = useState<AuthState>({
		isAuthenticated: false,
		user: null,
		loading: true,
		error: null,
	});
	const [wardrobe, setWardrobe] = useState<string[]>([]);
	const [feedback, setFeedback] = useState<FeedbackEvent[]>([]);

	// Load user data on app start
	useEffect(() => {
		(async () => {
			try {
				// Restore Supabase session from AsyncStorage
				const savedSession = await getSession();
				if (savedSession) {
					// Set session in Supabase client
					await supabase.auth.setSession(savedSession);
					// Get user from session
					const user = savedSession.user || (savedSession.currentSession && savedSession.currentSession.user) || null;
					setAuthState({
						isAuthenticated: !!user,
						user,
						loading: false,
						error: null,
					});
				} else {
					setAuthState({
						isAuthenticated: false,
						user: null,
						loading: false,
						error: null,
					});
				}
			} catch (error) {
				console.error('Error loading user session:', error);
				setAuthState({
					isAuthenticated: false,
					user: null,
					loading: false,
					error: 'Failed to load user session',
				});
			}
		})();
	}, []);

	const signIn = async (email: string, password: string): Promise<{ success: boolean; message: string }> => {
		try {
			setAuthState(prev => ({ ...prev, loading: true, error: null }));

			// Sign in user
			const signInResult = await authService.signIn({ email, password });
			if (signInResult.success && signInResult.user) {
				// Persist session to AsyncStorage
				const { data: sessionData } = await supabase.auth.getSession();
				if (sessionData?.session) {
					await saveSession(sessionData.session);
				}
				setAuthState({
					isAuthenticated: true,
					user: signInResult.user,
					loading: false,
					error: null,
				});
				return { success: true, message: signInResult.message };
			} else {
				setAuthState(prev => ({ ...prev, loading: false, error: signInResult.message }));
				return { success: false, message: signInResult.message };
			}
		} catch (error) {
			const errorMessage = 'An error occurred during sign in';
			setAuthState(prev => ({ ...prev, loading: false, error: errorMessage }));
			return { success: false, message: errorMessage };
		}
	};

	const signUp = async (userData: any): Promise<{ success: boolean; message: string }> => {
		try {
			setAuthState(prev => ({ ...prev, loading: true, error: null }));

			const result = await authService.signUp(userData);
			if (result.success && result.user) {
				// Store user data locally
				// ...removed AsyncStorage setItem...
				
				// Initialize upload stats for new user
                await uploadStatsService.initializeUploadStats(result.user.id!);
				
				setAuthState({
					isAuthenticated: true,
					user: result.user,
					loading: false,
					error: null,
				});

				return { success: true, message: result.message };
			} else {
				setAuthState(prev => ({ ...prev, loading: false, error: result.message }));
				return { success: false, message: result.message };
			}
		} catch (error) {
			const errorMessage = 'An error occurred during sign up';
			setAuthState(prev => ({ ...prev, loading: false, error: errorMessage }));
			return { success: false, message: errorMessage };
		}
	};

	const signOut = async (): Promise<void> => {
		try {
			// Clear session from AsyncStorage
			await clearSession();
			// Reset state
			setAuthState({
				isAuthenticated: false,
				user: null,
				loading: false,
				error: null,
			});
			setWardrobe([]);
			setFeedback([]);
		} catch (error) {
			console.error('Error signing out:', error);
		}
	};

	const updateProfile = async (updates: Partial<UserProfile>): Promise<{ success: boolean; message: string }> => {
		try {
			if (!authState.user?.id) {
				return { success: false, message: 'No user logged in' };
			}

			const result = await authService.updateProfile(authState.user.id, updates);
			if (result.success) {
				// Update local user data
				const updatedUser = { ...authState.user, ...updates };
				// ...removed AsyncStorage setItem...
				
				setAuthState(prev => ({
					...prev,
					user: updatedUser,
				}));

				return { success: true, message: result.message };
			} else {
				return { success: false, message: result.message };
			}
		} catch (error) {
			return { success: false, message: 'An error occurred while updating profile' };
		}
	};

const addToWardrobe = async (id: string) => {
    setWardrobe(prev => {
        const next = prev.includes(id) ? prev : [...prev, id];
		// ...removed AsyncStorage setItem...
        return next;
    });
    // Persist to Supabase and adjust online weights when possible
    try {
        const userId = authState.user?.id as any;
        if (userId) {
            await wardrobeService.addToWardrobe(userId, id);
            await feedbackService.addFeedback(userId, { itemId: id, action: 'add_to_wardrobe' });
        }
    } catch (e) {
        // ignore
    }
};

const addFeedback = async (event: FeedbackEvent) => {
    setFeedback(prev => {
        const next = [...prev, event];
		// ...removed AsyncStorage setItem...
        return next;
    });
    // Persist to Supabase and adjust online weights when possible
    try {
        const userId = authState.user?.id as any;
        if (userId) {
            await feedbackService.addFeedback(userId, event);
        }
    } catch (e) {
        // ignore
    }
};

	const value = useMemo(
		() => ({ 
			authState, 
			signIn, 
			signUp, 
			signOut, 
			updateProfile,
			wardrobe, 
			addToWardrobe, 
			feedback, 
			addFeedback 
		}),
		[authState, wardrobe, feedback]
	);

	return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};


export const useUser = () => {
	const ctx = useContext(UserContext);
	if (!ctx) throw new Error('useUser must be used within UserProvider');
	return ctx;
};

// Alias for compatibility with screens expecting useAuthUserContext
export const useAuthUserContext = useUser;
