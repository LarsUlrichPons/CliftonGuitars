import { createClient } from '@supabase/supabase-js'
import 'react-native-url-polyfill/auto'
import Constants from 'expo-constants'

const SUPABASE_URL = Constants.EXPO_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = Constants.EXPO_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
