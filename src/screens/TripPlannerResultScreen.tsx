import React, { useEffect, useState } from 'react';
import { TouchableOpacity, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { View, Text, Image, ScrollView, ActivityIndicator, StyleSheet, Platform, StatusBar } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { wardrobePhotoService } from '../services/database';
import { uploadStatsService } from '../services/uploadStatsService';
import { useUser } from '../context/AuthUserContext';
import { getTripSuitcaseRecommendation } from '../services/gptRecommender';
import { OpenAIOutfitExtractionService } from '@/services/openAIOutfitExtractionService';

type TripParams = {
  fromDate: string;
  toDate: string;
  location: string;
  purpose: string;
};

const TripPlannerResultScreen = () => {
  const { authState } = useUser();
  const profile = authState.user;
  // Extraction state
  const [isExtractingOutfit, setIsExtractingOutfit] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<any>(null);
  const [extractionResults, setExtractionResults] = useState<any[]>([]);
  const [showExtractionModal, setShowExtractionModal] = useState(false);

  const extractOutfitFromImage = async (imageUri: string) => {
    if (!profile?.id) {
      Alert.alert('Error', 'User profile not found. Please sign in again.');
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
      // Assuming OpenAIOutfitExtractionService is imported and available
      const result = await OpenAIOutfitExtractionService.extractAndStore(
        profile.id,
        imageUri,
        (progress: any) => {
          setExtractionProgress(progress);
        }
      );

      if (result.success) {
        setExtractionResults(result.extracted_items);
        // Update upload count only if items were extracted
        if (result.extracted_items.length > 0) {
          await uploadStatsService.incrementUploadCount(profile.id);
        }
        // Reload wardrobe and upload count
        const [wardrobeData, count] = await Promise.all([
          wardrobePhotoService.getUserWardrobeExtractedImages(profile.id),
          uploadStatsService.getUploadCount(profile.id)
        ]);
        setWardrobe(wardrobeData);
        setUploadCount(count);
        // Show success message
        if (result.extracted_items.length > 0) {
          Alert.alert(
            'Outfit Extraction Complete!',
            `Successfully extracted ${result.extracted_items.length} clothing item${result.extracted_items.length > 1 ? 's' : ''} from your photo using AI!`,
            [
              { text: 'View Results', onPress: () => setShowExtractionModal(true) },
              { text: 'Close', style: 'cancel', onPress: () => setShowExtractionModal(false) }
            ]
          );
        } else {
          Alert.alert(
            'No Clothing Detected',
            'No clothing items were detected in your photo. Please try uploading a clearer photo with visible clothing items.',
            [
              { text: 'Try Again', onPress: () => extractOutfitFromImage(imageUri) },
              { text: 'Cancel', style: 'cancel' }
            ]
          );
        }
      } else {
        console.error('❌ OpenAI outfit extraction failed:', result.error);
        Alert.alert(
          'Extraction Failed',
          'Failed to extract outfit from your photo. Would you like to try again?',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Retry', onPress: () => extractOutfitFromImage(imageUri) }
          ]
        );
      }
    } catch (error) {
      console.error('❌ Direct outfit extraction error:', error);
      Alert.alert(
        'Error',
        'An error occurred during outfit extraction. Please try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => extractOutfitFromImage(imageUri) }
        ]
      );
    } finally {
      setIsExtractingOutfit(false);
    }
  };

  const handleImagePicker = async (source: 'camera' | 'gallery') => {
    try {
      let result;
      if (source === 'camera') {
        const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
        if (permissionResult.granted === false) {
          Alert.alert('Permission Required', 'Permission to access camera is required!');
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
          Alert.alert('Permission Required', 'Permission to access camera roll is required!');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsMultipleSelection: true,
          selectionLimit: 5,
          quality: 0.8,
          allowsEditing: true,
        });
      }
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const selectedAssets = result.assets.slice(0, 5);
        for (const asset of selectedAssets) {
          if (asset.uri) {
            await extractOutfitFromImage(asset.uri);
          }
        }
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleUploadPhotos = async () => {
    if (!profile?.id) {
      Alert.alert('Error', 'User profile not found. Please sign in again.');
      return;
    }
    // Show action sheet for camera or gallery
    Alert.alert(
      'Upload Outfit Photo',
      "Choose how you'd like to upload your outfit photo",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Camera', onPress: () => handleImagePicker('camera') },
        { text: 'Gallery', onPress: () => handleImagePicker('gallery') },
      ]
    );
  };
  const route = useRoute<RouteProp<Record<string, TripParams>, string>>();
  const { fromDate, toDate, location, purpose } = route.params || {};
  const [loading, setLoading] = useState(true);
  const [suitcaseIds, setSuitcaseIds] = useState<string[]>([]);
  const [wardrobe, setWardrobe] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [uploadCount, setUploadCount] = useState<number | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // 1. Fetch wardrobe and upload count
        const userId = authState.user?.id;
        if (!userId) throw new Error('User not found');
        const [wardrobeData, count] = await Promise.all([
          wardrobePhotoService.getUserWardrobeExtractedImages(userId),
          uploadStatsService.getUploadCount(userId)
        ]);
        setWardrobe(wardrobeData);
        setUploadCount(count);
        // 2. Build prompt for OpenAI
        const wardrobeDescriptions = wardrobeData.map((item: any) => {
          // extracted_outfit_images can be an array, so flatten and collect all descriptions
          if (Array.isArray(item.extracted_outfit_images)) {
            return item.extracted_outfit_images.map((img: any) => ({
              id: img.id || item.id,
              description: img.description || '',
              cropped_url: img.cropped_url || '',
            }));
          } else if (item.extracted_outfit_images) {
            return [{
              id: item.id,
              description: item.extracted_outfit_images.description || '',
              cropped_url: item.extracted_outfit_images.cropped_url || '',
            }];
          }
          return [];
        }).flat();
        const prompt = `The user is planning a trip from ${fromDate} to ${toDate} in ${location} for the purpose: ${purpose}. Here is the user's wardrobe: ${JSON.stringify(wardrobeDescriptions)}. Suggest a suitcase by returning the ids of items to pack. Also, suggest what the user might need to buy in this format: You might need these - 1. Missing Essentials - ... 2. Upgrades - ...`;
        // 3. Call OpenAI
        const aiResult = await getTripSuitcaseRecommendation(prompt, wardrobeDescriptions);
        setSuitcaseIds(aiResult.suitcaseIds || []);
        setMessage(aiResult.message || '');
      } catch (e) {
        setMessage('Error fetching suitcase recommendation.');
      }
      setLoading(false);
    };
    fetchData();
  }, [fromDate, toDate, location, purpose]);

  // Group suitcase items by category
  const allExtractedItems = wardrobe
    .map((item: any) => {
      if (Array.isArray(item.extracted_outfit_images)) {
        return item.extracted_outfit_images.map((img: any) => ({
          id: img.id || item.id,
          cropped_url: img.cropped_url || '',
          category: img.category || 'Other',
        }));
      } else if (item.extracted_outfit_images) {
        return [{
          id: item.id,
          cropped_url: item.extracted_outfit_images.cropped_url || '',
          category: item.extracted_outfit_images.category || 'Other',
        }];
      }
      return [];
    })
    .flat();

  // Map suitcaseIds to extracted items
  const suitcaseItems = suitcaseIds
    .map(id => allExtractedItems.find((img: any) => img.id === id))
    .filter(Boolean);

  // Group by category
  const groupedByCategory: { [key: string]: Array<{ id: string; cropped_url: string }> } = {};
  suitcaseItems.forEach(item => {
    const cat = item.category || 'Other';
    if (!groupedByCategory[cat]) groupedByCategory[cat] = [];
    groupedByCategory[cat].push(item);
  });

  return (
    <View style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Your Suitcase</Text>
        {loading ? <ActivityIndicator size="large" /> : (
          <>
            {/* Show popup/section if wardrobe is empty */}
            {uploadCount === 0 && (
              <View style={styles.emptyWardrobeBox}>
                <Text style={styles.emptyWardrobeTitle}>Upload Your Wardrobe First</Text>
                <Text style={styles.emptyWardrobeText}>Upload a few items to your wardrobe and we’ll take care of the rest.</Text>
                <TouchableOpacity style={styles.uploadButton} onPress={handleUploadPhotos}>
                  <Text style={styles.uploadButtonText}>Upload Item</Text>
                </TouchableOpacity>
              </View>
            )}
            {/* Category-wise suitcase display */}
            {Object.entries(groupedByCategory).map(([cat, items]) => (
              <View key={cat} style={styles.categorySection}>
                <Text style={styles.categoryTitle}>{cat}</Text>
                <View style={styles.imagesRow}>
                  {items.map((item, idx) => (
                    <Image key={item.id || idx} source={{ uri: item.cropped_url }} style={styles.image} />
                  ))}
                </View>
              </View>
            ))}
            {/* Format the message nicely if it matches the expected format */}
            <View style={styles.messageBox}>
              <Text style={[styles.message, { fontWeight: 'bold', marginBottom: 6 }]}>You might need these:</Text>
              {(() => {
                // Try to extract sections from the message
                const essentialsMatch = message.match(/1\.?\s*Missing Essentials\s*-\s*([\s\S]*?)(2\.|$)/i);
                const upgradesMatch = message.match(/2\.?\s*Upgrades\s*-\s*([\s\S]*)/i);
                const essentials = essentialsMatch ? essentialsMatch[1].trim().split(/\n|,|\u2022|\d+\./).map(s => s.trim()).filter(Boolean) : [];
                const upgrades = upgradesMatch ? upgradesMatch[1].trim().split(/\n|,|\u2022|\d+\./).map(s => s.trim()).filter(Boolean) : [];
                return (
                  <>
                    <Text style={{ fontWeight: '600', marginTop: 4 }}>Missing Essentials:</Text>
                    {essentials.length > 0 ? essentials.map((item, idx) => (
                      <Text key={idx} style={{ marginLeft: 12, marginBottom: 2 }}>• {item}</Text>
                    )) : <Text style={{ marginLeft: 12, color: '#888' }}>None</Text>}
                    <Text style={{ fontWeight: '600', marginTop: 8 }}>Upgrades:</Text>
                    {upgrades.length > 0 ? upgrades.map((item, idx) => (
                      <Text key={idx} style={{ marginLeft: 12, marginBottom: 2 }}>• {item}</Text>
                    )) : <Text style={{ marginLeft: 12, color: '#888' }}>None</Text>}
                  </>
                );
              })()}
            </View>
          </>
        )}
      </ScrollView>

      {/* Outfit Extraction Progress Modal */}
      {showExtractionModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Extracting Outfits...</Text>
            {extractionProgress && (
              <>
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${Math.round((extractionProgress.progress || 0) * 100)}%` }]} />
                </View>
                <Text style={styles.progressText}>{extractionProgress.message || 'Processing...'}</Text>
              </>
            )}
            {isExtractingOutfit && (
              <ActivityIndicator size="large" color="#ad8b00" style={{ marginTop: 16 }} />
            )}
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowExtractionModal(false)}>
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
      uploadButton: {
        backgroundColor: '#ad8b00',
        borderRadius: 8,
        paddingVertical: 12,
        paddingHorizontal: 32,
        marginTop: 18,
        alignItems: 'center',
        shadowColor: '#ad8b00',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 2,
      },
      uploadButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 17,
        letterSpacing: 0.2,
      },
    emptyWardrobeBox: {
      backgroundColor: '#fffbe6',
      borderRadius: 16,
      padding: 20,
      marginTop: 18,
      marginBottom: 28,
      borderWidth: 1,
      borderColor: '#ffe58f',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
      elevation: 2,
    },
    emptyWardrobeTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#ad8b00',
      marginBottom: 8,
    },
    emptyWardrobeText: {
      fontSize: 16,
      color: '#ad8b00',
      textAlign: 'center',
    },
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 32 : 32,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 18,
    marginTop: 8,
    letterSpacing: 0.2,
  },
  categorySection: {
    marginBottom: 28,
  },
  categoryTitle: {
    fontWeight: 'bold',
    fontSize: 20,
    marginBottom: 10,
    marginTop: 8,
  },
  imagesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
    gap: 8,
  },
  image: {
    width: 96,
    height: 96,
    margin: 4,
    borderRadius: 12,
    backgroundColor: '#f2f2f2',
  },
  messageBox: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 18,
    marginTop: 18,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  message: {
    fontSize: 17,
    marginTop: 10,
  },
  // Modal styles for extraction progress
    modalOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 100,
    },
    modalContent: {
      backgroundColor: '#fff',
      borderRadius: 16,
      padding: 24,
      width: '90%',
      maxWidth: 400,
      alignItems: 'center',
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#ad8b00',
      marginBottom: 20,
      textAlign: 'center',
    },
    progressBar: {
      height: 8,
      backgroundColor: '#e9ecef',
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: 8,
      width: '100%',
    },
    progressFill: {
      height: '100%',
      backgroundColor: '#ad8b00',
      borderRadius: 4,
    },
    progressText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#ad8b00',
      textAlign: 'center',
      marginBottom: 8,
    },
    closeButton: {
      backgroundColor: '#ad8b00',
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 8,
      marginTop: 20,
    },
    closeButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '600',
    }
});

export default TripPlannerResultScreen;