
import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';

export default function ShopScreen() {
	return (
		<SafeAreaView style={styles.container}>
			<View style={styles.centeredContent}>
				<Text style={styles.comingSoonText}>Coming Soon</Text>
				<Text style={styles.comingSoonSubtext}>
					Our Shop experience is getting a makeover!{"\n"}
					<Text style={{ color: '#007bff', fontWeight: 'bold' }}> Stay tuned </Text>
					for personalized shopping, AI-powered recommendations, and more.
				</Text>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#f8f9fa',
	},
	centeredContent: {
		flex: 1,
		justifyContent: 'center',
		alignItems: 'center',
		paddingHorizontal: 24,
		backgroundColor: '#f8f9fa',
	},
	comingSoonText: {
		fontSize: 36,
		fontWeight: 'bold',
		color: '#007bff',
		marginBottom: 16,
		textShadowColor: '#b3d7ff',
		textShadowOffset: { width: 0, height: 2 },
		textShadowRadius: 8,
		letterSpacing: 2,
	},
	comingSoonSubtext: {
		fontSize: 18,
		color: '#495057',
		textAlign: 'center',
		lineHeight: 28,
		marginTop: 8,
		fontWeight: '500',
	},
});
