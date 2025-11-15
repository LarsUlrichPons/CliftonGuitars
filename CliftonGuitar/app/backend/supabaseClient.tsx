import { createClient } from '@supabase/supabase-js'
import 'react-native-url-polyfill/auto'

const SUPABASE_URL = 'https://eksthnbwymyxeqtyphlp.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrc3RobmJ3eW15eGVxdHlwaGxwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMyMjQxNDUsImV4cCI6MjA3ODgwMDE0NX0.EIffuOrvEbL1ezt6_lvdwFcNjH6JSbGUA6qYWtfF8LE'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
