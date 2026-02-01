import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform, Alert, Modal, ScrollView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import colors from '../config/colors';
import { MaterialIcons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';

const TripPlannerFormScreen = () => {
  const navigation = useNavigation();
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [location, setLocation] = useState('');
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>([]);

  const PURPOSES = [
    { key: 'Vacation', label: 'Vacation', icon: (selected) => <MaterialCommunityIcons name="palm-tree" size={20} color={selected ? '#fff' : '#4b2067'} /> },
    { key: 'Business', label: 'Business', icon: (selected) => <MaterialIcons name="business-center" size={20} color={selected ? '#fff' : '#4b2067'} /> },
    { key: 'Family', label: 'Family Visit', icon: (selected) => <MaterialIcons name="family-restroom" size={20} color={selected ? '#fff' : '#4b2067'} /> },
    { key: 'Wedding', label: 'Wedding / Event', icon: (selected) => <MaterialCommunityIcons name="ring" size={20} color={selected ? '#fff' : '#4b2067'} /> },
    { key: 'Workation', label: 'Workation', icon: (selected) => <FontAwesome5 name="laptop-house" size={18} color={selected ? '#fff' : '#4b2067'} /> },
    { key: 'Religious', label: 'Religious / Pilgrimage', icon: (selected) => <MaterialCommunityIcons name="temple-hindu" size={20} color={selected ? '#fff' : '#4b2067'} /> },
  ];

  const onSubmit = () => {
    if (!fromDate || !toDate || !location.trim() || selectedPurposes.length === 0) {
      Alert.alert('All fields are required', 'Please fill in all fields before proceeding.');
      return;
    }
    navigation.navigate('TripPlannerResult', {
      fromDate: fromDate.toISOString(),
      toDate: toDate.toISOString(),
      location,
      purpose: selectedPurposes.join(', '),
    });
  };

  return (
    <ScrollView style={styles.bg} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={26} color="#7c3aed" />
        </TouchableOpacity>
        <Text style={styles.title}>Plan Your Trip</Text>
        <Text style={styles.subtitle}>Tell us a few details to get started</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <MaterialIcons name="work" size={22} color="#7c3aed" style={{ marginRight: 6 }} />
          <Text style={styles.sectionHeaderText}>Trip Details</Text>
        </View>
        <View style={styles.rowBetween}>
          <TouchableOpacity style={styles.dateBox} onPress={() => setShowFromPicker(true)}>
            <MaterialCommunityIcons name="calendar-month" size={20} color="#7c3aed" />
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.dateText}>{fromDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              <Text style={styles.dateSubText}>{fromDate.toLocaleDateString(undefined, { weekday: 'long' })}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dateBox} onPress={() => setShowToPicker(true)}>
            <MaterialCommunityIcons name="calendar-check" size={20} color="#7c3aed" />
            <View style={{ marginLeft: 8 }}>
              <Text style={styles.dateText}>{toDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              <Text style={styles.dateSubText}>{toDate.toLocaleDateString(undefined, { weekday: 'long' })}</Text>
            </View>
          </TouchableOpacity>
        </View>
        {showFromPicker && (
          <DateTimePicker
            value={fromDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, date) => {
              setShowFromPicker(false);
              if (date) setFromDate(date);
            }}
          />
        )}
        {showToPicker && (
          <DateTimePicker
            value={toDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, date) => {
              setShowToPicker(false);
              if (date) setToDate(date);
            }}
          />
        )}
        <View style={styles.locationBox}>
          <MaterialIcons name="location-on" size={20} color="#7c3aed" style={{ marginRight: 6 }} />
          <TextInput
            style={styles.locationInput}
            value={location}
            onChangeText={setLocation}
            placeholder="Where are you going?"
            placeholderTextColor="#a3a3a3"
          />
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <MaterialIcons name="edit" size={22} color="#7c3aed" style={{ marginRight: 6 }} />
          <Text style={styles.sectionHeaderText}>Purpose of Trip</Text>
        </View>
        <Text style={styles.purposeSubText}>Select all that apply</Text>
        <View style={styles.purposeGrid}>
          {[0, 1].map((colIdx) => (
            <View key={colIdx} style={styles.purposeColumn}>
              {PURPOSES.slice(colIdx * 3, colIdx * 3 + 3).map((p) => {
                const selected = selectedPurposes.includes(p.key);
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.purposeChip, selected && styles.purposeChipSelected]}
                    onPress={() => {
                      setSelectedPurposes((prev) =>
                        prev.includes(p.key)
                          ? prev.filter((k) => k !== p.key)
                          : [...prev, p.key]
                      );
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={styles.purposeIconWrap}>{p.icon(selected)}</View>
                    <Text style={[styles.purposeChipText, selected && styles.purposeChipTextSelected]}>{p.label}</Text>
                    {selected && (
                      <View style={styles.purposeCheckCircle}>
                        <MaterialIcons name="check" size={16} color="#fff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <TouchableOpacity style={styles.ctaBtn} onPress={onSubmit}>
        <MaterialIcons name="work" size={20} color="#fff" style={{ marginRight: 8 }} />
        <Text style={styles.ctaBtnText}>Plan Suitcase</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};


const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: '#f7f4fa',
    paddingTop: 32,
  },
  header: {
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#4b2067',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#7c3aed',
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    marginHorizontal: 16,
    marginBottom: 18,
    padding: 18,
    shadowColor: '#7c3aed',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4b2067',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dateBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3e8ff',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: '#ede9fe',
  },
  dateText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#7c3aed',
  },
  dateSubText: {
    fontSize: 13,
    color: '#a78bfa',
    fontWeight: '500',
    marginTop: -2,
  },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3e8ff',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 2,
    borderColor: '#ede9fe',
  },
  locationInput: {
    flex: 1,
    fontSize: 16,
    color: '#4b2067',
    marginLeft: 4,
    backgroundColor: 'transparent',
    borderWidth: 0,
    padding: 0,
  },
  purposeSubText: {
    color: '#7c3aed',
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 2,
  },
  purposeGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 8,
  },
  purposeColumn: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  purposeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3e8ff',
    borderRadius: 16,
    height: 54,
    width: '92%',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#ede9fe',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    position: 'relative',
    shadowColor: '#7c3aed',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  purposeChipSelected: {
    backgroundColor: '#7c3aed',
    borderColor: '#fff',
    borderWidth: 3,
    shadowColor: '#7c3aed',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  purposeIconWrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purposeChipText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#4b2067',
    fontWeight: '700',
  },
  purposeChipTextSelected: {
    color: '#fff',
    fontWeight: '700',
  },
  purposeCheckCircle: {
    position: 'absolute',
    right: -12,
    top: -12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#7c3aed',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginHorizontal: 32,
    marginTop: 18,
    marginBottom: 8,
    justifyContent: 'center',
    shadowColor: '#7c3aed',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  ctaBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
});

export default TripPlannerFormScreen;