import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
	View,
	Text,
	StyleSheet,
	TouchableOpacity,
	FlatList,
	Image,
	Animated,
	Easing,
	Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useUser } from '@/context/AuthUserContext';
import { wardrobePhotoService } from '@/services/database';

type Category = 'Top' | 'Bottom' | 'Shoes';

export default function WardrobeRevealScreen() {
	const navigation = useNavigation<any>();
	const route = useRoute<any>();
	const initialCategory: Category = route.params?.initialCategory || 'Top';
	const { authState } = useUser();
	const profile = authState.user;

	const [items, setItems] = useState<any[]>([]);
	const [loading, setLoading] = useState(false);
	const [selectedCategory, setSelectedCategory] = useState<Category>(initialCategory);

	// Animation refs
	const doors = useRef(new Animated.Value(0)).current;
	const contentOpacity = useRef(new Animated.Value(0)).current;
	const contentScale = useRef(new Animated.Value(0.98)).current;
	const sidebarOpacity = useRef(new Animated.Value(0)).current;
	const gridOpacity = useRef(new Animated.Value(0)).current;
	const [doorsDone, setDoorsDone] = useState(false);

	useEffect(() => {
		if (!profile?.id) return;
		(async () => {
			setLoading(true);
			try {
				// @ts-ignore
				const photos = await wardrobePhotoService.getPhotosByUserId(profile.id);
				const extracted: any[] = [];
				photos.forEach((photo: any) => {
					if (photo.extracted_outfit_images && Array.isArray(photo.extracted_outfit_images) && photo.extracted_outfit_images.length > 0) {
						photo.extracted_outfit_images.forEach((outfit: any, index: number) => {
							const colorCropUrl = outfit.cropped_url || outfit.color_crop_url;
							const finalImageUrl = colorCropUrl || outfit.color_crop_url || outfit.mask_url || photo.photo_url;
							extracted.push({
								id: `${photo.id}_${index}`,
								extractedImageUrl: finalImageUrl,
								item: outfit.item_name || outfit.gpt_name || outfit.item || 'Clothing Item',
								category: outfit.part || outfit.category || 'unknown',
								color: outfit.color || 'unknown',
								hasExtractedItems: true,
							});
						});
					}
				});
				setItems(extracted);
			} catch (e) {
				// eslint-disable-next-line no-console
				console.error('Failed to load wardrobe items:', e);
			} finally {
				setLoading(false);
			}
		})();
	}, [profile?.id]);

	useEffect(() => {
		// Run enhanced opening animation
		doors.setValue(0);
		contentOpacity.setValue(0);
		contentScale.setValue(0.98);
		sidebarOpacity.setValue(0);
		gridOpacity.setValue(0);

		Animated.sequence([
			Animated.timing(doors, {
				toValue: 1,
				duration: 900,
				easing: Easing.out(Easing.cubic),
				useNativeDriver: true,
			}),
			Animated.parallel([
				Animated.timing(contentOpacity, {
					toValue: 1,
					duration: 350,
					easing: Easing.out(Easing.cubic),
					useNativeDriver: true,
				}),
				Animated.spring(contentScale, {
					toValue: 1,
					damping: 12,
					stiffness: 120,
					useNativeDriver: true,
				}),
			]),
			Animated.stagger(120, [
				Animated.timing(sidebarOpacity, {
					toValue: 1,
					duration: 300,
					useNativeDriver: true,
				}),
				Animated.timing(gridOpacity, {
					toValue: 1,
					duration: 300,
					useNativeDriver: true,
				}),
			]),
		]).start(() => setDoorsDone(true));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const filteredItems = useMemo(() => {
		const catMatches = (cat: string, want: Category) => {
			const c = String(cat || '').toLowerCase();
			const isShoes = ['shoe', 'shoes', 'sneaker', 'sneakers', 'heel', 'boot', 'boots', 'sandal', 'sandals'].some((k) => c.includes(k));
			const isBottom = ['pant', 'pants', 'jean', 'jeans', 'trouser', 'trousers', 'chino', 'chinos', 'short', 'shorts', 'skirt', 'bottom'].some((k) => c.includes(k));
			const isTop = ['shirt', 'tshirt', 't-shirt', 'top', 'blouse', 'kurta', 'hoodie', 'jacket', 'sweater', 'blazer', 'polo', 'upper'].some((k) => c.includes(k));
			if (want === 'Shoes') return isShoes;
			if (want === 'Bottom') return isBottom;
			return isTop || (!isShoes && !isBottom);
		};
		return items.filter((it) => it.hasExtractedItems && catMatches(it.category, selectedCategory));
	}, [items, selectedCategory]);

	const { width } = Dimensions.get('window');
	const leftDoorStyle = {
		transform: [
			{ perspective: 1000 },
			{
				rotateY: doors.interpolate({
					inputRange: [0, 1],
					outputRange: ['0deg', '-75deg'],
				}),
			},
			{
				translateX: doors.interpolate({
					inputRange: [0, 1],
					outputRange: [0, -width * 0.55],
				}),
			},
		],
	};
	const rightDoorStyle = {
		transform: [
			{ perspective: 1000 },
			{
				rotateY: doors.interpolate({
					inputRange: [0, 1],
					outputRange: ['0deg', '75deg'],
				}),
			},
			{
				translateX: doors.interpolate({
					inputRange: [0, 1],
					outputRange: [0, width * 0.55],
				}),
			},
		],
	};

	return (
		<SafeAreaView style={styles.screen}>
			{/* Close */}
			<TouchableOpacity style={styles.closeButton} onPress={() => navigation.goBack()}>
				<Text style={styles.closeText}>✕</Text>
			</TouchableOpacity>

			{/* Doors overlay */}
			{!doorsDone && (
				<View style={styles.doorsOverlay}>
					<Animated.View style={[styles.door, styles.leftDoor, leftDoorStyle as any]} />
					<Animated.View style={[styles.door, styles.rightDoor, rightDoorStyle as any]} />
					<Text style={styles.doorsEmoji}>🧥</Text>
				</View>
			)}

			{/* Content */}
			<Animated.View
				style={[
					styles.contentCard,
					{ opacity: contentOpacity, transform: [{ scale: contentScale }] },
				]}
			>
				<Animated.View style={[styles.sidebar, { opacity: sidebarOpacity }]}>
					<Text style={styles.sidebarTitle}>Categories</Text>
					{(['Top', 'Bottom', 'Shoes'] as Category[]).map((cat) => (
						<TouchableOpacity
							key={cat}
							style={[styles.catBtn, selectedCategory === cat && styles.catBtnActive]}
							onPress={() => setSelectedCategory(cat)}
						>
							<Text style={[styles.catText, selectedCategory === cat && styles.catTextActive]}>{cat}</Text>
						</TouchableOpacity>
					))}
				</Animated.View>

				<Animated.View style={[styles.gridArea, { opacity: gridOpacity }]}>
					{loading ? (
						<View style={styles.loadingBox}>
							<Text style={styles.loadingText}>Loading your wardrobe…</Text>
						</View>
					) : filteredItems.length === 0 ? (
						<View style={styles.loadingBox}>
							<Text style={styles.loadingText}>No items found in this category</Text>
						</View>
					) : (
						<FlatList
							data={filteredItems}
							keyExtractor={(it) => String(it.id)}
							numColumns={1}
							contentContainerStyle={{ paddingBottom: 12 }}
							renderItem={({ item }) => (
								<View style={styles.gridItem}>
									<Image source={{ uri: item.extractedImageUrl }} style={styles.gridImage} resizeMode="cover" />
									<View style={styles.gridLabel}>
										<Text style={styles.gridLabelText}>{item.item}</Text>
									</View>
								</View>
							)}
						/>
					)}
				</Animated.View>
			</Animated.View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
		backgroundColor: '#0b0f13',
	},
	   closeButton: {
		   position: 'absolute',
		   right: 24,
		   top: 36,
		   zIndex: 20,
		backgroundColor: 'rgba(30, 32, 36, 0.72)',
		   borderRadius: 18,
		   width: 36,
		   height: 36,
		   alignItems: 'center',
		   justifyContent: 'center',
		   // Add shadow for better visibility (optional)
		   shadowColor: '#000',
		   shadowOpacity: 0.12,
		   shadowRadius: 6,
		   shadowOffset: { width: 0, height: 2 },
	   },
	closeText: {
		color: '#fff',
		fontWeight: '700',
		fontSize: 16,
	},
	doorsOverlay: {
		...StyleSheet.absoluteFillObject,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
	},
	door: {
		flex: 1,
		backgroundColor: '#1c2127',
	},
	leftDoor: {
		borderRightWidth: 1,
		borderRightColor: '#2b3138',
	},
	rightDoor: {
		borderLeftWidth: 1,
		borderLeftColor: '#2b3138',
	},
	doorsEmoji: {
		position: 'absolute',
		fontSize: 36,
		color: '#fff',
		opacity: 0.9,
	},
	contentCard: {
		flex: 1,
		margin: 16,
		backgroundColor: '#fff',
		borderRadius: 16,
		flexDirection: 'row',
		overflow: 'hidden',
	},
	sidebar: {
		width: 120,
		backgroundColor: '#f8f9fa',
		paddingVertical: 16,
		paddingHorizontal: 12,
		borderRightWidth: 1,
		borderRightColor: '#e9ecef',
	},
	sidebarTitle: {
		fontSize: 14,
		fontWeight: '700',
		color: '#212529',
		marginBottom: 12,
	},
	catBtn: {
		paddingVertical: 10,
		paddingHorizontal: 8,
		borderRadius: 8,
		marginBottom: 8,
	},
	catBtnActive: {
		backgroundColor: '#e7f1ff',
	},
	catText: {
		fontSize: 14,
		color: '#495057',
		fontWeight: '600',
	},
	catTextActive: {
		color: '#0d6efd',
	},
	gridArea: {
		flex: 1,
		padding: 12,
	},
	gridItem: {
		width: '100%',
		height: 220,
		backgroundColor: '#f8f9fa',
		borderRadius: 12,
		marginBottom: 12,
		overflow: 'hidden',
	},
	gridImage: {
		width: '100%',
		height: '100%',
	},
	gridLabel: {
		position: 'absolute',
		left: 8,
		bottom: 8,
		backgroundColor: 'rgba(0,0,0,0.5)',
		borderRadius: 8,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	gridLabelText: {
		color: '#fff',
		fontSize: 14,
		fontWeight: '700',
	},
	loadingBox: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
	},
	loadingText: {
		color: '#6c757d',
		fontWeight: '600',
	},
});


