import { View, Text, TextInput, TouchableOpacity, ScrollView, StatusBar, Platform, KeyboardAvoidingView } from 'react-native'
import React, { useState, useRef, useEffect, useCallback } from 'react'
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons'
import { useRouter, useFocusEffect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../lib/supabase'

export default function CustomerSupport() {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<any[]>([])
  const scrollViewRef = useRef<ScrollView>(null)
  const [userId, setUserId] = useState<string | null>(null)

  // 1. Initialize User & Realtime
  useEffect(() => {
      let activeChannel: any = null;

      const initChat = async () => {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          setUserId(user.id);
          await fetchMessages(user.id);

          console.log('Setting up realtime for user:', user.id);

          // Subscribe to Realtime Changes
          activeChannel = supabase
            .channel(`client_chat:${user.id}`) // User-specific channel
            .on(
              'postgres_changes', 
              { 
                event: 'INSERT', 
                schema: 'public', 
                table: 'conversation_log', 
                filter: `user_id=eq.${user.id}` 
              }, 
              (payload) => {
                 console.log('📬 New message received:', payload.new);
                 
                 // Check if we already have this message to avoid dups
                 setMessages(current => {
                    const exists = current.some(m => 
                        m.message_text === payload.new.message_text && 
                        m.sender_id === payload.new.sender_id &&
                        Math.abs(new Date(m.created_at).getTime() - new Date(payload.new.created_at).getTime()) < 2000
                    );
                    if (exists) return current; 
                    return [...current, payload.new];
                 });
                 scrollToBottom();
              }
            )
            .subscribe((status) => {
                console.log('📡 Subscription status:', status);
            });
      };

      initChat();

      return () => {
          if (activeChannel) {
              console.log('🔌 Unsubscribing from chat');
              supabase.removeChannel(activeChannel);
          }
      };
  }, []);

  // 2. Refresh messages when screen is focused
  useFocusEffect(
    useCallback(() => {
      if (userId) {
        console.log('🔄 Screen focused, refreshing messages');
        fetchMessages(userId);
      }
    }, [userId])
  );

  const fetchMessages = async (uid: string) => {
      const { data } = await supabase
        .from('conversation_log')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: true });
      
      if(data) {
          setMessages(data);
          scrollToBottom();
      }
  };

  const handleSendMessage = async () => {
      if (!message.trim() || !userId) return;
      
      const text = message.trim();
      setMessage(''); // Clear UI

      // 1. Optimistic Update (Show it instantly)
      const tempId = Date.now();
      const optimisticMsg = {
          id: tempId,
          user_id: userId,
          sender_id: userId,
          sender_type: 'Customer',
          message_text: text,
          created_at: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, optimisticMsg]);
      scrollToBottom();

      // 2. Send to Database
      const { error } = await supabase.from('conversation_log').insert({
          user_id: userId,
          sender_id: userId,
          sender_type: 'Customer',
          message_text: text
      });

      if (error) {
          console.error("Send failed:", error);
          // Remove the optimistic message if failed
          setMessages(prev => prev.filter(m => m.id !== tempId));
          alert("Failed to send message");
      }
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100)
  }

  const handleBack = () => router.back()

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        
      <View className="flex-row items-center bg-white px-4 py-4 border-b border-gray-200">
        <TouchableOpacity onPress={handleBack} className="p-2 mr-3">
          <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" /> 
        </TouchableOpacity>
        <View>
          <Text className="text-xl font-bold text-black">Customer Support</Text>
          <Text className="text-sm text-green-600">We usually reply within minutes</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          ref={scrollViewRef}
          className="flex-1 bg-gray-100" 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: 16 }}
          onContentSizeChange={scrollToBottom}
        >
          <View className="px-4">
            {messages.length === 0 && (
                <Text className="text-center text-gray-400 mt-10">Start a conversation with us!</Text>
            )}
            {messages.map((msg) => {
              const isMe = msg.sender_type === 'Customer';
              return (
                <View key={msg.id} className={`mb-4 ${isMe ? 'items-end' : 'items-start'}`}>
                    <View className={`max-w-[80%] rounded-2xl p-3 ${isMe ? 'bg-sky-400' : 'bg-white border border-gray-200'}`}>
                    <Text className={`text-sm font-medium mb-1 ${isMe ? 'text-blue-100' : 'text-gray-600'}`}>
                        {isMe ? 'You' : 'Support Team'}
                    </Text>
                    <Text className={`text-base ${isMe ? 'text-white' : 'text-gray-800'}`}>
                        {msg.message_text}
                    </Text>
                    <Text className={`text-xs mt-1 ${isMe ? 'text-blue-200' : 'text-gray-500'}`}>
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                    </View>
                </View>
              );
            })}
          </View>
        </ScrollView>

        <View className="bg-white border-t border-gray-200 pt-4 px-4 pb-7">
          <View className="flex-row items-center">
            <TextInput
              className="flex-1 border border-gray-300 rounded-full px-4 py-3 mr-2 text-base text-gray-800 bg-white"
              placeholder="Type your message..."
              placeholderTextColor="#9CA3AF"
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={500}
              onFocus={scrollToBottom}
            />
            <TouchableOpacity 
              className={`w-12 h-12 rounded-full items-center justify-center ${message.trim() ? 'bg-blue-500' : 'bg-gray-300'}`}
              onPress={handleSendMessage}
              disabled={!message.trim()}
            >
              <Feather name="send" size={20} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}