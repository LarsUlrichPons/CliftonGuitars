import { Feather } from "@expo/vector-icons";
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from "expo-image-picker";
import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View
} from "react-native";
import { supabase } from "../lib/supabase";

// --- Types ---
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
  image_url: string | null;
  created_at: string;
  sender_id?: string;
};

export default function Admin_Messages() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; // Breakpoint

  // --- Sidebar State ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [activeSidebarTab, setActiveSidebarTab] = useState('messages');
  const [currentUser, setCurrentUser] = useState<any>(null);

  // --- Chat Data State ---
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // --- Menu Items ---
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid', route: '/Admin_DashBoard' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'bar-chart-2', route: '/Admin_Reports' },
  ];


   useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUser(user);
      }
    };
    fetchUser();
  }, []);
  // --- Logic: Fetch Threads ---
  const fetchThreads = async () => {
    const { data, error } = await supabase
      .from('admin_chat_list')
      .select('*')
      .order('last_message_at', { ascending: false });

    if (!error && data) setThreads(data as any);
    setLoading(false);
  };

  const filteredThreads = threads.filter(t => {
      const query = searchQuery.toLowerCase();
      return (
          t.first_name?.toLowerCase().includes(query) || 
          t.last_name?.toLowerCase().includes(query) ||
          t.last_message?.toLowerCase().includes(query)
      );
  });

  // --- Logic: Fetch Messages ---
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

  // --- Logic: Realtime & Effects ---
  useEffect(() => {
      fetchThreads();

      const globalChannel = supabase.channel('admin_global_chat')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_log' }, (payload) => {
            fetchThreads(); 
            
            if (selectedUser && payload.new.user_id === selectedUser.user_id) {
                const newMsg = payload.new as Message;
                setMessages(current => {
                    const exists = current.some(m => m.id === newMsg.id);
                    if (exists) return current;
                    return [...current, newMsg];
                });
                scrollToBottom();
            }
        })
        .subscribe();

      return () => { supabase.removeChannel(globalChannel); };
  }, [selectedUser]);

  // --- Logic: Image Handling ---
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
        await handleSend(result.assets[0].base64, true);
    }
  };

  const uploadImage = async (base64: string) => {
      try {
          const fileName = `${Date.now()}_chat.jpg`;
          const { error } = await supabase.storage
            .from('chat_attachments')
            .upload(fileName, decode(base64), { contentType: 'image/jpeg' });
          
          if (error) throw error;
          const { data } = supabase.storage.from('chat_attachments').getPublicUrl(fileName);
          return data.publicUrl;
      } catch (error) {
          console.error("Upload failed:", error);
          return null;
      }
  };

  // --- Logic: Send Message ---
  const handleSend = async (content: string = replyText, isImage: boolean = false) => {
      if ((!content.trim() && !isImage) || !selectedUser) return;
      
      setSending(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let imageUrl = null;
      let messageText = "";

      if (isImage) {
          imageUrl = await uploadImage(content);
          messageText = "Sent an image";
      } else {
          messageText = content.trim();
          setReplyText(""); 
      }

      if (isImage && !imageUrl) {
          Alert.alert("Error", "Failed to upload image");
          setSending(false);
          return;
      }

      await supabase.from('conversation_log').insert({
          user_id: selectedUser.user_id, 
          sender_id: user.id,            
          sender_type: 'Employee',
          message_text: messageText,
          image_url: imageUrl
      });
      
      setSending(false);
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
  };

  // --- Logic: Navigation Helpers ---
  const handleLogout = async () => {
      await supabase.auth.signOut();
      router.replace('/login');
  };

  const handleMenuPress = (item: any) => {
      if (item.route) router.push(item.route as any);
      if (!isDesktop) setIsSidebarOpen(false);
  };

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {/* ================= SIDEBAR ================= */}
      {showSidebar && (
        <View className={`h-full bg-white border-r border-gray-200 z-50 ${isDesktop ? 'w-64' : 'absolute w-64 shadow-2xl'}`}>
          <View className="p-6 border-b border-gray-100 flex-row items-center justify-between">
            <View className="flex-row items-center">
                <View className="w-8 h-8 bg-yellow-400 rounded-lg items-center justify-center mr-3">
                    <Text className="font-bold text-lg">C</Text>
                </View>
                <Text className="text-xl font-extrabold text-gray-900">Cliftunes</Text>
            </View>
            {!isDesktop && (
                <TouchableOpacity onPress={() => setIsSidebarOpen(false)}>
                    <Feather name="x" size={24} color="#9CA3AF" />
                </TouchableOpacity>
            )}
          </View>



            {/* User Profile Card */}
          {currentUser && (
            <View className="px-4 py-6 border-b border-gray-50 bg-gray-50/50">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-blue-600 rounded-full items-center justify-center shadow-sm">
                  <Text className="text-white font-bold text-lg">
                    {currentUser?.user_metadata?.username?.charAt(0).toUpperCase() || "A"}
                  </Text>
                </View>
                <View className="ml-3">
                  <Text className="text-sm font-bold text-gray-900" numberOfLines={1}>
                     {currentUser.user_metadata?.username || "Admin User"}
                  </Text>
                  <Text className="text-xs text-gray-500" numberOfLines={1}>
                     {currentUser.email}
                  </Text>
                </View>
              </View>
            </View>
          )}

          <ScrollView className="flex-1 px-3 pt-6">
            <Text className="text-xs font-bold text-gray-400 uppercase mb-4 ml-3">Admin Menu</Text>
            {menuItems.map((item) => (
              <TouchableOpacity 
                key={item.id}
                onPress={() => handleMenuPress(item)}
                className={`flex-row items-center px-4 py-3 mb-1 rounded-lg transition-all ${
                  activeSidebarTab === item.id ? 'bg-yellow-50' : 'hover:bg-gray-50'
                }`}
              >
                <Feather 
                  name={item.icon as any} 
                  size={20} 
                  color={activeSidebarTab === item.id ? '#F59E0B' : '#6B7280'} 
                />
                <Text className={`ml-3 font-medium ${
                  activeSidebarTab === item.id ? 'text-yellow-600' : 'text-gray-600'
                }`}>
                    {item.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View className="p-4 border-t border-gray-100">
             <TouchableOpacity onPress={handleLogout} className="flex-row items-center px-4 py-2 text-red-500 hover:bg-red-50 rounded-lg">
                <Feather name="log-out" size={20} color="#EF4444" />
                <Text className="ml-3 font-medium text-red-500">Sign Out</Text>
             </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= MAIN CONTENT ================= */}
      <View className="flex-1 flex-col h-full bg-white">
        
        {/* Top Header */}
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm z-30">
            <View className="flex-row items-center">
                {!isDesktop && (
                    <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                        <Feather name="menu" size={24} color="#374151" />
                    </TouchableOpacity>
                )}
                <Text className="text-xl font-bold text-gray-800">Messages</Text>
            </View>
        </View>

        {/* Content Container (Split View on Desktop) */}
        <View className="flex-1 flex-row overflow-hidden">
            
            {/* --- LEFT PANE: THREAD LIST --- */}
            {/* On mobile: Hidden if a user is selected. On Desktop: Always visible (w-80 or w-96) */}
            <View className={`
                ${isDesktop ? 'w-96 border-r border-gray-200' : 'w-full'} 
                ${!isDesktop && selectedUser ? 'hidden' : 'flex'}
                bg-white flex-col
            `}>
                {/* Search Bar */}
                <View className="p-4 border-b border-gray-100">
                    <View className="bg-gray-100 rounded-lg px-3 py-2 flex-row items-center">
                        <Feather name="search" size={16} color="#999" style={{ marginRight: 6 }} />
                        <TextInput 
                            placeholder="Search users..." 
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            className="flex-1 text-sm text-gray-700"
                            style={Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}}
                            placeholderTextColor="#9CA3AF"
                        />
                    </View>
                </View>

                {/* List */}
                {loading ? (
                    <ActivityIndicator size="large" color="#F59E0B" className="mt-10" />
                ) : (
                    <FlatList 
                        data={filteredThreads}
                        keyExtractor={(item) => item.user_id}
                        contentContainerStyle={{ paddingBottom: 20 }}
                        renderItem={({ item }) => (
                            <TouchableOpacity 
                                onPress={() => { setSelectedUser(item); fetchMessages(item.user_id); }}
                                className={`flex-row p-4 border-b border-gray-50 items-center transition-colors 
                                    ${selectedUser?.user_id === item.user_id ? 'bg-blue-50' : 'hover:bg-gray-50 bg-white'}
                                `}
                            >
                                <View className="w-12 h-12 bg-gray-200 rounded-full items-center justify-center mr-3 overflow-hidden">
                                    {item.avatar_url ? (
                                        <Image source={{uri: item.avatar_url}} className="w-full h-full"/>
                                    ) : (
                                        <Text className="text-gray-500 font-bold text-lg">{item.first_name?.[0] || "?"}</Text>
                                    )}
                                </View>
                                <View className="flex-1">
                                    <View className="flex-row justify-between mb-1">
                                        <Text className={`font-bold text-sm ${selectedUser?.user_id === item.user_id ? 'text-blue-900' : 'text-gray-900'}`}>
                                            {item.first_name} {item.last_name}
                                        </Text>
                                        <Text className="text-[10px] text-gray-400">
                                            {new Date(item.last_message_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                        </Text>
                                    </View>
                                    <Text className={`text-xs ${selectedUser?.user_id === item.user_id ? 'text-blue-600' : 'text-gray-500'}`} numberOfLines={1}>
                                        {item.last_message}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            <View className="p-10 items-center">
                                <Text className="text-gray-400">No conversations found.</Text>
                            </View>
                        }
                    />
                )}
            </View>

            {/* --- RIGHT PANE: CHAT WINDOW --- */}
            {/* On mobile: Hidden if NO user selected. On Desktop: Always visible (flex-1) */}
            <View className={`
                ${isDesktop ? 'flex-1 bg-gray-50' : 'w-full bg-white'}
                ${!isDesktop && !selectedUser ? 'hidden' : 'flex'}
                flex-col
            `}>
                {!selectedUser ? (
                    /* Placeholder for Desktop when no chat selected */
                    <View className="flex-1 items-center justify-center bg-gray-50">
                        <View className="w-20 h-20 bg-gray-200 rounded-full items-center justify-center mb-4">
                            <Feather name="message-square" size={32} color="#9CA3AF" />
                        </View>
                        <Text className="text-gray-500 text-lg font-medium">Select a conversation to start chatting</Text>
                    </View>
                ) : (
                    /* Active Chat View */
                    <View className="flex-1 flex-col h-full relative">
                        {/* Chat Header */}
                        <View className="bg-white p-4 border-b border-gray-200 flex-row items-center shadow-sm z-10">
                            {/* Back Button (Mobile Only) */}
                            {!isDesktop && (
                                <TouchableOpacity onPress={() => setSelectedUser(null)} className="mr-3">
                                    <Feather name="arrow-left" size={24} color="#374151" />
                                </TouchableOpacity>
                            )}
                            
                            <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center mr-3 overflow-hidden">
                                {selectedUser.avatar_url ? (
                                    <Image source={{ uri: selectedUser.avatar_url }} className="w-full h-full" />
                                ) : (
                                    <Text className="text-blue-600 font-bold">{selectedUser.first_name?.[0]}</Text>
                                )}
                            </View>
                            <View>
                                <Text className="text-base font-bold text-gray-800">
                                    {selectedUser.first_name} {selectedUser.last_name}
                                </Text>
                                <Text className="text-xs text-green-600 font-medium">Customer</Text>
                            </View>
                        </View>

                        {/* Messages Area */}
                        <KeyboardAvoidingView 
                            behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
                            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
                            className="flex-1 bg-gray-50"
                        >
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
                                            <View className={`max-w-[80%] p-3 rounded-2xl shadow-sm ${
                                                isMe ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-gray-200 rounded-tl-none'
                                            }`}>
                                                {msg.image_url ? (
                                                    <Image 
                                                        source={{ uri: msg.image_url }} 
                                                        className="w-48 h-48 rounded-lg mb-1 bg-gray-200" 
                                                        resizeMode="cover" 
                                                    />
                                                ) : (
                                                    <Text className={`text-sm ${isMe ? 'text-white' : 'text-gray-800'}`}>{msg.message_text}</Text>
                                                )}
                                                <Text className={`text-[10px] mt-1 text-right ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>
                                                    {new Date(msg.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                                </Text>
                                            </View>
                                        </View>
                                    )
                                })}
                            </ScrollView>

                            {/* Input Area */}
                            <View className="p-4 bg-white border-t border-gray-200 flex-row items-center">
                                <TouchableOpacity onPress={pickImage} className="p-2 bg-gray-100 rounded-full mr-3 hover:bg-gray-200 transition-colors">
                                    <Feather name="image" size={20} color="#666" />
                                </TouchableOpacity>
                                <TextInput
                                    value={replyText}
                                    onChangeText={setReplyText}
                                    placeholder="Type your reply..."
                                    className="flex-1 bg-gray-100 rounded-full px-4 py-3 mr-3 text-sm text-gray-800 border border-transparent focus:border-blue-300 focus:bg-white transition-all"
                                    style={Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}}
                                />
                                <TouchableOpacity 
                                    onPress={() => handleSend(replyText, false)} 
                                    disabled={!replyText.trim() && !sending}
                                    className={`w-12 h-12 rounded-full items-center justify-center shadow-md ${
                                        replyText.trim() ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-300'
                                    }`}
                                >
                                    {sending ? <ActivityIndicator size="small" color="#fff" /> : <Feather name="send" size={20} color="white" />}
                                </TouchableOpacity>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                )}
            </View>

        </View>
      </View>
    </View>
  );
}