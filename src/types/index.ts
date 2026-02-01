export type StyleType = 'Classic' | 'Streetwear' | 'Smart Casual' | 'Minimalist' | 'Trendy' | 'Ethnic';
export type CategoryType = 'shirt' | 'jeans' | 'kurta' | 'dress' | 'tshirt' | 'trousers' | 'shorts' | 'sherwani' | 'hoodie' | 'sweater' | 'sneakers' | 'boots' | 'sandals' | 'heels' | 'flats' | 'loafers' | 'oxfords';
export type SizeType = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | number | '6' | '7' | '8' | '9' | '10' | '11' | '12';
export type FitType = 'slim' | 'regular' | 'oversized';
export type OccasionType = 'party' | 'office' | 'sports' | 'wedding' | 'casual' | 'festive';
export type BodyType = 'Rectangle' | 'Triangle' | 'Inverted Triangle' | 'Oval';
export type Undertone = 'cool' | 'warm' | 'neutral';

export interface SkinShade {
	key: string;
	hex: string;
	rgb: [number, number, number];
	undertone: Undertone;
}

export interface ClothingItem {
	id: string;
	style: StyleType;
	category: CategoryType;
	size: SizeType[];
	price: number;
	color: string;
	fabric: string;
	fit: FitType;
	occasions: OccasionType[];
	brand: string;
	rating: number; // 0-5
	popularity: number; // 0-1
	images?: string[];
	gender?: 'Male' | 'Female' | 'Unisex';
	climateTags?: ('hot' | 'humid' | 'rainy' | 'cold' | 'mild')[];
    // Optional vector embedding for visual/semantic similarity
    embedding?: number[];
}

export interface BudgetRange { min: number; max: number; }

export interface UserProfile {
	id?: string;
	name?: string;
	email: string;
  preferredStyles: StyleType[];
  category: CategoryType | '';
  size: SizeType | '';
  budget: BudgetRange;
  gender: 'Male';
  age: number;
  location: string;
  climate: 'hot' | 'humid' | 'rainy' | 'cold' | 'mild';
  bodyType: BodyType;
  skinShadeKey: string; // shade_1..shade_8
  createdAt?: string;
  updatedAt?: string;
  lastLogin?: string;
}

export interface FeedbackEvent {
	itemId: string;
    action: 'like' | 'skip' | 'purchase' | 'add_to_wardrobe';
}

// Authentication types
export interface OTPSession {
	id: string;
	phoneNumber: string;
	otpCode: string;
	expiresAt: string;
	attempts: number;
	verified: boolean;
	createdAt: string;
}

export interface AuthState {
	isAuthenticated: boolean;
	user: UserProfile | null;
	loading: boolean;
	error: string | null;
}

export interface SignUpData {
	name: string;
	email: string;
	preferredStyles: StyleType[];
	category: CategoryType | '';
	size: SizeType | '';
	budget: BudgetRange;
	age: number;
	location: string;
	climate: 'hot' | 'humid' | 'rainy' | 'cold' | 'mild';
	bodyType: BodyType;
	skinShadeKey: string;
}

export interface SignInData {
  email: string;
}


