import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useHybridUser } from '@/context/HybridUserContext';
import { useUser } from '@/context/AuthUserContext';
import { BodyType, CategoryType, SizeType, StyleType, UserProfile } from '@/types';
import { SKIN_SHADES, shadeKeys } from '@/data/skinShades';
import { supabase } from '@/config/supabase';

const stylesList: StyleType[] = ['Classic', 'Streetwear', 'Smart Casual', 'Minimalist', 'Trendy', 'Ethnic'];
// Restrict to categories we have images for in onboarding
const categories: Array<'shirt' | 'jeans' | 'kurta' | 'dress' | 'tshirt' | 'trousers' | 'shorts' | 'sherwani' | 'hoodie' | 'sweater'> = ['shirt', 'jeans', 'kurta', 'dress', 'tshirt', 'trousers', 'shorts', 'sherwani', 'hoodie', 'sweater'];
const sizes: SizeType[] = ['S', 'M', 'L', 'XL'];
const bodyTypes: BodyType[] = ['Rectangle', 'Triangle', 'Inverted Triangle', 'Oval'];

// Local image imports with error handling
const STYLE_IMAGES: Record<StyleType, any> = {
    Classic: require('../../../assets/images/styles/classic.png'),
    Streetwear: require('../../../assets/images/styles/streetwear.png'),
    'Smart Casual': require('../../../assets/images/styles/smart-casual.png'),
    Minimalist: require('../../../assets/images/styles/minimalist.png'),
    Trendy: require('../../../assets/images/styles/trendy.png'),
    Ethnic: require('../../../assets/images/styles/ethnic.png'),
};

// Fallback function for images
const getImageSource = (image: any) => {
    try {
        return image;
    } catch (error) {
        console.warn('Image not found, using placeholder');
        return null;
    }
};

const CATEGORY_IMAGES: Record<'shirt' | 'jeans' | 'kurta' | 'dress' | 'tshirt' | 'trousers' | 'shorts' | 'sherwani' | 'hoodie' | 'sweater', any> = {
    shirt: require('../../../assets/images/categories/shirt.png'),
    jeans: require('../../../assets/images/categories/jeans.png'),
    kurta: require('../../../assets/images/categories/kurta.png'),
    dress: require('../../../assets/images/categories/dress.png'),
    tshirt: require('../../../assets/images/categories/tshirt.png'),
    trousers: require('../../../assets/images/categories/trousers.png'),
    shorts: require('../../../assets/images/categories/shorts.png'),
    sherwani: require('../../../assets/images/categories/sherwani.png'),
    hoodie: require('../../../assets/images/categories/hoodie.png'),
    sweater: require('../../../assets/images/categories/sweater.png'),
};

const BODYTYPE_IMAGES: Record<BodyType, any> = {
    Rectangle: require('../../../assets/images/bodytypes/rectangle.png'),
    Triangle: require('../../../assets/images/bodytypes/triangle.png'),
    'Inverted Triangle': require('../../../assets/images/bodytypes/inverted-triangle.png'),
    Oval: require('../../../assets/images/bodytypes/oval.png'),
};

const SIZE_IMAGES: Record<'S' | 'M' | 'L' | 'XL', any> = {
    S: require('../../../assets/images/sizes/s.png'),
    M: require('../../../assets/images/sizes/m.png'),
    L: require('../../../assets/images/sizes/l.png'),
    XL: require('../../../assets/images/sizes/xl.png'),
};

const CLIMATE_IMAGES: Record<'hot' | 'humid' | 'rainy' | 'cold' | 'mild', any> = {
    hot: require('../../../assets/images/climates/hot.png'),
    humid: require('../../../assets/images/climates/humid.png'),
    rainy: require('../../../assets/images/climates/rainy.png'),
    cold: require('../../../assets/images/climates/cold.png'),
    mild: require('../../../assets/images/climates/mild.png'),
};

export default function OnboardingScreen() {
	const { setProfile, setUserId } = useHybridUser();
	const { authState } = useUser();
	const nav = useNavigation<any>();
	const [preferredStyles, setPreferredStyles] = useState<StyleType[]>(['Classic']);
	const [category, setCategory] = useState<CategoryType | ''>('');
	const [size, setSize] = useState<SizeType | ''>('');
	const [budget, setBudget] = useState({ min: 500, max: 3000 });
	const [age, setAge] = useState(25);
	const [location, setLocation] = useState('Kolkata, IN');
	const [climate, setClimate] = useState<'hot' | 'humid' | 'rainy' | 'cold' | 'mild'>('hot');
	const [bodyType, setBodyType] = useState<BodyType>('Rectangle');
	const [skinShadeKey, setSkinShadeKey] = useState<string>('shade_5');
	const [expandedShade, setExpandedShade] = useState<string | null>(null);

	// Slides control
	const [step, setStep] = useState(0);
	const totalSteps = 7; // 0..6

	const canGoNext = useMemo(() => {
		switch (step) {
			case 0: return !!age && !!location && !!climate;
			case 1: return preferredStyles.length > 0;
			case 2: return !!category;
			case 3: return !!size;
			case 4: return !!bodyType;
			case 5: return !!skinShadeKey;
			default: return true;
		}
	}, [step, age, location, climate, preferredStyles, category, size, bodyType, skinShadeKey]);

	const goNext = () => {
		if (!canGoNext) return;
		setStep(prev => Math.min(prev + 1, totalSteps - 1));
	};

	const goBack = () => setStep(prev => Math.max(prev - 1, 0));

	const skipStep = () => {
		setStep(prev => Math.min(prev + 1, totalSteps - 1));
	};

	const testSupabaseConnection = async () => {
		try {
			const { data, error } = await supabase.from('users').select('id, preferred_styles, body_type').limit(1);
			if (error) {
				console.error('❌ Supabase connection failed:', error);
				alert(`Supabase Error: ${error.message}`);
			} else {
				alert('Supabase connection is working!');
			}
		} catch (err) {
			console.error('❌ Supabase test failed:', err);
			alert(`Connection test failed: ${err}`);
		}
	};

	const toggleStyle = (s: StyleType) => {
		setPreferredStyles(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
	};

	const submit = async () => {
		try {
			
			// Generate a unique user ID (now using TEXT instead of UUID)
			const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
			
			// Set the user ID first
			await setUserId(userId);
			
			// Use current values or defaults if skipped
			const profile: UserProfile = {
				phoneNumber: authState.user?.phoneNumber || '',
				phoneVerified: authState.user?.phoneVerified || false,
				preferredStyles: preferredStyles.length > 0 ? preferredStyles : ['Classic', 'Minimalist'],
				category: category || 'shirt',
				size: size || 'M',
				budget,
				gender: 'Male',
				age,
				location,
				climate,
				bodyType,
				skinShadeKey,
			};
			
			await setProfile(profile);
			nav.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
		} catch (error) {
			console.error('Error saving profile:', error);
			alert('Failed to save profile. Please try again.');
		}
	};

	const renderHeader = () => (
		<View style={s.header}>
			<TouchableOpacity onPress={() => nav.navigate('SignIn')} style={s.signInContainer}>
				<Text style={s.signInLink}>Already have an account? Sign In instead</Text>
			</TouchableOpacity>
			
			<View style={s.headerTop}>
				<Text style={s.h1}>Personalize your style</Text>
				<View style={s.headerButtons}>
					<TouchableOpacity style={s.testBtn} onPress={testSupabaseConnection}>
						<Text style={s.testBtnText}>Test DB</Text>
					</TouchableOpacity>
					{step < totalSteps - 1 && (
						<TouchableOpacity style={s.skipAllBtn} onPress={() => {
							// Skip to the last step (submit)
							setStep(totalSteps - 1);
						}}>
							<Text style={s.skipAllText}>Skip All</Text>
						</TouchableOpacity>
					)}
				</View>
			</View>
			<Text style={s.subtitle}>Step {step + 1} of {totalSteps}</Text>
			<View style={s.progressBarBg}>
				<View style={[s.progressBarFill, { width: `${((step + 1) / totalSteps) * 100}%` }]} />
			</View>
		</View>
	);

	const Tile: React.FC<{ title: string; image: any; selected?: boolean; onPress: () => void; }> = ({ title, image, selected, onPress }) => (
		<TouchableOpacity style={[s.tile, selected && s.tileSelected]} onPress={onPress} activeOpacity={0.85}>
			<View style={[s.tileImage, s.placeholderImage, selected && s.tileSelectedBackground]}>
				<Text style={[s.placeholderText, selected && s.tileTextSelected]}>{title}</Text>
			</View>
		</TouchableOpacity>
	);

	const renderFirstSlide = () => (
		<View style={s.slide}>
			<Text style={s.section}>Age</Text>
			<View style={s.rowWrap}>
				{[18, 22, 25, 30, 35, 40].map(v => (
					<TouchableOpacity key={v} style={[s.chip, age === v && s.chipActive]} onPress={() => setAge(v)}>
						<Text style={[s.chipText, age === v && s.chipTextActive]}>{v}</Text>
					</TouchableOpacity>
				))}
			</View>

			<Text style={s.section}>Location</Text>
			<View style={s.rowWrap}>
				{['Kolkata, IN', 'Delhi, IN', 'Mumbai, IN', 'Bengaluru, IN'].map(city => (
					<TouchableOpacity key={city} style={[s.chip, location === city && s.chipActive]} onPress={() => setLocation(city)}>
						<Text style={[s.chipText, location === city && s.chipTextActive]}>{city}</Text>
					</TouchableOpacity>
				))}
			</View>

			<Text style={s.section}>Climate</Text>
			<View style={s.grid}>
				{(Object.keys(CLIMATE_IMAGES) as Array<'hot'|'humid'|'rainy'|'cold'|'mild'>).map(k => (
					<Tile
						key={k}
						title={k.charAt(0).toUpperCase() + k.slice(1)}
						image={null}
						selected={climate === k}
						onPress={() => setClimate(k)}
					/>
				))}
			</View>
		</View>
	);

	const renderStyles = () => (
		<View style={s.slide}>
			<Text style={s.section}>Pick your preferred styles</Text>
			<View style={s.grid}>
				{stylesList.map(st => (
					<Tile
						key={st}
						title={st}
						image={null}
						selected={preferredStyles.includes(st)}
						onPress={() => toggleStyle(st)}
					/>
				))}
			</View>
		</View>
	);

	const renderCategories = () => (
		<View style={s.slide}>
			<Text style={s.section}>Select a category</Text>
			<View style={s.grid}>
				{categories.map(c => (
					<Tile
						key={c}
						title={c.charAt(0).toUpperCase() + c.slice(1)}
						image={null}
						selected={category === c}
						onPress={() => setCategory(c)}
					/>
				))}
			</View>
		</View>
	);

	const renderSizes = () => (
		<View style={s.slide}>
			<Text style={s.section}>Select your size</Text>
			<View style={s.grid}>
				{sizes.map(sz => (
					<Tile
						key={String(sz)}
						title={String(sz)}
						image={null}
						selected={size === sz}
						onPress={() => setSize(sz)}
					/>
				))}
			</View>
		</View>
	);

	const renderBodyTypes = () => (
		<View style={s.slide}>
			<Text style={s.section}>Choose your body type</Text>
			<View style={s.grid}>
				{bodyTypes.map(bt => (
					<Tile
						key={bt}
						title={bt}
						image={null}
						selected={bodyType === bt}
						onPress={() => setBodyType(bt)}
					/>
				))}
			</View>
		</View>
	);

	const renderSkinShades = () => (
		<View style={s.slide}>
			<Text style={s.section}>Pick your skin shade</Text>
			<View style={s.grid}>
				{shadeKeys.map(key => {
					const hex = SKIN_SHADES[key].hex;
					return (
						<TouchableOpacity 
							key={key}
							style={[s.tile, skinShadeKey === key && s.tileSelected]} 
							onPress={() => setSkinShadeKey(key)} 
							activeOpacity={0.85}
						>
							<View style={[s.tileImage, { backgroundColor: hex }]} />
							<View style={s.tileOverlay} />
							<Text style={[s.tileText, skinShadeKey === key && s.tileTextSelected]}>
								{key.replace('shade_', 'Shade ')}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>
		</View>
	);

	const renderSubmit = () => (
		<View style={s.slide}>
			<TouchableOpacity style={[s.primaryBtn, { marginTop: 16 }]} onPress={submit}>
				<Text style={s.primaryText}>Submit</Text>
			</TouchableOpacity>
		</View>
	);

	return (
		<View style={{ flex: 1 }}>
			{renderHeader()}
			<ScrollView contentContainerStyle={{ padding: 16 }}>
				{step === 0 && renderFirstSlide()}
				{step === 1 && renderStyles()}
				{step === 2 && renderCategories()}
				{step === 3 && renderSizes()}
				{step === 4 && renderBodyTypes()}
				{step === 5 && renderSkinShades()}
				{step === 6 && renderSubmit()}
			</ScrollView>

			{expandedShade && (
				<TouchableOpacity style={[s.fullOverlay, { backgroundColor: SKIN_SHADES[expandedShade].hex }]} onPress={() => setExpandedShade(null)} />
			)}

			<View style={s.footer}>
				<TouchableOpacity style={[s.navBtn, step === 0 && s.navBtnDisabled]} onPress={goBack} disabled={step === 0}>
					<Text style={[s.navBtnText, step === 0 && s.navBtnTextDisabled]}>Back</Text>
				</TouchableOpacity>
				
				{step < totalSteps - 1 ? (
					<>
						<TouchableOpacity style={s.skipBtn} onPress={skipStep}>
							<Text style={s.skipBtnText}>Skip</Text>
						</TouchableOpacity>
						<TouchableOpacity style={[s.navBtnPrimary, !canGoNext && s.navBtnDisabled]} onPress={goNext} disabled={!canGoNext}>
							<Text style={s.navBtnPrimaryText}>Next</Text>
						</TouchableOpacity>
					</>
				) : (
					<TouchableOpacity style={s.navBtnPrimary} onPress={submit}>
						<Text style={s.navBtnPrimaryText}>Complete</Text>
					</TouchableOpacity>
				)}
			</View>
		</View>
	);
}

const s = StyleSheet.create({
	header: { paddingHorizontal: 16, paddingTop: 16 },
	signInContainer: { marginBottom: 12, alignItems: 'center' },
	signInLink: { color: '#007bff', fontSize: 14, fontWeight: '600' },
	headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
	headerButtons: { flexDirection: 'row', gap: 8 },
	h1: { fontSize: 22, fontWeight: '700' },
	testBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#007bff', backgroundColor: '#fff' },
	testBtnText: { color: '#007bff', fontSize: 12, fontWeight: '600' },
	skipAllBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#ff6b6b', backgroundColor: '#fff' },
	skipAllText: { color: '#ff6b6b', fontSize: 12, fontWeight: '600' },
	subtitle: { marginTop: 4, color: '#666' },
	progressBarBg: { height: 6, borderRadius: 3, backgroundColor: '#eee', marginTop: 10, overflow: 'hidden' },
	progressBarFill: { height: 6, backgroundColor: '#111' },
	section: { fontSize: 16, fontWeight: '600', marginTop: 12, marginBottom: 8 },
	rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
	tile: { width: '48%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#ddd' },
	tileSelected: { borderWidth: 2, borderColor: '#111' },
	tileImage: { width: '100%', height: '100%', position: 'absolute' },
	placeholderImage: { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' },
	placeholderText: { fontSize: 12, fontWeight: '600', color: '#333', textAlign: 'center', paddingHorizontal: 8 },
	tileSelectedBackground: { backgroundColor: '#007bff' },
	tileOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.25)' },
	tileText: { position: 'absolute', bottom: 8, left: 10, right: 10, color: '#fff', fontWeight: '700' },
	tileTextSelected: { color: '#fff', fontWeight: '700' },
	shadeCard: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#ddd', alignItems: 'center', marginRight: 8, marginBottom: 8 },
	shadeCardSelected: { borderColor: '#111' },
	shadeDotBig: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#fff', marginBottom: 8 },
	shadeLabel: { fontWeight: '600' },
	chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#f0f0f0' },
	chipActive: { backgroundColor: '#111' },
	chipText: { color: '#111' },
	chipTextActive: { color: '#fff' },
	shadeDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#fff', elevation: 2 },
	shadeSelected: { borderColor: '#111', borderWidth: 3 },
	primaryBtn: { marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: '#111', alignItems: 'center' },
	primaryText: { color: '#fff', fontWeight: '700' },
	fullOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
	slide: { marginTop: 8 },
	footer: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, gap: 8 },
	navBtn: { height: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#ddd', alignItems: 'center', justifyContent: 'center', flex: 1 },
	navBtnText: { fontWeight: '700', color: '#111' },
	navBtnTextDisabled: { color: '#999' },
	skipBtn: { height: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#ff6b6b', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
	skipBtnText: { color: '#ff6b6b', fontWeight: '700' },
	navBtnPrimary: { height: 48, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', flex: 1 },
	navBtnPrimaryText: { color: '#fff', fontWeight: '700' },
	navBtnDisabled: { opacity: 0.5 },
});
