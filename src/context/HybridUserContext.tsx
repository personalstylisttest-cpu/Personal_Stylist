import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { UserProfile, FeedbackEvent } from '@/types';
import { userService, wardrobeService, feedbackService } from '@/services/database';

type HybridUserContextValue = {
	profile: UserProfile | null;
	setProfile: (p: UserProfile) => Promise<void>;
	wardrobe: string[]; // item ids
	addToWardrobe: (id: string) => Promise<void>;
	removeFromWardrobe: (id: string) => Promise<void>;
	feedback: FeedbackEvent[];
	addFeedback: (event: FeedbackEvent) => Promise<void>;
	userId: string | null;
	setUserId: (id: string) => void;
	loading: boolean;
	error: string | null;
	isOnline: boolean;
	syncData: () => Promise<void>;
};

const HybridUserContext = createContext<HybridUserContextValue | undefined>(undefined);

const PROFILE_KEY = 'ps_profile';
const WARDROBE_KEY = 'ps_wardrobe';
const FEEDBACK_KEY = 'ps_feedback';
const USER_ID_KEY = 'ps_user_id';

export const HybridUserProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
	const [profile, setProfileState] = useState<UserProfile | null>(null);
	const [wardrobe, setWardrobe] = useState<string[]>([]);
	const [feedback, setFeedback] = useState<FeedbackEvent[]>([]);
	const [userId, setUserIdState] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [isOnline, setIsOnline] = useState(true);

    // Check online status (web-only). React Native does not have window listeners.
    useEffect(() => {
        if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            const checkOnlineStatus = () => {
                // navigator.onLine is web-only; default to true if unavailable
                // @ts-ignore - navigator may not include onLine in TS lib
                const online = typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
                setIsOnline(online);
            };
            window.addEventListener('online', checkOnlineStatus);
            window.addEventListener('offline', checkOnlineStatus);
            checkOnlineStatus();
            return () => {
                window.removeEventListener('online', checkOnlineStatus);
                window.removeEventListener('offline', checkOnlineStatus);
            };
        }
        // On native platforms, assume online; syncing functions are guarded
        setIsOnline(true);
    }, []);

	// Load data from local storage on mount
	useEffect(() => {
		const loadLocalData = async () => {
			try {
				const [p, w, f, uid] = await Promise.all([
					  // ...removed AsyncStorage getItem...
				]);
				
				if (p) setProfileState(JSON.parse(p));
				if (w) setWardrobe(JSON.parse(w));
				if (f) setFeedback(JSON.parse(f));
				if (uid) setUserIdState(uid);
			} catch (err) {
				console.error('Error loading local data:', err);
			}
		};

		loadLocalData();
	}, []);

	// Sync with database when online
	useEffect(() => {
		if (isOnline && userId) {
			syncData();
		}
	}, [isOnline, userId]);

	const setUserId = async (id: string) => {
		setUserIdState(id);
		// ...removed AsyncStorage setItem...
		
		if (isOnline) {
			await syncData();
		}
	};

	const syncData = async () => {
		if (!userId || !isOnline) return;

		setLoading(true);
		setError(null);

		try {
			const [profileData, wardrobeData, feedbackData] = await Promise.all([
				userService.getProfile(userId),
				wardrobeService.getWardrobe(userId),
				feedbackService.getFeedback(userId),
			]);

			// Update local state
			if (profileData) setProfileState(profileData);
			if (wardrobeData) setWardrobe(wardrobeData);
			if (feedbackData) setFeedback(feedbackData);

			// Update local storage
			await Promise.all([
				  // ...removed AsyncStorage setItem...
			]);
		} catch (err) {
			setError('Failed to sync data');
			console.error('Error syncing data:', err);
		} finally {
			setLoading(false);
		}
	};

	const setProfile = async (p: UserProfile) => {
		// Update local state immediately
		setProfileState(p);
		// ...removed AsyncStorage setItem...

		// Sync with database if online
		if (isOnline && userId) {
			try {
				const success = await userService.saveProfile(userId, p);
				if (!success) {
					setError('Failed to sync profile to database');
				}
			} catch (err) {
				setError('Failed to sync profile to database');
				console.error('Error syncing profile:', err);
			}
		}
	};

	const addToWardrobe = async (id: string) => {
		// Update local state immediately
		setWardrobe(prev => prev.includes(id) ? prev : [...prev, id]);
		// ...removed AsyncStorage setItem...

		// Sync with database if online
		if (isOnline && userId) {
			try {
				const success = await wardrobeService.addToWardrobe(userId, id);
				if (!success) {
					setError('Failed to sync wardrobe to database');
				}
			} catch (err) {
				setError('Failed to sync wardrobe to database');
				console.error('Error syncing wardrobe:', err);
			}
		}
	};

	const removeFromWardrobe = async (id: string) => {
		// Update local state immediately
		const newWardrobe = wardrobe.filter(itemId => itemId !== id);
		setWardrobe(newWardrobe);
		// ...removed AsyncStorage setItem...

		// Sync with database if online
		if (isOnline && userId) {
			try {
				const success = await wardrobeService.removeFromWardrobe(userId, id);
				if (!success) {
					setError('Failed to sync wardrobe to database');
				}
			} catch (err) {
				setError('Failed to sync wardrobe to database');
				console.error('Error syncing wardrobe:', err);
			}
		}
	};

	const addFeedback = async (event: FeedbackEvent) => {
		// Update local state immediately
		const newFeedback = [...feedback, event];
		setFeedback(newFeedback);
		await AsyncStorage.setItem(FEEDBACK_KEY, JSON.stringify(newFeedback));

		// Sync with database if online
		if (isOnline && userId) {
			try {
				const success = await feedbackService.addFeedback(userId, event);
				if (!success) {
					setError('Failed to sync feedback to database');
				}
			} catch (err) {
				setError('Failed to sync feedback to database');
				console.error('Error syncing feedback:', err);
			}
		}
	};

	const value = useMemo(
		() => ({ 
			profile, 
			setProfile, 
			wardrobe, 
			addToWardrobe, 
			removeFromWardrobe,
			feedback, 
			addFeedback, 
			userId, 
			setUserId, 
			loading, 
			error,
			isOnline,
			syncData
		}),
		[profile, wardrobe, feedback, userId, loading, error, isOnline]
	);

	return <HybridUserContext.Provider value={value}>{children}</HybridUserContext.Provider>;
};

export const useHybridUser = () => {
	const ctx = useContext(HybridUserContext);
	if (!ctx) throw new Error('useHybridUser must be used within HybridUserProvider');
	return ctx;
};
