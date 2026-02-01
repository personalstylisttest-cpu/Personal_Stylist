
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator, ScrollView, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { GptWardrobeService } from '../services/gptWardrobeService';
import { useAuthUserContext } from '../context/AuthUserContext';
import { wardrobePhotoService, userService } from '../services/database';
import { supabase } from '../config/supabase';

const GlowUpScreen = () => {
	const [image, setImage] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [result, setResult] = useState<null | {
		score: number;
		improvement: string;
		suggestedItemIds: string[];
	}>(null);
	const [wardrobe, setWardrobe] = useState<any[]>([]);
	const [suggestedItems, setSuggestedItems] = useState<any[]>([]);
	const { userProfile, authState } = useAuthUserContext();
	const [localUserProfile, setLocalUserProfile] = useState<any>(userProfile);

	// Fetch user profile from DB if not available in context
	React.useEffect(() => {
		async function fetchProfile() {
			let profile = userProfile;
			if (!profile && authState?.user?.id) {
				profile = await userService.getProfile(authState.user.id);
			}
			if (!profile) {
				Alert.alert('User profile not available.');
				return;
			}
			setLocalUserProfile(profile);
		}
		fetchProfile();
	}, [userProfile, authState?.user?.id]);

	// Fetch wardrobe images independently
	React.useEffect(() => {
		async function fetchWardrobe() {
			const userId = authState?.user?.id || userProfile?.id;
			if (!userId) return;
			const items = await wardrobePhotoService.getUserWardrobeExtractedImages(userId);
			setWardrobe(items);
		}
		fetchWardrobe();
	}, [authState?.user?.id, userProfile?.id]);

	// Upload image to Supabase and get public URL (Expo/React Native robust method)
	const uploadImageToSupabase = async (uri: string): Promise<string | null> => {
		try {
			// Resize/compress image before upload (max width 800px, compress to 0.7 quality)
			const manipResult = await ImageManipulator.manipulateAsync(
				uri,
				[{ resize: { width: 800 } }],
				{ compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
			);
			const fileName = `glowup/${Date.now()}-${Math.floor(Math.random() * 10000)}.jpg`;
			const formData = new FormData();
			formData.append('file', {
				uri: manipResult.uri,
				name: fileName,
				type: 'image/jpeg',
			} as any);

			// Get Supabase project URL and anon/public key from your config
			// You must set these in your supabase config file
			// Use internal supabase-js client options for url and apikey
			// Try all possible locations for url and apikey for compatibility

			// Use all possible locations for url and apikey, including supabase.supabaseUrl and supabase.supabaseKey
			const supabaseUrl = 'https://ebfswznqbbacjykoswri.supabase.co';
			const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZnN3em5xYmJhY2p5a29zd3JpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg5NjAyODYsImV4cCI6MjA3NDUzNjI4Nn0.gqj7oiamgoM7ymHr5PXA85PSd00KJiK0ug0jndNirNk';
			if (!supabaseUrl || !supabaseKey) {
				Alert.alert('Supabase credentials missing.');
				return null;
			}
			// Upload to Supabase Storage REST API
			const uploadUrl = `${supabaseUrl}/storage/v1/object/wardrobe-photos/${fileName}`;
			const response = await fetch(uploadUrl, {
				method: 'POST',
				headers: {
					'apikey': supabaseKey,
					'Authorization': `Bearer ${supabaseKey}`,
					'Content-Type': 'multipart/form-data',
				},
				body: formData,
			});
			if (!response.ok) {
				const errorText = await response.text();
				console.error('Supabase upload error:', errorText);
				return null;
			}
			// Get the public URL using the client
			let { data: publicData } = supabase.storage.from('wardrobe-photos').getPublicUrl(fileName);
			let publicUrl = publicData?.publicUrl;
			// Ensure the URL contains '/public/' for OpenAI access
			if (publicUrl && !publicUrl.includes('/public/')) {
				// Insert '/public' after '/object' if missing
				publicUrl = publicUrl.replace('/object/', '/object/public/');
			}
			if (!publicUrl) {
				console.error('No public URL returned from Supabase.');
				return null;
			}
			// Optionally verify the public URL is accessible
			try {
				const urlCheck = await fetch(publicUrl, { method: 'HEAD' });
				if (urlCheck.status === 200) {
					return publicUrl;
				} else {
					console.error('Public URL not accessible:', publicUrl, urlCheck.status);
					return null;
				}
			} catch (err) {
				console.error('Error verifying public URL:', err);
				return null;
			}
		} catch (err) {
			console.error('Image upload error:', err);
			return null;
		}
	};

	const pickImage = async () => {
		let result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: true,
			aspect: [4, 5],
			quality: 1,
			base64: false, // base64 not needed for upload
		});
		if (!result.canceled && result.assets && result.assets.length > 0) {
			const localUri = result.assets[0].uri;
			setLoading(true);
			const publicUrl = await uploadImageToSupabase(localUri);
			setLoading(false);
			if (publicUrl) {
				setImage(publicUrl);
			} else {
				Alert.alert('Failed to upload image. Please try again.');
			}
		}
	};

	const handleAnalyze = async () => {
		if (!image) {
			Alert.alert('Please upload an outfit image first.');
			return;
		}
		if (!localUserProfile) {
			Alert.alert('User profile not loaded.');
			return;
		}
		setLoading(true);
		setResult(null);
		setSuggestedItems([]);
		try {
			// Only proceed if image is a public URL
			if (!image || !image.startsWith('http')) {
				Alert.alert('Please upload an outfit image (public URL) first.');
				setLoading(false);
				return;
			}
			// Pass real wardrobe and userProfile data to OpenAI
			const res = await GptWardrobeService.analyzeGlowUpOutfit(
				localUserProfile,
				wardrobe,
				image
			);
			setResult({
				score: res.score,
				improvement: res.improvement,
				suggestedItemIds: res.suggestedItemIds,
			});
			// Fetch suggested items from DB if any
			if (res.suggestedItemIds && res.suggestedItemIds.length > 0) {
				try {
					// Query user_wardrobe_photos for any photo containing an extracted_outfit_image with a matching id
					// Use filter for single id, or or() for multiple ids using the eq operator on the JSON path
					// Use an 'in' filter on the id column to fetch matching user_wardrobe_photos
					let data, error;
					if (res.suggestedItemIds.length > 0) {
						({ data, error } = await supabase
							.from('user_wardrobe_photos')
							.select('id, extracted_outfit_images')
							.in('id', res.suggestedItemIds)
						);
					}
                    console.log('Fetched suggested items from DB:', data, error);
					if (error) {
						console.error('Error fetching suggested items:', error);
						setSuggestedItems([]);
					} else if (data && data.length > 0) {
						setSuggestedItems(data);
					} else {
						setSuggestedItems([]);
					}
				} catch (dbErr) {
					console.error('DB error fetching suggested items:', dbErr);
					setSuggestedItems([]);
				}
			} else {
				setSuggestedItems([]);
			}
		} catch (err) {
			Alert.alert('Error analyzing outfit.');
		}
		setLoading(false);
	};

	// suggestedItems are now fetched from DB after analysis
    console.log('Suggested Items:', suggestedItems);
	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>Glow Up Your Outfit</Text>
			<Text style={styles.subtitle}>Upload an outfit to get a score, improvement tips, and wardrobe suggestions!</Text>

			<TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
				<Text style={styles.uploadBtnText}>{image ? 'Change Outfit Image' : 'Upload Outfit Image'}</Text>
			</TouchableOpacity>

			{image && (
				<View style={styles.imagePreviewContainer}>
					<Image source={{ uri: image }} style={styles.imagePreview} />
				</View>
			)}

			<TouchableOpacity style={styles.analyzeBtn} onPress={handleAnalyze} disabled={loading || !image}>
				{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.analyzeBtnText}>Analyze Outfit</Text>}
			</TouchableOpacity>

			{result && (
				<View style={styles.resultContainer}>
					<Text style={styles.resultTitle}>Outfit Score: <Text style={styles.score}>{result.score}/100</Text></Text>
					<Text style={styles.resultSubtitle}>Improvement Tip:</Text>
					<Text style={styles.improvement}>{result.improvement}</Text>
					<Text style={styles.resultSubtitle}>Wardrobe Suggestions:</Text>
					{suggestedItems.length > 0 ? (
						suggestedItems.map(item => (
							Array.isArray(item.extracted_outfit_images) ? (
								item.extracted_outfit_images
									.filter(img => img.cropped_url)
									.map((img, idx) => (
										<View key={item.id + '-' + idx} style={styles.suggestionItem}>
											<Image source={{ uri: img.cropped_url }} style={styles.suggestionImage} />
											<Text style={styles.suggestionText}>{img.category ? img.category : ''} {img.style ? `- ${img.style}` : ''} {img.color ? `(${img.color})` : ''}</Text>
										</View>
									))
							) : null
						))
					) : (
						<Text style={styles.suggestionText}>No better options found in your wardrobe.</Text>
					)}
				</View>
			)}
		</ScrollView>
	);
};

const styles = StyleSheet.create({
	container: {
		flexGrow: 1,
		backgroundColor: '#f7f8fa',
		alignItems: 'center',
		padding: 24,
	},
	title: {
		fontSize: 28,
		fontWeight: 'bold',
		color: '#3a3a3a',
		marginTop: 16,
		marginBottom: 8,
	},
	subtitle: {
		fontSize: 16,
		color: '#6a6a6a',
		marginBottom: 24,
		textAlign: 'center',
	},
	uploadBtn: {
		backgroundColor: '#6c63ff',
		paddingVertical: 12,
		paddingHorizontal: 32,
		borderRadius: 24,
		marginBottom: 16,
	},
	uploadBtnText: {
		color: '#fff',
		fontSize: 16,
		fontWeight: '600',
	},
	imagePreviewContainer: {
		marginBottom: 16,
		borderRadius: 16,
		overflow: 'hidden',
		borderWidth: 2,
		borderColor: '#e0e0e0',
	},
	imagePreview: {
		width: 220,
		height: 270,
		resizeMode: 'cover',
	},
	analyzeBtn: {
		backgroundColor: '#ff6584',
		paddingVertical: 12,
		paddingHorizontal: 32,
		borderRadius: 24,
		marginBottom: 24,
		minWidth: 180,
		alignItems: 'center',
	},
	analyzeBtnText: {
		color: '#fff',
		fontSize: 16,
		fontWeight: '600',
	},
	resultContainer: {
		backgroundColor: '#fff',
		borderRadius: 16,
		padding: 20,
		marginTop: 8,
		marginBottom: 32,
		width: '100%',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.08,
		shadowRadius: 8,
		elevation: 2,
	},
	resultTitle: {
		fontSize: 22,
		fontWeight: 'bold',
		color: '#3a3a3a',
		marginBottom: 8,
	},
	score: {
		color: '#6c63ff',
		fontWeight: 'bold',
	},
	resultSubtitle: {
		fontSize: 16,
		fontWeight: '600',
		color: '#6a6a6a',
		marginTop: 12,
		marginBottom: 4,
	},
	improvement: {
		fontSize: 15,
		color: '#3a3a3a',
		marginBottom: 8,
	},
	suggestionItem: {
		backgroundColor: '#f0f0f8',
		borderRadius: 8,
		padding: 8,
		marginVertical: 4,
	},
	suggestionText: {
		fontSize: 15,
		color: '#4a4a4a',
	},
    suggestionImage: {
        width: 80,
        height: 80,
        borderRadius: 8,
        marginBottom: 6,
        backgroundColor: '#eee',
    },
});

export default GlowUpScreen;
