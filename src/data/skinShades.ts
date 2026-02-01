import { SkinShade } from '@/types';

export const SKIN_SHADES: Record<string, SkinShade> = {
	shade_1: { key: 'shade_1', hex: '#F4C2A1', rgb: [244, 194, 161], undertone: 'cool' },
	shade_2: { key: 'shade_2', hex: '#E8B4A0', rgb: [232, 180, 160], undertone: 'cool' },
	shade_3: { key: 'shade_3', hex: '#D4A574', rgb: [212, 165, 116], undertone: 'warm' },
	shade_4: { key: 'shade_4', hex: '#C19A6B', rgb: [193, 154, 107], undertone: 'warm' },
	shade_5: { key: 'shade_5', hex: '#A67C52', rgb: [166, 124, 82], undertone: 'neutral' },
	shade_6: { key: 'shade_6', hex: '#8B5A3C', rgb: [139, 90, 60], undertone: 'warm' },
	shade_7: { key: 'shade_7', hex: '#6B4423', rgb: [107, 68, 35], undertone: 'warm' },
	shade_8: { key: 'shade_8', hex: '#4A2C17', rgb: [74, 44, 23], undertone: 'cool' },
};

export const shadeKeys = Object.keys(SKIN_SHADES);


