import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { supabase } from "../lib/supabase";

type ChatThread = {
  user_id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  last_message: string;
  last_message_at: string;
};

type Message = {
  id: number;
  sender_type: 'Customer' | 'Employee';
  message_text: string;
  created_at: string;
  sender_id?: string;
};

export default function Admin_Messages() {
  const router = useRouter();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(true);
  const scrollViewRef = useRef<ScrollView>(null);

  // 1. Fetch Threads
  const fetchThreads = async () => {
    const { data, error } = await supabase
      .from('admin_chat_list')
      .select('*')
      .order('last_message_at', { ascending: false });

    if (!error && data) setThreads(data as any);
    setLoading(false);
  };

  // 2. Fetch Messages
  const fetchMessages = async (userId: string) => {
      const { data } = await supabase
        .from('conversation_log')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      
      if (data) {
          setMessages(data as any);
          scrollToBottom();
      }
  };

  // 3. Refresh on screen focus
  useFocusEffect(
    useCallback(() => {
      fetchThreads();
      if (selectedUser) {
        fetchMessages(selectedUser.user_id);
      }
    }, [selectedUser])
  );

  // 4. Realtime Subscription
  useEffect(() => {
      console.log('🔔 Setting up realtime subscription');

      const globalChannel = supabase
        .channel('admin_global_chat')
        .on(
          'postgres_changes', 
          { event: 'INSERT', schema: 'public', table: 'conversation_log' }, 
          (payload) => {
            console.log('📬 New message received:', payload.new);
            
            fetchThreads(); //Update sidebar immediately
            
            // Update active chat if open
            if (selectedUser && payload.new.user_id === selectedUser.user_id) {
                const newMsg = payload.new as Message;
                
                setMessages(current => {
                    // Dedupe logic for admin self-sent messages
                    const exists = current.some(m => 
                        m.message_text === newMsg.message_text && 
                        m.sender_type === newMsg.sender_type &&
                        Math.abs(new Date(m.created_at).getTime() - new Date(newMsg.created_at).getTime()) < 2000
                    );
                    if (exists) return current;
                    return [...current, newMsg];
                });
                scrollToBottom();
            }
        })
        .subscribe((status) => {
            console.log('📡 Subscription status:', status);
        });

      return () => { 
        console.log('🔌 Unsubscribing from chat');
        supabase.removeChannel(globalChannel); 
      };
  }, [selectedUser]);

  // 5. Send Reply
  const handleSend = async () => {
      if (!replyText.trim() || !selectedUser) return;
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const text = replyText.trim();
      setReplyText(""); 

      // Optimistic Update
      const tempMsg: Message = {
          id: Date.now(),
          sender_type: 'Employee',
          message_text: text,
          created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempMsg]);
      scrollToBottom();

      await supabase.from('conversation_log').insert({
          user_id: selectedUser.user_id, 
          sender_id: user.id,            
          sender_type: 'Employee',
          message_text: text
      });
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
  };

  // --- RENDER ---
  return (
    <View className="flex-1 bg-gray-100 flex-row">
      
      {/* LEFT COLUMN: INBOX LIST */}
      {!selectedUser ? (
        <View className="flex-1 bg-white border-r border-gray-200">
             <View className="p-4 border-b border-gray-200 pt-12 flex-row items-center bg-white shadow-sm z-10">
                <TouchableOpacity onPress={() => router.back()} className="mr-3">
                    <Feather name="arrow-left" size={24} color="#333" />
                </TouchableOpacity>
                <Text className="text-xl font-bold text-gray-800">Inbox</Text>
             </View>

             {loading ? (
                 <ActivityIndicator size="large" color="#2E2F2A" className="mt-10" />
             ) : (
                 <FlatList 
                    data={threads}
                    keyExtractor={(item) => item.user_id}
                    renderItem={({ item }) => (
                        <TouchableOpacity 
                            onPress={() => { setSelectedUser(item); fetchMessages(item.user_id); }}
                            className="flex-row p-4 border-b border-gray-100 items-center active:bg-gray-50"
                        >
                            <View className="w-12 h-12 bg-blue-100 rounded-full items-center justify-center mr-3">
                                {item.avatar_url ? (
                                     <Image source={{uri: item.avatar_url}} className="w-full h-full rounded-full"/>
                                ) : (
                                     <Text className="text-blue-600 font-bold text-lg">{item.first_name?.[0] || "?"}</Text>
                                )}
                            </View>
                            <View className="flex-1">
                                <View className="flex-row justify-between mb-1">
                                    <Text className="font-bold text-gray-900">{item.first_name} {item.last_name}</Text>
                                    <Text className="text-xs text-gray-400">{new Date(item.last_message_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</Text>
                                </View>
                                <Text className="text-gray-500 text-sm" numberOfLines={1}>{item.last_message}</Text>
                            </View>
                        </TouchableOpacity>
                    )}
                    ListEmptyComponent={
                        <View className="p-10 items-center">
                            <Text className="text-gray-400">No messages yet.</Text>
                        </View>
                    }
                 />
             )}
        </View>
      ) : (
        /* RIGHT COLUMN: CHAT VIEW */
        <View className="flex-1 bg-gray-50">
            <View className="bg-white p-4 border-b border-gray-200 pt-12 flex-row items-center shadow-sm">
                <TouchableOpacity onPress={() => setSelectedUser(null)} className="mr-3">
                    <Feather name="chevron-left" size={24} color="#333" />
                </TouchableOpacity>
                <View>
                    <Text className="text-lg font-bold text-gray-800">
                        {selectedUser.first_name} {selectedUser.last_name}
                    </Text>
                    <Text className="text-xs text-green-600">Customer</Text>
                </View>
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                <ScrollView 
                    ref={scrollViewRef}
                    className="flex-1 px-4 pt-4" 
                    onContentSizeChange={scrollToBottom}
                    contentContainerStyle={{ paddingBottom: 20 }}
                >
                    {messages.map((msg) => {
                        const isMe = msg.sender_type === 'Employee';
                        return (
                            <View key={msg.id} className={`mb-3 flex-row ${isMe ? 'justify-end' : 'justify-start'}`}>
                                <View className={`max-w-[80%] p-3 rounded-2xl ${isMe ? 'bg-blue-600 rounded-tr-none' : 'bg-white border border-gray-200 rounded-tl-none'}`}>
                                    <Text className={`text-sm ${isMe ? 'text-white' : 'text-gray-800'}`}>{msg.message_text}</Text>
                                    <Text className={`text-[10px] mt-1 text-right ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>
                                        {new Date(msg.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                    </Text>
                                </View>
                            </View>
                        )
                    })}
                </ScrollView>

                <View className="p-4 bg-white border-t border-gray-200 flex-row items-center">
                    <TextInput
                        value={replyText}
                        onChangeText={setReplyText}
                        placeholder="Type your reply..."
                        className="flex-1 bg-gray-100 rounded-full px-4 py-3 mr-3 text-base"
                    />
                    <TouchableOpacity 
                        onPress={handleSend} 
                        disabled={!replyText.trim()}
                        className={`w-12 h-12 rounded-full items-center justify-center ${replyText.trim() ? 'bg-blue-600' : 'bg-gray-300'}`}
                    >
                        <Feather name="send" size={20} color="white" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </View>
      )}
    </View>
  );
}