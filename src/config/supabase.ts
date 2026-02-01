import { createClient } from '@supabase/supabase-js';


// Replace with your actual Supabase project URL and anon key
const supabaseUrl = 'https://ebfswznqbbacjykoswri.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZnN3em5xYmJhY2p5a29zd3JpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg5NjAyODYsImV4cCI6MjA3NDUzNjI4Nn0.gqj7oiamgoM7ymHr5PXA85PSd00KJiK0ug0jndNirNk';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

// Database table names
export const TABLES = {
  USERS: 'users',
  CLOTHING_ITEMS: 'clothing_items',
  USER_WARDROBE: 'user_wardrobe_photos',
  FEEDBACK_EVENTS: 'feedback_events',
  RECOMMENDATIONS: 'recommendations',
} as const;
