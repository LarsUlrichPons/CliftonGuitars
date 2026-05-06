import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export const ChatBubble = () => {
  const [showChat, setShowChat] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // --- Unread Badge State & Ref ---
  const [unreadCount, setUnreadCount] = useState(0);
  const showChatRef = useRef(showChat);

  // --- NEW: Function to mark incoming messages as read ---
  const markMessagesAsRead = async () => {
    if (!userId) return;

    const { error } = await supabase
      .from("conversation_log")
      .update({ is_read: true }) // Adjust "is_read" if your DB column name is different
      .eq("user_id", userId)
      .neq("sender_type", "Customer")
      .eq("is_read", false);

    if (error) {
      console.error("Error updating read status:", error.message);
    }
  };

  // Update the ref whenever showChat changes, and reset count/update DB if opening
  useEffect(() => {
    showChatRef.current = showChat;
    if (showChat) {
      setUnreadCount(0);
      markMessagesAsRead();
    }
  }, [showChat, userId]);

  // 1. Session & Initial Fetch
  useEffect(() => {
    const getUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setUserId(session.user.id);
        fetchMessages(session.user.id);
      }
    };
    getUser();
  }, []);

  // 2. Real-time Listener
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`chat:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_log",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setMessages((current) => [...current, payload.new]);
          scrollToBottom();

          // Handle unread logic and instant-read logic
          if (payload.new.sender_type !== "Customer") {
            if (!showChatRef.current) {
              // Chat is closed -> Increment badge
              setUnreadCount((prev) => prev + 1);
            } else {
              // Chat is open -> Mark this new message as read immediately
              markMessagesAsRead();
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const fetchMessages = async (uid: string) => {
    const { data } = await supabase
      .from("conversation_log")
      .select("*")
      .eq("user_id", uid)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(data);
      // Optional: If the very last loaded message is from admin and chat is closed, show a dot
      if (!showChatRef.current) {
        const unreadMessages = data.filter(
          (msg) => msg.sender_type !== "Customer" && msg.is_read === false
        );
        setUnreadCount(unreadMessages.length);
      }
    }
  };

  const scrollToBottom = () => {
    setTimeout(
      () => scrollViewRef.current?.scrollToEnd({ animated: true }),
      100,
    );
  };

  // 3. Media Handlers
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      handleSendMessage(result.assets[0].base64, true);
    }
  };

  const handleSendMessage = async (
    content: string = message,
    isImage: boolean = false,
  ) => {
    if ((!content.trim() && !isImage) || !userId) return;

    setSending(true);
    let imageUrl = null;
    let messageText = isImage ? "Sent an image" : content.trim();

    if (isImage) {
      const fileName = `${userId}/${Date.now()}_msg.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("chat_attachments")
        .upload(fileName, decode(content), { contentType: "image/jpeg" });

      if (uploadError) {
        Alert.alert("Error", "Upload failed");
        setSending(false);
        return;
      }
      const { data } = supabase.storage
        .from("chat_attachments")
        .getPublicUrl(fileName);
      imageUrl = data.publicUrl;
    } else {
      setMessage("");
    }

    await supabase.from("conversation_log").insert({
      user_id: userId,
      sender_id: userId,
      sender_type: "Customer",
      message_text: messageText,
      image_url: imageUrl,
      // is_read: true // You can optionally explicitly insert as true here for customer messages
    });

    setSending(false);
    scrollToBottom();
  };

  return (
    <View className="absolute bottom-8 right-8 items-end z-50">
      {/* --- CHAT WINDOW --- */}
      {showChat && (
        <View className="w-80 h-[450px] bg-[#1A1A1A] rounded-2xl overflow-hidden mb-5 border border-white/10 shadow-2xl shadow-black">
          {/* Header */}
          <View className="bg-[#FF9500] py-4 items-center justify-center flex-row relative">
            <Text className="text-white font-bold tracking-widest text-xs">
              CUSTOMER SUPPORT
            </Text>
            <TouchableOpacity
              onPress={() => setShowChat(false)}
              className="absolute right-4"
            >
              <Ionicons name="close" size={20} color="white" />
            </TouchableOpacity>
          </View>

          {/* Chat Body */}
          <ScrollView
            ref={scrollViewRef}
            className="flex-1 p-4"
            onContentSizeChange={scrollToBottom}
          >
            {messages.map((msg) => {
              const isMe = msg.sender_type === "Customer";
              return (
                <View
                  key={msg.id}
                  className={`mb-3 p-3 rounded-xl max-w-[85%] ${isMe ? "bg-[#FF9500] self-end" : "bg-gray-200 self-start"}`}
                >
                  {msg.image_url ? (
                    <Image
                      source={{ uri: msg.image_url }}
                      className="w-48 h-36 rounded-lg mb-1"
                      resizeMode="cover"
                    />
                  ) : (
                    <Text
                      className={`text-sm ${isMe ? "text-white" : "text-[#1A1A1A]"}`}
                    >
                      {msg.message_text}
                    </Text>
                  )}
                  <Text
                    className={`text-[9px] mt-1 self-end ${isMe ? "text-white/60" : "text-black/40"}`}
                  >
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              );
            })}
          </ScrollView>

          {/* Input Area */}
          <View className="bg-[#2A2A2A] flex-row items-center px-4 py-3 border-t border-white/5">
            <TouchableOpacity onPress={pickImage} className="mr-3">
              <Feather name="image" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TextInput
              className="flex-1 text-white text-sm"
              style={
                Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}
              }
              placeholder="Type message..."
              placeholderTextColor="#6B7280"
              value={message}
              onChangeText={setMessage}
              onSubmitEditing={() => handleSendMessage()}
            />

            <TouchableOpacity
              onPress={() => handleSendMessage()}
              disabled={sending}
              className="ml-2"
            >
              {sending ? (
                <ActivityIndicator size="small" color="#FF9500" />
              ) : (
                <Ionicons name="send" size={20} color="#FF9500" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* --- FLOATING BUBBLE --- */}
      <View className="relative">
        <TouchableOpacity
          onPress={() => setShowChat(!showChat)}
          className="w-16 h-16 rounded-full bg-[#FF9500] items-center justify-center shadow-lg shadow-black"
          activeOpacity={0.9}
        >
          <Ionicons
            name={showChat ? "close" : "chatbubble-ellipses"}
            size={30}
            color="white"
          />
        </TouchableOpacity>

        {/* --- Red Unread Badge --- */}
        {!showChat && unreadCount > 0 && (
          <View className="absolute -top-1 -right-1 bg-red-600 min-w-[24px] h-6 rounded-full items-center justify-center border-2 border-white px-1 z-50">
            <Text className="text-white text-[10px] font-bold">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};