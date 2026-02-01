// Helper to get a unique user key for dependency array
const getUserKey = (profile: any) => {
	if (!profile) return 'no-profile';
	if ('email' in profile && profile.email) return `email:${profile.email}`;
	if ('id' in profile && profile.id) return `id:${profile.id}`;
	return 'unknown-profile';
};
import React, { useState, useRef, useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';

import { useUser } from '../context/AuthUserContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MLService } from '../ml';
import { GptChatbotService } from '../services/gptChatbot';
import { supabase } from '../config/supabase';
import { wardrobePhotoService } from '../services/database';
import * as ImagePicker from 'expo-image-picker';

// ChatMessage type/interface definition (should match usage)
interface ChatMessage {
	id: string;
	text: string;
	isUser: boolean;
	timestamp: Date;
	recommendations?: any[];
	fashionTip?: any;
	outfitSuggestion?: any;
	messageType?: string;
}


import { 
	View, 
	Text, 
	TextInput, 
	TouchableOpacity, 
	StyleSheet, 
	FlatList, 
	Image, 
	KeyboardAvoidingView, 
	Platform, 
	Alert, 
	ScrollView 
} from 'react-native';


// ...rest of the file remains unchanged...

export default function HomeScreen() {
	const { authState, addFeedback, addToWardrobe, wardrobe, feedback } = useUser();
	const profile = authState.user;
	const DEFAULT_WELCOME_MESSAGE: ChatMessage = {
		id: '1',
		text: "Hi! I'm your personal outfit assistant. I can help you create perfect outfits from your wardrobe for any occasion. Tell me where you're going and I'll suggest the best outfit from your collection!",
		isUser: false,
		timestamp: new Date()
	};

	// Helper to get user-specific chat key

	const getChatKey = (profile: any) => {
		if (!profile) return 'chat_history_default';
		// Prefer email, fallback to id
		return `chat_history_${profile.email || profile.id || 'default'}`;
	};

	// Section selection state
	const [selectedSection, setSelectedSection] = useState<'personal_stylist' | 'glow_up' | 'trip_planner' | null>(null);
	// Fix navigation type error
	// @ts-ignore
	const navigation = useNavigation<any>();

	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [inputText, setInputText] = useState('');
	const [isTyping, setIsTyping] = useState(false);
	const [topStyles, setTopStyles] = useState<any[]>([]);
	const flatListRef = useRef<FlatList>(null);

	// Ensure FlatList scrolls to bottom when messages update (fixes hidden input after long assistant replies)
	useEffect(() => {
		const t = setTimeout(() => {
			try {
				flatListRef.current?.scrollToEnd({ animated: true } as any);
			} catch (e) {
				flatListRef.current?.scrollToOffset?.({ offset: 999999, animated: true } as any);
			}
		}, 120);

		return () => clearTimeout(t);
	}, [messages]);


	// Load chat history from Supabase and hydrate AI messages with images
	useEffect(() => {
		const loadInitialData = async () => {
			if (!profile?.id) {
				setMessages([DEFAULT_WELCOME_MESSAGE]);
				return;
			}
			try {
				const { data, error } = await supabase
					.from('chat_messages')
					.select('*')
					.eq('user_id', profile.id)
					.order('timestamp', { ascending: true });
				if (error || !data || data.length === 0) {
					setMessages([DEFAULT_WELCOME_MESSAGE]);
					return;
				}
				// Hydrate AI messages with recommendations if needed
				const hydrated = await Promise.all(data.map(async (msg: any) => {
					if (!msg.is_user && Array.isArray(msg.suggested_item_ids) && msg.suggested_item_ids.length > 0) {
						const recommendations = await Promise.all(msg.suggested_item_ids.map(async (id: string) => {
							try {
								const extracted = await wardrobePhotoService.getExtractedItemByCompositeId(id);
								let image = extracted?.cropped_url || extracted?.image_url || extracted?.extracted_image_url || null;
								if (image && typeof image === 'string') {
									if (image.startsWith('http://') || image.startsWith('https://')) {
										// Use as is (Supabase Storage URL)
									} else if (!image.startsWith('data:')) {
										// Only fallback to base64 logic if not a URL and not already a data:image string
										if (image.includes('base64,')) {
											image = 'data:image/png;' + image.substring(image.indexOf('base64,'));
										} else {
											image = `data:image/png;base64,${image}`;
										}
									}
								}
								return { id, image, meta: extracted };
							} catch {
								return { id, image: null, meta: null };
							}
						}));
						return {
							id: msg.id,
							text: msg.text,
							isUser: false,
							timestamp: new Date(msg.timestamp),
							recommendations,
							fashionTip: msg.fashion_tip,
							outfitSuggestion: msg.outfit_suggestion,
							messageType: msg.message_type
						};
					}
					return {
						id: msg.id,
						text: msg.text,
						isUser: !!msg.is_user,
						timestamp: new Date(msg.timestamp),
						recommendations: undefined,
						fashionTip: msg.fashion_tip,
						outfitSuggestion: msg.outfit_suggestion,
						messageType: msg.message_type
					};
				}));
				setMessages(hydrated);
			} catch (e) {
				setMessages([DEFAULT_WELCOME_MESSAGE]);
			}
			if (profile) {
				loadTopStyles();
			}
		};
		loadInitialData();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [getUserKey(profile)]);

	const loadTopStyles = async () => {
		if (!profile) return;
		
		try {
			const result = await MLService.getTopStyles(profile);
			if (result.success) {
				setTopStyles(result.data);
			}
		} catch (error) {
			console.error('Error loading top styles:', error);
		}
	};

	const formatTime = (d: Date) => {
		try {
			return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
		} catch (e) {
			return '';
		}
	};



	if (!profile) {
		return (
			<SafeAreaView style={styles.container}>
				<View style={styles.center}> 
					<Text style={styles.errorText}>Please complete onboarding first.</Text>
				</View>
			</SafeAreaView>
		);
	}

	const persistMessages = (msgs: ChatMessage[]): Promise<void> => {
		return new Promise(async (resolve) => {
			try {
				const chatKey = getChatKey(profile);
			} catch (e) {
				// Optionally handle error
			}
			resolve();
		});
	};

	const addMessage = async (text: string, isUser: boolean, suggested_item_ids?: string[], recommendations?: any[], fashionTip?: any, outfitSuggestion?: any, messageType?: string, id?: string) => {
		const tempId = id || Date.now().toString();
		const newMessage: ChatMessage = {
			id: tempId,
			text,
			isUser,
			timestamp: new Date(),
			recommendations,
			fashionTip,
			outfitSuggestion,
			messageType: messageType as any
		};
		setMessages(prev => [...prev, newMessage]);
		// Save to Supabase chat_message table (let DB auto-generate id)
		if (profile?.id) {
			const { error } = await supabase.from('chat_messages').insert([
				{
					user_id: profile.id,
					is_user: isUser,
					text,
					suggested_item_ids: suggested_item_ids || null,
					fashion_tip: fashionTip || null,
					outfit_suggestion: outfitSuggestion || null,
					message_type: messageType || null,
					timestamp: newMessage.timestamp.toISOString(),
				}
			]);
			if (error) {
				console.error('Supabase chat_messages insert error:', error);
			} else {
				}
		}
	};

	const simulateTyping = async (response: string, recommendations?: any[], fashionTip?: any, outfitSuggestion?: any, messageType?: string) => {
		setIsTyping(true);
		await new Promise(resolve => setTimeout(resolve, 1500));
		addMessage(response, false, recommendations, fashionTip, outfitSuggestion, messageType);
		setIsTyping(false);
	};

	const handleSendMessage = async () => {
		if (!inputText.trim()) return;

		const userMessage = inputText.trim();
		// Generate a unique id for this message pair
		const messagePairId = Date.now().toString();
		await addMessage(userMessage, true, undefined, undefined, undefined, undefined, undefined, undefined);
		// Add a pending AI message immediately (not saved to DB yet)
		setMessages(prev => [...prev, {
			id: messagePairId + '_ai',
			text: '...',
			isUser: false,
			timestamp: new Date(),
		}]);
		setInputText('');

		// Process user message and generate response
		processUserMessage(userMessage, messagePairId + '_ai');
	};

	const processUserMessage = async (message: string, aiMessageId: string) => {
		if (!profile) return;
		try {
			// Prepare previous 10 messages (excluding the latest user message)
			const previousMessages = messages
				.slice(-11, -1) // last 10 before the latest
				.map(m => ({ isUser: m.isUser, text: m.text }));

			// Use the GPT chatbot service with previous context
			const response = await GptChatbotService.processMessage(
				message,
				profile,
				wardrobe,
				feedback,
				previousMessages
			);
			// If suggestions exist, use them directly as recommendations (already resolved with images)
			let recommendations = undefined;
			let suggested_item_ids = undefined;
			if (response.suggestions && response.suggestions.length > 0) {
				recommendations = response.suggestions.map((item: any) => ({
					id: item.id,
					brand: item.meta?.brand || item.brand || 'Unknown',
					category: item.meta?.category || item.category || 'dress',
					price: item.meta?.price || item.price || 0,
					style: item.meta?.style || item.style || 'casual',
					fit: item.meta?.fit || item.fit || 'regular',
					image: item.image || (item.meta && (item.meta.image_url || item.meta.cropped_url)) || '👗',
					reasons: [item.meta?.reason || item.reason || `${item.meta?.style || item.style} style`, `₹${item.meta?.price || item.price}`, item.meta?.color || item.color]
				}));
				suggested_item_ids = response.suggestions.map((item: any) => item.id);
			}
			setIsTyping(false);
			// Save AI reply to Supabase (let DB auto-generate id)
			if (profile?.id) {
				const { error } = await supabase.from('chat_messages').insert([
					{
						user_id: profile.id,
						is_user: false,
						text: response.text,
						suggested_item_ids: suggested_item_ids || null,
						fashion_tip: response.fashionTip || null,
						outfit_suggestion: response.outfitSuggestion || null,
						message_type: response.type || null,
						timestamp: new Date().toISOString(),
					}
				]);
				if (error) {
					console.error('Supabase chat_messages insert error (AI):', error);
				} else {
					}
			}
			// After saving, reload chat history from Supabase to get latest images and data
			if (profile?.id) {
				try {
					const { data, error } = await supabase
						.from('chat_messages')
						.select('*')
						.eq('user_id', profile.id)
						.order('timestamp', { ascending: true });
					if (!error && data && data.length > 0) {
						const hydrated = await Promise.all(data.map(async (msg: any) => {
							if (!msg.is_user && Array.isArray(msg.suggested_item_ids) && msg.suggested_item_ids.length > 0) {
								const recommendations = await Promise.all(msg.suggested_item_ids.map(async (id: string) => {
									try {
										const extracted = await wardrobePhotoService.getExtractedItemByCompositeId(id);
										let image = extracted?.cropped_url || extracted?.image_url || extracted?.extracted_image_url || null;
										if (image && typeof image === 'string') {
											if (image.startsWith('http://') || image.startsWith('https://')) {
												// Use as is (Supabase Storage URL)
											} else if (!image.startsWith('data:')) {
												if (image.includes('base64,')) {
													image = 'data:image/png;' + image.substring(image.indexOf('base64,'));
												} else {
													image = `data:image/png;base64,${image}`;
												}
											}
										}
										return { id, image, meta: extracted };
									} catch {
										return { id, image: null, meta: null };
									}
								}));
								return {
									id: msg.id,
									text: msg.text,
									isUser: false,
									timestamp: new Date(msg.timestamp),
									recommendations,
									fashionTip: msg.fashion_tip,
									outfitSuggestion: msg.outfit_suggestion,
									messageType: msg.message_type
								};
							}
							return {
								id: msg.id,
								text: msg.text,
								isUser: !!msg.is_user,
								timestamp: new Date(msg.timestamp),
								recommendations: undefined,
								fashionTip: msg.fashion_tip,
								outfitSuggestion: msg.outfit_suggestion,
								messageType: msg.message_type
							};
						}));
						setMessages(hydrated);
					}
				} catch (e) {
					// Optionally handle error
				}
			}
		} catch (error) {
			console.error('Error processing message:', error);
			setMessages(prev => prev.map(msg =>
				msg.id === aiMessageId
					? {
							id: aiMessageId,
							text: "I'm having trouble processing your request right now. Please try again in a moment.",
							isUser: false,
							timestamp: new Date(),
							recommendations: undefined,
							fashionTip: undefined,
							outfitSuggestion: undefined,
							messageType: undefined
						}
					: msg
			));
			if (profile?.id) {
				const { error } = await supabase.from('chat_messages').insert([
					{
						user_id: profile.id,
						is_user: false,
						text: "I'm having trouble processing your request right now. Please try again in a moment.",
						suggested_item_ids: null,
						fashion_tip: null,
						outfit_suggestion: null,
						message_type: null,
						timestamp: new Date().toISOString(),
					}
				]);
				if (error) {
					console.error('Supabase chat_messages insert error (AI fail):', error);
				} else {
					}
			}
			setIsTyping(false);
		}
	};

	const handleUploadPhotos = async () => {
		const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
  
		if (permissionResult.granted === false) {
			Alert.alert("Permission Required", "Permission to access camera roll is required!");
			return;
		}

		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsMultipleSelection: true,
			quality: 0.8,
		});

		if (!result.canceled && result.assets.length > 0) {
			const uploadedCount = result.assets.length;
			addMessage(`I uploaded ${uploadedCount} photos from my wardrobe`, true);
			// Simulate adding items to wardrobe
			for (let i = 0; i < uploadedCount; i++) {
				addToWardrobe(`uploaded_item_${Date.now()}_${i}`);
			}
			simulateTyping(`Excellent! I've added ${uploadedCount} items to your digital wardrobe. Now I can provide much better recommendations based on your style. Would you like to see some personalized dress suggestions?`);
		}
	};
// Optional: Add a function to clear chat history for current user
const clearChatHistory = async () => {
	try {
			setMessages([DEFAULT_WELCOME_MESSAGE]); // Removed AsyncStorage usage
	} catch (e) {
		// Optionally handle error
	}
};

	const scrollToBottom = (delay = 80) => {
	       setTimeout(() => {
		       try {
			       flatListRef.current?.scrollToEnd({ animated: true } as any);
		       } catch (e) {
			       flatListRef.current?.scrollToOffset?.({ offset: 999999, animated: true } as any);
		       }
	       }, delay);
	};

	const renderMessage = ({ item, index }: { item: ChatMessage, index: number }) => (
		<View onLayout={() => {
			// if this is the last message, ensure we scroll after layout
			if (index === messages.length - 1) {
				scrollToBottom(120);
			}
		}} style={[styles.messageContainer, item.isUser ? styles.userMessage : styles.botMessage]}>
			<View style={[styles.messageBubble, item.isUser ? styles.userBubble : styles.botBubble]}>
				<Text style={[styles.messageText, item.isUser ? styles.userText : styles.botText]}>
					{item.text}
				</Text>
				<Text style={styles.messageTime}>{formatTime(item.timestamp)}</Text>

				{/* Fashion Tip Display */}
				{item.fashionTip && (
					<View style={styles.fashionTipContainer}>
						<Text style={styles.fashionTipTitle}>💡 {item.fashionTip.category} Tip</Text>
						<Text style={styles.fashionTipText}>{item.fashionTip.tip}</Text>
						<Text style={styles.fashionTipExplanation}>{item.fashionTip.explanation}</Text>
					</View>
				)}
			</View>

			{/* Recommendations: render outside the bubble in a fixed-height wrapper to avoid bubble reflow */}
			{item.recommendations && item.recommendations.length > 0 && (
				<View style={styles.recommendationsWrapper}>
					<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationScroll}>
						{item.recommendations.map((rec, recIndex) => (
							<View key={rec?.id ? String(rec.id) : `rec-${recIndex}` } style={styles.recommendationCard}>
								<View style={styles.cardImageWrap}>
									{rec.image && (typeof rec.image === 'string') && (rec.image.startsWith('http') || rec.image.startsWith('data:')) ? (
										<Image source={{ uri: rec.image }} style={styles.cardImage} onLoad={() => scrollToBottom(160)} onLoadEnd={() => scrollToBottom(200)} />
									) : (
										<Text style={styles.dressImageText}>{rec.image || '👗'}</Text>
									)}
								</View>
								<Text style={styles.dressBrand}>{rec.brand || rec.meta?.gpt_name || 'Unknown'}</Text>
								<Text style={styles.dressCategory}>{rec.category || rec.meta?.category || ''}</Text>
								{rec.price ? <Text style={styles.dressPrice}>₹{rec.price}</Text> : null}
							</View>
						))}
					</ScrollView>
				</View>
			)}
		</View>
	);

	return (
		<SafeAreaView style={styles.container}>
			{/* Header */}
			<View style={styles.header}>
				<Text style={styles.headerTitle}>AI Fashion Tools</Text>
			</View>

			{/* Section Cards */}
			<View style={styles.sectionCardsContainer}>
				<TouchableOpacity
					style={[styles.sectionCard, selectedSection === 'personal_stylist' && styles.sectionCardSelected]}
					onPress={() => navigation.navigate('PersonalStylistChat')}
					activeOpacity={0.85}
				>
					<View style={styles.sectionCardIconWrap}>
						<Text style={styles.sectionCardIcon}>🧑‍🎤</Text>
					</View>
					<View style={styles.sectionCardTextWrap}>
						<Text style={styles.sectionCardTitle}>Personal Stylist</Text>
						<Text style={styles.sectionCardDesc}>Get outfit recommendations tailored to your body, style, mood and occasion.</Text>
					</View>
				</TouchableOpacity>
				<TouchableOpacity
					style={[styles.sectionCard, selectedSection === 'glow_up' && styles.sectionCardSelected]}
					onPress={() => {
						setSelectedSection('glow_up');
						navigation.navigate('GlowUpScreen');
					}}
					activeOpacity={0.85}
				>
					<View style={styles.sectionCardIconWrap}>
						<Text style={styles.sectionCardIcon}>👕✨</Text>
					</View>
					<View style={styles.sectionCardTextWrap}>
						<Text style={styles.sectionCardTitle}>Glow Up</Text>
						<Text style={styles.sectionCardDesc}>Upload your outfit and see how you could look with better styling.</Text>
					</View>
				</TouchableOpacity>
				<TouchableOpacity
					style={[styles.sectionCard, selectedSection === 'trip_planner' && styles.sectionCardSelected]}
					onPress={() => {
						setSelectedSection('trip_planner');
						navigation.navigate('TripPlannerForm');
					}}
					activeOpacity={0.85}
				>
					<View style={styles.sectionCardIconWrap}>
						<Text style={styles.sectionCardIcon}>🧳</Text>
					</View>
					<View style={styles.sectionCardTextWrap}>
						<Text style={styles.sectionCardTitle}>Trip Planner</Text>
						<Text style={styles.sectionCardDesc}>Plan outfits for your entire trip based on weather, events and vibe.</Text>
					</View>
				</TouchableOpacity>
			</View>

			{/* Section Content */}
			{selectedSection === 'glow_up' && (
				<View style={styles.comingSoonContainer}>
					<Text style={styles.comingSoonTitle}>Glow Up</Text>
					<Text style={styles.comingSoonText}>This feature is coming soon!</Text>
				</View>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	       header: {
		       width: '100%',
		       paddingTop: 32,
		       paddingBottom: 16,
		       backgroundColor: '#fff',
		       alignItems: 'center',
		       borderBottomWidth: 1,
		       borderBottomColor: '#e9ecef',
	       },
	       headerTitle: {
		       fontSize: 24,
		       fontWeight: 'bold',
		       color: '#222',
	       },
	       sectionCardsContainer: {
		       flexDirection: 'column',
		       alignItems: 'center',
		       justifyContent: 'center',
		       marginTop: 24,
		       marginBottom: 8,
		       gap: 18,
		       backgroundColor: '#f2f3f5',
	       },
	       comingSoonText: {
		       fontSize: 16,
		       color: '#6c757d',
		       textAlign: 'center',
	       },
       container: {
	       flex: 1,
	       backgroundColor: '#f2f3f5',
       },
       messageContainer: {
	       flexDirection: 'row',
	       alignItems: 'flex-end',
	       marginVertical: 4,
	       paddingHorizontal: 12,
       },
       userMessage: {
	       justifyContent: 'flex-end',
       },
       botMessage: {
	       justifyContent: 'flex-start',
       },
       messageBubble: {
	       maxWidth: '80%',
	       borderRadius: 18,
	       padding: 12,
	       marginBottom: 2,
	       backgroundColor: '#eaf4ff',
       },
       userBubble: {
	       backgroundColor: '#d1e7dd',
	       alignSelf: 'flex-end',
       },
       botBubble: {
	       backgroundColor: '#f8f9fa',
	       alignSelf: 'flex-start',
       },
       messageText: {
	       fontSize: 15,
	       color: '#222',
       },
       userText: {
	       color: '#222',
       },
       botText: {
	       color: '#007bff',
       },
       recommendationsWrapper: {
	       marginTop: 8,
	       marginBottom: 8,
	       minHeight: 120,
       },
       recommendationScroll: {
	       flexDirection: 'row',
	       alignItems: 'center',
	       gap: 12,
       },
       recommendationCard: {
	       width: 100,
	       height: 140,
	       backgroundColor: '#fff',
	       borderRadius: 12,
	       marginRight: 12,
	       alignItems: 'center',
	       justifyContent: 'center',
	       shadowColor: '#000',
	       shadowOffset: { width: 0, height: 2 },
	       shadowOpacity: 0.08,
	       shadowRadius: 4,
	       elevation: 2,
	       padding: 8,
       },
       cardImageWrap: {
	       width: 80,
	       height: 80,
	       borderRadius: 8,
	       overflow: 'hidden',
	       marginBottom: 6,
	       backgroundColor: '#f2f3f5',
	       alignItems: 'center',
	       justifyContent: 'center',
       },
       // ...existing styles below...
	       sectionCard: {
		       width: '90%',
		       backgroundColor: '#fff',
		       borderRadius: 28,
		       marginVertical: 0,
		       paddingVertical: 28,
		       paddingHorizontal: 22,
		       flexDirection: 'row',
		       alignItems: 'center',
		       shadowColor: '#000',
		       shadowOffset: { width: 0, height: 2 },
		       shadowOpacity: 0.09,
		       shadowRadius: 8,
		       elevation: 3,
		       borderWidth: 2,
		       borderColor: '#f0f0f0',
		       minHeight: 110,
		       marginBottom: 0,
		       gap: 18,
	       },
	       sectionCardSelected: {
		       borderColor: '#007bff',
		       backgroundColor: '#eaf4ff',
		       shadowOpacity: 0.18,
	       },
	       sectionCardIconWrap: {
		       width: 60,
		       height: 60,
		       borderRadius: 30,
		       backgroundColor: '#f6f6f6',
		       justifyContent: 'center',
		       alignItems: 'center',
		       marginRight: 18,
		       shadowColor: '#007bff',
		       shadowOpacity: 0.08,
		       shadowRadius: 4,
	       },
	       sectionCardIcon: {
		       fontSize: 36,
	       },
	       sectionCardTextWrap: {
		       flex: 1,
	       },
	       sectionCardTitle: {
		       fontSize: 20,
		       fontWeight: '700',
		       color: '#222',
		       marginBottom: 6,
	       },
	       sectionCardDesc: {
		       fontSize: 15,
		       color: '#6c757d',
		       lineHeight: 20,
	       },
	       headerSubBar: {
		       backgroundColor: '#f2f3f5',
		       paddingHorizontal: 20,
		       paddingVertical: 10,
		       borderBottomWidth: 1,
		       borderBottomColor: '#e9ecef',
		       flexDirection: 'row',
		       alignItems: 'center',
		       justifyContent: 'space-between',
	       },
	       comingSoonContainer: {
		       flex: 1,
		       alignItems: 'center',
		       justifyContent: 'center',
		       marginTop: 60,
		       backgroundColor: '#f2f3f5',
	       },
	       comingSoonTitle: {
		       fontSize: 22,
		       fontWeight: '700',
		       color: '#222',
		       marginBottom: 10,
	       },
	       cardImage: {
		       width: '100%',
		       height: '100%',
		       resizeMode: 'cover',
	       },
	       dressImageText: {
		       fontSize: 32,
	       },
	       dressBrand: {
		       fontSize: 12,
		       fontWeight: '600',
		       color: '#222',
		       textAlign: 'center',
	       },
	       dressCategory: {
		       fontSize: 10,
		       color: '#6c757d',
		       textAlign: 'center',
		       marginTop: 2,
	       },
	       dressPrice: {
		       fontSize: 12,
		       fontWeight: '600',
		       color: '#28a745',
		       marginTop: 4,
	       },
	       dressActions: {
		       flexDirection: 'row',
		       marginTop: 8,
		       gap: 8,
	       },
	       actionButton: {
		       backgroundColor: '#007bff',
		       width: 24,
		       height: 24,
		       borderRadius: 12,
		       justifyContent: 'center',
		       alignItems: 'center',
	       },
	       actionButtonText: {
		       color: '#fff',
		       fontSize: 12,
	       },
	       typingContainer: {
		       paddingHorizontal: 16,
		       paddingVertical: 12,
		       alignItems: 'flex-start',
	       },
	       typingText: {
		       color: '#6c757d',
		       fontStyle: 'italic',
		       fontSize: 14,
	       },
	       inputContainer: {
		       flexDirection: 'row',
		       alignItems: 'center',
		       paddingHorizontal: 12,
		       paddingVertical: 8,
		       backgroundColor: '#f2f3f5',
		       borderTopWidth: 0,
		       borderTopColor: '#e9ecef',
		       paddingBottom: 18,
	       },
	       uploadButton: {
		       width: 40,
		       height: 40,
		       borderRadius: 20,
		       justifyContent: 'center',
		       alignItems: 'center',
		       marginRight: 8,
	       },
	       uploadButtonText: {
		       fontSize: 20,
	       },
	       textInput: {
		       flex: 1,
		       backgroundColor: '#fff',
		       borderRadius: 20,
		       paddingHorizontal: 14,
		       paddingVertical: 10,
		       fontSize: 16,
		       maxHeight: 120,
		       marginRight: 8,
		       borderWidth: 0,
	       },
	       sendButton: {
		       width: 44,
		       height: 44,
		       borderRadius: 22,
		       backgroundColor: '#25D366',
		       justifyContent: 'center',
		       alignItems: 'center',
		       shadowColor: '#000',
		       shadowOffset: { width: 0, height: 2 },
		       shadowOpacity: 0.12,
		       elevation: 2,
	       },
	       sendButtonDisabled: {
		       backgroundColor: '#9be7b6',
	       },
	       sendButtonText: {
		       color: '#fff',
		       fontWeight: '700',
		       fontSize: 16,
	       },
	       center: {
		       flex: 1,
		       alignItems: 'center',
		       justifyContent: 'center',
		       backgroundColor: '#f2f3f5',
	       },
	       errorText: {
		       fontSize: 16,
		       color: '#6c757d',
		       textAlign: 'center',
	       },
	fashionTipContainer: {
		backgroundColor: '#f8f9fa',
		borderRadius: 8,
		padding: 12,
		marginTop: 8,
		borderLeftWidth: 4,
		borderLeftColor: '#ffc107',
	},
	fashionTipTitle: {
		fontSize: 14,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 4,
	},
	fashionTipText: {
		fontSize: 13,
		fontWeight: '500',
		color: '#495057',
		marginBottom: 4,
	},
	fashionTipExplanation: {
		fontSize: 12,
		color: '#6c757d',
		lineHeight: 16,
	},
	outfitSuggestionContainer: {
		backgroundColor: '#e3f2fd',
		borderRadius: 8,
		padding: 12,
		marginTop: 8,
		borderLeftWidth: 4,
		borderLeftColor: '#2196f3',
	},
	outfitSuggestionTitle: {
		fontSize: 14,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 4,
	},
	outfitSuggestionText: {
		fontSize: 13,
		color: '#495057',
		marginBottom: 2,
	},
	outfitSuggestionTips: {
		fontSize: 12,
		color: '#6c757d',
		fontStyle: 'italic',
	},
	dressImage: {
		width: 80,
		height: 80,
		borderRadius: 8,
	},
	dressStyle: {
		fontSize: 10,
		color: '#6c757d',
		textAlign: 'center',
		marginTop: 2,
	},
	wardrobeLabel: {
		fontSize: 9,
		color: '#28a745',
		textAlign: 'center',
		fontWeight: '600',
		marginTop: 2,
	},
	databaseLabel: {
		fontSize: 9,
		color: '#007bff',
		textAlign: 'center',
		fontWeight: '600',
		marginTop: 2,
	},
	/* New UI styles */
	avatar: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: '#007bff',
		justifyContent: 'center',
		alignItems: 'center',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.15,
		elevation: 3,
	},
	avatarInitial: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 16,
	},
	messageTime: {
		fontSize: 11,
		color: '#8190a5',
		marginTop: 6,
		alignSelf: 'flex-end',
	},
});

