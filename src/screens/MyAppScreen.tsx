import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useUser } from '@/context/AuthUserContext';
import { uploadStatsService } from '@/services/uploadStatsService';
import { supabase } from '@/config/supabase';
import { gptChat } from '@/services/gptClient';

export default function MyAppScreen() {
  const { authState } = useUser();
  const navigation = useNavigation();
  const [userName, setUserName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [uploadCount, setUploadCount] = useState<number>(0);
  const [ootdLoading, setOotdLoading] = useState(false);
  const [ootdError, setOotdError] = useState<string | null>(null);
  const [combinations, setCombinations] = useState<any[]>([]);
  const [weather, setWeather] = useState<any | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        if (authState.user?.id) {
          const count = await uploadStatsService.getUploadCount(authState.user.id);
          if (mounted) setUploadCount(count || 0);
        } else {
          // If no user, keep 0
          if (mounted) setUploadCount(0);
        }
      } catch (e) {
        console.error('Error fetching upload count', e);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [authState.user]);

    // Refresh upload count automatically when screen is focused
    useFocusEffect(
      useCallback(() => {
        let mounted = true;
        const refresh = async () => {
          try {
            if (authState.user?.id) {
              const count = await uploadStatsService.getUploadCount(authState.user.id);
              if (mounted) setUploadCount(count || 0);
            }
          } catch (e) {
            // ignore
          }
        };
        refresh();
        return () => { mounted = false; };
      }, [authState.user?.id])
    );

  useEffect(() => {
    // On mount, fetch weather and then generate OOTD
    fetchWeatherAndGenerateOOTD();
    // Fetch user name from users table
    async function fetchUserName() {
      if (authState.user?.id) {
        const { data, error } = await supabase
          .from('users')
          .select('name')
          .eq('id', authState.user.id)
          .single();
        if (data?.name) setUserName(data.name);
      }
    }
    fetchUserName();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchRandomCandidates(category: string, limit = 50) {
    // Fetch a reasonably sized candidate set and pick random subset client-side
    try {
      const { data } = await supabase
        .from('clothes_shoes_dataset')
        .select('id, name, description, category, image_url')
        .limit(limit)
        .eq('category', category);

      if (!data) return [];

      // Shuffle and take up to 10
      const shuffled = data.sort(() => Math.random() - 0.5);
      return shuffled.slice(0, 10).map((d: any) => ({
        id: d.id,
        name: d.name,
        description: d.description || `${d.category}`,
        image_url: d.image_url || null,
      }));
    } catch (e) {
      console.error('Failed to fetch candidates for', category, e);
      return [];
    }
  }


  // Helper: fetch weather from Open-Meteo
  async function fetchWeather(lat: number, lon: number) {
    // Open-Meteo API: https://open-meteo.com/en/docs
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,relative_humidity_2m,weathercode,wind_speed_10m,pressure_msl`;
    try {
      const resp = await fetch(url);
      const data = await resp.json();
      // Map Open-Meteo response to your weather format
      const weather = {
        location: {
          name: '',
          latitude: lat,
          longitude: lon,
          timezone: data.timezone || ''
        },
        current: {
          temperature_c: data.current_weather?.temperature,
          temperature_f: data.current_weather?.temperature ? Math.round(data.current_weather.temperature * 9/5 + 32) : null,
          condition: data.current_weather?.weathercode,
          humidity_percent: data.hourly?.relative_humidity_2m?.[0],
          wind_speed_kmph: data.current_weather?.windspeed,
          wind_direction: data.current_weather?.winddirection,
          pressure_hPa: data.hourly?.pressure_msl?.[0],
          air_quality: 'Unknown'
        },
        hourly_forecast: (data.hourly?.time || []).slice(0, 12).map((t: string, i: number) => ({
          time: t.split('T')[1] || t,
          temperature_c: data.hourly?.temperature_2m?.[i],
          temperature_f: data.hourly?.temperature_2m?.[i] ? Math.round(data.hourly.temperature_2m[i] * 9/5 + 32) : null,
          condition: data.hourly?.weathercode?.[i],
          humidity_percent: data.hourly?.relative_humidity_2m?.[i],
          wind_speed_kmph: data.hourly?.wind_speed_10m?.[i]
        }))
      };
      return weather;
    } catch (e) {
      console.error('Weather fetch error', e);
      return null;
    }
  }

  // Helper: get location from browser/mobile
  async function getUserLocation() {
    return new Promise<{lat: number, lon: number} | null>((resolve) => {
      if (Platform.OS === 'web' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
          },
          (err) => {
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
      } else if (Platform.OS !== 'web') {
        // For React Native, use @react-native-community/geolocation or similar
        try {
          // Dynamically import to avoid breaking web
          import('react-native-geolocation-service').then(Geo => {
            Geo.default.getCurrentPosition(
              (pos: any) => {
                resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
              },
              (err: any) => {
                resolve(null);
              },
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
            );
          }).catch(() => resolve(null));
        } catch {
          resolve(null);
        }
      } else {
        resolve(null);
      }
    });
  }

  // Helper: get fallback location from user profile
  async function getFallbackLocation() {
    // Try to get location from user profile (users table)
    try {
      if (authState.user?.id) {
        const { data, error } = await supabase.from('users').select('location').eq('id', authState.user.id).single();
        if (data?.location) {
          // Try to geocode location string to lat/lon using Open-Meteo geocoding (free)
          const geoResp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(data.location)}`);
          const geoData = await geoResp.json();
          if (geoData.results && geoData.results.length > 0) {
            return { lat: geoData.results[0].latitude, lon: geoData.results[0].longitude };
          }
        }
      }
    } catch (e) {
      console.error('Fallback location error', e);
    }
    // Default: Kolkata
    return { lat: 22.5726, lon: 88.3639 };
  }

  // Main: fetch weather and generate OOTD
  async function fetchWeatherAndGenerateOOTD() {
    let loc = await getUserLocation();
    if (!loc) {
      loc = await getFallbackLocation();
    }
    let weatherData = null;
    if (loc) {
      weatherData = await fetchWeather(loc.lat, loc.lon);
    }
    setWeather(weatherData);
    generateOOTD(weatherData);
  }

  async function generateOOTD(weatherData?: any) {
    setOotdError(null);
    setOotdLoading(true);
    try {
      // 1) Fetch candidates for each category (try exact categories, fallback handled by DB data)
      const [tops, bottoms, shoes] = await Promise.all([
        fetchRandomCandidates('Top', 50),
        fetchRandomCandidates('Bottom', 50),
        fetchRandomCandidates('Shoes', 50),
      ]);

      // If any category empty, try a looser fetch (category ilike)
      if (tops.length === 0) {
        const { data } = await supabase.from('clothes_shoes_dataset').select('id, name, description, category, image_url').limit(50).ilike('category', '%top%');
        if (data) tops.push(...data.slice(0,10).map((d:any)=>({
          id: d.id,
          name: d.name,
          description: d.description || `${d.category}`,
          image_url: d.image_url || null,
        })));
      }
      if (bottoms.length === 0) {
        const { data } = await supabase.from('clothes_shoes_dataset').select('id, name, description, category, image_url').limit(50).ilike('category', '%bottom%');
        if (data) bottoms.push(...data.slice(0,10).map((d:any)=>({
          id: d.id,
          name: d.name,
          description: d.description || `${d.category}`,
          image_url: d.image_url || null,
        })));
      }
      if (shoes.length === 0) {
        const { data } = await supabase.from('clothes_shoes_dataset').select('id, name, description, category, image_url').limit(50).ilike('category', '%shoe%');
        if (data) shoes.push(...data.slice(0,10).map((d:any)=>({
          id: d.id,
          name: d.name,
          description: d.description || `${d.category}`,
          image_url: d.image_url || null,
        })));
      }

      // 2) Build payload for GPT: only send ids and names
      const payload = {
        weather: weatherData || null,
        candidates: {
          tops: tops.map((t:any)=>({ id: t.id, name: t.name })),
          bottoms: bottoms.map((b:any)=>({ id: b.id, name: b.name })),
          shoes: shoes.map((s:any)=>({ id: s.id, name: s.name })),
        }
      };

      // 3) Call GPT with strict instruction to return JSON with 3 combinations (no image_urls)
      const system = `You are a professional stylist. Given the weather and a set of candidate products (tops, bottoms, shoes), return EXACTLY a JSON object with a 'combinations' array containing 3 items. Each item must have: rank (1..3), top_id, bottom_id, shoe_id, reason (max 40 words), suitability_score (0-100). Output only JSON.`;

      const user = `Here is the weather and candidate products. Use the weather to pick the best 3 outfit combinations for today. Respond only with JSON. DATA:${JSON.stringify(payload)}`;

      const respText = await gptChat([{ role: 'system', content: system }, { role: 'user', content: user }], { model: undefined, json: false });


      // Parse GPT response (it should be pure JSON)
      let parsed: any = null;
      try {
        parsed = JSON.parse(respText.trim());
      } catch (e) {
        // Try to extract JSON substring
        const first = respText.indexOf('{');
        const last = respText.lastIndexOf('}');
        if (first !== -1 && last !== -1) {
          const sub = respText.substring(first, last + 1);
          parsed = JSON.parse(sub);
        } else {
          console.error('Failed to parse GPT response:', respText);
          throw e;
        }
      }

      // Fetch image_url for each item from clothes_shoes_dataset
      const combos = parsed?.combinations || [];
      const allIds = [];
      combos.forEach((c:any) => {
        if (c.top_id) allIds.push(c.top_id);
        if (c.bottom_id) allIds.push(c.bottom_id);
        if (c.shoe_id) allIds.push(c.shoe_id);
      });
      // Remove duplicates
      const uniqueIds = Array.from(new Set(allIds));
      // Query all items at once
      const { data: itemsData } = await supabase
        .from('clothes_shoes_dataset')
        .select('id, image_url')
        .in('id', uniqueIds);
      // Build id->image_url map
      const idToImage: Record<string, string> = {};
      if (itemsData) {
        itemsData.forEach((item:any) => {
          idToImage[item.id] = item.image_url || null;
        });
      }
      // Attach image_urls to combos
      const combosWithImages = combos.slice(0,3).map((c:any) => ({
        ...c,
        image_urls: {
          top: idToImage[c.top_id] || null,
          bottom: idToImage[c.bottom_id] || null,
          shoe: idToImage[c.shoe_id] || null,
        }
      }));
      setCombinations(combosWithImages);
    } catch (e:any) {
      console.error('Error generating OOTD:', e);
      setOotdError(String(e?.message || e));
      setCombinations([]);
    } finally {
      setOotdLoading(false);
    }
  }

  // Gift logic: every multiple of 10 unlocks a new gift
  const giftsUnlocked = Math.floor(uploadCount / 10);
  const nextMilestone = (giftsUnlocked + 1) * 10;
  const uploadsToNext = Math.max(0, nextMilestone - uploadCount);

  // const navigation = (typeof useFocusEffect === 'function' && (global as any).navigation) ? (global as any).navigation : undefined;
  // ...existing code...
  return (
    <ScrollView style={styles.container}>
      <View style={styles.greetingRow}>
        <View style={{ flex: 1 }}>
          {/* Greeting text removed as requested */}
          <Text style={styles.greetingSubText}>{combinations.length} outfits ready for today</Text>
        </View>
      </View>

      <View style={styles.progressCard}>
        <Text style={styles.progressTitle}>Wardrobe Progress</Text>
        {loading ? (
          <ActivityIndicator />
        ) : (
          <>
            {/* Calculate milestone and progress for the current 10-item block */}
            {(() => {
              const milestone = Math.floor(uploadCount / 10) + 1;
              const milestoneBase = (milestone - 1) * 10;
              const milestoneCount = Math.min(uploadCount - milestoneBase, 10);
              const progressPercent = Math.round((milestoneCount / 10) * 100);
              return (
                <>
                  <View style={styles.progressRow}>
                    <Text style={styles.progressBigCount}>{milestoneCount}</Text>
                    <Text style={styles.progressCountText}>/ 10 items added</Text>
                    <Text style={styles.progressPercent}>{progressPercent}%</Text>
                  </View>
                  <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
                  </View>
                  <Text style={styles.progressTotalUpload}>Total Upload - {uploadCount}</Text>
                </>
              );
            })()}
            <View style={styles.progressRewardRow}>
              <Text style={styles.progressReward}><Text style={{ fontWeight: '700' }}>🎁 Reward unlocked</Text> 🎁</Text>
            </View>
            <Text style={styles.progressNote}>{uploadsToNext} items to unlock the next reward</Text>
            <Text style={styles.progressIcon}>🧥</Text>
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Outfit of the Day</Text>
          {ootdLoading ? (
            <ActivityIndicator />
          ) : ootdError ? (
            <View>
              <Text style={{ color: '#d9534f' }}>Failed to generate OOTD: {ootdError}</Text>
              <TouchableOpacity onPress={() => fetchWeatherAndGenerateOOTD()} style={{ marginTop: 8 }}>
                <Text style={{ color: '#007bff' }}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : combinations.length === 0 ? (
            <View>
              <Text style={styles.placeholder}>No outfits generated yet.</Text>
              <TouchableOpacity onPress={() => fetchWeatherAndGenerateOOTD()} style={{ marginTop: 8 }}>
                <Text style={{ color: '#007bff' }}>Generate</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {weather && (
                <View style={{ marginBottom: 8 }}>
                  <Text style={{ fontWeight: '600', color: '#495057' }}>
                    Weather: {weather.current?.temperature_c}°C, Humidity: {weather.current?.humidity_percent}%, Wind: {weather.current?.wind_speed_kmph} km/h
                  </Text>
                </View>
              )}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingVertical: 8 }}>
                {combinations.map((c:any) => (
                  <View key={String(c.rank)} style={styles.ootdCard}>
                    <View style={{ flexDirection: 'row' }}>
                      {c.image_urls?.top ? <Image source={{ uri: c.image_urls.top }} style={styles.ootdImage} /> : null}
                      {c.image_urls?.bottom ? <Image source={{ uri: c.image_urls.bottom }} style={styles.ootdImage} /> : null}
                      {c.image_urls?.shoe ? <Image source={{ uri: c.image_urls.shoe }} style={styles.ootdImage} /> : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
                      <Text style={{ fontWeight: '700', fontSize: 14, backgroundColor: '#222', color: '#fff', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginRight: 8 }}>#{c.rank} · Fit Score {c.suitability_score}</Text>
                    </View>
                    {/* Reason section styled as in design */}
                    <View style={{ marginTop: 8, marginBottom: 4 }}>
                      <Text style={{ fontWeight: '600', fontSize: 15, color: '#222' }}>{c.reason}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </>
          )}
      </View>

      {/* New Feature Cards Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>New Features</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingVertical: 8 }}>
          {/* Glow Up Card */}
          <View style={styles.featureCard}>
            <View style={styles.featureCardImageWrap}>
              <Image source={require('../../assets/images/climates/Climate.jpg')} style={styles.featureCardImage} resizeMode="contain" />
            </View>
            <Text style={styles.featureCardTitle}>Glow Up</Text>
            <Text style={styles.featureCardDesc}>Get personalized beauty and style tips powered by AI. Screenshot any look and let us help you glow up!</Text>
            <TouchableOpacity style={styles.featureCardButton} onPress={() => navigation.navigate('GlowUpScreen')}>
              <Text style={styles.featureCardButtonText}>Try It Now →</Text>
            </TouchableOpacity>
          </View>
          {/* Trip Planner Card */}
          <View style={styles.featureCard}>
            <View style={styles.featureCardImageWrap}>
              <Image source={require('../../assets/images/climates/Climate.jpg')} style={styles.featureCardImage} resizeMode="contain" />
            </View>
            <Text style={styles.featureCardTitle}>Trip Planner</Text>
            <Text style={styles.featureCardDesc}>Plan your next trip with smart outfit suggestions for every destination and climate. Let AI pack for you!</Text>
            <TouchableOpacity style={styles.featureCardButton} onPress={() => navigation.navigate('TripPlannerForm')}>
              <Text style={styles.featureCardButtonText}>Try It Now →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '700',
    color: '#495057',
  },
  greetingText: {
    fontSize: 18,
    color: '#222',
    marginBottom: 2,
  },
  greetingSubText: {
    fontSize: 14,
    color: '#6c757d',
    marginBottom: 2,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f3f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  avatarImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  section: {
    marginBottom: 20,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  bigCount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#212529',
  },
  helperText: {
    color: '#6c757d',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 8,
  },
  giftText: {
    fontSize: 14,
    fontWeight: '600',
  },
  nextText: {
    fontSize: 13,
    color: '#495057',
  },
  note: {
    marginTop: 8,
    color: '#495057',
    fontSize: 13,
  },
  placeholder: {
    color: '#868e96',
  },
  ootdCard: {
    width: 260,
    padding: 10,
    marginRight: 12,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  ootdImage: {
    width: 72,
    height: 96,
    marginRight: 6,
    borderRadius: 6,
    backgroundColor: '#f1f3f5'
  },
  progressCard: {
    marginBottom: 20,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    color: '#222',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 4,
  },
  progressBigCount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#212529',
    marginRight: 4,
  },
  progressCountText: {
    fontSize: 15,
    color: '#868e96',
    marginRight: 8,
  },
  progressPercent: {
    fontSize: 15,
    color: '#868e96',
    marginLeft: 'auto',
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#e9ecef',
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: 8,
  },
  progressBarFill: {
    height: 8,
    backgroundColor: '#495057',
    borderRadius: 4,
  },
  progressRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 2,
  },
  progressReward: {
    fontSize: 15,
    color: '#222',
  },
  progressNote: {
    fontSize: 13,
    color: '#868e96',
    marginTop: 2,
  },
  progressIcon: {
    fontSize: 22,
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  progressTotalUpload: {
    fontSize: 13,
    color: '#868e96',
    marginTop: 2,
    alignSelf: 'flex-end',
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    marginTop: 2,
  },
  topBarTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#222',
  },
  topBarAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f3f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  topBarAvatarIcon: {
    fontSize: 22,
    color: '#495057',
    fontWeight: '700',
  },
  featureCard: {
    width: 260,
    padding: 18,
    marginRight: 16,
    borderRadius: 16,
    backgroundColor: '#2d3a2e',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  featureCardImageWrap: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  featureCardImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  featureCardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 6,
    marginTop: 2,
  },
  featureCardDesc: {
    fontSize: 14,
    color: '#e6e6e6',
    marginBottom: 16,
    textAlign: 'center',
  },
  featureCardButton: {
    backgroundColor: '#f5e7d6',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 8,
    marginTop: 4,
  },
  featureCardButtonText: {
    color: '#2d3a2e',
    fontWeight: '700',
    fontSize: 15,
  },
});
