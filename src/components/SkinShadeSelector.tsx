import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Dimensions } from 'react-native';
import { SKIN_SHADES, shadeKeys } from '@/data/skinShades';

interface SkinShadeSelectorProps {
  selectedShade: string;
  onShadeSelect: (shadeKey: string) => void;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export const SkinShadeSelector: React.FC<SkinShadeSelectorProps> = ({ selectedShade, onShadeSelect }) => {
  const [expandedShade, setExpandedShade] = useState<string | null>(null);

  const handleShadePress = (shadeKey: string) => {
    if (expandedShade === shadeKey) {
      setExpandedShade(null);
    } else {
      setExpandedShade(shadeKey);
    }
  };

  const handleShadeSelect = (shadeKey: string) => {
    onShadeSelect(shadeKey);
    setExpandedShade(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Select Your Skin Shade</Text>
      <Text style={styles.subtitle}>Tap on a shade to preview it full-screen</Text>
      
      <View style={styles.shadeGrid}>
        {shadeKeys.map((key) => {
          const shade = SKIN_SHADES[key];
          const isSelected = selectedShade === key;
          
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.shadeButton,
                isSelected && styles.shadeButtonSelected,
                { backgroundColor: shade.hex }
              ]}
              onPress={() => handleShadePress(key)}
              activeOpacity={0.8}
            >
              <View style={styles.shadeInner}>
                {isSelected && <View style={styles.selectedIndicator} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Full-screen shade preview modal */}
      <Modal
        visible={!!expandedShade}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setExpandedShade(null)}
      >
        <TouchableOpacity
          style={styles.fullScreenOverlay}
          activeOpacity={1}
          onPress={() => setExpandedShade(null)}
        >
          <View style={[
            styles.fullScreenShade,
            { backgroundColor: expandedShade ? SKIN_SHADES[expandedShade].hex : 'transparent' }
          ]}>
            <View style={styles.fullScreenContent}>
              <Text style={styles.fullScreenTitle}>Match Your Skin Tone</Text>
              <Text style={styles.fullScreenSubtitle}>
                Hold your phone beside your skin to find the best match
              </Text>
              
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setExpandedShade(null)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={styles.selectButton}
                  onPress={() => expandedShade && handleShadeSelect(expandedShade)}
                >
                  <Text style={styles.selectButtonText}>Select This Shade</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  shadeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  shadeButton: {
    width: (screenWidth - 64) / 4, // 4 columns with padding
    height: (screenWidth - 64) / 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  shadeButtonSelected: {
    borderColor: '#007bff',
    borderWidth: 3,
    elevation: 4,
    shadowOpacity: 0.2,
  },
  shadeInner: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 2,
    borderColor: '#007bff',
  },
  fullScreenOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenShade: {
    width: screenWidth * 0.8,
    height: screenHeight * 0.6,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  fullScreenContent: {
    alignItems: 'center',
    padding: 20,
  },
  fullScreenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  fullScreenSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 22,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 16,
  },
  cancelButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  selectButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: '#007bff',
  },
  selectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
