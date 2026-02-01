
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
	View, 
	Text, 
	StyleSheet, 
	ScrollView, 
	TouchableOpacity, 
	FlatList, 
	Alert,
	Image,
	ActivityIndicator,
	Modal,
	Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useUser } from '@/context/AuthUserContext';
import { feedbackService, wardrobeService, wardrobePhotoService, uploadStatsService } from '@/services/database';
import { recommend } from '@/services/recommender';
import { MLService } from '@/ml';
import { OpenAIOutfitExtractionService, ExtractionProgress } from '@/services/openAIOutfitExtractionService';
import * as ImagePicker from 'expo-image-picker';

export default function WardrobeScreen() {
		const navigation = useNavigation<any>();
		const { authState, addFeedback, addToWardrobe } = useUser();
		const profile = authState.user;
		const feedback: any[] = [];
		const wardrobe: any[] = [];
		const [extractedOutfits, setExtractedOutfits] = useState<any[]>([]);
		const [isLoadingOutfits, setIsLoadingOutfits] = useState(false);
		const [selectedOutfit, setSelectedOutfit] = useState<any>(null);
		const [showOutfitModal, setShowOutfitModal] = useState(false);

		// Upload tracking state
		const [uploadCount, setUploadCount] = useState(0);
		const [itemsToShow, setItemsToShow] = useState(10);
		const [capsuleAnalysis, setCapsuleAnalysis] = useState<any>(null);

		// Outfit extraction state
		const [isExtractingOutfit, setIsExtractingOutfit] = useState(false);
		const [extractionProgress, setExtractionProgress] = useState<ExtractionProgress | null>(null);
		const [extractionResults, setExtractionResults] = useState<any[]>([]);
		const [showExtractionModal, setShowExtractionModal] = useState(false);

		// Recommendations grouped by category
		const [recommendationsByCategory, setRecommendationsByCategory] = useState<Record<string, any[]>>({});
		const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);

		// Loads extracted outfits for the user
		const loadExtractedOutfits = async () => {
			if (!profile) return;
			setIsLoadingOutfits(true);
			try {
				// Use getPhotosByUserId as the only available method
				const outfits = await wardrobePhotoService.getPhotosByUserId(profile.id);
				setExtractedOutfits(outfits || []);
			} catch (error) {
				console.error('❌ Error loading extracted outfits:', error);
			} finally {
				setIsLoadingOutfits(false);
			}
		};

	useEffect(() => {
		if (profile) {
			loadUploadStats();
			loadRecommendations();
			loadExtractedOutfits(); // Load extracted outfits
		}
	}, [profile, itemsToShow]);

	// Debug: Log recommendationsByCategory whenever it changes
	useEffect(() => {
		Object.entries(recommendationsByCategory).forEach(([cat, items]) => {
			if (Array.isArray(items)) {
				}
		});
	}, [recommendationsByCategory]);

	const loadUploadStats = async () => {
		if (!profile) return;
		
		try {
            const { uploadCount, itemsToShow } = await uploadStatsService.getItemsToShow(profile.id!);
			setUploadCount(uploadCount);
			setItemsToShow(itemsToShow);
		} catch (error) {
			console.error('Error loading upload stats:', error);
		}
	};

	const loadRecommendations = useCallback(async () => {
		if (!profile) return;
		
		setIsLoadingRecommendations(true);
		try {
			const result = await MLService.getWardrobeRecommendations(profile, feedback, wardrobe, itemsToShow);
			if (result.success) {
				let recs = result.data.recommendations;
				// Always treat as object: if array, wrap; if not object, fallback to { Other: [] }
				if (Array.isArray(recs)) {
					recs = { Other: recs };
				} else if (!recs || typeof recs !== 'object' || Array.isArray(recs)) {
					recs = { Other: [] };
				}
				setRecommendationsByCategory(recs);
				setCapsuleAnalysis(result.data.capsuleAnalysis);
				// Console details for visibility in devtools/terminal
				try {
					const allRecs = Object.values(recs).flat();
					const rows = allRecs.map((rec: any, idx: number) => {
						const it = rec.item || rec;
						return {
							rank: idx + 1,
							id: it.id,
							brand: it.brand,
							style: it.style,
							category: it.category,
							price: `₹${it.price}`,
							score: typeof rec.score === 'number' ? Number(rec.score.toFixed(3)) : undefined,
							reasons: rec.reasons?.join(', '),
						};
					});
					// eslint-disable-next-line no-console
					console.table(rows);
				} catch (e) {
					// ignore console errors
				}
			} else {
				// Fallback to old recommendation system
				const fallbackRecommendations = recommend(profile, feedback, wardrobe, itemsToShow);
				setRecommendationsByCategory({ Other: fallbackRecommendations });
				try {
					const rows = (fallbackRecommendations || []).map((it: any, idx: number) => ({
						rank: idx + 1,
						id: it.id,
						brand: it.brand,
						style: it.style,
						category: it.category,
						price: `₹${it.price}`,
						score: typeof it.score === 'number' ? Number(it.score.toFixed(3)) : undefined,
						reasons: it.reasons?.join(', '),
					}));
					// eslint-disable-next-line no-console
					console.table(rows);
				} catch {}
			}
		} catch (error) {
			console.error('Error loading recommendations:', error);
			// Fallback to old recommendation system
			const fallbackRecommendations = recommend(profile, feedback, wardrobe, itemsToShow);
			setRecommendationsByCategory({ Other: fallbackRecommendations });
			try {
				const rows = (fallbackRecommendations || []).map((it: any, idx: number) => ({
					rank: idx + 1,
					id: it.id,
					brand: it.brand,
					style: it.style,
					category: it.category,
					price: `₹${it.price}`,
					score: typeof it.score === 'number' ? Number(it.score.toFixed(3)) : undefined,
					reasons: it.reasons?.join(', '),
				}));
				console.table(rows);
			} catch {}
		} finally {
			setIsLoadingRecommendations(false);
		}
	}, [profile, feedback, wardrobe, itemsToShow]);

const handleShowMore = () => {
	if (wardrobe.length < 1) {
		Alert.alert(
			"Upload Photos Required",
			"To see more recommendations, please upload at least 1 photo from your wardrobe. This helps personalize results.",
			[
				{ text: "Cancel", style: "cancel" },
				{ text: "Upload Photos", onPress: handleUploadPhotos }
			]
		);
	} else {
		setItemsToShow(prev => prev + 10);
	}
};

// Helper to check if user can upload (max 5 per day)
const canUploadToday = async (userId: string) => {
	try {
		// Assume wardrobePhotoService.getPhotosByUserId returns all photos, add a filter for today
		const allPhotos = await wardrobePhotoService.getPhotosByUserId(userId);
		if (!allPhotos) return true;
		const today = new Date();
		const todayStr = today.toISOString().slice(0, 10); // 'YYYY-MM-DD'
		const uploadsToday = allPhotos.filter((photo: any) => {
			// Accept both createdAt and created_at
			const raw = photo.createdAt || photo.created_at;
			if (!raw) return false;
			// If string, try to extract date part (first 10 chars)
			if (typeof raw === 'string') {
				// Handles 'YYYY-MM-DD HH:mm:ss.SSS+00' and ISO
				return raw.slice(0, 10) === todayStr;
			}
			// If Date object
			if (raw instanceof Date) {
				return raw.toISOString().slice(0, 10) === todayStr;
			}
			return false;
		});
		return uploadsToday.length < 5;
	} catch (e) {
		return true; // fail open
	}
};

const handleUploadPhotos = async () => {
	if (!profile?.id) {
		Alert.alert("Error", "User profile not found. Please sign in again.");
		return;
	}
	// Check daily upload limit
	const allowed = await canUploadToday(profile.id);
	if (!allowed) {
		Alert.alert(
			"Daily Upload Limit Reached",
			"You can only upload 5 photos to your wardrobe per day. Please try again tomorrow!"
		);
		return;
	}
	// Show action sheet for camera or gallery
	Alert.alert(
		"Upload Outfit Photo",
		"Choose how you'd like to upload your outfit photo",
		[
			{ text: "Cancel", style: "cancel" },
			{ text: "Camera", onPress: () => handleImagePicker('camera') },
			{ text: "Gallery", onPress: () => handleImagePicker('gallery') }
		]
	);
};

const handleImagePicker = async (source: 'camera' | 'gallery') => {
	
	try {
		let result;
		if (source === 'camera') {
			const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
			if (permissionResult.granted === false) {
				Alert.alert("Permission Required", "Permission to access camera is required!");
				return;
			}
			result = await ImagePicker.launchCameraAsync({
				mediaTypes: ImagePicker.MediaTypeOptions.Images,
				quality: 0.8,
				allowsEditing: false,
			});
		} else {
			const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
			if (permissionResult.granted === false) {
				Alert.alert("Permission Required", "Permission to access camera roll is required!");
				return;
			}
			result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ImagePicker.MediaTypeOptions.Images,
				allowsMultipleSelection: true, // Allow multiple selection
				selectionLimit: 5, // Limit to 5 images
				quality: 0.8,
				allowsEditing: true,
			});
		}

		if (!result.canceled && result.assets && result.assets.length > 0) {
			// Limit to 5 images just in case
			const selectedAssets = result.assets.slice(0, 5);
			for (const asset of selectedAssets) {
				if (asset.uri) {
					await extractOutfitFromImage(asset.uri);
				}
			}
		}
	} catch (error) {
		console.error('Image picker error:', error);
		Alert.alert("Error", "Failed to pick image. Please try again.");
	}
};

const extractOutfitFromImage = async (imageUri: string) => {
	if (!profile?.id) {
		Alert.alert("Error", "User profile not found. Please sign in again.");
		return;
	}

	setIsExtractingOutfit(true);
	setShowExtractionModal(true);
	setExtractionProgress({
		stage: 'uploading',
		progress: 0,
    message: 'Starting PicWish outfit extraction...'
	});

	try {
    
    const result = await OpenAIOutfitExtractionService.extractAndStore(
      profile.id,
      imageUri,
      (progress) => {
        setExtractionProgress(progress);
        }
    );

		if (result.success) {
      		
			// Store extraction results
			setExtractionResults(result.extracted_items);
			
			// Update upload count only if items were extracted
      		if (result.extracted_items.length > 0) {
				await uploadStatsService.incrementUploadCount(profile.id);
			}
			
			// Reload stats and recommendations
			loadRecommendations();
			loadExtractedOutfits(); // Reload extracted outfits
			
			// Show success message
			if (result.extracted_items.length > 0) {
				Alert.alert(
					"Outfit Extraction Complete!",
					`Successfully extracted ${result.extracted_items.length} clothing item${result.extracted_items.length > 1 ? 's' : ''} from your photo using AI!`,
					[
						{ text: "View Results", onPress: () => setShowExtractionModal(true) },
						// { text: "Continue", onPress: () => setShowExtractionModal(false) }
					]
				);
			} else {
				Alert.alert(
					"No Clothing Detected",
					"No clothing items were detected in your photo. Please try uploading a clearer photo with visible clothing items.",
					[
						{ text: "Try Again", onPress: () => extractOutfitFromImage(imageUri) },
						{ text: "Cancel", style: "cancel" }
					]
				);
			}
		} else {
      console.error('❌ OpenAI outfit extraction failed:', result.error);
			
			Alert.alert(
				"Extraction Failed",
				"Failed to extract outfit from your photo. Would you like to try again?",
				[
					{ text: "Cancel", style: "cancel" },
					{ text: "Retry", onPress: () => extractOutfitFromImage(imageUri) }
				]
			);
		}
	} catch (error) {
		console.error('❌ Direct outfit extraction error:', error);
		
		Alert.alert(
			"Error",
			"An error occurred during outfit extraction. Please try again.",
			[
				{ text: "Cancel", style: "cancel" },
				{ text: "Retry", onPress: () => extractOutfitFromImage(imageUri) }
			]
		);
	} finally {
		setIsExtractingOutfit(false);
	}
};

// Enhanced image component with fallback handling

const ClothingImage = ({ item }: { item: any }) => {
	// Hardcoded price for demo
	const hardcodedPrice = '₹1,299';
	// Show image from image_url if available, otherwise fallback to emoji
	if (item.image_url) {
		return (
			<TouchableOpacity
				activeOpacity={0.85}
				onPress={() => {
					if (item.image_url) {
						Linking.openURL(item.image_url);
					}
				}}
				style={{ width: '100%', height: 220, borderRadius: 12, backgroundColor: '#f8f9fa', overflow: 'hidden' }}
			>
				<Image
					source={{ uri: item.image_url }}
					style={{ width: '100%', height: 180, borderTopLeftRadius: 12, borderTopRightRadius: 12, resizeMode: 'contain', backgroundColor: '#f8f9fa' }}
					accessibilityLabel={item.brand ? `${item.brand} ${item.category}` : item.category}
				/>
				<View style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(40,167,69,0.9)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
					<Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>{hardcodedPrice}</Text>
				</View>
			</TouchableOpacity>
		);
	}
	// fallback emoji
	return (
		<View style={{ width: '100%', height: 220, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa', borderRadius: 12 }}>
			<Text style={{ fontSize: 60 }}>👕</Text>
			<View style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(40,167,69,0.9)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
				<Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>{hardcodedPrice}</Text>
			</View>
		</View>
	);
};



const renderSuggestionCard = ({ item }: { item: any }) => {
	if (!item) return null;
	return (
		<View style={styles.suggestionCard}>
			<View style={styles.suggestionImageContainer}>
				{item.image_url ? (
					<Image source={{ uri: item.image_url }} style={styles.suggestionImage} resizeMode="contain" />
				) : (
					<View style={styles.suggestionImageFallback}><Text style={{ fontSize: 36 }}>👕</Text></View>
				)}
			</View>
			<View style={styles.suggestionInfo}>
				<Text style={styles.suggestionName} numberOfLines={1}>{item.name || item.brand || 'Unnamed Item'}</Text>
				<TouchableOpacity style={styles.suggestionViewButton}>
					<Text style={styles.suggestionViewButtonText}>View</Text>
				</TouchableOpacity>
			</View>
		</View>
	);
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

	
	return (
		<SafeAreaView style={styles.container}>
			<View style={styles.wardrobeTopContainer}>
				<Image
					source={require('../../assets/images/wardrobe-bg.jpg')}
					style={styles.wardrobeTopImage}
					resizeMode="cover"
				/>
				<View style={styles.wardrobeTopOverlay}>
					<Text style={styles.wardrobeTopTitle}>Your Wardrobe</Text>
					<Text style={styles.wardrobeTopSubtitle}>{extractedOutfits.length} items inside</Text>
					<View style={styles.wardrobeTopButtonRow}>
						<TouchableOpacity
							style={[styles.wardrobeTopOutlineButton]}
							onPress={() => navigation.navigate('WardrobeReveal', { initialCategory: 'Top' })}
						>
							<Text style={styles.wardrobeTopOutlineButtonText}>View Wardrobe</Text>
						</TouchableOpacity>
						<TouchableOpacity
							style={[styles.wardrobeTopOutlineButton, { marginLeft: 12 }]}
							onPress={handleUploadPhotos}
						>
							<Text style={styles.wardrobeTopOutlineButtonText}>Upload to your wardrobe</Text>
						</TouchableOpacity>
					</View>
				</View>
			</View>

			<ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
				{/* Removed 'Your Collection' section as requested */}



				{/* Recommendations Section */}
				<View style={styles.section}>
					<View style={styles.sectionHeader}>
						<Text style={styles.sectionTitle}>Suggestions to Improve Your Wardrobe</Text>

					</View>

					{isLoadingRecommendations ? (
						<View style={styles.emptyRecommendations}>
							<Text style={styles.emptyText}>🤖 AI is analyzing your preferences...</Text>
							<Text style={styles.emptySubtext}>
								Finding the perfect matches for your style
							</Text>
						</View>
					) : (
						<>
							{[
								{
									key: 'Finish Your Basics',
									emoji: '🧱',
									title: 'Finish Your Basics',
									description: 'Essential pieces missing from your wardrobe',
								},
								{
									key: 'Matches What You Own',
									emoji: '🔗',
									title: 'Matches What You Own',
									description: 'Perfect additions that pair with your existing clothes',
								},
								{
									key: 'Upgrade Existing Items',
									emoji: '✨',
									title: 'Upgrade Existing Items',
									description: 'Simple swaps and better versions of what you already wear',
								},
								{
									key: 'Seasonal Picks',
									emoji: '🌦️',
									title: 'Seasonal Picks',
									description: 'Weather-appropriate clothes for your location',
								},
								{
									key: 'For Special Moments',
									emoji: '🎉',
									title: 'For Special Moments',
									description: 'Outfits and pieces for important occasions',
								},
								{
									key: 'Explore New Styles',
									emoji: '🧭',
									title: 'Explore New Styles',
									description: 'Low-risk ways to try something new',
								},
							].map(({ key, emoji, title, description }) => {
								const items = recommendationsByCategory[key] || [];
								return (
									<View key={key} style={{ marginBottom: 28, backgroundColor: '#f7f6f3', borderRadius: 18, padding: 16 }}>
										<View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
											<Text style={{ fontSize: 22, marginRight: 8 }}>{emoji}</Text>
											<Text style={{ fontSize: 18, fontWeight: '700', color: '#212529' }}>{title}</Text>
										</View>
										<Text style={{ fontSize: 13, color: '#6c757d', marginBottom: 12 }}>{description}</Text>
										{items.length === 0 ? (
											<Text style={{ color: '#adb5bd', fontStyle: 'italic', marginBottom: 8 }}>No suggestions in this category</Text>
										) : (
											<FlatList
												data={items}
												renderItem={renderSuggestionCard}
												keyExtractor={(item, index) => (item?.id ? String(item.id) : `rec-${key}-${index}`)}
												horizontal
												showsHorizontalScrollIndicator={false}
												contentContainerStyle={{ paddingBottom: 8 }}
											/>
										)}
									</View>
								);
							})}
						</>
					)}
				</View>
			</ScrollView>

			{/* Outfit Extraction Progress Modal */}
			<Modal
				visible={showExtractionModal}
				transparent={true}
				animationType="fade"
				onRequestClose={() => setShowExtractionModal(false)}
			>
				<View style={styles.modalOverlay}>
					<View style={styles.modalContent}>
						<Text style={styles.modalTitle}>🤖 AI Outfit Extraction</Text>
						
						{extractionProgress && (
							<>
								<View style={styles.progressContainer}>
									<View style={styles.modalProgressBar}>
										<View 
											style={[
												styles.modalProgressFill, 
												{ width: `${extractionProgress.progress}%` }
											]} 
										/>
									</View>
									<Text style={styles.modalProgressText}>
										{extractionProgress.progress}%
									</Text>
								</View>
								
								<Text style={styles.progressMessage}>
									{extractionProgress.message}
								</Text>
								
								{extractionProgress.current_item && (
									<Text style={styles.currentItemText}>
										Processing: {extractionProgress.current_item}
									</Text>
								)}
							</>
						)}

						{isExtractingOutfit && (
							<View style={styles.loadingContainer}>
								<ActivityIndicator size="large" color="#007bff" />
								<Text style={styles.loadingText}>
									{extractionProgress?.stage === 'uploading' && 'Preparing image for analysis...'}
									{extractionProgress?.stage === 'processing' && 'Analyzing clothing items with AI...'}
									{extractionProgress?.stage === 'extracting' && 'Extracting individual clothing items...'}
									{extractionProgress?.stage === 'storing' && 'Saving to your wardrobe...'}
								</Text>
							</View>
						)}

						{!isExtractingOutfit && extractionResults.length > 0 && (
							<View style={styles.resultsContainer}>
								<Text style={styles.resultsTitle}>Extracted Items:</Text>
								{extractionResults.map((item, index) => (
									<View key={index} style={styles.extractedItem}>
										<Text style={styles.extractedItemText}>
											• {item.item} ({item.color} {item.category})
										</Text>
										<Text style={styles.confidenceText}>
											Confidence: {(item.confidence * 100).toFixed(0)}%
										</Text>
									</View>
								))}
							</View>
						)}

						<TouchableOpacity 
							style={styles.closeButton}
							onPress={() => setShowExtractionModal(false)}
						>
							<Text style={styles.closeButtonText}>
								{isExtractingOutfit ? 'Processing...' : 'Close'}
							</Text>
						</TouchableOpacity>
					</View>
				</View>
			</Modal>

			{/* Outfit Viewer Modal */}
			{showOutfitModal && selectedOutfit && (
				<Modal
					visible={showOutfitModal}
					transparent={true}
					animationType="fade"
					onRequestClose={() => setShowOutfitModal(false)}
				>
					<View style={styles.modalOverlay}>
						<View style={styles.outfitModalContent}>
							<View style={styles.outfitModalHeader}>
								<Text style={styles.outfitModalTitle}>
									{selectedOutfit.hasExtractedItems ? selectedOutfit.item : 'Uploaded Photo'}
								</Text>
								<TouchableOpacity
									style={styles.closeButton}
									onPress={() => setShowOutfitModal(false)}
								>
									<Text style={styles.closeButtonText}>✕</Text>
								</TouchableOpacity>
							</View>
							
							<View style={styles.outfitImageContainer}>
								<Image
									source={{ uri: selectedOutfit.extractedImageUrl }}
									style={styles.outfitModalImage}
									resizeMode="contain"
								/>
								{!selectedOutfit.hasExtractedItems && (
									<View style={styles.uploadedPhotoModalOverlay}>
										<Text style={styles.uploadedPhotoModalText}>📸 Uploaded Photo</Text>
									</View>
								)}
							</View>
							
							<View style={styles.outfitDetails}>
								{selectedOutfit.hasExtractedItems ? (
									<>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Category:</Text> {selectedOutfit.category}
										</Text>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Color:</Text> {selectedOutfit.color}
										</Text>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Confidence:</Text> {(selectedOutfit.confidence * 100).toFixed(1)}%
										</Text>
									</>
								) : (
									<>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Status:</Text> Uploaded successfully
										</Text>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Extraction:</Text> No clothing items detected
										</Text>
										<Text style={styles.outfitDetailText}>
											<Text style={styles.outfitDetailLabel}>Upload Date:</Text> {new Date(selectedOutfit.createdAt).toLocaleDateString()}
										</Text>
									</>
								)}
							</View>
						</View>
					</View>
				</Modal>
			)}

		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
		suggestionCard: {
			width: 160,
			backgroundColor: '#fff',
			borderRadius: 14,
			marginRight: 14,
			shadowColor: '#000',
			shadowOffset: { width: 0, height: 2 },
			shadowOpacity: 0.08,
			shadowRadius: 4,
			elevation: 2,
			overflow: 'hidden',
			borderWidth: 1,
			borderColor: '#ececec',
		},
		suggestionImageContainer: {
			width: '100%',
			height: 100,
			backgroundColor: '#f8f9fa',
			alignItems: 'center',
			justifyContent: 'center',
		},
		suggestionImage: {
			width: '90%',
			height: '90%',
			borderRadius: 8,
		},
		suggestionImageFallback: {
			width: '100%',
			height: '100%',
			alignItems: 'center',
			justifyContent: 'center',
		},
		suggestionInfo: {
			padding: 10,
			flex: 1,
			justifyContent: 'space-between',
		},
		suggestionName: {
			fontSize: 14,
			fontWeight: '700',
			color: '#212529',
			marginBottom: 8,
		},
		suggestionViewButton: {
			backgroundColor: '#007bff',
			borderRadius: 8,
			paddingVertical: 6,
			alignItems: 'center',
			marginTop: 2,
		},
		suggestionViewButtonText: {
			color: '#fff',
			fontWeight: '700',
			fontSize: 13,
		},
	container: {
		flex: 1,
		backgroundColor: '#f8f9fa',
	},
	wardrobeTopContainer: {
		height: 260,
		marginBottom: 8,
		position: 'relative',
		justifyContent: 'center',
		alignItems: 'center',
	},
	wardrobeTopImage: {
		width: '100%',
		height: 260,
		borderRadius: 0,
		position: 'absolute',
		top: 0,
		left: 0,
	},
	wardrobeTopOverlay: {
		flex: 1,
		width: '100%',
		height: 260,
		justifyContent: 'center',
		alignItems: 'center',
		backgroundColor: 'rgba(255,255,255,0.65)',
		borderRadius: 0,
		position: 'absolute',
		top: 0,
		left: 0,
	},
	wardrobeTopTitle: {
		fontSize: 28,
		fontWeight: 'bold',
		color: '#212529',
		marginBottom: 8,
	},
	wardrobeTopSubtitle: {
		fontSize: 16,
		color: '#495057',
		marginBottom: 18,
	},
	wardrobeTopButtonRow: {
		flexDirection: 'row',
		justifyContent: 'center',
		alignItems: 'center',
	},
	wardrobeTopOutlineButton: {
		backgroundColor: 'transparent',
		borderColor: '#04080dff',
		borderWidth: 1,
		paddingHorizontal: 16, // reduced from 22
		paddingVertical: 8,   // reduced from 12
		borderRadius: 20,    // reduced from 24
		alignItems: 'center',
		justifyContent: 'center',
	},
	wardrobeTopOutlineButtonText: {
		color: '#04080dff',
		fontSize: 12, // reduced from 16
		fontWeight: '600',
	},
	wardrobeIconButton: {
		backgroundColor: '#f1f3f5',
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: 'center',
		justifyContent: 'center',
		marginLeft: 8,
	},
	wardrobeIconText: {
		fontSize: 28,
	},
	content: {
		flex: 1,
		paddingHorizontal: 16,
	},
	section: {
		marginVertical: 16,
	},
	sectionHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: 16,
	},
	sectionTitle: {
		fontSize: 18,
		fontWeight: '600',
		color: '#212529',
	},
	sectionSubtitle: {
		fontSize: 12,
		color: '#6c757d',
		marginTop: 4,
	},
	uploadButton: {
		backgroundColor: '#007bff',
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 16,
	},
	uploadButtonText: {
		color: '#fff',
		fontSize: 12,
		fontWeight: '600',
	},
	emptyWardrobe: {
		backgroundColor: '#fff',
		borderRadius: 12,
		padding: 24,
		alignItems: 'center',
		borderWidth: 2,
		borderColor: '#e9ecef',
		borderStyle: 'dashed',
	},
	emptyRecommendations: {
		backgroundColor: '#fff',
		borderRadius: 12,
		padding: 24,
		alignItems: 'center',
	},
	emptyText: {
		fontSize: 16,
		fontWeight: '600',
		color: '#6c757d',
		marginBottom: 8,
		textAlign: 'center',
	},
	emptySubtext: {
		fontSize: 14,
		color: '#adb5bd',
		textAlign: 'center',
		lineHeight: 20,
	},
	wardrobeGrid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 12,
	},
	wardrobeItemSmall: {
		width: 60,
		height: 60,
		backgroundColor: '#fff',
		borderRadius: 8,
		justifyContent: 'center',
		alignItems: 'center',
		shadowColor: '#000',
		shadowOffset: {
			width: 0,
			height: 1,
		},
		shadowOpacity: 0.1,
		shadowRadius: 2,
		elevation: 2,
	},
	smallDressImage: {
		width: 50,
		height: 50,
		backgroundColor: '#f8f9fa',
		borderRadius: 6,
		justifyContent: 'center',
		alignItems: 'center',
	},
	smallDressEmoji: {
		fontSize: 20,
	},
	moreText: {
		fontSize: 12,
		fontWeight: '600',
		color: '#6c757d',
	},
	recommendationsGrid: {
		paddingBottom: 16,
	},
	row: {
		justifyContent: 'space-between',
		marginBottom: 16,
	},
	   wardrobeItem: {
		   backgroundColor: '#fff',
		   borderRadius: 12,
		   width: '100%',
		   shadowColor: '#000',
		   shadowOffset: {
			   width: 0,
			   height: 2,
		   },
		   shadowOpacity: 0.1,
		   shadowRadius: 3.84,
		   elevation: 5,
		   marginBottom: 16,
		   overflow: 'hidden',
	   },
	dressEmoji: {
		fontSize: 40,
	},
	dressBrand: {
		fontSize: 12,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 2,
	},
	dressCategory: {
		fontSize: 10,
		color: '#6c757d',
		marginBottom: 4,
	},
	dressPrice: {
		fontSize: 12,
		fontWeight: '600',
		color: '#28a745',
		marginBottom: 8,
	},
	dressStyle: {
		fontSize: 10,
		color: '#007bff',
		fontWeight: '500',
		marginBottom: 4,
	},
	itemInfo: {
		marginBottom: 8,
	},
	itemDetails: {
		marginBottom: 8,
	},
	detailRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginBottom: 2,
	},
	detailLabel: {
		fontSize: 9,
		color: '#6c757d',
		fontWeight: '500',
	},
	detailValue: {
		fontSize: 9,
		color: '#212529',
		fontWeight: '600',
	},
	occasionsSection: {
		marginBottom: 8,
	},
	occasionsLabel: {
		fontSize: 9,
		color: '#6c757d',
		fontWeight: '600',
		marginBottom: 4,
	},
	occasionsContainer: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 4,
	},
	occasionTag: {
		backgroundColor: '#e3f2fd',
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 8,
	},
	occasionText: {
		fontSize: 8,
		color: '#1976d2',
		fontWeight: '500',
	},
	climateSection: {
		marginBottom: 8,
	},
	climateLabel: {
		fontSize: 9,
		color: '#6c757d',
		fontWeight: '600',
		marginBottom: 4,
	},
	climateContainer: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 4,
	},
	climateTag: {
		backgroundColor: '#fff3e0',
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 8,
	},
	climateText: {
		fontSize: 8,
		color: '#f57c00',
		fontWeight: '500',
	},
	ratingSection: {
		marginBottom: 8,
	},
	ratingRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginBottom: 2,
	},
	ratingLabel: {
		fontSize: 9,
		color: '#6c757d',
		fontWeight: '500',
	},
	ratingValue: {
		fontSize: 9,
		color: '#212529',
		fontWeight: '600',
	},
	reasonSection: {
		marginBottom: 8,
		padding: 6,
		backgroundColor: '#f8f9fa',
		borderRadius: 6,
	},
	reasonLabel: {
		fontSize: 9,
		color: '#6c757d',
		fontWeight: '600',
		marginBottom: 2,
	},
	reasonText: {
		fontSize: 8,
		color: '#495057',
		lineHeight: 12,
	},
	dressActions: {
		flexDirection: 'row',
		justifyContent: 'space-between',
	},
	actionButton: {
		backgroundColor: '#007bff',
		width: 28,
		height: 28,
		borderRadius: 14,
		justifyContent: 'center',
		alignItems: 'center',
	},
	actionButtonText: {
		color: '#fff',
		fontSize: 12,
	},
	showMoreButton: {
		backgroundColor: '#fff',
		borderRadius: 12,
		padding: 16,
		alignItems: 'center',
		marginTop: 8,
		borderWidth: 2,
		borderColor: '#007bff',
	},
	showMoreText: {
		fontSize: 16,
		fontWeight: '600',
		color: '#007bff',
		marginBottom: 4,
	},
	showMoreSubtext: {
		fontSize: 12,
		color: '#6c757d',
		textAlign: 'center',
	},
	center: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
	},
	errorText: {
		fontSize: 16,
		color: '#6c757d',
		textAlign: 'center',
	},
	capsuleProgress: {
		marginTop: 12,
	},
	progressBar: {
		height: 8,
		backgroundColor: '#e9ecef',
		borderRadius: 4,
		overflow: 'hidden',
		marginBottom: 8,
	},
	progressFill: {
		height: '100%',
		backgroundColor: '#28a745',
		borderRadius: 4,
	},
	progressText: {
		fontSize: 12,
		color: '#6c757d',
		textAlign: 'center',
	},
	uploadStats: {
		marginTop: 12,
		padding: 12,
		backgroundColor: '#f8f9fa',
		borderRadius: 8,
	},
	uploadStatsText: {
		fontSize: 12,
		fontWeight: '600',
		color: '#495057',
		marginBottom: 4,
	},
	uploadHintText: {
		fontSize: 11,
		color: '#6c757d',
		fontStyle: 'italic',
	},
	uploadButtonDisabled: {
		backgroundColor: '#6c757d',
		opacity: 0.6,
	},
	// Modal styles
	modalOverlay: {
		flex: 1,
		backgroundColor: 'rgba(0, 0, 0, 0.5)',
		justifyContent: 'center',
		alignItems: 'center',
		padding: 20,
	},
	modalContent: {
		backgroundColor: '#fff',
		borderRadius: 16,
		padding: 24,
		width: '100%',
		maxWidth: 400,
		alignItems: 'center',
	},
	modalTitle: {
		fontSize: 20,
		fontWeight: 'bold',
		color: '#212529',
		marginBottom: 20,
		textAlign: 'center',
	},
	progressContainer: {
		width: '100%',
		marginBottom: 16,
	},
	modalProgressBar: {
		height: 8,
		backgroundColor: '#e9ecef',
		borderRadius: 4,
		overflow: 'hidden',
		marginBottom: 8,
	},
	modalProgressFill: {
		height: '100%',
		backgroundColor: '#007bff',
		borderRadius: 4,
	},
	modalProgressText: {
		fontSize: 14,
		fontWeight: '600',
		color: '#007bff',
		textAlign: 'center',
	},
	progressMessage: {
		fontSize: 16,
		color: '#495057',
		textAlign: 'center',
		marginBottom: 8,
	},
	currentItemText: {
		fontSize: 14,
		color: '#6c757d',
		textAlign: 'center',
		fontStyle: 'italic',
	},
	loadingContainer: {
		alignItems: 'center',
		marginVertical: 20,
	},
	loadingText: {
		fontSize: 14,
		color: '#6c757d',
		marginTop: 12,
		textAlign: 'center',
	},
	resultsContainer: {
		width: '100%',
		marginVertical: 20,
	},
	resultsTitle: {
		fontSize: 16,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 12,
	},
	extractedItem: {
		backgroundColor: '#f8f9fa',
		padding: 12,
		borderRadius: 8,
		marginBottom: 8,
	},
	extractedItemText: {
		fontSize: 14,
		color: '#212529',
		fontWeight: '500',
		marginBottom: 4,
	},
	confidenceText: {
		fontSize: 12,
		color: '#28a745',
		fontWeight: '600',
	},
	closeButton: {
		backgroundColor: '#007bff',
		paddingHorizontal: 24,
		paddingVertical: 12,
		borderRadius: 8,
		marginTop: 20,
	},
	closeButtonText: {
		color: '#fff',
		fontSize: 16,
		fontWeight: '600',
	},
	// Outfit Slider Styles
	outfitSliderContainer: {
		marginTop: 16,
	},
	sliderTitle: {
		fontSize: 16,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 12,
	},
	sliderContent: {
		paddingHorizontal: 4,
	},
	outfitCard: {
		width: 120,
		marginRight: 12,
		backgroundColor: '#fff',
		borderRadius: 12,
		overflow: 'hidden',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.1,
		shadowRadius: 4,
		elevation: 3,
	},
	outfitImageContainer: {
		height: 100,
		backgroundColor: '#f8f9fa',
	},
	outfitImage: {
		width: '100%',
		height: '100%',
	},
	outfitLabelContainer: {
		padding: 8,
	},
	outfitLabel: {
		fontSize: 12,
		fontWeight: '600',
		color: '#212529',
		marginBottom: 2,
	},
	outfitCategory: {
		fontSize: 10,
		color: '#6c757d',
		marginBottom: 2,
	},
	outfitColor: {
		fontSize: 10,
		color: '#28a745',
		fontWeight: '500',
	},
	// Outfit Modal Styles
	outfitModalContent: {
		backgroundColor: '#fff',
		borderRadius: 16,
		padding: 20,
		width: '90%',
		maxHeight: '80%',
	},
	outfitModalHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: 16,
	},
	outfitModalTitle: {
		fontSize: 20,
		fontWeight: '700',
		color: '#212529',
		flex: 1,
	},
	outfitModalImage: {
		width: '100%',
		height: 300,
		borderRadius: 12,
	},
	outfitDetails: {
		marginTop: 16,
		padding: 16,
		backgroundColor: '#f8f9fa',
		borderRadius: 12,
	},
	outfitDetailText: {
		fontSize: 14,
		color: '#495057',
		marginBottom: 8,
	},
	outfitDetailLabel: {
		fontWeight: '600',
		color: '#212529',
	},
	// Uploaded Photo Styles
	uploadedPhotoCard: {
		borderColor: '#ffc107',
		borderWidth: 2,
	},
	uploadedPhotoOverlay: {
		position: 'absolute',
		top: 4,
		right: 4,
		backgroundColor: 'rgba(255, 193, 7, 0.9)',
		borderRadius: 12,
		width: 24,
		height: 24,
		justifyContent: 'center',
		alignItems: 'center',
	},
	uploadedPhotoText: {
		fontSize: 12,
	},
	uploadedPhotoLabel: {
		color: '#856404',
	},
	uploadedPhotoSubtext: {
		fontSize: 10,
		color: '#856404',
		fontStyle: 'italic',
	},
	uploadedPhotoModalOverlay: {
		position: 'absolute',
		top: 16,
		right: 16,
		backgroundColor: 'rgba(255, 193, 7, 0.9)',
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 16,
	},
	uploadedPhotoModalText: {
		color: '#856404',
		fontSize: 12,
		fontWeight: '600',
	},
	// Wardrobe Modal and Sidebar
	wardrobeModalOverlay: {
		flex: 1,
		backgroundColor: 'rgba(0,0,0,0.6)',
		justifyContent: 'center',
		alignItems: 'center',
		padding: 16,
	},
	wardrobeContainer: {
		flexDirection: 'row',
		backgroundColor: '#fff',
		borderRadius: 16,
		overflow: 'hidden',
		width: '100%',
		maxWidth: 820,
		maxHeight: '80%',
	},
	wardrobeSidebar: {
		width: 120,
		backgroundColor: '#f8f9fa',
		paddingVertical: 16,
		paddingHorizontal: 12,
		borderRightWidth: 1,
		borderRightColor: '#e9ecef',
	},
	wardrobeSidebarTitle: {
		fontSize: 14,
		fontWeight: '700',
		color: '#212529',
		marginBottom: 12,
	},
	wardrobeCategoryButton: {
		paddingVertical: 10,
		paddingHorizontal: 8,
		borderRadius: 8,
		marginBottom: 8,
	},
	wardrobeCategoryButtonActive: {
		backgroundColor: '#e7f1ff',
	},
	wardrobeCategoryText: {
		fontSize: 14,
		color: '#495057',
		fontWeight: '600',
	},
	wardrobeCategoryTextActive: {
		color: '#0d6efd',
	},
	wardrobeContent: {
		flex: 1,
		padding: 12,
	},
	wardrobeGridItem: {
		width: '48%',
		aspectRatio: 1,
		backgroundColor: '#f8f9fa',
		borderRadius: 12,
		marginBottom: 12,
		overflow: 'hidden',
	},
	wardrobeGridImage: {
		width: '100%',
		height: '100%',
	},
	wardrobeCloseButton: {
		position: 'absolute',
		right: 12,
		top: 12,
		backgroundColor: '#212529',
		borderRadius: 16,
		paddingHorizontal: 12,
		paddingVertical: 6,
	},
	wardrobeCloseText: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 12,
	},
	wardrobeDoorsContainer: {
		...StyleSheet.absoluteFillObject,
		flexDirection: 'row',
	},
	wardrobeDoor: {
		flex: 1,
		backgroundColor: '#2b3035',
	},
	leftDoor: {
		borderRightWidth: 1,
		borderRightColor: '#343a40',
	},
	rightDoor: {
		borderLeftWidth: 1,
		borderLeftColor: '#343a40',
	},
});
