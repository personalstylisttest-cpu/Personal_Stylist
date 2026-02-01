// Debug Component for Outfit Extraction
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { OutfitExtractionDebugService } from '@/services/outfitExtractionDebugService';
import { OutfitExtractionQualityService } from '@/services/outfitExtractionQualityService';

export const OutfitExtractionDebugger = () => {
  const [debugReport, setDebugReport] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const runDebugCheck = async () => {
    setIsLoading(true);
    try {
      // Use your actual photo ID
      const photoId = 'daa7389e-a4e1-4b1a-847f-e90a57820de1';
      
      const report = await OutfitExtractionDebugService.getDebugReport(photoId);
      setDebugReport(report);
      
    } catch (error) {
      console.error('❌ Debug check failed:', error);
      setDebugReport('Debug check failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  const checkQuality = async () => {
    try {
      const photoId = 'daa7389e-a4e1-4b1a-847f-e90a57820de1';
      
      const qualityResult = await OutfitExtractionQualityService.checkExtractionQuality(photoId);
      
      
      Alert.alert(
        'Quality Check Results',
        `Perfect: ${qualityResult.is_perfect ? 'Yes' : 'No'}\n` +
        `Quality Score: ${qualityResult.quality_score}/100\n` +
        `Items Detected: ${qualityResult.metrics.items_detected}\n` +
        `Items Extracted: ${qualityResult.metrics.items_extracted}\n` +
        `Needs Retry: ${qualityResult.needs_retry ? 'Yes' : 'No'}\n` +
        `Retry Reason: ${qualityResult.retry_reason || 'N/A'}`,
        [{ text: 'OK' }]
      );
      
    } catch (error) {
      console.error('❌ Quality check failed:', error);
      Alert.alert('Error', 'Quality check failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const testAPI = async () => {
    try {
      
      const apiTest = await OutfitExtractionDebugService.testHuggingFaceAPI();
      
      
      Alert.alert(
        'API Test Results',
        `Success: ${apiTest.success ? 'Yes' : 'No'}\n` +
        `Response Time: ${apiTest.response_time_ms}ms\n` +
        `Error: ${apiTest.error || 'None'}`,
        [{ text: 'OK' }]
      );
      
    } catch (error) {
      console.error('❌ API test failed:', error);
      Alert.alert('Error', 'API test failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>🔍 Outfit Extraction Debugger</Text>
      
      <TouchableOpacity style={styles.button} onPress={runDebugCheck} disabled={isLoading}>
        <Text style={styles.buttonText}>
          {isLoading ? 'Running Debug...' : 'Run Complete Debug Check'}
        </Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.button} onPress={checkQuality}>
        <Text style={styles.buttonText}>Check Extraction Quality</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.button} onPress={testAPI}>
        <Text style={styles.buttonText}>Test Hugging Face API</Text>
      </TouchableOpacity>
      
      {debugReport ? (
        <View style={styles.reportContainer}>
          <Text style={styles.reportTitle}>Debug Report:</Text>
          <Text style={styles.reportText}>{debugReport}</Text>
        </View>
      ) : null}
      
      <View style={styles.instructionsContainer}>
        <Text style={styles.instructionsTitle}>📋 Instructions:</Text>
        <Text style={styles.instructionsText}>
          1. Tap "Run Complete Debug Check" to analyze your extraction issue{'\n'}
          2. Check the console logs for detailed information{'\n'}
          3. Use "Test Hugging Face API" to verify API connectivity{'\n'}
          4. Use "Check Extraction Quality" to see quality metrics{'\n'}
          5. Follow the recommendations in the debug report
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 20,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#007bff',
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  reportContainer: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  reportTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 10,
  },
  reportText: {
    fontSize: 12,
    color: '#495057',
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  instructionsContainer: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbdefb',
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1976d2',
    marginBottom: 10,
  },
  instructionsText: {
    fontSize: 14,
    color: '#1976d2',
    lineHeight: 20,
  },
});


