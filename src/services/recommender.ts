import { SKIN_SHADES } from '@/data/skinShades';
import { ClothingItem, FeedbackEvent, UserProfile } from '@/types';

type RankedItem = ClothingItem & { score: number; reasons: string[] };

const weights = {
	style: 0.3,
	category: 0.25,
	size: 0.2,
	budget: 0.15,
	gender: 0.1,
	age: 0.1,
	climate: 0.1,
	skin: 0.1,
	body: 0.1,
	ratingBoost: 0.05,
};

function inBudget(price: number, budget: { min: number; max: number }) {
	return price >= budget.min && price <= budget.max;
}

function colorForSkin(hex: string, itemColor: string) {
	// Simple heuristic: cool undertone -> blues/greens/greys; warm -> earth tones; neutral -> most
	const undertone = Object.values(SKIN_SHADES).find(s => s.hex === hex)?.undertone;
	const coolPalette = ['blue', 'green', 'grey', 'black', 'navy'];
	const warmPalette = ['beige', 'brown', 'olive', 'tan', 'cream'];
	if (undertone === 'cool') return coolPalette.includes(itemColor.toLowerCase());
	if (undertone === 'warm') return warmPalette.includes(itemColor.toLowerCase());
	return true;
}

function bodyTypeCompatibility(body: UserProfile['bodyType'], item: ClothingItem) {
	if (body === 'Inverted Triangle' && item.fit === 'oversized') return false;
	if (body === 'Oval' && item.fit === 'slim') return false;
	return true;
}

function climateOk(climate: UserProfile['climate'], item: ClothingItem) {
	return item.climateTags?.includes(climate) ?? true;
}

// Legacy fallback disabled since local dataset was removed. Return empty list to avoid runtime errors.
export function recommend(profile: UserProfile, feedback: FeedbackEvent[], wardrobeIds: string[], limit = 20): RankedItem[] {
    return [];
}



