import { Feather } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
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
    View,
} from "react-native";
import AdminSidebar from "../../components/AdminSidebar";
import { supabase } from "../../lib/supabase";

const AdminSidebarAny = AdminSidebar as any;

// --- Types ---
type ChatThread = {
  user_id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  last_message: string;
  last_message_at: string;
  has_unread?: boolean;
};

type Message = {
  id: number;
  sender_type: "Customer" | "Employee";
  message_text: string;
  image_url: string | null;
  created_at: string;
  sender_id?: string;
  is_read?: boolean;
};

export default function Admin_Messages() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  // --- Sidebar State ---
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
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

  // Track unread count for sidebar badge
  const [unreadCount, setUnreadCount] = useState(0);

  // Refs so realtime callback always sees latest values
  const selectedUserRef = useRef<ChatThread | null>(null);
  const threadsRef = useRef<ChatThread[]>([]);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  // --- Fetch admin user ---
  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  // --- Fetch threads + check which ones have unread customer messages ---
  const fetchThreads = async () => {
    const { data, error } = await supabase
      .from("admin_chat_list")
      .select("*")
      .order("last_message_at", { ascending: false });

    if (error || !data) {
      setLoading(false);
      return;
    }

    // For each thread, check if there are any unread customer messages
    const threadsWithUnread = await Promise.all(
      (data as ChatThread[]).map(async (thread) => {
        const { count } = await supabase
          .from("conversation_log")
          .select("*", { count: "exact", head: true })
          .eq("user_id", thread.user_id)
          .eq("sender_type", "Customer")
          .eq("is_read", false);

        return { ...thread, has_unread: (count ?? 0) > 0 };
      }),
    );

    setThreads(threadsWithUnread);

    // Total unread count for sidebar badge
    const total = threadsWithUnread.filter((t) => t.has_unread).length;
    setUnreadCount(total);

    setLoading(false);
  };

  // --- Mark all customer messages in a conversation as read ---
  const markMessagesAsRead = async (userId: string) => {
    // FIX 3: Check current thread state BEFORE updating to avoid wrong decrement
    const thread = threadsRef.current.find((t) => t.user_id === userId);
    const wasUnread = thread?.has_unread ?? false;

    const { error } = await supabase
      .from("conversation_log")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("sender_type", "Customer")
      .eq("is_read", false);

    if (!error) {
      // Immediately update the thread list UI without a full re-fetch
      setThreads((prev) =>
        prev.map((t) =>
          t.user_id === userId ? { ...t, has_unread: false } : t,
        ),
      );
      // FIX 3: Only decrement if this thread was actually marked unread
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    }
  };

  const filteredThreads = threads.filter((t) => {
    const query = searchQuery.toLowerCase();
    return (
      t.first_name?.toLowerCase().includes(query) ||
      t.last_name?.toLowerCase().includes(query) ||
      t.last_message?.toLowerCase().includes(query)
    );
  });

  // --- Fetch messages for a selected user ---
  const fetchMessages = async (userId: string) => {
    // FIX 1: Mark as read FIRST so DB is updated before any realtime fetchThreads() re-reads it
    await markMessagesAsRead(userId);

    const { data } = await supabase
      .from("conversation_log")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(data as Message[]);
      scrollToBottom();
    }
  };

  // --- Realtime subscription ---
  useEffect(() => {
    fetchThreads();

    const globalChannel = supabase
      .channel("admin_global_chat_v3")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "conversation_log" },
        (payload) => {
          const newMsg = payload.new as Message & { user_id: string };

          // Refresh thread list to update last_message
          fetchThreads();

          if (newMsg.sender_type === "Customer") {
            if (selectedUserRef.current?.user_id === newMsg.user_id) {
              // Admin is watching this convo — append and mark read instantly
              setMessages((current) => {
                const exists = current.some((m) => m.id === newMsg.id);
                if (exists) return current;
                return [...current, newMsg];
              });
              scrollToBottom();
              markMessagesAsRead(newMsg.user_id);
            } else {
              // FIX 2: Only bump badge if thread is not already marked unread
              setThreads((prev) => {
                const existingThread = prev.find(
                  (t) => t.user_id === newMsg.user_id,
                );
                const wasAlreadyUnread = existingThread?.has_unread ?? false;

                if (!wasAlreadyUnread) {
                  setUnreadCount((c) => c + 1);
                }

                return prev.map((t) =>
                  t.user_id === newMsg.user_id ? { ...t, has_unread: true } : t,
                );
              });
            }
          } else {
            // Employee message sent — just append if open convo
            if (selectedUserRef.current?.user_id === newMsg.user_id) {
              setMessages((current) => {
                const exists = current.some((m) => m.id === newMsg.id);
                if (exists) return current;
                return [...current, newMsg];
              });
              scrollToBottom();
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(globalChannel);
    };
  }, []);

  // --- Image Handling ---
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
        .from("chat_attachments")
        .upload(fileName, decode(base64), { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage
        .from("chat_attachments")
        .getPublicUrl(fileName);
      return data.publicUrl;
    } catch (error) {
      console.error("Upload failed:", error);
      return null;
    }
  };

  // --- Send Message ---
  const handleSend = async (
    content: string = replyText,
    isImage: boolean = false,
  ) => {
    if ((!content.trim() && !isImage) || !selectedUser) return;
    setSending(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSending(false);
      return;
    }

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

    await supabase.from("conversation_log").insert({
      user_id: selectedUser.user_id,
      sender_id: user.id,
      sender_type: "Employee",
      message_text: messageText,
      image_url: imageUrl,
    });

    setSending(false);
  };

  // Enter to send on web; Shift+Enter = newline
  const handleKeyPress = (e: any) => {
    if (Platform.OS === "web") {
      if (e.nativeEvent.key === "Enter" && !e.nativeEvent.shiftKey) {
        e.preventDefault?.();
        if (replyText.trim()) handleSend(replyText, false);
      }
    }
  };

  const scrollToBottom = () => {
    setTimeout(
      () => scrollViewRef.current?.scrollToEnd({ animated: true }),
      100,
    );
  };

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      <AdminSidebarAny
        activeTab="messages"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
        unreadCount={unreadCount}
      />

      {/* ── MAIN CONTENT ── */}
      <View className="flex-1 flex-col h-full bg-white">
        {/* Top Header */}
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm z-30">
          <View className="flex-row items-center">
            {!isDesktop && (
              <TouchableOpacity
                onPress={() => setIsSidebarOpen(true)}
                className="mr-4"
              >
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-xl font-bold text-gray-800">Messages</Text>
            {!isDesktop && unreadCount > 0 && (
              <View
                style={{
                  marginLeft: 8,
                  backgroundColor: "#EF4444",
                  borderRadius: 10,
                  minWidth: 20,
                  height: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 5,
                }}
              >
                <Text
                  style={{ color: "#fff", fontSize: 11, fontWeight: "bold" }}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* ── SPLIT VIEW ── */}
        <View className="flex-1 flex-row overflow-hidden">
          {/* ── LEFT PANE: THREAD LIST ── */}
          <View
            className={`
            ${isDesktop ? "w-96 border-r border-gray-200" : "w-full"}
            ${!isDesktop && selectedUser ? "hidden" : "flex"}
            bg-white flex-col
          `}
          >
            {/* Search */}
            <View className="p-4 border-b border-gray-100">
              <View className="bg-gray-100 rounded-lg px-3 py-2 flex-row items-center">
                <Feather
                  name="search"
                  size={16}
                  color="#999"
                  style={{ marginRight: 6 }}
                />
                <TextInput
                  placeholder="Search users..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  className="flex-1 text-sm text-gray-700"
                  style={
                    Platform.OS === "web"
                      ? ({ outlineStyle: "none" } as any)
                      : {}
                  }
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>

            {/* Thread List */}
            {loading ? (
              <ActivityIndicator
                size="large"
                color="#F59E0B"
                className="mt-10"
              />
            ) : (
              <FlatList
                data={filteredThreads}
                keyExtractor={(item) => item.user_id}
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => {
                  const isSelected = selectedUser?.user_id === item.user_id;
                  const isUnread = item.has_unread && !isSelected;

                  return (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedUser(item);
                        fetchMessages(item.user_id);
                      }}
                      className={`flex-row p-4 border-b border-gray-100 items-center
                        ${isSelected ? "bg-blue-50" : isUnread ? "bg-amber-50" : "bg-white hover:bg-gray-50"}
                      `}
                    >
                      {/* Avatar */}
                      <View className="relative mr-3">
                        <View className="w-12 h-12 bg-gray-200 rounded-full items-center justify-center overflow-hidden">
                          {item.avatar_url ? (
                            <Image
                              source={{ uri: item.avatar_url }}
                              className="w-full h-full"
                            />
                          ) : (
                            <Text
                              className={`font-bold text-lg ${isUnread ? "text-amber-600" : "text-gray-500"}`}
                            >
                              {item.first_name?.[0] || "?"}
                            </Text>
                          )}
                        </View>
                        {/* Unread dot indicator */}
                        {isUnread && (
                          <View
                            style={{
                              position: "absolute",
                              bottom: 0,
                              right: 0,
                              width: 13,
                              height: 13,
                              borderRadius: 7,
                              backgroundColor: "#F59E0B",
                              borderWidth: 2,
                              borderColor: "#fff",
                            }}
                          />
                        )}
                      </View>

                      {/* Text content */}
                      <View className="flex-1">
                        <View className="flex-row justify-between mb-0.5">
                          <Text
                            className={`text-sm ${
                              isSelected
                                ? "text-blue-900 font-bold"
                                : isUnread
                                  ? "text-gray-900 font-extrabold"
                                  : "text-gray-800 font-semibold"
                            }`}
                          >
                            {item.first_name} {item.last_name}
                          </Text>
                          <Text
                            className={`text-[10px] ${isUnread ? "text-amber-500 font-semibold" : "text-gray-400"}`}
                          >
                            {new Date(item.last_message_at).toLocaleTimeString(
                              [],
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </Text>
                        </View>
                        <View className="flex-row items-center justify-between">
                          <Text
                            className={`text-xs flex-1 ${
                              isSelected
                                ? "text-blue-600"
                                : isUnread
                                  ? "text-gray-800 font-semibold"
                                  : "text-gray-500"
                            }`}
                            numberOfLines={1}
                          >
                            {item.last_message}
                          </Text>
                          {/* Unread pill */}
                          {isUnread && (
                            <View
                              style={{
                                backgroundColor: "#F59E0B",
                                borderRadius: 10,
                                minWidth: 18,
                                height: 18,
                                alignItems: "center",
                                justifyContent: "center",
                                paddingHorizontal: 5,
                                marginLeft: 8,
                              }}
                            >
                              <Text
                                style={{
                                  color: "#fff",
                                  fontSize: 10,
                                  fontWeight: "bold",
                                }}
                              >
                                NEW
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={
                  <View className="p-10 items-center">
                    <Text className="text-gray-400">
                      No conversations found.
                    </Text>
                  </View>
                }
              />
            )}
          </View>

          {/* ── RIGHT PANE: CHAT WINDOW ── */}
          <View
            className={`
            ${isDesktop ? "flex-1 bg-gray-50" : "w-full bg-white"}
            ${!isDesktop && !selectedUser ? "hidden" : "flex"}
            flex-col
          `}
          >
            {!selectedUser ? (
              <View className="flex-1 items-center justify-center bg-gray-50">
                <View className="w-20 h-20 bg-gray-200 rounded-full items-center justify-center mb-4">
                  <Feather name="message-square" size={32} color="#9CA3AF" />
                </View>
                <Text className="text-gray-500 text-lg font-medium">
                  Select a conversation to start chatting
                </Text>
              </View>
            ) : (
              <View className="flex-1 flex-col h-full relative">
                {/* Chat Header */}
                <View className="bg-white p-4 border-b border-gray-200 flex-row items-center shadow-sm z-10">
                  {!isDesktop && (
                    <TouchableOpacity
                      onPress={() => setSelectedUser(null)}
                      className="mr-3"
                    >
                      <Feather name="arrow-left" size={24} color="#374151" />
                    </TouchableOpacity>
                  )}
                  <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center mr-3 overflow-hidden">
                    {selectedUser.avatar_url ? (
                      <Image
                        source={{ uri: selectedUser.avatar_url }}
                        className="w-full h-full"
                      />
                    ) : (
                      <Text className="text-blue-600 font-bold">
                        {selectedUser.first_name?.[0]}
                      </Text>
                    )}
                  </View>
                  <View>
                    <Text className="text-base font-bold text-gray-800">
                      {selectedUser.first_name} {selectedUser.last_name}
                    </Text>
                    <Text className="text-xs text-green-600 font-medium">
                      Customer
                    </Text>
                  </View>
                </View>

                {/* Messages */}
                <KeyboardAvoidingView
                  behavior={Platform.OS === "ios" ? "padding" : undefined}
                  keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
                  className="flex-1 bg-gray-50"
                >
                  <ScrollView
                    ref={scrollViewRef}
                    className="flex-1 px-4 pt-4"
                    onContentSizeChange={scrollToBottom}
                    contentContainerStyle={{ paddingBottom: 20 }}
                  >
                    {messages.map((msg) => {
                      const isMe = msg.sender_type === "Employee";
                      return (
                        <View
                          key={msg.id}
                          className={`mb-3 flex-row ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <View
                            className={`max-w-[80%] p-3 rounded-2xl shadow-sm ${
                              isMe
                                ? "bg-blue-600 rounded-tr-none"
                                : "bg-white border border-gray-200 rounded-tl-none"
                            }`}
                          >
                            {msg.image_url ? (
                              <Image
                                source={{ uri: msg.image_url }}
                                className="w-48 h-48 rounded-lg mb-1 bg-gray-200"
                                resizeMode="cover"
                              />
                            ) : (
                              <Text
                                className={`text-sm ${isMe ? "text-white" : "text-gray-800"}`}
                              >
                                {msg.message_text}
                              </Text>
                            )}
                            <Text
                              className={`text-[10px] mt-1 text-right ${isMe ? "text-blue-200" : "text-gray-400"}`}
                            >
                              {new Date(msg.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </ScrollView>

                  {/* Input */}
                  <View className="p-4 bg-white border-t border-gray-200 flex-row items-center">
                    <TouchableOpacity
                      onPress={pickImage}
                      className="p-2 bg-gray-100 rounded-full mr-3 hover:bg-gray-200 transition-colors"
                    >
                      <Feather name="image" size={20} color="#666" />
                    </TouchableOpacity>
                    <TextInput
                      value={replyText}
                      onChangeText={setReplyText}
                      placeholder="Type your reply... (Enter to send)"
                      onKeyPress={handleKeyPress}
                      className="flex-1 bg-gray-100 rounded-full px-4 py-3 mr-3 text-sm text-gray-800 border border-transparent focus:border-blue-300 focus:bg-white transition-all"
                      style={
                        Platform.OS === "web"
                          ? ({ outlineStyle: "none" } as any)
                          : {}
                      }
                      multiline
                      blurOnSubmit={false}
                    />
                    <TouchableOpacity
                      onPress={() => handleSend(replyText, false)}
                      disabled={!replyText.trim() || sending}
                      className={`w-12 h-12 rounded-full items-center justify-center shadow-md ${
                        replyText.trim()
                          ? "bg-blue-600 hover:bg-blue-700"
                          : "bg-gray-300"
                      }`}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Feather name="send" size={20} color="white" />
                      )}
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
