// Style definitions
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f8fb',
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginTop: 40, // Added top margin to move header lower
    marginBottom: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: '#475569',
    textAlign: 'center',
  },
  section: {
    marginBottom: 16,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  phoneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  phoneInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  otpButton: {
    backgroundColor: '#007bff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  otpButtonDisabled: {
    backgroundColor: '#ccc',
  },
  otpButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  otpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  otpInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    textAlign: 'center',
  },
  verifyButton: {
  // Removed stray backgroundColor property
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  verifyButtonDisabled: {
    backgroundColor: '#ccc',
  },
  verifyButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  chipSelected: {
    backgroundColor: '#007bff',
    borderColor: '#007bff',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  chipTextSelected: {
    color: '#fff',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
  },
  tile: {
    width: '48%',
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fafafa',
    marginBottom: 12,
  },
  tileSelected: {
    borderColor: '#4f46e5',
    borderWidth: 2,
  },
  tileImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  placeholderImage: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#666',
  },
  tileOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  tileText: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  tileTextSelected: {
    textDecorationLine: 'underline',
  },
  budgetContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  budgetInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    textAlign: 'center',
  },
  budgetSeparator: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  signUpButton: {
    backgroundColor: '#4f46e5',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 16,
    shadowColor: '#4f46e5',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  signUpButtonDisabled: {
    backgroundColor: '#cfcfcf',
  },
  signUpButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  signInText: {
    fontSize: 16,
    color: '#666',
  },
  signInLink: {
    fontSize: 16,
    color: '#007bff',
    fontWeight: '600',
  },
  stepIndicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 6,
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 18,
    backgroundColor: '#e6eefc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepCircleDone: {
    backgroundColor: '#10b981',
  },
  stepCircleActive: {
    backgroundColor: '#4f46e5',
  },
  stepNumber: {
    color: '#0f172a',
    fontWeight: '700',
  },
  stepNumberDone: {
    color: '#fff',
  },
  stepLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  stepLabelActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  summaryText: {
    color: '#0f172a',
    fontSize: 14,
  },
  navButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  prevButton: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e9ef',
  },
  prevButtonText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  nextButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#4f46e5',
  },
  nextButtonDisabled: {
    backgroundColor: '#cfcfcf',
  },
  nextButtonText: {
    color: '#fff',
    fontWeight: '800',
  },
});
import React, { useState, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { gptChat } from '@/services/gptClient';
import * as Location from 'expo-location';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  StyleSheet, 
  Image, 
  TextInput,
  Alert,
  ActivityIndicator,
  FlatList
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { BodyType, CategoryType, SizeType, StyleType, SignUpData } from '@/types';
import { SKIN_SHADES, shadeKeys } from '@/data/skinShades';
import { SkinShadeSelector } from '@/components/SkinShadeSelector';
import { useUser } from '@/context/AuthUserContext';

const stylesList: StyleType[] = ['Classic', 'Streetwear', 'Smart Casual', 'Minimalist', 'Trendy', 'Ethnic'];
// Restrict to the categories we have images for in this screen
const categories: Array<'shirt' | 'jeans' | 'kurta' | 'dress' | 'tshirt' | 'trousers' | 'shorts' | 'sherwani' | 'hoodie' | 'sweater'> = ['shirt', 'jeans', 'kurta', 'dress', 'tshirt', 'trousers', 'shorts', 'sherwani', 'hoodie', 'sweater'];
const sizes: SizeType[] = ['S', 'M', 'L', 'XL'];
const bodyTypes: BodyType[] = ['Rectangle', 'Triangle', 'Inverted Triangle', 'Oval'];

// Image imports
const STYLE_IMAGES: Record<StyleType, any> = {
  // Classic: require('../../../assets/images/styles/classic.png'), // File missing
  Streetwear: require('../../../assets/images/styles/streetwear.png'),
  'Smart Casual': require('../../../assets/images/styles/smart-casual.png'),
  Minimalist: require('../../../assets/images/styles/minimalist.png'),
  Trendy: require('../../../assets/images/styles/trendy.png'),
  Ethnic: require('../../../assets/images/styles/ethnic.png'),
};

const CATEGORY_IMAGES: Record<'shirt' | 'jeans' | 'kurta' | 'dress' | 'tshirt' | 'trousers' | 'shorts' | 'sherwani' | 'hoodie' | 'sweater', any> = {
  // shirt: require('../../../assets/images/categories/shirt.png'), // File missing
  // jeans: require('../../../assets/images/categories/jeans.png'), // File missing
  // kurta: require('../../../assets/images/categories/kurta.png'), // File missing
  // dress: require('../../../assets/images/categories/dress.png'), // File missing
  // tshirt: require('../../../assets/images/categories/tshirt.png'), // File missing
  // trousers: require('../../../assets/images/categories/trousers.png'), // File missing
  // shorts: require('../../../assets/images/categories/shorts.png'), // File missing
  // sherwani: require('../../../assets/images/categories/sherwani.png'), // File missing
  // hoodie: require('../../../assets/images/categories/hoodie.png'), // File missing
  // sweater: require('../../../assets/images/categories/sweater.png'), // File missing
};

const BODYTYPE_IMAGES: Record<BodyType, any> = {
  // Rectangle: require('../../../assets/images/bodytypes/rectangle.png'), // File missing
  // Triangle: require('../../../assets/images/bodytypes/triangle.png'), // File missing
  // 'Inverted Triangle': require('../../../assets/images/bodytypes/inverted-triangle.png'), // File missing
  // Oval: require('../../../assets/images/bodytypes/oval.png'), // File missing
};

const SIZE_IMAGES: Record<'S' | 'M' | 'L' | 'XL', any> = {
  // S: require('../../../assets/images/sizes/s.png'), // File missing
  // M: require('../../../assets/images/sizes/m.png'), // File missing
  // L: require('../../../assets/images/sizes/l.png'), // File missing
  // XL: require('../../../assets/images/sizes/xl.png'), // File missing
};

const CLIMATE_IMAGES: Record<'hot' | 'humid' | 'rainy' | 'cold' | 'mild', any> = {
  hot: require('../../../assets/images/climates/hot.png'),
  humid: require('../../../assets/images/climates/humid.png'),
  rainy: require('../../../assets/images/climates/rainy.png'),
  cold: require('../../../assets/images/climates/cold.png'),
  mild: require('../../../assets/images/climates/mild.png'),
};

export default function SignUpScreen() {
  const navigation = useNavigation<any>();
  const { signUp } = useUser();
  
  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Wizard state
  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  // Only keep steps with actual data: 0 (email/pass), 1 (location), 2 (styles), 7 (skin shade)
  const stepOrder = [0, 1, 2, 7];
  const totalSteps = stepOrder.length;
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(Array(totalSteps).fill(false));
  
  // Profile state
  const [preferredStyles, setPreferredStyles] = useState<StyleType[]>(['Classic']);
  // const [category, setCategory] = useState<CategoryType | ''>('');
  // const [size, setSize] = useState<SizeType | ''>('');
  // const [budget, setBudget] = useState({ min: 500, max: 3000 });
  // const [age, setAge] = useState(25);
  const [location, setLocation] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState('');
  // const [climate, setClimate] = useState<'hot' | 'humid' | 'rainy' | 'cold' | 'mild'>('hot');
  const [climate, setClimate] = useState('');
  // const [bodyType, setBodyType] = useState<BodyType>('Rectangle');
  const [skinShadeKey, setSkinShadeKey] = useState<string>('shade_5');
  // Deprecated: autoLocation, use location instead
  const [autoLocation, setAutoLocation] = useState<string>('');

  // Validation
  const isNameValid = useMemo(() => name.trim().length > 0, [name]);
  const isEmailValid = useMemo(() => {
    const emailRegex = /^[\w-.]+@[\w-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  }, [email]);



  const isPasswordValid = useMemo(() => password.length >= 6, [password]);

  const canProceed = useMemo(() => {
    // Commented out fields: category, size, bodyType
    return isNameValid && isPasswordValid && preferredStyles.length > 0 && skinShadeKey && isEmailValid;
  }, [isNameValid, isPasswordValid, isEmailValid, preferredStyles, skinShadeKey]);

  // No OTP flow in password auth

  const handleSignUp = async () => {
    if (!canProceed) {
      Alert.alert('Incomplete Form', 'Please fill in all required fields');
      return;
    }
    setLoading(true);
    try {
      const signUpData: SignUpData & { password: string; name: string } = {
        name,
        email,
        password,
        preferredStyles,
        category: '',
        size: '',
        budget: { min: 0, max: 0 },
        age: 0,
        location,
        climate,
        bodyType: 'Rectangle',
        skinShadeKey,
      };

      const result = await signUp(signUpData);
      if (result.success) {
        // Fetch location after signup
        try {
          // Use a public IP geolocation API (ipinfo.io)
          const locRes = await fetch('https://ipinfo.io/json');
          if (locRes.ok) {
            const locData = await locRes.json();
            if (locData && locData.city) {
              setAutoLocation(locData.city);
            } else {
              setAutoLocation('Unknown');
              console.warn('Location data missing city:', locData);
            }
          } else {
            setAutoLocation('Unknown');
            const text = await locRes.text();
            console.error('Location API error:', locRes.status, text);
          }
        } catch (e) {
          setAutoLocation('Unknown');
          console.error('Error fetching location:', e);
        }
        // Send welcome email
        try {
          await fetch('http://192.168.29.185:4001/send-welcome-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to: email })
          });
        } catch (e) {
          // Ignore email errors for now
        }
        Alert.alert('Success', 'Account created successfully!');
        // Navigation will be handled automatically by App.tsx based on auth state
      } else {
        if (result.message && result.message.toLowerCase().includes('email')) {
          Alert.alert('Error', 'This email is used by another user');
        } else {
          Alert.alert('Error', result.message);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleStyle = (style: StyleType) => {
    setPreferredStyles(prev => 
      prev.includes(style) 
        ? prev.filter(s => s !== style)
        : [...prev, style]
    );
  };

  const markStepCompleted = (index: number) => {
    setCompletedSteps(prev => {
      const next = [...prev];
      next[index] = true;
      return next;
    });
  };

  // Only validate steps that exist
  const isStepValid = (stepIdx: number) => {
    const realStep = stepOrder[stepIdx];
    switch (realStep) {
      case 0:
        return isEmailValid && isPasswordValid;
      case 1:
        return !!location && !locationLoading && !locationError;
      case 2:
        return preferredStyles.length > 0;
      case 7:
        return !!skinShadeKey;
      default:
        return false;
    }
  };

  const goNext = () => {
    if (!isStepValid(step)) {
      Alert.alert('Please complete this section before proceeding');
      return;
    }
    markStepCompleted(step);
    if (step < totalSteps - 1) setStep(s => s + 1);
  };

  const goPrev = () => {
    if (step > 0) setStep(s => s - 1);
  };

  // Location permission and fetch logic using expo-location
  const fetchLocation = async () => {
    setLocationLoading(true);
    setLocationError('');
    try {
      // Request permission
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Permission to access location was denied.');
        setLocationLoading(false);
        return;
      }
      // Get current position
      let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      const { latitude, longitude } = loc.coords;
      // Use LocationIQ reverse geocoding for detailed locality
      try {
        const LOCATIONIQ_API_KEY = process.env.EXPO_PUBLIC_LOCATIONIQ_API_KEY;
        if (!LOCATIONIQ_API_KEY) {
          setLocation('Unknown');
          setLocationError('LocationIQ API key is missing.');
          setLocationLoading(false);
          return;
        }
        const url = `https://us1.locationiq.com/v1/reverse?key=${LOCATIONIQ_API_KEY}&lat=${latitude}&lon=${longitude}&format=json`;
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'PersonalStylistApp/1.0 (contact@example.com)'
          }
        });
        if (res.ok) {
          const data = await res.json();
          // Try to get the most specific available locality
          const address = data.address || {};
          const locality = address.neighbourhood || address.suburb || address.village || address.town || address.city_district || address.city || address.hamlet || address.county || address.state || address.region || address.state_district || '';
          const display = [
            address.neighbourhood,
            address.suburb,
            address.village,
            address.town,
            address.city_district,
            address.city,
            address.state,
            address.country
          ].filter(Boolean).join(', ');
          setLocation(display || locality || 'Unknown');

          // Fetch climate using OpenAI API
          let promptLocation = display || locality || '';
          if (promptLocation) {
            try {
              const prompt = `What is the climate of ${promptLocation} in one word? (e.g., hot, cold, humid, rainy, mild)`;
              const gptResult = await gptChat([
                { role: 'system', content: 'You are a helpful assistant that answers with only a single word.' },
                { role: 'user', content: prompt }
              ]);
              setClimate((gptResult || '').split(/\s|\.|,|!|\?/)[0].toLowerCase());
            } catch (e) {
              setClimate('mild');
            }
          } else {
            setClimate('mild');
          }
        } else {
          setLocation('Unknown');
          setLocationError('Failed to fetch location details.');
        }
      } catch (e) {
        setLocation('Unknown');
        setLocationError('Error fetching location details.');
      }
    } catch (e) {
      setLocationError('Error fetching location.');
    } finally {
      setLocationLoading(false);
    }
  };
  const Tile: React.FC<{ 
    title: string; 
    image: any; 
    selected?: boolean; 
    onPress: () => void; 
  }> = ({ title, image, selected, onPress }) => {
    return (
      <TouchableOpacity 
        style={[styles.tile, selected && styles.tileSelected]} 
        onPress={onPress} 
        activeOpacity={0.85}
      >
        {image ? (
          <Image source={image} style={styles.tileImage} />
        ) : (
          <View style={[styles.tileImage, styles.placeholderImage]}>
            <Text style={styles.placeholderText}>{title.charAt(0)}</Text>
          </View>
        )}
        <View style={styles.tileOverlay} />
        <Text style={[styles.tileText, selected && styles.tileTextSelected]}>{title}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.title}>Create Your Account</Text>
        <Text style={styles.subtitle}>Personalize your style preferences</Text>
      </View>

      {/* Step Indicator removed */}

      {/* Step 0: Name, Email & Password */}
      {stepOrder[step] === 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Name *</Text>
          <View style={styles.phoneContainer}>
            <TextInput
              style={styles.phoneInput}
              placeholder="Enter your full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              editable={!loading}
            />
          </View>
          <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Email *</Text>
          <View style={styles.phoneContainer}>
            <TextInput
              style={styles.phoneInput}
              placeholder="Enter your email address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loading}
            />
          </View>
          <View style={[styles.phoneContainer, { marginTop: 12, position: 'relative' }]}> 
            <TextInput
              style={[
                styles.phoneInput,
                { paddingRight: 40 },
                // Fix for Android release: remove fontFamily for password field
                { fontFamily: undefined }
              ]}
              placeholder="Create password (min 6 chars)"
              placeholderTextColor="#888"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              textContentType="password"
            />
            <TouchableOpacity
              onPress={() => setShowPassword((prev) => !prev)}
              style={{ position: 'absolute', right: 8, top: '50%', transform: [{ translateY: -12 }], zIndex: 2, height: 24, width: 24, justifyContent: 'center', alignItems: 'center', padding: 0 }}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 5C7 5 2.73 8.11 1 12c1.73 3.89 6 7 11 7s9.27-3.11 11-7c-1.73-3.89-6-7-11-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
                  fill="#333"
                />
                {!showPassword && (
                  <Path
                    d="M2 2l20 20"
                    stroke="#c00"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                )}
              </Svg>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Profile Preferences */}
      {/* Step 1: Location (Ask for permission and fetch) */}
      {stepOrder[step] === 1 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location *</Text>
          <Text style={styles.summaryText}>
            {location
              ? `Detected: ${location}`
              : locationLoading
                ? 'Detecting your location...'
                : 'We need your permission to detect your location. This helps us personalize your experience.'}
          </Text>
          {locationError ? (
            <Text style={[styles.summaryText, { color: 'red' }]}>{locationError}</Text>
          ) : null}
          <TouchableOpacity
            style={[styles.nextButton, (locationLoading || !!location) && styles.nextButtonDisabled, { marginTop: 14 }]}
            onPress={fetchLocation}
            disabled={locationLoading || !!location}
          >
            <Text style={styles.nextButtonText}>
              {locationLoading ? 'Detecting...' : location ? 'Location Detected' : 'Allow & Detect Location'}
            </Text>
          </TouchableOpacity>
        </View>
      )}


      {/* Step 2: Preferred Styles */}
      {stepOrder[step] === 2 && (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Preferred Styles *</Text>
            <FlatList
              data={stylesList}
              keyExtractor={item => item}
              numColumns={2}
              columnWrapperStyle={{ justifyContent: 'space-between' }}
              renderItem={({ item }) => (
                <Tile
                  title={item}
                  image={STYLE_IMAGES[item]}
                  selected={preferredStyles.includes(item)}
                  onPress={() => toggleStyle(item)}
                />
              )}
              contentContainerStyle={styles.grid}
              scrollEnabled={false}
            />
          </View>
        </>
      )}

      {/* Step 3: Climate */}
      {/* Climate selection commented out */}

      {/* Step 4: Category */}
      {/* Category selection commented out */}

      {/* Step 5: Size */}
      {/* Size selection commented out */}

      {/* Step 6: Body Type */}
      {/* Body Type selection commented out */}

      {/* Step 7: Skin Shade */}
      {stepOrder[step] === 7 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skin Shade *</Text>
          <SkinShadeSelector
            selectedShade={skinShadeKey}
            onShadeSelect={setSkinShadeKey}
          />
        </View>
      )}

      {/* Step 8: Budget */}
      {/* Budget selection commented out */}



      {/* Navigation Buttons and Sign Up Button */}
      <View style={styles.navButtonsContainer}>
        {step > 0 ? (
          <TouchableOpacity style={styles.prevButton} onPress={goPrev}>
            <Text style={styles.prevButtonText}>Back</Text>
          </TouchableOpacity>
        ) : <View style={{ flex: 1 }} />}

        {/* Show Next button for all but last step, show Create Account on last step */}
        {step < totalSteps - 1 ? (
          <TouchableOpacity style={[styles.nextButton, !isStepValid(step) && styles.nextButtonDisabled]} onPress={goNext} disabled={!isStepValid(step)}>
            <Text style={styles.nextButtonText}>Next</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.signUpButton, !canProceed && styles.signUpButtonDisabled]}
            onPress={handleSignUp}
            disabled={!canProceed || loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.signUpButtonText}>Create Account</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Sign In Link */}
      <View style={styles.signInContainer}>
        <Text style={styles.signInText}>Already have an account? </Text>
        <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
          <Text style={styles.signInLink}>Sign In</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}


