import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

export default function CustomerSupport() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // 1. Get User ID First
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

  // 2. Subscribe
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel("client_support_chat")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_log",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const newMsg = payload.new;
          setMessages((current) => {
            const exists = current.some((m) => m.id === newMsg.id);
            if (exists) return current;
            return [...current, newMsg];
          });
          scrollToBottom();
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
      scrollToBottom();
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      await handleSendMessage(result.assets[0].base64, true);
    }
  };

  const uploadImage = async (base64: string) => {
    try {
      const fileName = `${userId}/${Date.now()}_msg.jpg`;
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

  const handleSendMessage = async (
    content: string = message,
    isImage: boolean = false,
  ) => {
    if ((!content.trim() && !isImage) || !userId) return;

    setSending(true);
    let imageUrl = null;
    let messageText = "";

    if (isImage) {
      imageUrl = await uploadImage(content);
      messageText = "Sent an image";
    } else {
      messageText = content.trim();
      setMessage("");
    }

    if (isImage && !imageUrl) {
      Alert.alert("Error", "Failed to upload image");
      setSending(false);
      return;
    }

    const { error } = await supabase.from("conversation_log").insert({
      user_id: userId,
      sender_id: userId,
      sender_type: "Customer",
      message_text: messageText,
      image_url: imageUrl,
    });

    if (error) {
      alert("Failed to send message");
    }
    setSending(false);
  };

  const scrollToBottom = () => {
    setTimeout(
      () => scrollViewRef.current?.scrollToEnd({ animated: true }),
      100,
    );
  };

  const handleBack = () => router.back();

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View className="flex-row items-center bg-white px-4 py-4 border-b border-gray-200">
        <TouchableOpacity onPress={handleBack} className="p-2 mr-3">
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color="#1a1a1a"
          />
        </TouchableOpacity>
        <View>
          <Text className="text-xl font-bold text-black">Customer Support</Text>
          <Text className="text-sm text-green-600">
            We usually reply within minutes
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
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
              <Text className="text-center text-gray-400 mt-10">
                Start a conversation with us!
              </Text>
            )}
            {messages.map((msg) => {
              const isMe = msg.sender_type === "Customer";
              return (
                <View
                  key={msg.id}
                  className={`mb-4 ${isMe ? "items-end" : "items-start"}`}
                >
                  <View
                    className={`max-w-[80%] rounded-2xl p-3 ${isMe ? "bg-sky-400" : "bg-white border border-gray-200"}`}
                  >
                    {msg.image_url ? (
                      <Image
                        source={{ uri: msg.image_url }}
                        className="w-48 h-48 rounded-lg mb-1"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text
                        className={`text-base ${isMe ? "text-white" : "text-gray-800"}`}
                      >
                        {msg.message_text}
                      </Text>
                    )}
                    <Text
                      className={`text-xs mt-1 ${isMe ? "text-blue-200" : "text-gray-500"}`}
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
          </View>
        </ScrollView>

        <View className="bg-white border-t border-gray-200 pt-4 px-4 pb-7">
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={pickImage}
              className="p-2 mr-2 bg-gray-100 rounded-full"
            >
              <Feather name="image" size={20} color="#666" />
            </TouchableOpacity>
            <TextInput
              className="flex-1 border border-gray-300 rounded-full px-4 py-3 mr-2 text-base text-gray-800 bg-white"
              placeholder="Type your message..."
              placeholderTextColor="#9CA3AF"
              value={message}
              onChangeText={setMessage}
              returnKeyType="send"
              blurOnSubmit={false}
              onSubmitEditing={() => {
                if (!sending) {
                  handleSendMessage(message, false);
                }
              }}
            />
            <TouchableOpacity
              className={`w-12 h-12 rounded-full items-center justify-center ${message.trim() ? "bg-blue-500" : "bg-gray-300"}`}
              onPress={() => handleSendMessage(message, false)}
              disabled={!message.trim() && !sending}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Feather name="send" size={20} color="white" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
